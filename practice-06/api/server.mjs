import http from "node:http";
import { pathToFileURL } from "node:url";
import { initialTasks, categories } from "./data.js";

const clone = (v) => JSON.parse(JSON.stringify(v));
const priorities = new Set(["low", "medium", "high"]);

function json(res, status, data, headers = {}) {
    res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        ...headers,
    });
    res.end(JSON.stringify(data));
}

function error(res, status, code, message, details = {}) {
    json(res, status, { error: { code, message, details } });
}

async function readBody(req) {
    let raw = "";
    for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 16_384) {
            throw Object.assign(new Error("Тело запроса слишком большое."), {
                code: "PAYLOAD_TOO_LARGE",
            });
        }
    }
    if (!raw) return {};
    try {
        return JSON.parse(raw);
    } catch {
        throw Object.assign(new Error("Тело запроса должно быть корректным JSON."), {
            code: "INVALID_JSON",
        });
    }
}

function validateTaskDraft(body, isPatch = false) {
    const details = {};

    if (!body || typeof body !== "object" || Array.isArray(body)) {
        return { _form: "Ожидается JSON-объект." };
    }

    const allowed = isPatch
        ? new Set(["title", "priority", "categoryId", "completed"])
        : new Set(["title", "priority", "categoryId"]);

    for (const key of Object.keys(body)) {
        if (!allowed.has(key)) details[key] = "Поле не разрешено.";
    }

    if (!isPatch || "title" in body) {
        if (
            typeof body.title !== "string" ||
            body.title.trim().length < 1 ||
            body.title.trim().length > 100
        ) {
            details.title = "Название должно содержать от 1 до 100 символов.";
        }
    }

    if (!isPatch || "priority" in body) {
        if (!priorities.has(body.priority)) {
            details.priority = "Недопустимый приоритет.";
        }
    }

    if (!isPatch || "categoryId" in body) {
        if (
            !Number.isSafeInteger(body.categoryId) ||
            !categories.some((c) => c.id === body.categoryId)
        ) {
            details.categoryId = "Выберите существующую категорию.";
        }
    }

    if (isPatch && "completed" in body && typeof body.completed !== "boolean") {
        details.completed = "completed должен быть boolean.";
    }

    if (isPatch && Object.keys(body).length === 0) {
        details._form = "Нужно передать хотя бы одно поле.";
    }

    return details;
}

