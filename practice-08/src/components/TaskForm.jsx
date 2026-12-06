import { useState } from 'react';
export default function TaskForm({ categories, onSave, pending, disabled }) {
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState('medium');
  const [categoryId, setCategoryId] = useState(String(categories[0]?.id ?? 1));
  const [message, setMessage] = useState('');
  async function submit(event) {
    event.preventDefault();
    const normalized = title.trim();
    if (!normalized || normalized.length > 100) { setMessage('Название должно содержать от 1 до 100 символов.'); return; }
    const ok = await onSave(null, { title: normalized, priority, categoryId: Number(categoryId) });
    if (ok) { setTitle(''); setMessage('Задача добавлена.'); }
  }
  return <form className="panel task-form" onSubmit={submit}>
    <h2>Новая задача</h2>
    <label>Название<input disabled={disabled || pending} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
    <label>Приоритет<select disabled={disabled || pending} value={priority} onChange={(e) => setPriority(e.target.value)}><option value="low">Низкий</option><option value="medium">Средний</option><option value="high">Высокий</option></select></label>
    <label>Категория<select disabled={disabled || pending} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>{categories.map((c) => <option key={c.id} value={String(c.id)}>{c.name}</option>)}</select></label>
    <button className="button button-primary" disabled={disabled || pending} type="submit">{pending ? 'Сохранение…' : 'Добавить'}</button>
    <p className="form-message" role="status">{message}</p>
  </form>;
}
