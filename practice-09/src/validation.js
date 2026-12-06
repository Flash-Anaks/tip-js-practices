import { ApiError } from './errors.js';
const ALLOWED_FILTERS = new Set(['completed', 'priority', 'categoryId', 'q']);
const PRIORITIES = new Set(['low', 'medium', 'high']);

export function parsePositiveId(raw) {
  if (typeof raw !== 'string' || !/^[1-9]\d*$/.test(raw)) return null;
  const value = Number(raw);
  return Number.isSafeInteger(value) ? value : null;
}

export function parseFilters(searchParams) {
  for (const key of searchParams.keys()) {
    if (!ALLOWED_FILTERS.has(key)) {
      throw new ApiError(400, 'INVALID_QUERY', `Неизвестный параметр: ${key}.`);
    }
    if (searchParams.getAll(key).length !== 1) {
      throw new ApiError(400, 'INVALID_QUERY', `Параметр ${key} нельзя повторять.`);
    }
  }

  const filters = { completed: null, priority: null, categoryId: null, q: '' };
  if (searchParams.has('completed')) {
    const raw = searchParams.get('completed');
    if (raw !== 'true' && raw !== 'false') throw new ApiError(400, 'INVALID_QUERY', 'completed должен быть true или false.');
    filters.completed = raw === 'true';
  }
  if (searchParams.has('priority')) {
    const raw = searchParams.get('priority');
    if (!PRIORITIES.has(raw)) throw new ApiError(400, 'INVALID_QUERY', 'Недопустимый priority.');
    filters.priority = raw;
  }
  if (searchParams.has('categoryId')) {
    const raw = searchParams.get('categoryId');
    const id = parsePositiveId(raw);
    if (id === null) throw new ApiError(400, 'INVALID_QUERY', 'Некорректный categoryId.');
    filters.categoryId = id;
  }
  if (searchParams.has('q')) {
    const raw = searchParams.get('q');
    if (typeof raw !== 'string') throw new ApiError(400, 'INVALID_QUERY', 'q должен быть строкой.');
    filters.q = raw.trim();
    if (filters.q.length > 100) throw new ApiError(400, 'INVALID_QUERY', 'Поисковая строка не должна превышать 100 символов.');
  }
  return filters;
}

export function validateTaskDraft(body) {
  const errors = {};
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Тело запроса должно быть JSON-объектом.', { body: 'Некорректное тело запроса.' });
  }
  if (typeof body.title !== 'string' || body.title.trim().length === 0) {
    errors.title = 'Поле title обязательно и должно содержать непустую строку.';
  } else if (body.title.trim().length > 100) {
    errors.title = 'Поле title не должно превышать 100 символов.';
  }
  if (body.priority !== undefined && !PRIORITIES.has(body.priority)) {
    errors.priority = 'priority должен быть low, medium или high.';
  }
  if (body.categoryId !== undefined && parsePositiveId(String(body.categoryId)) === null) {
    errors.categoryId = 'categoryId должен быть положительным целым числом.';
  }
  if (Object.keys(errors).length > 0) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Проверьте поля задачи.', errors);
  }
  return {
    title: body.title.trim(),
    priority: body.priority ?? 'medium',
    categoryId: Number(body.categoryId ?? 1),
  };
}
