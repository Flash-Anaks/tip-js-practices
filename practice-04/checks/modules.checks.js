import assert from "node:assert/strict";
import { updateTask } from "../src/task-service.js";
import { validateTaskDraft } from "../src/form-validation.js";
import { isValidTaskList, loadTasks, saveTasks, removeSavedTasks } from "../src/task-storage.js";

let passed = 0;

const check = (name, fn) => {
    try {
        fn();
        passed++;
        console.log(`OK ${passed}. ${name}`);
    } catch (error) {
        console.error(`FAIL ${name}: ${error.message}`);
        process.exitCode = 1;
    }
};

const tasks = [
    { id: 1, title: "Старая задача", completed: true, priority: "low" },
    { id: 2, title: "Вторая", completed: false, priority: "medium" },
];

check("updateTask изменяет заголовок и приоритет", () =>
    assert.deepEqual(updateTask(tasks, 2, " Новое ", "high").tasks[1], {
        ...tasks[1],
        title: "Новое",
        priority: "high",
    }));

check("updateTask сохраняет статус выполненной задачи", () =>
    assert.equal(updateTask(tasks, 1, "Обновлено", "high").tasks[0].completed, true));

check("updateTask не меняет исходный массив", () => {
    const frozen = Object.freeze(tasks.map((x) => Object.freeze({ ...x })));
    updateTask(frozen, 1, "Новый текст", "medium");
    assert.equal(frozen[0].title, "Старая задача");
});

check("updateTask отклоняет неизвестную задачу", () =>
    assert.equal(updateTask(tasks, 999, "x", "low").ok, false));

check("updateTask отклоняет некорректный id", () =>
    assert.equal(updateTask(tasks, 0, "x", "low").ok, false));

check("updateTask отклоняет пустое название", () =>
    assert.equal(updateTask(tasks, 1, "   ", "low").ok, false));

check("updateTask отклоняет неизвестный приоритет", () =>
    assert.equal(updateTask(tasks, 1, "x", "urgent").ok, false));

check("validateTaskDraft нормализует id и название при создании", () =>
    assert.deepEqual(validateTaskDraft({ id: "20", title: "  Текст  ", priority: "high" }, tasks), {
        ok: true,
        value: { id: 20, title: "Текст", priority: "high" },
    }));

check("validateTaskDraft отклоняет пустой id", () =>
    assert.equal(validateTaskDraft({ id: "", title: "x", priority: "low" }, tasks).ok, false));

check("validateTaskDraft отклоняет повторный id", () =>
    assert.ok(validateTaskDraft({ id: "1", title: "x", priority: "low" }, tasks).errors.id));

check("validateTaskDraft собирает несколько ошибок", () =>
    assert.deepEqual(
        Object.keys(validateTaskDraft({ id: "a", title: " ", priority: "x" }, tasks).errors).sort(),
        ["id", "priority", "title"]
    ));

check("validateTaskDraft проверяет длину до 100 символов", () =>
    assert.ok(
        validateTaskDraft({ id: "3", title: "x".repeat(101), priority: "low" }, tasks).errors.title
    ));

check("validateTaskDraft при редактировании не использует draft.id", () =>
    assert.equal(validateTaskDraft({ id: "1", title: "Новое", priority: "low" }, tasks, 1).ok, true));

check("validateTaskDraft требует существующую задачу при редактировании", () =>
    assert.equal(validateTaskDraft({ id: "1", title: "Новое", priority: "low" }, tasks, 99).ok, false));

check("isValidTaskList принимает корректный список", () =>
    assert.equal(isValidTaskList(tasks), true));

check("isValidTaskList отклоняет не-массив", () =>
    assert.equal(isValidTaskList({}), false));

check("isValidTaskList отклоняет дублирующиеся id", () =>
    assert.equal(isValidTaskList([tasks[0], tasks[0]]), false));

check("isValidTaskList проверяет boolean completed", () =>
    assert.equal(isValidTaskList([{ ...tasks[0], completed: 1 }]), false));

check("isValidTaskList проверяет приоритет", () =>
    assert.equal(isValidTaskList([{ ...tasks[0], priority: "urgent" }]), false));

check("isValidTaskList проверяет нормализованное название", () =>
    assert.equal(isValidTaskList([{ ...tasks[0], title: " x " }]), false));

const memory = () => {
    const values = new Map();
    return {
        getItem: (k) => (values.has(k) ? values.get(k) : null),
        setItem: (k, v) => values.set(k, v),
        removeItem: (k) => values.delete(k),
        values,
    };
};

check("loadTasks возвращает независимый fallback при отсутствии ключа", () => {
    const s = memory();
    const r = loadTasks(s, "k", tasks);
    assert.equal(r.source, "initial");
    assert.notEqual(r.tasks, tasks);
});

check("saveTasks записывает версионированный JSON", () => {
    const s = memory();
    assert.equal(saveTasks(s, "k", tasks).ok, true);
    assert.equal(JSON.parse(s.getItem("k")).version, 1);
});

check("loadTasks восстанавливает сохранённые данные", () => {
    const s = memory();
    saveTasks(s, "k", tasks);
    const r = loadTasks(s, "k", []);
    assert.equal(r.source, "storage");
    assert.deepEqual(r.tasks, tasks);
});

check("loadTasks отклоняет повреждённый JSON", () => {
    const s = memory();
    s.setItem("k", "{broken");
    const r = loadTasks(s, "k", tasks);
    assert.equal(r.source, "fallback");
    assert.equal(r.ok, false);
});

check("loadTasks отклоняет неизвестную версию", () => {
    const s = memory();
    s.setItem("k", JSON.stringify({ version: 2, tasks }));
    assert.equal(loadTasks(s, "k", tasks).ok, false);
});

check("saveTasks не пишет некорректный список", () => {
    const s = memory();
    assert.equal(saveTasks(s, "k", [{ ...tasks[0], id: 0 }]).ok, false);
    assert.equal(s.getItem("k"), null);
});

check("storage-исключения преобразуются в результат", () => {
    const bad = {
        getItem() {
            throw Error("blocked");
        },
        setItem() {
            throw Error("blocked");
        },
        removeItem() {
            throw Error("blocked");
        },
    };
    assert.equal(loadTasks(bad, "k", tasks).ok, false);
    assert.equal(saveTasks(bad, "k", tasks).ok, false);
    assert.equal(removeSavedTasks(bad, "k").ok, false);
});

check("removeSavedTasks удаляет только заданный ключ", () => {
    const s = memory();
    s.setItem("one", "1");
    s.setItem("two", "2");
    removeSavedTasks(s, "one");
    assert.equal(s.getItem("one"), null);
    assert.equal(s.getItem("two"), "2");
});

console.log(`Проверок пройдено: ${passed}; не пройдено: ${process.exitCode ? 1 : 0}.`);