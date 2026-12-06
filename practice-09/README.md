# Практическая работа №9 — собственный HTTP API

## Установка и запуск

```bash
npm install
npm start
```

API: `http://127.0.0.1:5505/api`. Проверка: `http://127.0.0.1:5505/api/health`.

## Проверки КР3

Получить завершённые задачи:

```powershell
curl.exe -i "http://127.0.0.1:5505/api/tasks?completed=true"
```

Проверить серверную валидацию:

```powershell
curl.exe -i -X POST "http://127.0.0.1:5505/api/tasks" -H "Content-Type: application/json" -d "{"title":"   "}"
```

Ожидается 400 Bad Request и JSON с `error.code = VALIDATION_ERROR` и `error.details.title`.

## Разделение ответственности

- `validation.js` разбирает query-параметры и валидирует тело POST.
- `task-service.js` выполняет фильтрацию и поиск по массиву задач.
- `routes.js` связывает HTTP-маршруты с сервисом, формирует JSON и статусы.
- `app.js` настраивает Express, middleware, маршрутизатор и обработчик ошибок.
- `server.js` выбирает порт и запускает приложение.

POST-валидация добавлена как требование бланка КР3: базовая методичка ПР9 описывает этап чтения, однако КР3 отдельно проверяет отклонение некорректного тела `POST /api/tasks`.
