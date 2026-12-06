import test from 'node:test';
import assert from 'node:assert/strict';
import { categories, tasks } from '../src/data.js';
import { getTaskStats, selectTasks, toggleTask, validateTaskDraft } from '../src/domain/task-service.js';

test('фильтр завершённых задач возвращает только completed=true', () => {
  const result = selectTasks(tasks, { status: 'completed' });
  assert.ok(result.length > 0);
  assert.ok(result.every((task) => task.completed === true));
});

test('пустая выборка допускает условный пустой экран', () => {
  assert.deepEqual(selectTasks(tasks, { q: 'несуществующая задача' }), []);
});

test('статистика считает весь список', () => {
  assert.deepEqual(getTaskStats(tasks), { total: 12, completed: 5, active: 7 });
});

test('валидация удаляет крайние пробелы', () => {
  const result = validateTaskDraft({ title: '  Новая задача  ', priority: 'high', categoryId: '2' }, categories);
  assert.equal(result.valid, true);
  assert.equal(result.value.title, 'Новая задача');
});

test('переключение статуса не изменяет исходные данные', () => {
  const result = toggleTask(tasks, 4);
  assert.equal(tasks.find((task) => task.id === 4).completed, false);
  assert.equal(result.find((task) => task.id === 4).completed, true);
});
