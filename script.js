const STORAGE_KEY = "campusCashTransactions";

const form = document.querySelector("#transaction-form");
const descriptionInput = document.querySelector("#description");
const amountInput = document.querySelector("#amount");
const typeInput = document.querySelector("#type");
const categoryInput = document.querySelector("#category");
const dateInput = document.querySelector("#date");
const formMessage = document.querySelector("#form-message");
const balanceElement = document.querySelector("#balance");
const incomeElement = document.querySelector("#total-income");
const expensesElement = document.querySelector("#total-expenses");
const countElement = document.querySelector("#transaction-count");
const filterInput = document.querySelector("#filter");
const clearAllButton = document.querySelector("#clear-all");
const transactionList = document.querySelector("#transaction-list");
const emptyState = document.querySelector("#empty-state");
const chart = document.querySelector("#expense-chart");
const chartEmptyMessage = document.querySelector("#chart-empty-message");

let transactions = loadTransactions();
let messageTimer;

dateInput.value = getToday();
renderApp();

form.addEventListener("submit", addTransaction);
filterInput.addEventListener("change", renderTransactions);
transactionList.addEventListener("click", handleTransactionClick);
clearAllButton.addEventListener("click", clearAllTransactions);
window.addEventListener("resize", debounce(renderChart, 150));

function addTransaction(event) {
    event.preventDefault();

    const description = descriptionInput.value.trim();
    const amount = Number(amountInput.value);
    const type = typeInput.value;
    const category = categoryInput.value;
    const date = dateInput.value;

    if (!description || !Number.isFinite(amount) || amount <= 0 || !category || !date) {
        showMessage("Please complete every field correctly.", true);
        return;
    }

    const transaction = {
        id: createId(),
        description,
        amount,
        type,
        category,
        date
    };

    transactions.unshift(transaction);
    saveTransactions();
    renderApp();

    form.reset();
    typeInput.value = "expense";
    dateInput.value = getToday();
    descriptionInput.focus();
    showMessage("Transaction added successfully.");
}

function handleTransactionClick(event) {
    const deleteButton = event.target.closest(".delete-button");

    if (!deleteButton) {
        return;
    }

    const transactionId = deleteButton.dataset.id;
    transactions = transactions.filter((transaction) => transaction.id !== transactionId);
    saveTransactions();
    renderApp();
    showMessage("Transaction deleted.");
}

function clearAllTransactions() {
    if (transactions.length === 0) {
        showMessage("There are no transactions to clear.", true);
        return;
    }

    const confirmed = window.confirm(
        "Are you sure you want to delete all transactions? This cannot be undone."
    );

    if (!confirmed) {
        return;
    }

    transactions = [];
    saveTransactions();
    renderApp();
    showMessage("All transactions have been cleared.");
}

function renderApp() {
    renderSummary();
    renderTransactions();
    renderChart();
}

function renderSummary() {
    const income = transactions
        .filter((transaction) => transaction.type === "income")
        .reduce((total, transaction) => total + transaction.amount, 0);

    const expenses = transactions
        .filter((transaction) => transaction.type === "expense")
        .reduce((total, transaction) => total + transaction.amount, 0);

    const balance = income - expenses;

    balanceElement.textContent = formatCurrency(balance);
    incomeElement.textContent = formatCurrency(income);
    expensesElement.textContent = formatCurrency(expenses);
    countElement.textContent = transactions.length;

    balanceElement.style.color = balance < 0 ? "var(--expense)" : "var(--primary)";
}

function renderTransactions() {
    const selectedFilter = filterInput.value;
    const filteredTransactions = transactions.filter((transaction) => {
        return selectedFilter === "all" || transaction.type === selectedFilter;
    });

    transactionList.replaceChildren();
    emptyState.style.display = filteredTransactions.length === 0 ? "block" : "none";

    const emptyTitle = emptyState.querySelector("h3");
    const emptyText = emptyState.querySelector("p");

    if (transactions.length > 0 && filteredTransactions.length === 0) {
        emptyTitle.textContent = "No matching transactions";
        emptyText.textContent = "Try selecting a different transaction filter.";
    } else {
        emptyTitle.textContent = "No transactions yet";
        emptyText.textContent = "Your income and expenses will appear here.";
    }

    filteredTransactions.forEach((transaction) => {
        transactionList.append(createTransactionElement(transaction));
    });
}

function createTransactionElement(transaction) {
    const item = document.createElement("li");
    item.className = "transaction-item";

    const details = document.createElement("div");
    details.className = "transaction-details";

    const icon = document.createElement("div");
    icon.className = `transaction-type-icon ${transaction.type}`;
    icon.textContent = transaction.type === "income" ? "↗" : "↘";

    const textContainer = document.createElement("div");

    const name = document.createElement("p");
    name.className = "transaction-name";
    name.textContent = transaction.description;

    const meta = document.createElement("p");
    meta.className = "transaction-meta";
    meta.textContent = `${transaction.category} • ${formatDate(transaction.date)}`;

    textContainer.append(name, meta);
    details.append(icon, textContainer);

    const rightSide = document.createElement("div");
    rightSide.className = "transaction-right";

    const amount = document.createElement("p");
    amount.className = `transaction-amount ${transaction.type}`;
    amount.textContent = `${transaction.type === "income" ? "+" : "−"}${formatCurrency(
        transaction.amount
    )}`;

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "delete-button";
    deleteButton.dataset.id = transaction.id;
    deleteButton.setAttribute("aria-label", `Delete ${transaction.description}`);
    deleteButton.title = "Delete transaction";
    deleteButton.textContent = "×";

    rightSide.append(amount, deleteButton);
    item.append(details, rightSide);

    return item;
}

