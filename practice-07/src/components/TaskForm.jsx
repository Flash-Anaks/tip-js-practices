import { useEffect, useState } from 'react';
import { validateTaskDraft } from '../domain/task-service.js';

const emptyDraft = (categories) => ({ title: '', priority: 'medium', categoryId: String(categories[0]?.id ?? '') });

export default function TaskForm({ categories, initialTask, onSave, onCancel }) {
  const [draft, setDraft] = useState(() => initialTask
    ? { title: initialTask.title, priority: initialTask.priority, categoryId: String(initialTask.categoryId) }
    : emptyDraft(categories));
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');

  useEffect(() => {
    setDraft(initialTask
      ? { title: initialTask.title, priority: initialTask.priority, categoryId: String(initialTask.categoryId) }
      : emptyDraft(categories));
    setErrors({});
    setMessage('');
  }, [initialTask?.id, categories]);

  function update(name, value) {
    setDraft((previous) => ({ ...previous, [name]: value }));
    setErrors((previous) => ({ ...previous, [name]: '' }));
  }

  function submit(event) {
    event.preventDefault();
    const result = validateTaskDraft(draft, categories);
    setErrors(result.errors);
    if (!result.valid) return;
    const accepted = onSave(result.value, initialTask?.id ?? null);
    if (accepted) {
      setDraft(emptyDraft(categories));
      setErrors({});
      setMessage('Задача сохранена.');
    }
  }

  return (
    <form className="panel task-form" onSubmit={submit} noValidate>
      <div className="section-heading"><h2>{initialTask ? 'Редактировать задачу' : 'Новая задача'}</h2></div>
      <label>Название
        <input value={draft.title} onChange={(event) => update('title', event.target.value)} aria-invalid={Boolean(errors.title)} aria-describedby="title-error" />
        <span className="field-error" id="title-error">{errors.title}</span>
      </label>
      <div className="form-row">
        <label>Приоритет
          <select value={draft.priority} onChange={(event) => update('priority', event.target.value)} aria-invalid={Boolean(errors.priority)}>
            <option value="low">Низкий</option><option value="medium">Средний</option><option value="high">Высокий</option>
          </select>
          <span className="field-error">{errors.priority}</span>
        </label>
        <label>Категория
          <select value={draft.categoryId} onChange={(event) => update('categoryId', event.target.value)} aria-invalid={Boolean(errors.categoryId)}>
            {categories.map((category) => <option key={category.id} value={String(category.id)}>{category.name}</option>)}
          </select>
          <span className="field-error">{errors.categoryId}</span>
        </label>
      </div>
      <div className="form-actions">
        <button className="button button-primary" type="submit">Сохранить</button>
        {initialTask && <button className="button button-quiet" type="button" onClick={onCancel}>Отмена</button>}
      </div>
      <p className="form-message" role="status">{message}</p>
    </form>
  );
}
