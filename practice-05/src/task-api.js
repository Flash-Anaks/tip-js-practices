import { ApiError } from "./api-client.js";

const priorities = new Set(["low", "medium", "high"]);

function validId(id) {
    return Number.isSafeInteger(id) && id > 0;
}

function invalid(url, message) {
    return new ApiError(message, { kind: "invalid-response", url });
}

function validTask(task) {
    return (
        task &&
        typeof task === "object" &&
        validId(task.id) &&
        typeof task.title === "string" &&
        task.title.trim().length > 0 &&
        task.title.length <= 100 &&
        typeof task.completed === "boolean" &&
        priorities.has(task.priority) &&
        validId(task.categoryId)
    );
}

function validCategory(category) {
    return (
        category &&
        typeof category === "object" &&
        validId(category.id) &&
        typeof category.name === "string" &&
        category.name.trim().length > 0
    );
}

function validateCollection(data, meta, url, validateItem) {
    if (!Array.isArray(data) || !meta || meta.total !== data.length || !data.every(validateItem)) {
        throw invalid(url, "Структура ответа API не соответствует контракту.");
    }

    const ids = data.map((item) => item.id);
    if (new Set(ids).size !== ids.length) {
        throw invalid(url, "Ответ содержит повторяющиеся идентификаторы.");
    }
}

export function createTaskApi(client) {
    if (!client || typeof client.requestJson !== "function") {
        throw new TypeError("Ожидается HTTP-клиент с requestJson.");
    }

    async function getTasks(filters = {}, options = {}) {
        if (!filters || typeof filters !== "object" || Array.isArray(filters)) {
            throw new TypeError("filters должен быть объектом.");
        }

        const query = {};

        if (filters.completed !== undefined) {
            if (typeof filters.completed !== "boolean") {
                throw new TypeError("completed должен быть boolean.");
            }
            query.completed = filters.completed;
        }

        if (filters.priority !== undefined) {
            if (!priorities.has(filters.priority)) {
                throw new TypeError("Недопустимый priority.");
            }
            query.priority = filters.priority;
        }

        if (filters.categoryId !== undefined) {
            if (!validId(Number(filters.categoryId))) {
                throw new TypeError("Некорректный categoryId.");
            }
            query.categoryId = Number(filters.categoryId);
        }

        if (filters.q !== undefined && filters.q !== "") {
            if (typeof filters.q !== "string") {
                throw new TypeError("q должен быть строкой.");
            }
            query.q = filters.q;
        }

        const payload = await client.requestJson("tasks", { query, signal: options.signal });
        validateCollection(payload?.data, payload?.meta, "tasks", validTask);
        return { tasks: payload.data, meta: payload.meta };
    }

    async function getTaskById(id, options = {}) {
        if (!validId(id)) {
            throw new TypeError("id должен быть положительным целым числом.");
        }
        const payload = await client.requestJson(`tasks/${id}`, { signal: options.signal });
        if (!validTask(payload?.data) || payload.data.id !== id) {
            throw invalid(`tasks/${id}`, "Ответ не содержит корректную задачу.");
        }
        return payload.data;
    }

    async function getCategories(options = {}) {
        const payload = await client.requestJson("categories", { signal: options.signal });
        validateCollection(payload?.data, payload?.meta, "categories", validCategory);
        return payload.data;
    }

    async function loadInitialData(filters = {}, options = {}) {
        const [taskResult, categories] = await Promise.all([
            getTasks(filters, options),
            getCategories(options),
        ]);
        return { ...taskResult, categories };
    }

    return { getTasks, getTaskById, getCategories, loadInitialData };
}