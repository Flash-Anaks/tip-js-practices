import { createApiClient } from "../src/api-client.js";
import { createTaskApi } from "../src/task-api.js";

// Создаём HTTP-клиент.
const client = createApiClient({
  baseUrl: "http://127.0.0.1:5505/api"
});

// Создаём интерфейс для работы с API задач.
const api = createTaskApi(client);

// Запрашиваем невыполненные задачи
// с высоким приоритетом.
const result = await api.getTasks({
  completed: false,
  priority: "high"
});

// Выводим ID полученных задач.
console.log(
  "ID задач:",
  result.tasks.map(task => task.id)
);

// Выводим количество найденных задач.
console.log(
  "meta.total:",
  result.meta.total
);