export function createApiServer() {
    const tasks = clone(initialTasks);
    let nextId = Math.max(...tasks.map((t) => t.id)) + 1;

    const server = http.createServer(async (req, res) => {
        res.setHeader("Access-Control-Allow-Origin", "*");
        res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
        res.setHeader("Access-Control-Allow-Headers", "Content-Type, Accept");
        res.setHeader("Access-Control-Expose-Headers", "Location");

        if (req.method === "OPTIONS") {
            res.writeHead(204);
            res.end();
            return;
        }

        const url = new URL(req.url, "http://127.0.0.1");
        const pathname = url.pathname.replace(/\/$/, "") || "/";

        if (!pathname.startsWith("/api")) {
            error(res, 404, "NOT_FOUND", "Маршрут не найден.");
            return;
        }

        if (pathname === "/api/health" && req.method === "GET") {
            json(res, 200, { data: { status: "ok" } });
            return;
        }

        if (pathname === "/api/categories" && req.method === "GET") {
            json(res, 200, { data: clone(categories), meta: { total: categories.length } });
            return;
        }

        if (pathname === "/api/tasks" && req.method === "GET") {
            const allowed = new Set(["completed", "priority", "categoryId", "q"]);

            for (const key of url.searchParams.keys()) {
                if (!allowed.has(key) || url.searchParams.getAll(key).length !== 1) {
                    error(res, 400, "INVALID_FILTER", `Недопустимый или повторяющийся фильтр: ${key}.`, { key });
                    return;
                }
            }

            const completed = url.searchParams.get("completed");
            const priority = url.searchParams.get("priority");
            const categoryId = url.searchParams.get("categoryId");
            const q = url.searchParams.get("q") ?? "";

            if (completed !== null && !["true", "false"].includes(completed)) {
                error(res, 400, "INVALID_FILTER", "completed должен быть true или false.");
                return;
            }

            if (priority !== null && !priorities.has(priority)) {
                error(res, 400, "INVALID_FILTER", "Недопустимый приоритет.");
                return;
            }

            if (
                categoryId !== null &&
                (!/^\d+$/.test(categoryId) || !categories.some((c) => c.id === Number(categoryId)))
            ) {
                error(res, 400, "INVALID_FILTER", "Неизвестная категория.");
                return;
            }

            const result = tasks.filter(
                (t) =>
                    (completed === null || t.completed === (completed === "true")) &&
                    (priority === null || t.priority === priority) &&
                    (categoryId === null || t.categoryId === Number(categoryId)) &&
                    t.title.toLocaleLowerCase("ru").includes(q.toLocaleLowerCase("ru"))
            );

            json(res, 200, {
                data: clone(result),
                meta: {
                    total: result.length,
                    filters: {
                        completed: completed === null ? null : completed === "true",
                        priority,
                        categoryId: categoryId === null ? null : Number(categoryId),
                        q,
                    },
                },
            });
            return;
        }

        if (pathname === "/api/tasks" && req.method === "POST") {
            let body;
            try {
                body = await readBody(req);
            } catch (e) {
                error(res, e.code === "PAYLOAD_TOO_LARGE" ? 413 : 400, e.code ?? "INVALID_JSON", e.message);
                return;
            }

            const details = validateTaskDraft(body);
            if (Object.keys(details).length) {
                error(res, 400, "VALIDATION_ERROR", "Данные задачи не прошли проверку.", details);
                return;
            }

            const task = {
                id: nextId++,
                title: body.title.trim(),
                completed: false,
                priority: body.priority,
                categoryId: body.categoryId,
            };
            tasks.push(task);
            json(res, 201, { data: clone(task) }, { Location: `/api/tasks/${task.id}` });
            return;
        }

        if (pathname === "/api/debug/reset" && req.method === "POST") {
            tasks.splice(0, tasks.length, ...clone(initialTasks));
            nextId = Math.max(...tasks.map((t) => t.id)) + 1;
            json(res, 200, { data: { reset: true, total: tasks.length } });
            return;
        }

        const match = pathname.match(/^\/api\/tasks\/(\d+)$/);
        if (match) {
            const id = Number(match[1]);
            const index = tasks.findIndex((t) => t.id === id);

            if (index < 0) {
                error(res, 404, "TASK_NOT_FOUND", `Задача с id ${id} не найдена.`, { id });
                return;
            }

            if (req.method === "GET") {
                json(res, 200, { data: clone(tasks[index]) });
                return;
            }

            if (req.method === "PATCH") {
                let body;
                try {
                    body = await readBody(req);
                } catch (e) {
                    error(res, e.code === "PAYLOAD_TOO_LARGE" ? 413 : 400, e.code ?? "INVALID_JSON", e.message);
                    return;
                }

                const details = validateTaskDraft(body, true);
                if (Object.keys(details).length) {
                    error(res, 400, "VALIDATION_ERROR", "Данные задачи не прошли проверку.", details);
                    return;
                }

                const next = { ...tasks[index], ...body };
                if (typeof next.title === "string") next.title = next.title.trim();
                tasks[index] = next;
                json(res, 200, { data: clone(next) });
                return;
            }

            if (req.method === "DELETE") {
                tasks.splice(index, 1);
                res.writeHead(204, { "Cache-Control": "no-store" });
                res.end();
                return;
            }
        }

        if (pathname.startsWith("/api/")) {
            error(res, 404, "NOT_FOUND", "Маршрут не найден.");
            return;
        }

        res.setHeader("Allow", "GET, POST, PATCH, DELETE, OPTIONS");
        error(res, 405, "METHOD_NOT_ALLOWED", "Метод не поддерживается.");
    });

    return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const port = Number(process.argv[2] ?? 5505);
    const server = createApiServer();
    server.listen(port, "127.0.0.1", () => {
        console.log(`Учебный API ПР6: http://127.0.0.1:${port}/api`);
    });
    process.on("SIGINT", () => server.close(() => process.exit(0)));
}