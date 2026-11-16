import { getTaskStats } from "./task-service.js";

export function createTaskElement(task) {
    const card = document.createElement("li");
    card.className = "task-card";
    card.dataset.taskId = String(task.id);
    if (task.completed) card.classList.add("is-completed");

    const title = document.createElement("h3");
    title.className = "task-title";
    title.textContent = task.title;

    const status = document.createElement("p");
    status.className = "task-status";
    status.textContent = task.completed ? "Выполнена" : "В работе";

    const names = { low: "Низкий", medium: "Средний", high: "Высокий" };

    const priority = document.createElement("p");
    priority.className = "task-priority";
    priority.textContent = `Приоритет: ${names[task.priority]}`;

    const actions = document.createElement("div");
    actions.className = "task-actions";

    for (const [action, label] of [
        ["toggle", task.completed ? "Вернуть в работу" : "Выполнена"],
        ["edit", "Изменить"],
        ["delete", "Удалить"],
    ]) {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.action = action;
        if (action === "toggle") {
            button.setAttribute("aria-pressed", String(task.completed));
        }

        const span = document.createElement("span");
        span.className = "action-label";
        span.textContent = label;

        button.append(span);
        actions.append(button);
    }

    card.append(title, status, priority, actions);
    return card;
}

export function renderTaskList(element, tasks) {
    element.replaceChildren(...tasks.map(createTaskElement));
}

export function renderSummary(element, tasks, visibleCount) {
    const stats = getTaskStats(tasks);

    for (const [name, value] of Object.entries({
        total: stats.total,
        completed: stats.completed,
        pending: stats.pending,
        progress: `${stats.progress.toFixed(1)}%`,
        visible: visibleCount,
    })) {
        const target = element.querySelector(`[data-stat="${name}"]`);
        if (target) target.textContent = String(value);
    }
}

export function renderEmptyState(element, total, visibleCount) {
    element.hidden = visibleCount !== 0;
    element.textContent =
        total === 0 ? "Список задач пуст." : "Нет задач по выбранному фильтру.";
}