import { Router } from 'express';
import { ApiError } from './errors.js';
import { findTask, selectTasks } from './task-service.js';
import { parseFilters, parsePositiveId, validateTaskDraft } from './validation.js';

export function createRouter(store) {
  const router = Router();

  router.get('/health', (req, res) => res.status(200).json({ data: { status: 'ok' } }));
  router.get('/categories', (req, res) => {
    const data = store.listCategories();
    return res.status(200).json({ data, meta: { total: data.length } });
  });

  router.get('/tasks', (req, res) => {
    const url = new URL(req.originalUrl, 'http://localhost');
    const filters = parseFilters(url.searchParams);
    const data = selectTasks(store.listTasks({ completed: null, priority: null, categoryId: null, q: '' }), filters);
    return res.status(200).json({ data, meta: { total: data.length, filters } });
  });

  // Дополнительная проверка POST необходима для задания 4 в бланке КР3.
  router.post('/tasks', (req, res) => {
    const draft = validateTaskDraft(req.body);
    const data = store.createTask(draft);
    return res.status(201).json({ data });
  });

  router.get('/tasks/:id', (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (id === null) throw new ApiError(400, 'INVALID_ID', 'Некорректный идентификатор задачи.');
    const data = findTask(store.listTasks({ completed: null, priority: null, categoryId: null, q: '' }), id);
    if (!data) throw new ApiError(404, 'TASK_NOT_FOUND', 'Задача не найдена.', { id });
    return res.status(200).json({ data });
  });

  router.all('/health', (req, res, next) => {
    res.set('Allow', 'GET, HEAD, OPTIONS');
    next(new ApiError(405, 'METHOD_NOT_ALLOWED', 'Для этого маршрута разрешён только GET.'));
  });
  router.all('/categories', (req, res, next) => {
    res.set('Allow', 'GET, HEAD, OPTIONS');
    next(new ApiError(405, 'METHOD_NOT_ALLOWED', 'Для этого маршрута разрешён только GET.'));
  });
  router.all('/tasks', (req, res, next) => {
    res.set('Allow', 'GET, HEAD, POST, OPTIONS');
    next(new ApiError(405, 'METHOD_NOT_ALLOWED', 'Метод не поддерживается.'));
  });
  router.all('/tasks/:id', (req, res, next) => {
    res.set('Allow', 'GET, HEAD, OPTIONS');
    next(new ApiError(405, 'METHOD_NOT_ALLOWED', 'Для этого маршрута разрешён только GET.'));
  });
  return router;
}
