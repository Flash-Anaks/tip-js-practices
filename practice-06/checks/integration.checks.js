import assert from "node:assert/strict";
import { createApiServer } from "../api/server.mjs";
import { createApiClient } from "../src/api-client.js";
import { createTaskApi } from "../src/task-api.js";

const server = createApiServer();
await new Promise((r) => server.listen(0, "127.0.0.1", r));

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
    await check("начальные задачи и категории загружаются", async () => {
        const d = await api.loadInitialData();
        assert.ok(d.tasks.length && d.categories.length);
    });

    await check("список содержит известную задачу", async () =>
        assert.equal((await api.getTaskById(13)).id, 13));

    await check("несуществующий id возвращает http 404", async () =>
        assert.rejects(
            api.getTaskById(999),
            (e) => e.kind === "http" && e.status === 404
        ));

    await check("сервер фильтрует completed=true", async () =>
        assert.ok((await api.getTasks({ completed: true })).tasks.every((t) => t.completed)));

    await check("сервер фильтрует priority=high", async () =>
        assert.ok((await api.getTasks({ priority: "high" })).tasks.every((t) => t.priority === "high")));

    await check("сервер фильтрует categoryId=2", async () =>
        assert.ok((await api.getTasks({ categoryId: 2 })).tasks.every((t) => t.categoryId === 2)));

    await check("сервер ищет подстроку в названии", async () =>
        assert.ok((await api.getTasks({ q: "модель" })).tasks.some((t) => t.id === 4)));

    await check("POST создаёт новую задачу", async () => {
        const t = await api.createTask({ title: "Интеграционный тест", priority: "medium", categoryId: 1 });
        assert.ok(t.id > 0);
        assert.equal(t.completed, false);
    });

    let createdId;

    await check("созданная задача доступна по GET", async () => {
        const t = await api.createTask({ title: "Временная задача", priority: "low", categoryId: 2 });
        createdId = t.id;
        assert.equal((await api.getTaskById(createdId)).title, "Временная задача");
    });

    await check("PATCH обновляет название", async () => {
        const t = await api.updateTask(createdId, { title: "Обновлено" });
        assert.equal(t.title, "Обновлено");
    });

    await check("PATCH изменяет статус", async () => {
        const t = await api.setTaskCompleted(createdId, true);
        assert.equal(t.completed, true);
    });

    await check("DELETE удаляет задачу с 204", async () => {
        assert.equal(await api.deleteTask(createdId), null);
        await assert.rejects(api.getTaskById(createdId), (e) => e.status === 404);
    });

    await check("клиент обрабатывает серверную валидацию", async () =>
        await assert.rejects(
            api.createTask({ title: " ", priority: "bad", categoryId: 999 }),
            (e) => e.kind === "http" && e.code === "VALIDATION_ERROR"
        ));

    await check("reset восстанавливает начальный набор", async () => {
        const result = await api.resetDemoData();
        assert.equal(result.reset, true);
        const { tasks } = await api.getTasks();
        assert.equal(tasks.length, result.total);
    });
} finally {
    await new Promise((r) => server.close(r));
}

console.log(`Итог интеграции: успешно ${passed}, ошибок: ${process.exitCode ? 1 : 0}.`);