import assert from "node:assert/strict";
import { ApiError, buildUrl, createApiClient } from "../src/api-client.js";
import { createTaskApi } from "../src/task-api.js";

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

await check("buildUrl соединяет слеши", () =>
    assert.equal(
        buildUrl("https://example.test/api/", "/tasks").startsWith("https://example.test/api/tasks"),
        true
    ));

await check("buildUrl кодирует кириллицу и пробелы", () => {
    const u = new URL(buildUrl("https://example.test/api", "tasks", { q: "моя задача" }));
    assert.equal(u.searchParams.get("q"), "моя задача");
});

await check("buildUrl сохраняет false и ноль", () => {
    const u = new URL(buildUrl("https://example.test/api", "tasks", { completed: false, page: 0 }));
    assert.equal(u.searchParams.get("completed"), "false");
    assert.equal(u.searchParams.get("page"), "0");
});

await check("buildUrl пропускает null undefined и пустую строку", () => {
    const u = new URL(buildUrl("https://example.test/api", "tasks", { a: null, b: undefined, c: "" }));
    assert.equal(u.search, "");
});

await check("buildUrl не изменяет объект query", () => {
    const q = { completed: false };
    buildUrl("https://example.test/api", "tasks", q);
    assert.deepEqual(q, { completed: false });
});

await check("buildUrl отклоняет относительный baseUrl", () =>
    assert.throws(() => buildUrl("/api", "tasks")));

await check("buildUrl отклоняет URL с query", () =>
    assert.throws(() => buildUrl("https://example.test/api?x=1", "tasks")));

await check("buildUrl отклоняет ftp", () =>
    assert.throws(() => buildUrl("ftp://example.test", "tasks")));

await check("client отклоняет отсутствующий fetchFn", () =>
    assert.throws(() => createApiClient({ baseUrl: "http://x", fetchFn: null })));

await check("client использует GET и Accept JSON", async () => {
    let opts;
    const client = createApiClient({
        baseUrl: "http://local/api",
        fetchFn: async (_u, o) => {
            opts = o;
            return new Response('{"data":1}', { headers: { "content-type": "application/json" } });
        },
    });
    await client.requestJson("tasks");
    assert.equal(opts.method, "GET");
    assert.equal(opts.headers.Accept, "application/json");
});

await check("успешный JSON разбирается", async () => {
    const c = createApiClient({
        baseUrl: "http://local/api",
        fetchFn: async () => Response.json({ ok: true }),
    });
    assert.deepEqual(await c.requestJson("x"), { ok: true });
});

await check("204 возвращает null", async () => {
    const c = createApiClient({
        baseUrl: "http://local/api",
        fetchFn: async () => new Response(null, { status: 204 }),
    });
    assert.equal(await c.requestJson("x"), null);
});

await check("ошибка HTTP классифицируется", async () => {
    const c = createApiClient({
        baseUrl: "http://local/api",
        fetchFn: async () => Response.json({ error: { code: "NOPE", message: "no" } }, { status: 404 }),
    });
    await assert.rejects(
        c.requestJson("x"),
        (e) => e instanceof ApiError && e.kind === "http" && e.status === 404 && e.code === "NOPE"
    );
});

await check("не-JSON ответ классифицируется", async () => {
    const c = createApiClient({
        baseUrl: "http://local/api",
        fetchFn: async () => new Response("plain", { headers: { "content-type": "text/plain" } }),
    });
    await assert.rejects(c.requestJson("x"), (e) => e.kind === "invalid-response");
});

await check("повреждённый JSON классифицируется", async () => {
    const c = createApiClient({
        baseUrl: "http://local/api",
        fetchFn: async () => new Response("{bad", { headers: { "content-type": "application/json" } }),
    });
    await assert.rejects(c.requestJson("x"), (e) => e.kind === "invalid-response");
});

await check("сетевой отказ классифицируется", async () => {
    const c = createApiClient({
        baseUrl: "http://local/api",
        fetchFn: async () => {
            throw Error("offline");
        },
    });
    await assert.rejects(c.requestJson("x"), (e) => e.kind === "network");
});

await check("внешняя отмена классифицируется", async () => {
    const c = createApiClient({
        baseUrl: "http://local/api",
        fetchFn: async (_u, { signal }) =>
            new Promise((_r, reject) =>
                signal.addEventListener("abort", () => reject(signal.reason), { once: true })
            ),
    });
    const ac = new AbortController();
    const p = c.requestJson("x", { signal: ac.signal });
    ac.abort();
    await assert.rejects(p, (e) => e.kind === "aborted");
});

await check("тайм-аут классифицируется", async () => {
    const c = createApiClient({
        baseUrl: "http://local/api",
        timeoutMs: 10,
        fetchFn: async (_u, { signal }) =>
            new Promise((_r, reject) => {
                const fail = () => reject(signal.reason);
                if (signal.aborted) fail();
                else signal.addEventListener("abort", fail, { once: true });
                setTimeout(() => {
                    if (signal.aborted) fail();
                }, 30);
            }),
    });
    await assert.rejects(c.requestJson("x"), (e) => e.kind === "timeout");
});

const valid = {
    data: [{ id: 1, title: "T", completed: false, priority: "high", categoryId: 2 }],
    meta: { total: 1 },
};

await check("task API создаётся с requestJson", () =>
    assert.throws(() => createTaskApi({})));

await check("getTasks передаёт фильтр", async () => {
    let query;
    const api = createTaskApi({
        requestJson: async (_p, o) => {
            query = o.query;
            return valid;
        },
    });
    await api.getTasks({ completed: false });
    assert.equal(query.completed, false);
});

await check("getTasks отклоняет неверный фильтр", async () => {
    const api = createTaskApi({ requestJson: async () => valid });
    await assert.rejects(api.getTasks({ completed: "false" }));
});

await check("getTasks проверяет meta.total", async () => {
    const api = createTaskApi({ requestJson: async () => ({ ...valid, meta: { total: 2 } }) });
    await assert.rejects(api.getTasks(), (e) => e.kind === "invalid-response");
});

await check("getTasks проверяет уникальность id", async () => {
    const api = createTaskApi({
        requestJson: async () => ({ data: [valid.data[0], valid.data[0]], meta: { total: 2 } }),
    });
    await assert.rejects(api.getTasks(), (e) => e.kind === "invalid-response");
});

await check("getCategories проверяет форму данных", async () => {
    const api = createTaskApi({
        requestJson: async () => ({ data: [{ id: 1, name: "Учёба" }], meta: { total: 1 } }),
    });
    assert.equal((await api.getCategories()).length, 1);
});

await check("loadInitialData начинает обе загрузки", async () => {
    let calls = 0;
    const api = createTaskApi({
        requestJson: async (path) => {
            calls++;
            return path === "tasks"
                ? valid
                : { data: [{ id: 2, name: "Категория" }], meta: { total: 1 } };
        },
    });
    await api.loadInitialData();
    assert.equal(calls, 2);
});

console.log(`Итог клиента: успешно ${passed}, ошибок: ${process.exitCode ? 1 : 0}.`);