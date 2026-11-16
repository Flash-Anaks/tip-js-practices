const list = document.querySelector("#check-list");
const summary = document.querySelector("#check-summary");
const frame = document.querySelector("iframe");

let passed = 0;
let failed = 0;

function check(name, condition) {
    const ok = Boolean(condition);
    const item = document.createElement("li");
    item.className = ok ? "check-pass" : "check-fail";
    item.textContent = `${ok ? "OK" : "FAIL"}: ${name}`;
    list.append(item);

    if (ok) passed++;
    else failed++;
}

async function run() {
    try {
        if (frame.contentDocument?.readyState !== "complete") {
            await new Promise((resolve, reject) => {
                frame.addEventListener("load", resolve, { once: true });
                frame.addEventListener("error", reject, { once: true });
            });
        }

        const app = frame.contentDocument;
        const form = app.querySelector("#task-form");
        const id = form?.elements.namedItem("id");
        const title = form?.elements.namedItem("title");
        const priority = form?.elements.namedItem("priority");

        check("Страница приложения доступна", Boolean(form));
        check("Форма содержит id, название и приоритет", Boolean(id && title && priority));
        check("У формы предусмотрена отправка submit", form?.tagName === "FORM");
        check(
            "Области ошибок связаны с полями",
            ["id", "title", "priority"].every((field) =>
                form.querySelector(`[data-error-for="${field}"]`)
            )
        );
        check(
            "Фильтр содержит три состояния",
            ["all", "pending", "completed"].every((value) =>
                app.querySelector(`[data-filter="${value}"]`)
            )
        );
        check(
            "Сводка содержит пять показателей",
            ["total", "completed", "pending", "progress", "visible"].every((value) =>
                app.querySelector(`[data-stat="${value}"]`)
            )
        );
        check("Список задач присутствует", Boolean(app.querySelector("#task-list")));
        check("Есть кнопка сброса хранилища", Boolean(app.querySelector("#reset-data")));
        check(
            "Подключён модульный JavaScript",
            [...app.scripts].some(
                (script) => script.type === "module" && script.src.endsWith("/src/main.js")
            )
        );
        check(
            "Есть ссылка на индивидуальный набор",
            [...app.querySelectorAll("a")].some((link) => link.href.includes("dataset=variant"))
        );
        check(
            "Есть ссылка на пример FormData",
            [...app.querySelectorAll("a")].some((link) =>
                link.href.endsWith("/examples/forms-storage.html")
            )
        );
        check(
            "Область сообщений доступна через aria-live",
            app.querySelector("#operation-message")?.getAttribute("aria-live") === "polite"
        );
        check(
            "Поля имеют метки label",
            [id, title, priority].every(
                (field) => field && form.querySelector(`label[for="${field.id}"]`)
            )
        );
        check("Кнопка отмены редактирования предусмотрена", Boolean(app.querySelector("#form-cancel")));
    } catch (error) {
        check("Страница приложения загрузилась в iframe", false);
        const item = document.createElement("li");
        item.className = "check-fail";
        item.textContent = error.message;
        list.append(item);
        failed++;
    }

    summary.textContent = `Всего: ${passed + failed}. Пройдено: ${passed}. Ошибок: ${failed}. (Статические проверки разметки; функциональные модули проверяются через npm test.)`;
}

run();