const STATUS_FILTERS = [
  { value: 'all', label: 'Все' },
  { value: 'active', label: 'В работе' },
  { value: 'completed', label: 'Завершенные' },
];

export default function TaskFilters({ filters, categories, onChange }) {
  function update(name, value) {
    onChange({ ...filters, [name]: value });
  }

  return (
    <section className="panel filters" aria-label="Фильтры задач">
      <div className="filter-tabs" role="group" aria-label="Статус задач">
        {STATUS_FILTERS.map((item) => (
          <button
            className={`filter-tab ${filters.status === item.value ? 'active' : ''}`}
            key={item.value}
            type="button"
            aria-pressed={filters.status === item.value}
            onClick={() => update('status', item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="filter-fields">
        <label>
          Поиск
          <input value={filters.q} onChange={(event) => update('q', event.target.value)} placeholder="Название задачи" />
        </label>
        <label>
          Приоритет
          <select value={filters.priority} onChange={(event) => update('priority', event.target.value)}>
            <option value="">Любой</option>
            <option value="low">Низкий</option>
            <option value="medium">Средний</option>
            <option value="high">Высокий</option>
          </select>
        </label>
        <label>
          Категория
          <select value={filters.categoryId} onChange={(event) => update('categoryId', event.target.value)}>
            <option value="">Все категории</option>
            {categories.map((category) => <option key={category.id} value={String(category.id)}>{category.name}</option>)}
          </select>
        </label>
        <button className="button button-quiet" type="button" onClick={() => onChange({ status: 'all', q: '', priority: '', categoryId: '' })}>Сбросить фильтры</button>
      </div>
    </section>
  );
}
