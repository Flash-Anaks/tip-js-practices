import { categories as initialCategories, tasks as initialTasks } from './data.js';

export function createStore() {
  let categories = initialCategories.map((item) => ({ ...item }));
  let tasks = initialTasks.map((item) => ({ ...item }));

  return {
    listCategories: () => categories.map((item) => ({ ...item })),
    listTasks: (filters) => tasks.filter((task) =>
      (filters.completed === null || task.completed === filters.completed)
      && (filters.priority === null || task.priority === filters.priority)
      && (filters.categoryId === null || task.categoryId === filters.categoryId)
      && (!filters.q || task.title.toLocaleLowerCase('ru-RU').includes(filters.q.toLocaleLowerCase('ru-RU')))
    ).map((item) => ({ ...item })),
    getTask: (id) => {
      const task = tasks.find((item) => item.id === id);
      return task ? { ...task } : null;
    },
    createTask: (draft) => {
      const id = Math.max(0, ...tasks.map((item) => item.id)) + 3;
      const task = { id, ...draft, completed: false };
      tasks.push(task);
      return { ...task };
    },
  };
}
