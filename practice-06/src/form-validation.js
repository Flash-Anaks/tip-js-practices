const priorities = new Set(["low", "medium", "high"]);

export function validateTaskDraft(draft, categories) {
    const errors = {};

    const title = typeof draft?.title === "string" ? draft.title.trim() : "";
    if (title.length < 1 || title.length > 100) {
        errors.title = "Название должно содержать от 1 до 100 символов.";
    }

    if (!priorities.has(draft?.priority)) {
        errors.priority = "Выберите допустимый приоритет.";
    }

    const categoryId = Number(draft?.categoryId);
    if (
        !Number.isSafeInteger(categoryId) ||
        categoryId <= 0 ||
        !Array.isArray(categories) ||
        !categories.some((c) => c.id === categoryId)
    ) {
        errors.categoryId = "Выберите существующую категорию.";
    }

    return Object.keys(errors).length
        ? { valid: false, value: null, errors }
        : { valid: true, value: { title, priority: draft.priority, categoryId }, errors: {} };
}