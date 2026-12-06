import test from 'node:test';
import assert from 'node:assert/strict';
import { tasks } from '../src/data.js';
import { selectTasks, findTask } from '../src/task-service.js';
import { parseFilters, parsePositiveId, validateTaskDraft } from '../src/validation.js';

const params = (query) => new URLSearchParams(query);

test('parsePositiveId принимает положительное целое', () => {
  assert.equal(parsePositiveId('34'), 34);
  assert.equal(parsePositiveId('01'), null);
  assert.equal(parsePositiveId('4abc'), null);
});

test('parseFilters преобразует completed=true в boolean', () => {
  assert.deepEqual(parseFilters(params('completed=true')), { completed: true, priority: null, categoryId: null, q: '' });
});

test('parseFilters отвергает повторяющиеся и неизвестные параметры', () => {
  assert.throws(() => parseFilters(params('completed=true&completed=false')), { code: 'INVALID_QUERY' });
  assert.throws(() => parseFilters(params('sort=id')), { code: 'INVALID_QUERY' });
});

test('selectTasks фильтрует завершённые задачи без мутации', () => {
  const before = tasks.map((task) => ({ ...task }));
  const result = selectTasks(tasks, { completed: true, priority: null, categoryId: null, q: '' });
  assert.deepEqual(result.map((task) => task.id), [1, 10, 16, 25, 31]);
  assert.deepEqual(tasks, before);
});

test('findTask использует id, а не индекс массива', () => {
  assert.equal(findTask(tasks, 4).title, 'Подготовить модель задач');
  assert.equal(findTask(tasks, 999), null);
});

test('validateTaskDraft отклоняет отсутствующий title', () => {
  assert.throws(() => validateTaskDraft({}), (error) => error.status === 400 && error.code === 'VALIDATION_ERROR' && Boolean(error.details.title));
});

test('validateTaskDraft отклоняет строку из пробелов и нормализует корректный title', () => {
  assert.throws(() => validateTaskDraft({ title: '   ' }), (error) => error.status === 400 && Boolean(error.details.title));
  assert.deepEqual(validateTaskDraft({ title: '  Проверить API  ' }), { title: 'Проверить API', priority: 'medium', categoryId: 1 });
});
