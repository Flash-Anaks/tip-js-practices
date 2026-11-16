const summary = document.querySelector("#check-summary");
const list = document.querySelector("#check-list");
const frame = document.querySelector("#app-frame");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(fn, timeout = 5000) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
        try {
            const value = fn();
            if (value) return value;
        } catch {}
        await sleep(40);
    }
    throw new Error("Истекло время ожидания браузерного состояния.");
}

let passed = 0;

function record(name, ok, message = "") {
    const item = document.createElement("li");
    item.className = ok ? "check-pass" : "check-fail";
    item.textContent = `${ok ? "OK" : "FAIL"}: ${name}${message ? ` — ${message}` : ""}`;
    list.append(item);
    if (ok) passed++;
}

async function run() {
    try {
        if (frame.contentDocument?.readyState !== "complete") {
            await new Promise((resolve, reject) => {
                frame.addEventListener("load", resolve, { once: true });
                frame.addEventListener("error", reject, { once: true });
            });
        }

        const win = frame.contentWindow;
        await waitFor(() => win.practice06?.ready);
        await win.practice06.ready;

        const doc = frame.contentDocument;
        const controller = win.practice06.controller;

        record(
            "приложение завершило начальную загрузку",
            doc.querySelector("#list-state").dataset.state === "ready"
        );
        record(
            "адрес API показан в шапке",
            doc.querySelector("#api-address").textContent.includes("/api")
        );
        record(
            "категории загружены",
            doc.querySelectorAll("#task-category option").length >= 4
        );
        record(
            "исходные карточки отображаются",
            doc.querySelectorAll("#task-list .task-card").length === 6
        );
        record(
            "у каждой карточки есть три действия",
            [...doc.querySelectorAll("#task-list .task-card")].every(
                (x) => x.querySelectorAll("button[data-action]").length === 3
            )
        );
        record(
            "названия задач выводятся как текст",
            [...doc.querySelectorAll("#task-list .task-title")].every(
                (x) => x.childElementCount === 0
            )
        );

        await controller.applyFilters({ completed: true });
        await waitFor(() => doc.querySelector("#list-state").dataset.state === "ready");
        record(
            "фильтр completed=true оставляет выполненные задачи",
            [...doc.querySelectorAll("#task-list .task-card")].every((x) =>
                x.classList.contains("is-completed")
            )
        );

        await controller.applyFilters({});
        await waitFor(() => doc.querySelectorAll("#task-list .task-card").length === 6);
        record(
            "сброс фильтра возвращает общий список",
            doc.querySelectorAll("#task-list .task-card").length === 6
        );

        const before = controller.getState().tasks.length;
        const rejected = await controller.submit({ title: "   ", priority: "low", categoryId: 1 });
        record(
            "пустое название отклоняется до запроса",
            rejected === false && controller.getState().tasks.length === before
        );

        await controller.submit({
            title: "Браузерный тест создания",
            priority: "medium",
            categoryId: 1,
        });
        await waitFor(() => controller.getState().tasks.length === before + 1);
        const created = controller
            .getState()
            .tasks.find((x) => x.title === "Браузерный тест создания");
        record("форма создаёт задачу через API", Boolean(created));

        controller.beginEdit(created.id);
        await controller.submit({
            title: "Браузерный тест обновления",
            priority: "high",
            categoryId: 2,
        });
        await waitFor(() =>
            controller
                .getState()
                .tasks.some((x) => x.id === created.id && x.title === "Браузерный тест обновления")
        );
        record(
            "редактирование обновляет задачу на сервере",
            controller.getState().tasks.some((x) => x.id === created.id && x.priority === "high")
        );

        const task = controller.getState().tasks.find((x) => x.id === created.id);
        await controller.toggleTask(task.id);
        await waitFor(
            () => controller.getState().tasks.find((x) => x.id === task.id)?.completed === true
        );
        record(
            "переключение статуса подтверждается сервером",
            controller.getState().tasks.find((x) => x.id === task.id)?.completed === true
        );

        await controller.deleteTask(task.id);
        await waitFor(() => !controller.getState().tasks.some((x) => x.id === task.id));
        record(
            "удаление подтверждается сервером",
            !controller.getState().tasks.some((x) => x.id === task.id)
        );

        await controller.resetData();
        await waitFor(() => controller.getState().tasks.length === 6);
        record(
            "сброс восстанавливает исходные шесть задач",
            controller.getState().tasks.length === 6
        );

        await controller.refresh();
        await waitFor(() => doc.querySelector("#list-state").dataset.state === "ready");
        record(
            "повторная загрузка работает",
            doc.querySelector("#list-state").dataset.state === "ready"
        );
    } catch (error) {
        record("проверка браузера завершилась без исключения", false, error.message);
    }

    summary.textContent = `Всего: ${list.children.length}. Пройдено: ${passed}. Ошибок: ${list.children.length - passed}.`;
}

run();