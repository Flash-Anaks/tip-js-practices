export default function TaskList({ tasks, categories, onToggle, onDelete, disabled }) {
  return (
    <section className="panel task-panel">
      <div className="section-heading"><h2>Задачи</h2><span className="counter">В выборке: {tasks.length}</span></div>
      {tasks.length === 0 ? <div className="empty-state">Список задач пуст</div> : (
        <ul className="task-list">
          {tasks.map((task) => <li className="task-item" key={task.id}>
            <div className="task-main"><strong className={task.completed ? 'done' : ''}>{task.title}</strong><div className="task-meta"><span>{categories.find((c) => c.id === task.categoryId)?.name}</span><span>{task.completed ? 'Завершена' : 'В работе'}</span><span>{task.priority}</span></div></div>
            <div className="task-actions"><button className="button button-small" disabled={disabled} onClick={() => onToggle(task)}>{task.completed ? 'Вернуть' : 'Выполнена'}</button><button className="button button-small button-danger" disabled={disabled} onClick={() => onDelete(task.id)}>Удалить</button></div>
          </li>)}
        </ul>
      )}
    </section>
  );
}
