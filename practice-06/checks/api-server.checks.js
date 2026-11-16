import assert from "node:assert/strict";
import { createApiServer } from "../api/server.mjs";

const server = createApiServer();
await new Promise((r) => server.listen(0, "127.0.0.1", r));

const base = `http://127.0.0.1:${server.address().port}/api`;
const request = (path, options) => fetch(`${base}/${path}`, options);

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
    await check("health отвечает 200", async () =>
        assert.equal((await request("health")).status, 200));

    await check("health возвращает JSON-обёртку", async () =>
        assert.equal((await (await request("health")).json()).data.status, "ok"));

    await check("список задач доступен", async () =>
        assert.ok(Array.isArray((await (await request("tasks")).json()).data)));

    await check("meta.total совпадает с размером списка", async () => {
        const p = await (await request("tasks")).json();
        assert.equal(p.meta.total, p.data.length);
    });

    await check("категории доступны", async () =>
        assert.ok((await (await request("categories")).json()).data.length >= 2));

    await check("задача по id доступна", async () =>
        assert.equal((await (await request("tasks/13")).json()).data.id, 13));

    await check("несуществующая задача даёт 404", async () =>
        assert.equal((await request("tasks/999")).status, 404));

    await check("фильтр completed=true", async () =>
        assert.ok((await (await request("tasks?completed=true")).json()).data.every((t) => t.completed)));

    await check("фильтр completed=false", async () =>
        assert.ok((await (await request("tasks?completed=false")).json()).data.every((t) => !t.completed)));

    await check("фильтр priority применяется", async () =>
        assert.ok((await (await request("tasks?priority=high")).json()).data.every((t) => t.priority === "high")));

    await check("фильтр categoryId применяется", async () =>
        assert.ok((await (await request("tasks?categoryId=2")).json()).data.every((t) => t.categoryId === 2)));

    await check("поиск q применяется без учёта регистра", async () =>
        assert.ok((await (await request("tasks?q=МОДЕЛЬ")).json()).data.some((t) => t.id === 4)));

    await check("фильтры объединяются", async () =>
        assert.ok(
            (await (await request("tasks?completed=true&priority=high")).json()).data.every(
                (t) => t.completed && t.priority === "high"
            )
        ));

    await check("неизвестный фильтр отклоняется", async () =>
        assert.equal((await request("tasks?wrong=1")).status, 400));

    await check("повторяющийся фильтр отклоняется", async () =>
        assert.equal((await request("tasks?q=a&q=b")).status, 400));

    await check("неверный статус фильтра отклоняется", async () =>
        assert.equal((await request("tasks?completed=yes")).status, 400));

    await check("POST создаёт задачу и возвращает 201", async () => {
        const r = await request("tasks", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title: "Проверка создания", priority: "medium", categoryId: 1 }),
        });
        assert.equal(r.status, 201);
        assert.ok((await r.json()).data.id);
    });

    await check("POST возвращает Location", async () => {
        await request("debug/reset", { method: "POST" });
        const r = await request("tasks", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title: "Location test", priority: "low", categoryId: 1 }),
        });
        assert.match(r.headers.get("location"), /^\/api\/tasks\//);
    });

    await check("POST отклоняет id в теле", async () =>
        assert.equal(
            (
                await request("tasks", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ id: 99, title: "bad", priority: "low", categoryId: 1 }),
                })
            ).status,
            400
        ));

    await check("PATCH изменяет поля задачи", async () => {
        const r = await request("tasks/13", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title: "Обновлённая задача" }),
        });
        assert.equal((await r.json()).data.title, "Обновлённая задача");
    });

    await check("PATCH отклоняет completed строкой", async () =>
        assert.equal(
            (
                await request("tasks/13", {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ completed: "true" }),
                })
            ).status,
            400
        ));

    await check("DELETE возвращает пустой 204", async () => {
        const c = await request("tasks", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title: "Удалить меня", priority: "low", categoryId: 1 }),
        });
        const id = (await c.json()).data.id;
        const r = await request(`tasks/${id}`, { method: "DELETE" });
        assert.equal(r.status, 204);
        assert.equal(await r.text(), "");
    });

    await check("debug reset восстанавливает исходный набор", async () => {
        const r = await request("debug/reset", { method: "POST" });
        assert.equal((await r.json()).data.reset, true);
    });
} finally {
    await new Promise((r) => server.close(r));
}

console.log(`Итог API: успешно ${passed}, ошибок: ${process.exitCode ? 1 : 0}.`);