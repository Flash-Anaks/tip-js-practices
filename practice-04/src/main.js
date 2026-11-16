import { demoTasks, variantTasks, variantNumber } from "./data.js";
import { findTaskById, addTask, updateTask, setTaskCompleted, removeTask } from "./task-service.js";
import { getVisibleTasks } from "./task-selectors.js";
import { renderTaskList, renderSummary, renderEmptyState } from "./task-view.js";
import { validateTaskDraft } from "./form-validation.js";
import { loadTasks, saveTasks, removeSavedTasks } from "./task-storage.js";

const $ = (selector) => document.querySelector(selector);

const elements = {
    list: $("#task-list"),
    filters: $("#task-filters"),
    summary: $("#task-summary"),
    empty: $("#empty-message"),
    message: $("#operation-message"),
    datasetLabel: $("#dataset-label"),
    form: $("#task-form"),
    id: $("#task-id"),
    title: $("#task-title-input"),
    priority: $("#task-priority"),
    formHeading: $("#form-heading"),
    submit: $("#form-submit"),
    cancel: $("#form-cancel"),
    reset: $("#reset-data"),
    storageStatus: $("#storage-status"),
};

const isVariant = new URLSearchParams(location.search).get("dataset") === "variant";
const initialTasks = isVariant ? variantTasks : demoTasks;
const storageKey = `tip-js-practice-04:${isVariant ? "variant" : "demo"}`;

let currentTasks;
let currentFilter = "all";
let editingId = null;

const loaded = loadTasks(window.localStorage, storageKey, initialTasks);
currentTasks = loaded.tasks;
elements.storageStatus.textContent =
    loaded.source === "storage"
        ? "Данные восстановлены из localStorage."
        : loaded.error || "Исходный набор данных.";
if (loaded.error) elements.message.textContent = loaded.error;
elements.datasetLabel.textContent = isVariant
    ? `Индивидуальный вариант № ${variantNumber}`
    : "Общий контрольный набор";

function renderApp() {
    const visible = getVisibleTasks(currentTasks, currentFilter);
    renderTaskList(elements.list, visible);
    renderSummary(elements.summary, currentTasks, visible.length);
    renderEmptyState(elements.empty, currentTasks.length, visible.length);

    elements.filters.querySelectorAll("[data-filter]").forEach((button) => {
        const active = button.dataset.filter === currentFilter;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-pressed", String(active));
    });
}

function persist() {
    const result = saveTasks(window.localStorage, storageKey, currentTasks);
    elements.storageStatus.textContent = result.ok
        ? "Изменения сохранены в localStorage."
        : result.error;
    if (!result.ok) elements.message.textContent = result.error;
}

function clearFormErrors() {
    elements.form.querySelectorAll("[data-error-for]").forEach((node) => {
        node.textContent = "";
    });
    elements.form.querySelectorAll("[aria-invalid]").forEach((node) => {
        node.removeAttribute("aria-invalid");
    });
}

function showFormErrors(errors) {
    clearFormErrors();

    for (const [field, message] of Object.entries(errors)) {
        const input = elements.form.elements.namedItem(field);
        const output = elements.form.querySelector(`[data-error-for="${field}"]`);
        if (input) input.setAttribute("aria-invalid", "true");
        if (output) output.textContent = message;
    }
}

function setFormMode(id = null) {
    if (id === null) {
        editingId = null;
        elements.form.reset();
        clearFormErrors();
        elements.id.disabled = false;
        elements.formHeading.textContent = "Добавление задачи";
        elements.submit.textContent = "Добавить задачу";
        elements.cancel.hidden = true;
        elements.id.focus();
        return true;
    }

    const task = findTaskById(currentTasks, id);
    if (!task) {
        elements.message.textContent = "Задача для редактирования не найдена.";
        return false;
    }

    editingId = id;
    elements.id.value = String(task.id);
    elements.title.value = task.title;
    elements.priority.value = task.priority;
    elements.id.disabled = true;
    clearFormErrors();
    elements.formHeading.textContent = `Редактирование задачи № ${id}`;
    elements.submit.textContent = "Сохранить изменения";
    elements.cancel.hidden = false;
    elements.title.focus();
    return true;
}

