import http from 'node:http';
import { URL } from 'node:url';
import { categories, initialTasks } from './data.js';

let tasks = initialTasks.map((task) => ({ ...task }));
let nextId = Math.max(...tasks.map((task) => task.id)) + 1;
const priorities = new Set(['low', 'medium', 'high']);

function send(res, status, body = null) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Accept, Content-Type',
    'Cache-Control': 'no-store',
  });
  res.end(status === 204 ? undefined : JSON.stringify(body));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; if (raw.length > 1_000_000) reject(new Error('Тело запроса слишком большое.')); });
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); }
      catch { reject(new Error('Некорректный JSON.')); }
    });
    req.on('error', reject);
  });
}
function validateDraft(body) {
  const errors = {};
  const title = typeof body?.title === 'string' ? body.title.trim() : '';
  if (!title) errors.title = 'Название обязательно и не может состоять только из пробелов.';
  else if (title.length > 100) errors.title = 'Название не должно превышать 100 символов.';
  if (!priorities.has(body?.priority ?? 'medium')) errors.priority = 'Недопустимый приоритет.';
  const categoryId = Number(body?.categoryId ?? 1);
  if (!Number.isSafeInteger(categoryId) || !categories.some((item) => item.id === categoryId)) errors.categoryId = 'Неизвестная категория.';
  return { errors, value: { title, priority: body?.priority ?? 'medium', categoryId } };
}
function applyFilters(params) {
  const allowed = new Set(['completed', 'priority', 'categoryId', 'q']);
  for (const key of params.keys()) {
    if (!allowed.has(key) || params.getAll(key).length !== 1) return { error: 'Неизвестный или повторяющийся параметр.' };
  }
  const filters = { completed: null, priority: null, categoryId: null, q: (params.get('q') ?? '').trim() };
  if (params.has('completed')) {
    const value = params.get('completed');
    if (value !== 'true' && value !== 'false') return { error: 'completed должен быть true или false.' };
    filters.completed = value === 'true';
  }
  if (params.has('priority')) {
    const value = params.get('priority');
    if (!priorities.has(value)) return { error: 'Недопустимый priority.' };
    filters.priority = value;
  }
  if (params.has('categoryId')) {
    const value = params.get('categoryId');
    if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) return { error: 'Некорректный categoryId.' };
    filters.categoryId = Number(value);
  }
  if (filters.q.length > 100) return { error: 'Поисковая строка слишком длинная.' };
  return { filters };
}
const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return send(res, 204);
  const url = new URL(req.url, 'http://127.0.0.1');
  const path = url.pathname.replace(/^\/api/, '') || '/';
  if (path === '/health' && req.method === 'GET') return send(res, 200, { data: { status: 'ok' } });
  if (path === '/categories' && req.method === 'GET') return send(res, 200, { data: categories, meta: { total: categories.length } });
  if (path === '/debug/reset' && req.method === 'POST') {
    tasks = initialTasks.map((task) => ({ ...task }));
    nextId = Math.max(...tasks.map((task) => task.id)) + 1;
    return send(res, 200, { data: { reset: true, total: tasks.length } });
  }
  if (path === '/tasks' && req.method === 'GET') {
    const parsed = applyFilters(url.searchParams);
    if (parsed.error) return send(res, 400, { error: { code: 'INVALID_QUERY', message: parsed.error } });
    const { filters } = parsed;
    const data = tasks.filter((task) =>
      (filters.completed === null || task.completed === filters.completed)
      && (!filters.priority || task.priority === filters.priority)
      && (!filters.categoryId || task.categoryId === filters.categoryId)
      && (!filters.q || task.title.toLocaleLowerCase('ru-RU').includes(filters.q.toLocaleLowerCase('ru-RU'))));
    return send(res, 200, { data, meta: { total: data.length, filters } });
  }
  if (path === '/tasks' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const checked = validateDraft(body);
      if (Object.keys(checked.errors).length) return send(res, 400, { error: { code: 'VALIDATION_ERROR', message: 'Проверьте поля задачи.', details: checked.errors } });
      const task = { id: nextId++, ...checked.value, completed: false };
      tasks.push(task);
      return send(res, 201, { data: task });
    } catch (error) {
      return send(res, 400, { error: { code: 'INVALID_JSON', message: error.message } });
    }
  }
  if (path === '/tasks' && req.method === 'HEAD') return send(res, 200);
  if (path === '/tasks' && req.method !== 'GET' && req.method !== 'POST' && req.method !== 'OPTIONS') return send(res, 405, { error: { code: 'METHOD_NOT_ALLOWED', message: 'Метод не поддерживается.' } });
  const match = path.match(/^\/tasks\/([^/]+)$/);
  if (match && (req.method === 'GET' || req.method === 'HEAD')) {
    const idRaw = match[1];
    if (!/^[1-9]\d*$/.test(idRaw) || !Number.isSafeInteger(Number(idRaw))) return send(res, 400, { error: { code: 'INVALID_ID', message: 'Некорректный ID задачи.' } });
    const task = tasks.find((item) => item.id === Number(idRaw));
    if (!task) return send(res, 404, { error: { code: 'TASK_NOT_FOUND', message: 'Задача не найдена.', details: { id: Number(idRaw) } } });
    return send(res, 200, { data: task });
  }
  return send(res, 404, { error: { code: 'ROUTE_NOT_FOUND', message: 'Маршрут не найден.' } });
});

const rawPort = process.argv[2] ?? '5505';
const port = Number(rawPort);
if (!/^\d+$/.test(rawPort) || !Number.isInteger(port) || port < 1024 || port > 65535) {
  console.error('Порт должен быть целым числом от 1024 до 65535.');
  process.exit(1);
}
server.listen(port, '127.0.0.1', () => console.log(`Учебный API ПР8: http://127.0.0.1:${port}/api`));
