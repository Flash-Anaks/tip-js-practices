import assert from "node:assert/strict";
import { ApiError, buildUrl, createApiClient } from "../src/api-client.js";
import { createTaskApi } from "../src/task-api.js";
import { validateTaskDraft } from "../src/form-validation.js";
import { createAppController } from "../src/app-controller.js";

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

await check("URL строится без двойных слешей", () =>
    assert.equal(new URL(buildUrl("https://x.test/api/", "/tasks")).pathname, "/api/tasks"));

await check("URL кодирует кириллицу", () =>
    assert.equal(new URL(buildUrl("https://x.test/api", "tasks", { q: "тест" })).searchParams.get("q"), "тест"));

await check("URL сохраняет false", () =>
    assert.equal(new URL(buildUrl("https://x.test/api", "tasks", { completed: false })).searchParams.get("completed"), "false"));

await check("URL пропускает null", () =>
    assert.equal(new URL(buildUrl("https://x.test/api", "tasks", { x: null })).search, ""));

await check("URL отклоняет относительную базу", () =>
    assert.throws(() => buildUrl("/api", "tasks")));

await check("URL отклоняет hash базы", () =>
    assert.throws(() => buildUrl("https://x.test/api#x", "tasks")));

await check("клиент отклоняет неизвестный метод", async () => {
    const c = createApiClient({ baseUrl: "http://x/api", fetchFn: async () => Response.json({}) });
    await assert.rejects(c.requestJson("x", { method: "PUT" }));
});

await check("GET с телом запрещён до fetch", async () => {
    let calls = 0;
    const c = createApiClient({
        baseUrl: "http://x/api",
        fetchFn: async () => {
            calls++;
            return Response.json({});
        },
    });
    await assert.rejects(c.requestJson("x", { body: { a: 1 } }));
    assert.equal(calls, 0);
});

await check("тело сериализуется в JSON", async () => {
    let options;
    const c = createApiClient({
        baseUrl: "http://x/api",
        fetchFn: async (_u, o) => {
            options = o;
            return Response.json({ ok: true });
        },
    });
    await c.requestJson("x", { method: "POST", body: { x: 1 } });
    assert.equal(options.body, '{"x":1}');
    assert.equal(options.headers["Content-Type"], "application/json");
});

await check("успешный 204 возвращает null", async () => {
    const c = createApiClient({
        baseUrl: "http://x/api",
        fetchFn: async () => new Response(null, { status: 204 }),
    });
    assert.equal(await c.requestJson("x", { method: "DELETE" }), null);
});

await check("ошибка HTTP сохраняет статус", async () => {
    const c = createApiClient({
        baseUrl: "http://x/api",
        fetchFn: async () => Response.json({ error: { code: "BAD", message: "bad" } }, { status: 400 }),
    });
    await assert.rejects(
        c.requestJson("x"),
        (e) => e.kind === "http" && e.status === 400 && e.code === "BAD"
    );
});

await check("сетевой отказ имеет kind network", async () => {
    const c = createApiClient({
        baseUrl: "http://x/api",
        fetchFn: async () => {
            throw Error("offline");
        },
    });
    await assert.rejects(c.requestJson("x"), (e) => e.kind === "network");
});

await check("внешний abort имеет kind aborted", async () => {
    const c = createApiClient({
        baseUrl: "http://x/api",
        fetchFn: async (_u, { signal }) =>
            new Promise((_r, j) => signal.addEventListener("abort", () => j(signal.reason), { once: true })),
    });
    const a = new AbortController();
    const p = c.requestJson("x", { signal: a.signal });
    a.abort();
    await assert.rejects(p, (e) => e.kind === "aborted");
});

await check("неверный Content-Type даёт invalid-response", async () => {
    const c = createApiClient({
        baseUrl: "http://x/api",
        fetchFn: async () => new Response("txt"),
    });
    await assert.rejects(c.requestJson("x"), (e) => e.kind === "invalid-response");
});

await check("предметный API требует HTTP-клиент", () =>
    assert.throws(() => createTaskApi({})));

const sample = {
    data: [{ id: 1, title: "Task", completed: false, priority: "high", categoryId: 2 }],
    meta: { total: 1 },
};

await check("getTasks возвращает задачи и meta", async () => {
    const a = createTaskApi({ requestJson: async () => sample });
    assert.deepEqual(await a.getTasks(), { tasks: sample.data, meta: sample.meta });
});

await check("getTasks передаёт completed false", async () => {
    let q;
    const a = createTaskApi({
        requestJson: async (_p, o) => {
            q = o.query;
            return sample;
        },
    });
    await a.getTasks({ completed: false });
    assert.equal(q.completed, false);
});

await check("getTasks проверяет тип completed", async () => {
    const a = createTaskApi({ requestJson: async () => sample });
    await assert.rejects(a.getTasks({ completed: "false" }));
});

await check("getTasks проверяет схему задачи", async () => {
    const a = createTaskApi({ requestJson: async () => ({ data: [{ id: 1 }], meta: { total: 1 } }) });
    await assert.rejects(a.getTasks(), (e) => e.kind === "invalid-response");
});

await check("getTaskById проверяет id", async () => {
    const a = createTaskApi({ requestJson: async () => ({ data: sample.data[0] }) });
    await assert.rejects(a.getTaskById(0));
});

