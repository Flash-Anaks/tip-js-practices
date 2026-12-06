const PRIORITY_LABELS = { low: 'Низкий', medium: 'Средний', high: 'Высокий' };

export default function TaskItem({ task, categoryName, onToggle, onEdit, onDelete }) {
  return (
    <li className={`task-item ${task.completed ? 'is-completed' : ''}`}>
      <div className="task-main">
        <span className="task-title">{task.title}</span>
        <div className="task-meta">
          <span>{categoryName}</span>
          <span>Приоритет: {PRIORITY_LABELS[task.priority]}</span>
          <span>{task.completed ? 'Выполнена' : 'В работе'}</span>
        </div>
      </div>
      <div className="task-actions">
        <button className="button button-small" type="button" onClick={() => onToggle(task.id)}>{task.completed ? 'Вернуть' : 'Выполнена'}</button>
        <button className="button button-small button-quiet" type="button" onClick={() => onEdit(task.id)}>Изменить</button>
        <button className="button button-small button-danger" type="button" onClick={() => onDelete(task.id)}>Удалить</button>
      </div>
    </li>
  );
}
