import http from "node:http";
import { pathToFileURL } from "node:url";
import { initialTasks, categories } from "./data.js";

const clone = (value) => JSON.parse(JSON.stringify(value));

function sendJson(res, status, payload, headers = {}) {
    res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        ...headers,
    });
    res.end(JSON.stringify(payload));
}

function sendError(res, status, code, message, details = {}) {
    sendJson(res, status, { error: { code, message, details } });
}

export function createApiServer() {
    const tasks = clone(initialTasks);

    const server = http.createServer(async (req, res) => {
        res.setHeader("Access-Control-Allow-Origin", "*");
        res.setHeader("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
        res.setHeader("Access-Control-Allow-Headers", "Content-Type, Accept");

        if (req.method === "OPTIONS") {
            res.writeHead(204);
            res.end();
            return;
        }

        const url = new URL(req.url, "http://127.0.0.1");

        if (!url.pathname.startsWith("/api")) {
            sendError(res, 404, "NOT_FOUND", "Маршрут не найден.");
            return;
        }

        if (req.method !== "GET" && req.method !== "HEAD") {
            res.setHeader("Allow", "GET, HEAD, OPTIONS");
            sendError(res, 405, "METHOD_NOT_ALLOWED", "Метод не поддерживается.");
            return;
        }

        const pathname = url.pathname.replace(/\/$/, "") || "/";

        if (pathname === "/api/health") {
            sendJson(res, 200, { data: { status: "ok" } });
            return;
        }

        if (pathname === "/api/categories") {
            sendJson(res, 200, { data: clone(categories), meta: { total: categories.length } });
            return;
        }

        if (pathname === "/api/tasks") {
            const allowed = new Set(["completed", "priority", "categoryId", "q"]);

            for (const key of url.searchParams.keys()) {
                if (!allowed.has(key) || url.searchParams.getAll(key).length !== 1) {
                    sendError(res, 400, "INVALID_FILTER", `Недопустимый фильтр: ${key}.`, { key });
                    return;
                }
            }

            const completed = url.searchParams.get("completed");
            const priority = url.searchParams.get("priority");
            const categoryId = url.searchParams.get("categoryId");
            const q = url.searchParams.get("q") ?? "";

            if (completed !== null && !["true", "false"].includes(completed)) {
                sendError(res, 400, "INVALID_FILTER", "completed должен быть true или false.");
                return;
            }

            if (priority !== null && !["low", "medium", "high"].includes(priority)) {
                sendError(res, 400, "INVALID_FILTER", "Недопустимый приоритет.");
                return;
            }

            if (
                categoryId !== null &&
                (!/^\d+$/.test(categoryId) || !categories.some((c) => c.id === Number(categoryId)))
            ) {
                sendError(res, 400, "INVALID_FILTER", "Неизвестная категория.");
                return;
            }

            const filtered = tasks.filter(
                (task) =>
                    (completed === null || task.completed === (completed === "true")) &&
                    (priority === null || task.priority === priority) &&
                    (categoryId === null || task.categoryId === Number(categoryId)) &&
                    task.title.toLocaleLowerCase("ru").includes(q.toLocaleLowerCase("ru"))
            );

            sendJson(res, 200, {
                data: clone(filtered),
                meta: {
                    total: filtered.length,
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

        const match = pathname.match(/^\/api\/tasks\/(\d+)$/);
        if (match) {
            const id = Number(match[1]);
            const task = tasks.find((item) => item.id === id);

            if (!task) {
                sendError(res, 404, "TASK_NOT_FOUND", `Задача с id ${id} не найдена.`, { id });
                return;
            }

            sendJson(res, 200, { data: clone(task) });
            return;
        }

        if (pathname === "/api/debug/error") {
            sendError(res, 503, "SERVICE_UNAVAILABLE", "Учебная ошибка сервиса.");
            return;
        }

        if (pathname === "/api/debug/invalid-json") {
            res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
            res.end("{broken-json");
            return;
        }

        if (pathname === "/api/debug/text") {
            res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
            res.end("Это не JSON");
            return;
        }

        if (pathname === "/api/debug/delay") {
            const ms = Math.min(5000, Math.max(0, Number(url.searchParams.get("ms") ?? 100)));
            await new Promise((resolve) => setTimeout(resolve, ms));
            sendJson(res, 200, { data: { delayed: ms } });
            return;
        }

        sendError(res, 404, "NOT_FOUND", "Маршрут не найден.");
    });

    return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const port = Number(process.argv[2] ?? 5505);

    if (!Number.isInteger(port) || port < 1024 || port > 65535) {
        throw new Error("Некорректный порт.");
    }

    const server = createApiServer();
    server.listen(port, "127.0.0.1", () => {
        console.log(`Учебный API ПР5: http://127.0.0.1:${port}/api`);
    });

    process.on("SIGINT", () => server.close(() => process.exit(0)));
}