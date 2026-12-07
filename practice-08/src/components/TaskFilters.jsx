export default function TaskFilters({ filters, categories, onChange, disabled = false }) {
  function update(key, value) {
    onChange({ ...filters, [key]: value });
  }

  return (
    <section className="panel filters">
      <div className="filter-tabs">
        {[
          ['', 'Все'],
          ['false', 'В работе'],
          ['true', 'Завершенные'],
        ].map(([value, label]) => (
          <button
            key={value || 'all'}
            type="button"
            className={`filter-tab ${filters.completed === value ? 'active' : ''}`}
            aria-pressed={filters.completed === value}
            onClick={() => update('completed', value)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="filter-fields">
        <label>
          Поиск
          <input
            disabled={disabled}
            value={filters.q}
            onChange={(e) => update('q', e.target.value)}
          />
        </label>

        <label>
          Приоритет
          <select
            disabled={disabled}
            value={filters.priority}
            onChange={(e) => update('priority', e.target.value)}
          >
            <option value="">Любой</option>
            <option value="low">Низкий</option>
            <option value="medium">Средний</option>
            <option value="high">Высокий</option>
          </select>
        </label>

        <label>
          Категория
          <select
            disabled={disabled}
            value={filters.categoryId}
            onChange={(e) => update('categoryId', e.target.value)}
          >
            <option value="">Все</option>
            {categories.map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      </div>
    </section>
  );
}