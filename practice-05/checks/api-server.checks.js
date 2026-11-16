import assert from "node:assert/strict";
import { createApiServer } from "../api/server.mjs";

const server = createApiServer();
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

const base = `http://127.0.0.1:${server.address().port}/api`;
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

const get = async (path) => fetch(`${base}/${path}`);

try {
    await check("health отвечает 200", async () =>
        assert.equal((await get("health")).status, 200));

    await check("health возвращает JSON", async () =>
        assert.equal(
            (await get("health")).headers.get("content-type").includes("application/json"),
            true
        ));

    await check("health содержит status ok", async () =>
        assert.equal((await (await get("health")).json()).data.status, "ok"));

    await check("список задач возвращает массив", async () =>
        assert.ok(Array.isArray((await (await get("tasks")).json()).data)));

    await check("meta.total совпадает с длиной списка", async () => {
        const p = await (await get("tasks")).json();
        assert.equal(p.meta.total, p.data.length);
    });

    await check("задача 25 доступна", async () =>
        assert.equal((await (await get("tasks/25")).json()).data.id, 25));

    await check("неизвестная задача возвращает 404", async () =>
        assert.equal((await get("tasks/999")).status, 404));

    await check("ошибка задачи содержит code", async () =>
        assert.equal((await (await get("tasks/999")).json()).error.code, "TASK_NOT_FOUND"));

    await check("список категорий возвращает массив", async () =>
        assert.ok(Array.isArray((await (await get("categories")).json()).data)));

    await check("meta.total категорий корректен", async () => {
        const p = await (await get("categories")).json();
        assert.equal(p.meta.total, p.data.length);
    });

    await check("фильтр completed=false работает", async () =>
        assert.ok((await (await get("tasks?completed=false")).json()).data.every((x) => !x.completed)));

    await check("фильтр priority=high работает", async () =>
        assert.ok((await (await get("tasks?priority=high")).json()).data.every((x) => x.priority === "high")));

    await check("фильтр categoryId работает", async () =>
        assert.ok((await (await get("tasks?categoryId=2")).json()).data.every((x) => x.categoryId === 2)));

    await check("поиск q нечувствителен к регистру", async () =>
        assert.ok((await (await get("tasks?q=МОДЕЛЬ")).json()).data.some((x) => x.id === 4)));

    await check("совместные фильтры работают", async () =>
        assert.ok(
            (await (await get("tasks?completed=false&priority=high")).json()).data.every(
                (x) => !x.completed && x.priority === "high"
            )
        ));

    await check("неверный фильтр возвращает 400", async () =>
        assert.equal((await get("tasks?priority=urgent")).status, 400));

    await check("отладочный маршрут возвращает 503", async () =>
        assert.equal((await get("debug/error")).status, 503));

    await check("сервер выставляет CORS", async () =>
        assert.equal((await get("health")).headers.get("access-control-allow-origin"), "*"));
} finally {
    await new Promise((resolve) => server.close(resolve));
}

console.log(`Итог API: успешно ${passed}, ошибок: ${process.exitCode ? 1 : 0}.`);