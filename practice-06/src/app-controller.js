import { validateTaskDraft } from "./form-validation.js";

export function messageForError(error) {
    if (error?.kind === "network") {
        return "Не удалось связаться с сервером. Проверьте, запущен ли API.";
    }
    if (error?.kind === "timeout") {
        return "Сервер не ответил вовремя. Повторите запрос.";
    }
    if (error?.kind === "aborted") {
        return "Запрос отменён.";
    }
    if (error?.kind === "http") {
        return error.message || `Ошибка сервера (${error.status}).`;
    }
    if (error?.kind === "invalid-response") {
        return "Сервер вернул данные в неожиданном формате.";
    }
    return error?.message || "Произошла неизвестная ошибка.";
}

export function createAppController({ api, view }) {
    if (!api || !view) {
        throw new TypeError("Для контроллера нужны api и view.");
    }

    let tasks = [];
    let categories = [];
    let filters = {};
    let editingId = null;
    let activeLoad = null;
    let requestSequence = 0;
    let mutationPending = false;
    let initialLoaded = false;

    function cancelLoad() {
        if (activeLoad) activeLoad.abort();
        activeLoad = null;
    }

    async function loadCurrent({ initial = false } = {}) {
        cancelLoad();

        const controller = new AbortController();
        activeLoad = controller;
        const sequence = ++requestSequence;

        view.setState("loading", "Загрузка задач…");

        try {
            const result =
                initial || !initialLoaded
                    ? await api.loadInitialData(filters, { signal: controller.signal })
                    : await api.getTasks(filters, { signal: controller.signal });

            if (sequence !== requestSequence) return false;

            tasks = result.tasks;
            if (result.categories) {
                categories = result.categories;
                initialLoaded = true;
                view.setCategories(categories);
            }

            view.renderTasks(tasks, categories);
            view.setState(
                tasks.length ? "ready" : "empty",
                tasks.length
                    ? `Найдено задач: ${tasks.length}.`
                    : "По заданным условиям задач нет."
            );
            return true;
        } catch (error) {
            if (
                sequence !== requestSequence ||
                error?.kind === "aborted" ||
                controller.signal.aborted
            ) {
                return false;
            }

            view.setState("error", messageForError(error));
            view.notify(messageForError(error), "error");
            return false;
        } finally {
            if (sequence === requestSequence) activeLoad = null;
        }
    }

    async function mutate(operation, successMessage) {
        if (mutationPending) return false;

        mutationPending = true;
        view.setMutationPending(true);

        try {
            await operation();
            view.notify(successMessage, "success");
            await loadCurrent({ initial: !initialLoaded });
            return true;
        } catch (error) {
            view.notify(messageForError(error), "error");
            return false;
        } finally {
            mutationPending = false;
            view.setMutationPending(false);
        }
    }

    async function start(initialFilters = {}) {
        filters = { ...initialFilters };
        view.setFilters(filters);
        return loadCurrent({ initial: true });
    }

    async function applyFilters(nextFilters = {}) {
        filters = { ...nextFilters };
        view.setFilters(filters);
        return loadCurrent({ initial: !initialLoaded });
    }

    async function refresh() {
        return loadCurrent({ initial: !initialLoaded });
    }

    async function submit(draft) {
        const validation = validateTaskDraft(draft, categories);
        if (!validation.valid) {
            view.showFormErrors(validation.errors);
            view.notify("Проверьте поля формы.", "error");
            return false;
        }

        view.showFormErrors({});
        const value = validation.value;
        const wasEditing = editingId !== null;

        const succeeded = await mutate(
            () => (wasEditing ? api.updateTask(editingId, value) : api.createTask(value)),
            wasEditing ? "Задача обновлена." : "Задача создана."
        );

        if (succeeded) {
            editingId = null;
            view.setFormMode(null);
            view.showFormErrors({});
        }

        return succeeded;
    }

    function beginEdit(id) {
        const task = tasks.find((item) => item.id === id);
        if (!task) {
            view.notify("Задача не найдена.", "error");
            return false;
        }

        editingId = id;
        view.setFormMode(task);
        view.showFormErrors({});
        return true;
    }

    function cancelEdit() {
        editingId = null;
        view.setFormMode(null);
        view.showFormErrors({});
    }

    async function toggleTask(id) {
        const task = tasks.find((item) => item.id === id);
        if (!task) {
            view.notify("Задача не найдена.", "error");
            return false;
        }

        return mutate(
            () => api.setTaskCompleted(id, !task.completed),
            "Статус задачи изменён."
        );
    }

    async function deleteTask(id) {
        if (!tasks.some((item) => item.id === id)) {
            view.notify("Задача не найдена.", "error");
            return false;
        }

        return mutate(async () => {
            await api.deleteTask(id);
            if (editingId === id) {
                editingId = null;
                view.setFormMode(null);
            }
        }, "Задача удалена.");
    }

    async function resetData() {
        return mutate(async () => {
            await api.resetDemoData();
            editingId = null;
            view.setFormMode(null);
        }, "Учебный набор восстановлен.");
    }

    function destroy() {
        cancelLoad();
        requestSequence++;
    }

    return {
        start,
        applyFilters,
        refresh,
        submit,
        beginEdit,
        cancelEdit,
        toggleTask,
        deleteTask,
        resetData,
        destroy,
        getState: () => ({
            tasks: tasks.map((t) => ({ ...t })),
            categories: categories.map((c) => ({ ...c })),
            filters: { ...filters },
            editingId,
            mutationPending,
        }),
    };
}