import { ApiError } from "./api-client.js";

const priorities = new Set(["low", "medium", "high"]);
const validId = (id) => Number.isSafeInteger(id) && id > 0;

function invalid(path, message) {
    return new ApiError(message, { kind: "invalid-response", url: path });
}

function isTask(t) {
    return (
        t &&
        validId(t.id) &&
        typeof t.title === "string" &&
        t.title.trim().length > 0 &&
        t.title.length <= 100 &&
        typeof t.completed === "boolean" &&
        priorities.has(t.priority) &&
        validId(t.categoryId)
    );
}

function checkTaskPayload(payload, path) {
    if (!isTask(payload?.data)) {
        throw invalid(path, "Ответ API не содержит корректную задачу.");
    }
    return payload.data;
}

export function createTaskApi(client) {
    if (!client || typeof client.requestJson !== "function") {
        throw new TypeError("Нужен HTTP-клиент.");
    }

    async function getTasks(filters = {}, options = {}) {
        const query = {};

        if (filters.completed !== undefined) {
            if (typeof filters.completed !== "boolean") {
                throw new TypeError("completed должен быть boolean.");
            }
            query.completed = filters.completed;
        }

        if (filters.priority !== undefined) {
            if (!priorities.has(filters.priority)) {
                throw new TypeError("Некорректный priority.");
            }
            query.priority = filters.priority;
        }

        if (filters.categoryId !== undefined) {
            const categoryId = Number(filters.categoryId);
            if (!validId(categoryId)) {
                throw new TypeError("Некорректный categoryId.");
            }
            query.categoryId = categoryId;
        }

        if (filters.q !== undefined && filters.q !== "") {
            if (typeof filters.q !== "string") {
                throw new TypeError("q должен быть строкой.");
            }
            query.q = filters.q;
        }

        const p = await client.requestJson("tasks", { query, signal: options.signal });

        if (
            !Array.isArray(p?.data) ||
            p.meta?.total !== p.data.length ||
            !p.data.every(isTask) ||
            new Set(p.data.map((x) => x.id)).size !== p.data.length
        ) {
            throw invalid("tasks", "Ответ списка задач имеет неверную схему.");
        }

        return { tasks: p.data, meta: p.meta };
    }

    async function getTaskById(id, options = {}) {
        if (!validId(id)) {
            throw new TypeError("Некорректный id.");
        }
        return checkTaskPayload(
            await client.requestJson(`tasks/${id}`, { signal: options.signal }),
            `tasks/${id}`
        );
    }

    async function getCategories(options = {}) {
        const p = await client.requestJson("categories", { signal: options.signal });

        if (
            !Array.isArray(p?.data) ||
            p.meta?.total !== p.data.length ||
            !p.data.every((c) => validId(c.id) && typeof c.name === "string") ||
            new Set(p.data.map((c) => c.id)).size !== p.data.length
        ) {
            throw invalid("categories", "Ответ категорий имеет неверную схему.");
        }

        return p.data;
    }

    async function loadInitialData(filters = {}, options = {}) {
        const [result, categories] = await Promise.all([
            getTasks(filters, options),
            getCategories(options),
        ]);
        return { ...result, categories };
    }

    async function createTask(draft, options = {}) {
        const p = await client.requestJson("tasks", {
            method: "POST",
            body: draft,
            signal: options.signal,
        });
        return checkTaskPayload(p, "tasks");
    }

    async function updateTask(id, changes, options = {}) {
        if (!validId(id)) {
            throw new TypeError("Некорректный id.");
        }
        return checkTaskPayload(
            await client.requestJson(`tasks/${id}`, {
                method: "PATCH",
                body: changes,
                signal: options.signal,
            }),
            `tasks/${id}`
        );
    }

    async function setTaskCompleted(id, completed, options = {}) {
        if (typeof completed !== "boolean") {
            throw new TypeError("completed должен быть boolean.");
        }
        return updateTask(id, { completed }, options);
    }

    async function deleteTask(id, options = {}) {
        if (!validId(id)) {
            throw new TypeError("Некорректный id.");
        }
        const result = await client.requestJson(`tasks/${id}`, {
            method: "DELETE",
            signal: options.signal,
        });
        if (result !== null) {
            throw invalid(`tasks/${id}`, "DELETE должен возвращать 204 без тела.");
        }
        return null;
    }

    async function resetDemoData(options = {}) {
        const p = await client.requestJson("debug/reset", {
            method: "POST",
            signal: options.signal,
        });
        if (!p?.data || p.data.reset !== true || !Number.isSafeInteger(p.data.total)) {
            throw invalid("debug/reset", "Ответ сброса имеет неверную схему.");
        }
        return p.data;
    }

    return {
        getTasks,
        getTaskById,
        getCategories,
        loadInitialData,
        createTask,
        updateTask,
        setTaskCompleted,
        deleteTask,
        resetDemoData,
    };
}