await check("getCategories проверяет схему", async () => {
    const a = createTaskApi({
        requestJson: async () => ({ data: [{ id: 1, name: "Учёба" }], meta: { total: 1 } }),
    });
    assert.equal((await a.getCategories()).length, 1);
});

await check("loadInitialData загружает два ресурса", async () => {
    let n = 0;
    const a = createTaskApi({
        requestJson: async (p) => {
            n++;
            return p === "tasks" ? sample : { data: [{ id: 2, name: "X" }], meta: { total: 1 } };
        },
    });
    const r = await a.loadInitialData();
    assert.equal(n, 2);
    assert.equal(r.categories.length, 1);
});

const cats = [{ id: 1, name: "Учёба" }, { id: 2, name: "Проект" }];

await check("валидация нормализует название", () =>
    assert.equal(validateTaskDraft({ title: " x ", priority: "low", categoryId: "2" }, cats).value.title, "x"));

await check("валидация принимает допустимый приоритет", () =>
    assert.equal(validateTaskDraft({ title: "x", priority: "high", categoryId: 2 }, cats).valid, true));

await check("валидация отклоняет пробелы", () =>
    assert.equal(validateTaskDraft({ title: "  ", priority: "low", categoryId: 1 }, cats).valid, false));

await check("валидация отклоняет название длиннее 100", () =>
    assert.ok(validateTaskDraft({ title: "x".repeat(101), priority: "low", categoryId: 1 }, cats).errors.title));

await check("валидация отклоняет приоритет", () =>
    assert.ok(validateTaskDraft({ title: "x", priority: "urgent", categoryId: 1 }, cats).errors.priority));

await check("валидация отклоняет неизвестную категорию", () =>
    assert.ok(validateTaskDraft({ title: "x", priority: "low", categoryId: 99 }, cats).errors.categoryId));

const viewLog = [];
const view = {
    setState: (...a) => viewLog.push(["state", ...a]),
    renderTasks: (...a) => viewLog.push(["render", ...a]),
    setCategories: (v) => viewLog.push(["categories", v]),
    setFormMode: (v) => viewLog.push(["form", v]),
    showFormErrors: (v) => viewLog.push(["errors", v]),
    notify: (...a) => viewLog.push(["notify", ...a]),
    setMutationPending: (v) => viewLog.push(["pending", v]),
    setFilters: (v) => viewLog.push(["filters", v]),
};

const catsOriginal = cats;

function fakeApi() {
    let rows = [{ id: 7, title: "Задача", completed: false, priority: "low", categoryId: 1 }];
    let cats = [...catsOriginal];
    return {
        async loadInitialData() {
            return { tasks: rows.map((x) => ({ ...x })), categories: cats };
        },
        async getTasks() {
            return { tasks: rows.map((x) => ({ ...x })), meta: { total: rows.length } };
        },
        async createTask(v) {
            const t = { id: 8, ...v, completed: false };
            rows.push(t);
            return t;
        },
        async updateTask(id, v) {
            rows = rows.map((x) => (x.id === id ? { ...x, ...v } : x));
            return rows.find((x) => x.id === id);
        },
        async setTaskCompleted(id, v) {
            rows = rows.map((x) => (x.id === id ? { ...x, completed: v } : x));
            return rows.find((x) => x.id === id);
        },
        async deleteTask(id) {
            rows = rows.filter((x) => x.id !== id);
            return null;
        },
        async resetDemoData() {
            rows = [{ id: 7, title: "Задача", completed: false, priority: "low", categoryId: 1 }];
            return { reset: true, total: 1 };
        },
    };
}

await check("контроллер требует api и view", () =>
    assert.throws(() => createAppController({})));

const fake = fakeApi();
const controller = createAppController({ api: fake, view });

await check("start загружает начальные данные", async () => {
    assert.equal(await controller.start(), true);
    assert.equal(controller.getState().tasks.length, 1);
});

await check("start передаёт фильтры в состояние", async () => {
    await controller.applyFilters({ completed: true });
    assert.equal(controller.getState().filters.completed, true);
});

await check("beginEdit устанавливает editingId", () => {
    controller.beginEdit(7);
    assert.equal(controller.getState().editingId, 7);
});

await check("cancelEdit сбрасывает editingId", () => {
    controller.cancelEdit();
    assert.equal(controller.getState().editingId, null);
});

await check("submit отклоняет невалидную форму", async () =>
    assert.equal(await controller.submit({ title: "", priority: "low", categoryId: 1 }), false));

await check("submit создаёт задачу", async () => {
    await controller.submit({ title: "Новая", priority: "medium", categoryId: 1 });
    assert.ok(controller.getState().tasks.some((x) => x.id === 8));
});

await check("toggleTask обновляет список через API", async () => {
    await controller.toggleTask(7);
    assert.equal(controller.getState().tasks.find((x) => x.id === 7).completed, true);
});

await check("deleteTask удаляет задачу", async () => {
    await controller.deleteTask(8);
    assert.equal(controller.getState().tasks.some((x) => x.id === 8), false);
});

await check("resetData повторно загружает начальные данные", async () => {
    await controller.resetData();
    assert.equal(controller.getState().tasks.length, 1);
});

await check("destroy доступен для отмены загрузки", () => {
    controller.destroy();
    assert.equal(typeof controller.destroy, "function");
});

console.log(`Итог модулей: успешно ${passed}, ошибок: ${process.exitCode ? 1 : 0}.`);