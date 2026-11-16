function isValidTask(task) {
  return task !== null && typeof task === "object" && !Array.isArray(task)
    && Number.isSafeInteger(task.id) && task.id > 0
    && typeof task.title === "string" && task.title.length >= 1 && task.title.length <= 100
    && task.title === task.title.trim()
    && typeof task.completed === "boolean"
    && ["low", "medium", "high"].includes(task.priority);
}

export function isValidTaskList(value) {
  if (!Array.isArray(value)) return false;
  const ids = new Set();
  for (const task of value) {
    if (!isValidTask(task) || ids.has(task.id)) return false;
    ids.add(task.id);
  }
  return true;
}

function copyTasks(tasks) { return tasks.map((task) => ({ ...task })); }

export function loadTasks(storage, key, fallbackTasks) {
  const fallback = copyTasks(fallbackTasks);
  try {
    const raw = storage.getItem(key);
    if (raw === null) return { 
      ok: true, 
      source: "initial", 
      tasks: fallback 
    };
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== 1 || !isValidTaskList(parsed.tasks)) {
      return { 
        ok: false, 
        source: "fallback", 
        tasks: fallback,
        error: "Сохранённые данные имеют неизвестный формат. Загружен исходный набор." 
      };
    }
    return { ok: true, source: "storage", tasks: copyTasks(parsed.tasks) };
  } catch (error) {
    return { ok: false, 
      source: "fallback", 
      tasks: fallback, 
      error: `Не удалось прочитать сохранённые данные: ${error.message}` 
    };
  }
}

export function saveTasks(storage, key, tasks) {
  if (!isValidTaskList(tasks)) {
    return { 
      ok: false, 
      error: "Некорректный список задач; данные не сохранены." 
    };
  }

  try {
    storage.setItem(
      key, 
      JSON.stringify({ 
        version: 1, 
        tasks 
      })
    );

    return { ok: true };
  } catch (error) {
    return { 
      ok: false, 
      error: `Не удалось сохранить данные: ${error.message}` 
    };
  }
}

export function removeSavedTasks(storage, key) {
  try { storage.removeItem(key); return { ok: true }; }
  catch (error) { return { ok: false, error: `Не удалось удалить сохранённые данные: ${error.message}` }; }
}
