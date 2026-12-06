import { useMemo, useState } from 'react';
import { categories, tasks as initialTasks } from './data.js';
import { createInitialFilters } from './variant.js';
import { addTask, getTaskStats, removeTask, selectTasks, toggleTask, updateTask } from './domain/task-service.js';
import TaskFilters from './components/TaskFilters.jsx';
import TaskForm from './components/TaskForm.jsx';
import TaskList from './components/TaskList.jsx';
import TaskStats from './components/TaskStats.jsx';

export default function App() {
  const [tasks, setTasks] = useState(() => initialTasks.map((task) => ({ ...task })));
  const [filters, setFilters] = useState(createInitialFilters);
  const [editingId, setEditingId] = useState(null);
  const visibleTasks = useMemo(() => selectTasks(tasks, filters), [tasks, filters]);
  const stats = useMemo(() => getTaskStats(tasks), [tasks]);
  const editingTask = tasks.find((task) => task.id === editingId) ?? null;

  function saveTask(value, id) {
    if (id === null) {
      setTasks((previous) => {
        const nextId = previous.reduce((max, task) => Math.max(max, task.id), 0) + 1;
        return addTask(previous, value, nextId);
      });
    } else {
      setTasks((previous) => updateTask(previous, id, value));
      setEditingId(null);
    }
    return true;
  }

  function deleteTask(id) {
    if (!window.confirm('Удалить выбранную задачу?')) return;
    setTasks((previous) => removeTask(previous, id));
    if (editingId === id) setEditingId(null);
  }

  return (
    <main className="app-shell">
      <header className="page-header">
        <div><p className="eyebrow">ПР7 · React + Vite</p><h1>Управление задачами</h1><p className="subtitle">Компоненты, состояние и фильтрация на стороне клиента</p></div>
        <span className="memory-badge">Данные в памяти страницы</span>
      </header>
      <TaskStats stats={stats} />
      <TaskFilters filters={filters} categories={categories} onChange={setFilters} />
      <div className="content-grid">
        <TaskList tasks={visibleTasks} categories={categories} onToggle={(id) => setTasks((previous) => toggleTask(previous, id))} onEdit={setEditingId} onDelete={deleteTask} />
        <TaskForm key={editingId ?? 'new'} categories={categories} initialTask={editingTask} onSave={saveTask} onCancel={() => setEditingId(null)} />
      </div>
      <footer className="page-footer">ПР7 · фильтрация выполняется в браузере без HTTP-запросов</footer>
    </main>
  );
}
