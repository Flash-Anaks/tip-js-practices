const priorityNames = { low: "Низкий", medium: "Средний", high: "Высокий" };

export function createTaskElement(task, categories = []) {
    const card = document.createElement("li");
    card.className = "task-card";
    card.dataset.taskId = String(task.id);
    if (task.completed) card.classList.add("is-completed");

    const title = document.createElement("h3");
    title.className = "task-title";
    title.textContent = task.title;

    const meta = document.createElement("p");
    meta.className = "task-meta";
    const category = categories.find((c) => c.id === task.categoryId);
    meta.textContent = `${task.completed ? "Выполнена" : "В работе"} · ${priorityNames[task.priority]} приоритет · ${category?.name ?? "Без категории"}`;

    const actions = document.createElement("div");
    actions.className = "task-actions";

    const buttons = [
        ["toggle", task.completed ? "Вернуть в работу" : "Выполнена"],
        ["edit", "Изменить"],
        ["delete", "Удалить"],
    ];

    for (const [action, label] of buttons) {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.action = action;

        const span = document.createElement("span");
        span.className = "action-label";
        span.textContent = label;

        button.append(span);
        actions.append(button);
    }

    card.append(title, meta, actions);
    return card;
}

export function renderTaskList(listElement, tasks, categories = []) {
    listElement.replaceChildren(...tasks.map((task) => createTaskElement(task, categories)));
}