function renderChart() {
    const categoryTotals = transactions
        .filter((transaction) => transaction.type === "expense")
        .reduce((totals, transaction) => {
            totals[transaction.category] =
                (totals[transaction.category] || 0) + transaction.amount;
            return totals;
        }, {});

    const categories = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]);

    if (categories.length === 0) {
        chart.style.display = "none";
        chartEmptyMessage.style.display = "block";
        return;
    }

    chart.style.display = "block";
    chartEmptyMessage.style.display = "none";

    const bounds = chart.getBoundingClientRect();
    const width = Math.max(bounds.width, 280);
    const height = Math.max(bounds.height, 280);
    const pixelRatio = window.devicePixelRatio || 1;

    chart.width = width * pixelRatio;
    chart.height = height * pixelRatio;

    const context = chart.getContext("2d");
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    context.clearRect(0, 0, width, height);

    const colors = [
        "#42e67b",
        "#ff6b6b",
        "#f7c948",
        "#5da9ff",
        "#b983ff",
        "#ff9f43",
        "#2dd4bf",
        "#f472b6"
    ];

    const total = categories.reduce((sum, [, value]) => sum + value, 0);
    const smallScreen = width < 480;
    const centerX = smallScreen ? width / 2 : width * 0.3;
    const centerY = smallScreen ? 88 : height / 2;
    const radius = smallScreen ? 68 : Math.min(92, height * 0.32);
    const innerRadius = radius * 0.62;
    let startAngle = -Math.PI / 2;

    categories.forEach(([, value], index) => {
        const sliceAngle = (value / total) * Math.PI * 2;
        context.beginPath();
        context.arc(centerX, centerY, radius, startAngle, startAngle + sliceAngle);
        context.arc(
            centerX,
            centerY,
            innerRadius,
            startAngle + sliceAngle,
            startAngle,
            true
        );
        context.closePath();
        context.fillStyle = colors[index % colors.length];
        context.fill();
        startAngle += sliceAngle;
    });

    context.fillStyle = "#9eb5a6";
    context.font = "12px Segoe UI, Arial, sans-serif";
    context.textAlign = "center";
    context.fillText("Total spent", centerX, centerY - 7);

    context.fillStyle = "#f4fff7";
    context.font = "700 15px Segoe UI, Arial, sans-serif";
    context.fillText(formatCurrency(total), centerX, centerY + 16);

    categories.forEach(([category, value], index) => {
        const column = smallScreen ? index % 2 : 0;
        const row = smallScreen ? Math.floor(index / 2) : index;
        const legendX = smallScreen ? 18 + column * (width / 2) : width * 0.55;
        const legendY = smallScreen ? 185 + row * 27 : 34 + row * 31;

        context.fillStyle = colors[index % colors.length];
        context.fillRect(legendX, legendY, 10, 10);

        context.fillStyle = "#d9e8de";
        context.font = "12px Segoe UI, Arial, sans-serif";
        context.textAlign = "left";

        const shortenedCategory =
            category.length > 14 ? `${category.slice(0, 12)}…` : category;
        context.fillText(
            `${shortenedCategory} (${Math.round((value / total) * 100)}%)`,
            legendX + 17,
            legendY + 10
        );
    });
}

function loadTransactions() {
    try {
        const storedTransactions = JSON.parse(localStorage.getItem(STORAGE_KEY));
        return Array.isArray(storedTransactions) ? storedTransactions : [];
    } catch (error) {
        console.error("Could not load saved transactions:", error);
        return [];
    }
}

function saveTransactions() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}

function formatCurrency(amount) {
    const absoluteAmount = Math.abs(amount);
    return `GH₵${absoluteAmount.toLocaleString("en-GH", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    })}`;
}

function formatDate(date) {
    return new Date(`${date}T00:00:00`).toLocaleDateString("en-GH", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

function getToday() {
    const today = new Date();
    const timezoneOffset = today.getTimezoneOffset() * 60_000;
    return new Date(today.getTime() - timezoneOffset).toISOString().split("T")[0];
}

function createId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
        return window.crypto.randomUUID();
    }

    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function showMessage(message, isError = false) {
    window.clearTimeout(messageTimer);
    formMessage.textContent = message;
    formMessage.style.color = isError ? "var(--expense)" : "var(--primary)";

    messageTimer = window.setTimeout(() => {
        formMessage.textContent = "";
    }, 3000);
}

function debounce(callback, delay) {
    let timeoutId;

    return (...args) => {
        window.clearTimeout(timeoutId);
        timeoutId = window.setTimeout(() => callback(...args), delay);
    };
}