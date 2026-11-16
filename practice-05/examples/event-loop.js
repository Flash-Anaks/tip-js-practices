console.log("A: синхронный код до Promise");
setTimeout(() => console.log("F: таймер"), 0);
Promise.resolve().then(() => console.log("D: первая микрозадача"));
console.log("B: синхронный код после регистрации таймера");
Promise.resolve().then(() => console.log("E: вторая микрозадача"));
console.log("C: конец текущего стека");
