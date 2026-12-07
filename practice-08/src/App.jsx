import { useState } from 'react';
import { api } from './config.js';
import { useTaskData } from './hooks/useTaskData.js';
import { initialFilters } from './variant.js';
import TaskFilters from './components/TaskFilters.jsx';
import TaskList from './components/TaskList.jsx';
import TaskForm from './components/TaskForm.jsx';

export default function App() {
  const [filters, setFilters] = useState(initialFilters);
  const {
    snapshot,
    tasks,
    isLoading,
    status,
    error,
    mutationError,
    pending,
    refresh,
    saveTask,
    toggleTask,
    deleteTask,
    resetData,
  } = useTaskData({ api, filters });
  const { categories, meta } = snapshot;

  // Временный лог для проверки перехода loading → ready в DevTools.
  console.log(isLoading, tasks.length);

  const disabled = isLoading || status === 'error';

  return (
    <main className="app-shell">
      <header className="page-header">
        <div>
          <p className="eyebrow">ПР8 · React + HTTP API</p>
          <h1>Управление задачами</h1>
          <p className="subtitle">
            Данные загружаются с сервера, фильтры передаются в query-параметрах
          </p>
        </div>
        <span className={`status-badge ${status}`}>
          {status === 'loading' ? 'Загрузка' : status === 'error' ? 'Ошибка' : 'Подключено к API'}
        </span>
      </header>

      <TaskFilters filters={filters} categories={categories} onChange={setFilters} />

      <div className="toolbar">
        <span>
          Результатов последнего запроса: <strong>{meta.total}</strong>
        </span>
        <div>
          <button className="button button-quiet" type="button" onClick={refresh}>
            Обновить
          </button>
          <button
            className="button button-quiet"
            type="button"
            onClick={resetData}
            disabled={pending}
          >
            Сбросить учебные данные
          </button>
        </div>
      </div>

      {isLoading && <div className="notice">Загрузка задач и категорий…</div>}

      {error && (
        <div className="notice error" role="alert">
          {error.message}{' '}
          <button className="button" onClick={refresh}>
            Повторить
          </button>
        </div>
      )}

      {mutationError && (
        <div className="notice error" role="alert">
          {mutationError.message}
        </div>
      )}

      <div className="content-grid">
        <TaskList
          tasks={tasks}
          categories={categories}
          onToggle={toggleTask}
          onDelete={deleteTask}
          disabled={disabled || pending}
        />
        <TaskForm
          categories={categories}
          onSave={saveTask}
          pending={pending}
          disabled={disabled}
        />
      </div>

      <footer className="page-footer">
        API: {import.meta.env.VITE_API_URL || 'http://127.0.0.1:5505/api'} · данные хранятся в
        памяти процесса сервера
      </footer>
    </main>
  );
}