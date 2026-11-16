import { validateTaskDraft } from "../src/form-validation.js";

// Массив пустой, поэтому ID 20 ещё не занят.
const tasks = [];

// Первый случай: правильное название.
const correct = validateTaskDraft(
  {
    id: "20",
    title: "  Изучить localStorage  ",
    priority: "high"
  },
  tasks
);

// Второй случай: название только из пробелов.
const incorrect = validateTaskDraft(
  {
    id: "20",
    title: "   ",
    priority: "high"
  },
  tasks
);

console.log("Правильное название:");
console.log(correct);

console.log("Неправильное название:");
console.log(incorrect);