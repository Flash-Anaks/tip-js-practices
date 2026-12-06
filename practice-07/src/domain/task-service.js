const PRIORITIES = new Set(['low', 'medium', 'high']);
const isPositiveId = (value) => Number.isSafeInteger(value) && value > 0;

export function validateTaskDraft(draft, categoryList) {
  const errors = {};
  const title = typeof draft?.title === 'string' ? draft.title.trim() : '';
  const priority = draft?.priority;
  const categoryId = Number(draft?.categoryId);

  if (!title) errors.title = 'Введите название задачи.';
  else if (title.length > 100) errors.title = 'Название не должно превышать 100 символов.';
  if (!PRIORITIES.has(priority)) errors.priority = 'Выберите корректный приоритет.';
  if (!isPositiveId(categoryId) || !categoryList.some((item) => item.id === categoryId)) {
    errors.categoryId = 'Выберите существующую категорию.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    value: Object.keys(errors).length === 0 ? { title, priority, categoryId } : null,
    errors,
  };
}

export function selectTasks(taskList, filters = {}) {
  const query = (filters.q ?? '').trim().toLocaleLowerCase('ru-RU');
  return taskList.filter((task) => {
    if (filters.status === 'active' && task.completed) return false;
    if (filters.status === 'completed' && !task.completed) return false;
    if (filters.priority && task.priority !== filters.priority) return false;
    if (filters.categoryId && task.categoryId !== Number(filters.categoryId)) return false;
    if (query && !task.title.toLocaleLowerCase('ru-RU').includes(query)) return false;
    return true;
  });
}

export function getTaskStats(taskList) {
  const completed = taskList.filter((task) => task.completed).length;
  return { total: taskList.length, completed, active: taskList.length - completed };
}

export function addTask(taskList, value, id) {
  if (!isPositiveId(id) || taskList.some((task) => task.id === id)) {
    throw new Error('ID задачи должен быть положительным и уникальным.');
  }
  return [...taskList, { id, ...value, completed: false }];
}

export function updateTask(taskList, id, value) {
  if (!taskList.some((task) => task.id === id)) return taskList;
  return taskList.map((task) => task.id === id ? { ...task, ...value } : task);
}

export function toggleTask(taskList, id) {
  if (!taskList.some((task) => task.id === id)) return taskList;
  return taskList.map((task) => task.id === id ? { ...task, completed: !task.completed } : task);
}

export function removeTask(taskList, id) {
  return taskList.filter((task) => task.id !== id);
}
