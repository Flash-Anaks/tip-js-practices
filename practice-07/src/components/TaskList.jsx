import TaskItem from './TaskItem.jsx';

export default function TaskList({ tasks, categories, onToggle, onEdit, onDelete }) {
  const categoryName = (id) => categories.find((category) => category.id === id)?.name ?? 'Без категории';

  return (
    <section className="panel task-panel" aria-live="polite">
      <div className="section-heading">
        <h2>Список задач</h2>
        <span className="counter">Найдено: {tasks.length}</span>
      </div>
      {tasks.length === 0 ? (
        <div className="empty-state">Список задач пуст</div>
      ) : (
        <ul className="task-list">
          {tasks.map((task) => (
            <TaskItem
              key={task.id}
              task={task}
              categoryName={categoryName(task.categoryId)}
              onToggle={onToggle}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
