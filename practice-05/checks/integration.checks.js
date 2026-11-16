import assert from "node:assert/strict";
import { createApiServer } from "../api/server.mjs";
import { createApiClient } from "../src/api-client.js";
import { createTaskApi } from "../src/task-api.js";

const server = createApiServer();
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

const api = createTaskApi(
    createApiClient({ baseUrl: `http://127.0.0.1:${server.address().port}/api` })
);

let passed = 0;

async function check(name, fn) {
    try {
        await fn();
        passed++;
        console.log(`OK ${passed}. ${name}`);
    } catch (e) {
        console.error(`FAIL ${name}: ${e.message}`);
        process.exitCode = 1;
    }
}

try {
    await check("одновременно загружаются задачи и категории", async () => {
        const r = await api.loadInitialData();
        assert.ok(r.tasks.length && r.categories.length);
    });

    await check("получение одной задачи по id", async () =>
        assert.equal((await api.getTaskById(4)).id, 4));

    await check("ошибка неизвестной задачи сохраняет HTTP-код", async () =>
        await assert.rejects(api.getTaskById(999), (e) => e.kind === "http" && e.status === 404));

    await check("фильтр completed=false действует на сервере", async () =>
        assert.ok((await api.getTasks({ completed: false })).tasks.every((x) => !x.completed)));

    await check("фильтр completed=true действует на сервере", async () =>
        assert.ok((await api.getTasks({ completed: true })).tasks.every((x) => x.completed)));

    await check("фильтр high действует на сервере", async () =>
        assert.ok((await api.getTasks({ priority: "high" })).tasks.every((x) => x.priority === "high")));

    await check("фильтр категории действует на сервере", async () =>
        assert.ok((await api.getTasks({ categoryId: 2 })).tasks.every((x) => x.categoryId === 2)));

    await check("поиск по названию возвращает совпадение", async () =>
        assert.ok((await api.getTasks({ q: "модель" })).tasks.some((x) => x.id === 4)));

    await check("составные фильтры объединяются", async () =>
        assert.ok(
            (await api.getTasks({ completed: false, priority: "high" })).tasks.every(
                (x) => !x.completed && x.priority === "high"
            )
        ));

    await check("ошибка HTTP сохраняет код сервера", async () => {
        try {
            await api.getTaskById(999);
        } catch (e) {
            assert.equal(e.code, "TASK_NOT_FOUND");
        }
    });

    await check("категории сопоставляются с задачами", async () => {
        const [tasks, cats] = await Promise.all([api.getTasks(), api.getCategories()]);
        const ids = new Set(cats.map((c) => c.id));
        assert.ok(tasks.tasks.every((t) => ids.has(t.categoryId)));
    });

    await check("ошибка сети видна как network", async () => {
        const offline = createTaskApi(
            createApiClient({ baseUrl: "http://127.0.0.1:1/api", timeoutMs: 100 })
        );
        await assert.rejects(offline.getTasks(), (e) => e.kind === "network");
    });

    await check("данные API содержат ожидаемые тестовые id", async () => {
        const { tasks } = await api.getTasks();
        for (const id of [4, 13, 34]) assert.ok(tasks.some((t) => t.id === id));
    });
} finally {
    await new Promise((resolve) => server.close(resolve));
}

console.log(`Итог интеграции: успешно ${passed}, ошибок: ${process.exitCode ? 1 : 0}.`);