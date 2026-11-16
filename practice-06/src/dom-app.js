import { renderTaskList } from "./task-view.js";
export function createDomApp(controller) {
  const $ = (selector) => document.querySelector(selector);
  const elements = {
    list: $("#task-list"), state: $("#list-state"), message: $("#operation-message"), api: $("#api-address"),
    categories: $("#task-category"), filterCategory: $("#filter-category"), form: $("#task-form"),
    title: $("#task-title"), priority: $("#task-priority"), heading: $("#form-heading"), submit: $("#form-submit"),
    cancel: $("#form-cancel"), filters: $("#filters-form"), retry: $("#retry-load"), reset: $("#reset-data"),
  };
  const view = {
    setApiAddress(url) { elements.api.textContent = url; },
    setState(state, message) {
      elements.list.dataset.state = state;
      elements.list.setAttribute("aria-busy", String(state === "loading"));
      elements.state.dataset.state = state; elements.state.textContent = message;
      elements.retry.hidden = state !== "error";
    },
    renderTasks(tasks, categories) { renderTaskList(elements.list, tasks, categories); },
    setCategories(categories) {
      for (const select of [elements.categories, elements.filterCategory]) {
        const previous = select.value;
        const first = select === elements.categories ? '<option value="">Выберите категорию</option>' : '<option value="">Все категории</option>';
        select.innerHTML = first;
        for (const category of categories) { const option = document.createElement("option"); option.value = String(category.id); option.textContent = category.name; select.append(option); }
        if ([...select.options].some((option) => option.value === previous)) select.value = previous;
      }
    },
    setFormMode(task) {
      elements.form.reset();
      if (task) { elements.title.value = task.title; elements.priority.value = task.priority; elements.categories.value = String(task.categoryId); elements.heading.textContent = `Редактирование задачи № ${task.id}`; elements.submit.textContent = "Сохранить изменения"; elements.cancel.hidden = false; elements.title.focus(); }
      else { elements.heading.textContent = "Создание задачи"; elements.submit.textContent = "Добавить задачу"; elements.cancel.hidden = true; elements.title.focus(); }
    },
    showFormErrors(errors) {
      elements.form.querySelectorAll("[data-error-for]").forEach((node) => node.textContent = "");
      elements.form.querySelectorAll("[aria-invalid]").forEach((node) => node.removeAttribute("aria-invalid"));
      for (const [field, message] of Object.entries(errors)) { const control = elements.form.elements.namedItem(field); const target = elements.form.querySelector(`[data-error-for="${field}"]`); if (control) control.setAttribute("aria-invalid", "true"); if (target) target.textContent = message; }
    },
    notify(message, type = "info") { elements.message.dataset.type = type; elements.message.textContent = message; },
    setMutationPending(pending) {
      elements.form.querySelectorAll("button,input,select").forEach((node) => node.disabled = pending);
      elements.list.querySelectorAll("button").forEach((node) => node.disabled = pending);
      elements.reset.disabled = pending;
    },
    setFilters(filters) {
      elements.filters.elements.completed.value = filters.completed === undefined ? "" : String(filters.completed);
      elements.filters.elements.priority.value = filters.priority ?? "";
      elements.filterCategory.value = filters.categoryId === undefined ? "" : String(filters.categoryId);
      elements.filters.elements.q.value = filters.q ?? "";
    },
  };
  elements.form.addEventListener("submit", (event) => {
    event.preventDefault(); const form = new FormData(elements.form);
    controller.submit({ title: form.get("title"), priority: form.get("priority"), categoryId: form.get("categoryId") });
  });
  elements.form.addEventListener("input", (event) => { const field = event.target.name; if (!field) return; const error = elements.form.querySelector(`[data-error-for="${field}"]`); if (error) error.textContent = ""; event.target.removeAttribute("aria-invalid"); });
  elements.cancel.addEventListener("click", () => controller.cancelEdit());
  elements.list.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]"); if (!button || !elements.list.contains(button)) return;
    const card = button.closest("li[data-task-id]"); const id = Number(card?.dataset.taskId); if (!Number.isSafeInteger(id) || id <= 0) return;
    if (button.dataset.action === "toggle") controller.toggleTask(id);
    else if (button.dataset.action === "edit") controller.beginEdit(id);
    else if (button.dataset.action === "delete" && window.confirm("Удалить эту задачу?")) controller.deleteTask(id);
  });
  elements.filters.addEventListener("submit", (event) => {
    event.preventDefault();
    elements.filters.dispatchEvent(new Event("change"));
  });
  elements.filters.addEventListener("change", () => {
    const form = elements.filters.elements;
    const filters = {};
    if (form.completed.value !== "") filters.completed = form.completed.value === "true";
    if (form.priority.value) filters.priority = form.priority.value;
    if (elements.filterCategory.value) filters.categoryId = Number(elements.filterCategory.value);
    if (form.q.value.trim()) filters.q = form.q.value.trim();
    controller.applyFilters(filters);
  });
  elements.retry.addEventListener("click", () => controller.refresh());
  elements.reset.addEventListener("click", () => { if (window.confirm("Восстановить исходный учебный набор? Все изменения будут удалены.")) controller.resetData(); });
  return { view, elements };
}
