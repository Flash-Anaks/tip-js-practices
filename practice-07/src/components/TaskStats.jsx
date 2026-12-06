export default function TaskStats({ stats }) {
  return (
    <section className="stats-grid" aria-label="Статистика задач">
      <div className="stat-card"><span>Всего задач</span><strong>{stats.total}</strong></div>
      <div className="stat-card"><span>Завершено</span><strong>{stats.completed}</strong></div>
      <div className="stat-card"><span>В работе</span><strong>{stats.active}</strong></div>
    </section>
  );
}
