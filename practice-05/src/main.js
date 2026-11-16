import { createApiClient } from "./api-client.js";
import { createTaskApi } from "./task-api.js";

const client = createApiClient();
const api = createTaskApi(client);

try {
    const { tasks, categories, meta } = await api.loadInitialData({});
    console.log("Загружены задачи:", tasks.map((task) => task.id));
    console.log("Категории:", categories.map((category) => category.name));
    console.log("Количество:", meta.total);

    try {
        await api.getTaskById(999);
    } catch (error) {
        console.log(
            `Ожидаемая ошибка задачи 999: ${error.kind}; HTTP ${error.status}; ${error.code}`
        );
    }
} catch (error) {
    console.error(`Ошибка клиента (${error.kind ?? "unknown"}): ${error.message}`);
    process.exitCode = 1;
}