export const variant = 2;

export function createInitialFilters() {
  // Вариант 2: при открытии показываются завершённые задачи.
  return { status: 'completed', q: '', priority: '', categoryId: '' };
}
