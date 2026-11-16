const form = document.querySelector("#experiment-form");
const log = document.querySelector("#log");

form.addEventListener("submit", (event) => {
    event.preventDefault();

    const data = new FormData(form);
    const result = {
        defaultPrevented: event.defaultPrevented,
        id: data.get("id"),
        idType: typeof data.get("id"),
        title: data.get("title"),
        titleType: typeof data.get("title"),
    };

    log.textContent = JSON.stringify(result, null, 2);
});

form.querySelector('[name="title"]').addEventListener("input", (event) => {
    event.target.setCustomValidity(
        event.target.value.trim() ? "" : "Название не может состоять из пробелов."
    );
});