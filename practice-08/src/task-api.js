export function createTaskApi(client) {
  const validPriorities = new Set(['low', 'medium', 'high']);
  const validId = (id) => Number.isSafeInteger(id) && id > 0;
  const isTask = (task) => task && validId(task.id) && typeof task.title === 'string'
    && task.title.trim().length > 0 && task.title.length <= 100
    && typeof task.completed === 'boolean' && validPriorities.has(task.priority) && validId(task.categoryId);

  async function getTasks(filters = {}, { signal } = {}) {
    const query = {};
    if (filters.completed !== '' && filters.completed !== undefined && filters.completed !== null) query.completed = filters.completed;
    if (filters.priority) query.priority = filters.priority;
    if (filters.categoryId) query.categoryId = filters.categoryId;
    if (filters.q?.trim()) query.q = filters.q.trim();
    const payload = await client.requestJson('tasks', { query, signal });
    if (!Array.isArray(payload?.data) || payload.meta?.total !== payload.data.length || !payload.data.every(isTask)) {
      throw new Error('Ответ списка задач имеет неверную структуру.');
    }
    return { tasks: payload.data, meta: payload.meta };
  }
  async function getCategories({ signal } = {}) {
    const payload = await client.requestJson('categories', { signal });
    if (!Array.isArray(payload?.data) || payload.meta?.total !== payload.data.length) throw new Error('Ответ категорий имеет неверную структуру.');
    return payload.data;
  }
  async function loadInitialData(filters = {}, options = {}) {
    const [result, categories] = await Promise.all([getTasks(filters, options), getCategories(options)]);
    return { ...result, categories };
  }
  async function createTask(value, { signal } = {}) { return (await client.requestJson('tasks', { method: 'POST', body: value, signal })).data; }
  async function updateTask(id, value, { signal } = {}) { return (await client.requestJson(`tasks/${id}`, { method: 'PATCH', body: value, signal })).data; }
  async function setTaskCompleted(id, completed, options = {}) { return updateTask(id, { completed }, options); }
  async function deleteTask(id, { signal } = {}) { return client.requestJson(`tasks/${id}`, { method: 'DELETE', signal }); }
  async function resetDemoData({ signal } = {}) { return (await client.requestJson('debug/reset', { method: 'POST', signal })).data; }
  return { getTasks, getCategories, loadInitialData, createTask, updateTask, setTaskCompleted, deleteTask, resetDemoData };
}
