const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);
export function validateTaskDraft(draft, tasks, editingId = null) {
  const errors = {};
  let id;
  if (editingId === null) {
    if (draft.id === "" || draft.id === null || draft.id === undefined) {
      errors.id = "Укажите идентификатор задачи.";
    } else {
      id = Number(draft.id);
      if (!Number.isSafeInteger(id) || id <= 0) errors.id = "ID должен быть положительным целым числом.";
      else if (tasks.some((task) => task.id === id)) errors.id = "Задача с таким ID уже существует.";
    }
  } else {
    id = editingId;
    if (!Number.isSafeInteger(id) || id <= 0 || !tasks.some((task) => task.id === id)) {
      errors.id = "Редактируемая задача не найдена.";
    }
  }
  if (typeof draft.title !== "string") errors.title = "Название должно быть строкой.";
  else {
    const title = draft.title.trim();
    if (title.length < 1 || title.length > 100) errors.title = "Название должно содержать от 1 до 100 символов.";
  }
  if (!ALLOWED_PRIORITIES.has(draft.priority)) errors.priority = "Выберите допустимый приоритет.";
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { id, title: draft.title.trim(), priority: draft.priority } };
}