function restoreTaskFocus(id, action) {
    const button = elements.list.querySelector(
        `[data-task-id="${id}"] button[data-action="${action}"]`
    );
    const filter = elements.filters.querySelector(`[data-filter="${currentFilter}"]`);
    (button ?? filter)?.focus();
}

function handleFormSubmit(event) {
    event.preventDefault();

    const values = new FormData(elements.form);
    const draft = {
        id: values.get("id"),
        title: values.get("title"),
        priority: values.get("priority"),
    };

    const validation = validateTaskDraft(draft, currentTasks, editingId);
    if (!validation.ok) {
        showFormErrors(validation.errors);
        elements.message.textContent = "Проверьте поля формы.";
        return;
    }

    const { id, title, priority } = validation.value;
    const result =
        editingId === null
            ? addTask(currentTasks, id, title, priority)
            : updateTask(currentTasks, id, title, priority);

    if (!result.ok) {
        showFormErrors({ [result.error.includes("id") ? "id" : "title"]: result.error });
        return;
    }

    currentTasks = result.tasks;
    elements.message.textContent =
        editingId === null ? "Задача добавлена." : "Изменения сохранены.";
    setFormMode(null);
    persist();
    renderApp();
}

function handleTaskListClick(event) {
    if (!(event.target instanceof Element)) return;

    const button = event.target.closest("button[data-action]");
    if (!button || !elements.list.contains(button)) return;

    const card = button.closest("li[data-task-id]");
    if (!card) return;

    const id = Number(card.dataset.taskId);
    const action = button.dataset.action;
    const task = findTaskById(currentTasks, id);
    if (!task) return;

    if (action === "edit") {
        setFormMode(id);
        return;
    }

    const result =
        action === "toggle"
            ? setTaskCompleted(currentTasks, id, !task.completed)
            : action === "delete"
                ? removeTask(currentTasks, id)
                : null;

    if (!result) return;

    if (!result.ok) {
        elements.message.textContent = result.error;
        return;
    }

    currentTasks = result.tasks;
    if (editingId === id && action === "delete") setFormMode(null);

    elements.message.textContent =
        action === "toggle" ? "Статус задачи изменён." : "Задача удалена.";
    persist();
    renderApp();
    restoreTaskFocus(id, action);
}

function handleFilterClick(event) {
    if (!(event.target instanceof Element)) return;

    const button = event.target.closest("button[data-filter]");
    if (!button || !elements.filters.contains(button)) return;
    if (!["all", "pending", "completed"].includes(button.dataset.filter)) return;

    currentFilter = button.dataset.filter;
    elements.message.textContent = "";
    renderApp();
}

elements.form.addEventListener("submit", handleFormSubmit);

elements.form.addEventListener("input", (event) => {
    const field = event.target.name;
    if (!field) return;

    const error = elements.form.querySelector(`[data-error-for="${field}"]`);
    if (error) error.textContent = "";
    event.target.removeAttribute("aria-invalid");
});

elements.cancel.addEventListener("click", () => setFormMode(null));
elements.list.addEventListener("click", handleTaskListClick);
elements.filters.addEventListener("click", handleFilterClick);

elements.reset.addEventListener("click", () => {
    const result = removeSavedTasks(window.localStorage, storageKey);
    currentTasks = initialTasks.map((task) => ({ ...task }));
    currentFilter = "all";
    setFormMode(null);
    renderApp();

    elements.storageStatus.textContent = result.ok
        ? "Сохранённые данные сброшены. Загружен исходный набор."
        : result.error;
    elements.message.textContent = result.ok ? "Данные восстановлены." : result.error;
});

renderApp();