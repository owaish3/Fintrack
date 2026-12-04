
/* =========================================
   FINTRACK - PERSONAL FINANCE DASHBOARD
   Complete JavaScript Functionality
========================================= */

const STORAGE_KEY = "fintrack_transactions";
const BUDGET_KEY = "fintrack_monthly_budget";

let transactions = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
let monthlyBudget = Number(localStorage.getItem(BUDGET_KEY)) || 20000;
let editingTransactionId = null;

let spendingChart = null;
let categoryChart = null;
let monthlyTrendChart = null;

const $ = id => document.getElementById(id);

const COLORS = [
    "#16c784", "#60a5fa", "#a78bfa", "#f59e0b",
    "#f06464", "#22d3ee", "#ec4899", "#94a3b8"
];

const money = amount =>
    new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2
    }).format(Number(amount) || 0);

const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const escapeHTML = value =>
    String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);

function getMonthKey(date) {
    return String(date || "").slice(0, 7);
}

function isCurrentMonth(transaction) {
    return getMonthKey(transaction.date) === today().slice(0, 7);
}

function saveTransactions() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}

function saveBudget() {
    localStorage.setItem(BUDGET_KEY, String(monthlyBudget));
}

/* =========================================
   INITIALIZATION
========================================= */

function initializeDashboard() {
    const dateElement = $("currentDate");
    const transactionDate = $("transactionDate");

    if (dateElement) {
        dateElement.textContent = new Date().toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric"
        });
    }

    if (transactionDate) {
        transactionDate.value = today();
    }

    renderDashboard();
    initializeCharts();
}

/* =========================================
   MODAL AND EDIT TRANSACTION
========================================= */

function setModalMode(isEditing) {
    const modal = $("transactionModal");
    if (!modal) return;

    const heading = modal.querySelector("h2");
    const submitButton = $("transactionForm")?.querySelector('[type="submit"]');

    if (heading) {
        heading.textContent = isEditing
            ? "Edit Transaction"
            : "Add Transaction";
    }

    if (submitButton) {
        submitButton.textContent = isEditing
            ? "Save Changes"
            : "Add Transaction";
    }
}

function openModal() {
    const form = $("transactionForm");
    const modal = $("transactionModal");

    if (!form || !modal) return;

    editingTransactionId = null;
    form.reset();

    if ($("transactionDate")) {
        $("transactionDate").value = today();
    }

    setModalMode(false);
    modal.classList.add("show");
}

function editTransaction(id) {
    const transaction = transactions.find(t => t.id === id);

    if (!transaction) {
        alert("Transaction not found.");
        return;
    }

    const modal = $("transactionModal");
    if (!modal) return;

    editingTransactionId = id;

    $("transactionTitle").value = transaction.title;
    $("transactionAmount").value = transaction.amount;
    $("transactionType").value = transaction.type;

    const categorySelect = $("transactionCategory");

    if (categorySelect) {
        const existingOption = [...categorySelect.options].find(
            option => option.value === transaction.category
        );

        if (!existingOption) {
            const option = document.createElement("option");
            option.value = transaction.category;
            option.textContent = transaction.category;
            categorySelect.appendChild(option);
        }

        categorySelect.value = transaction.category;
    }

    $("transactionDate").value = transaction.date;

    setModalMode(true);
    modal.classList.add("show");
}

function closeModal() {
    $("transactionModal")?.classList.remove("show");
    editingTransactionId = null;
    setModalMode(false);
}

$("addTransactionBtn")?.addEventListener("click", openModal);
$("closeModal")?.addEventListener("click", closeModal);

$("transactionModal")?.addEventListener("click", event => {
    if (event.target === $("transactionModal")) {
        closeModal();
    }
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeModal();
});

/* =========================================
   ADD AND UPDATE TRANSACTION
========================================= */

$("transactionForm")?.addEventListener("submit", event => {
    event.preventDefault();

    const title = $("transactionTitle")?.value.trim();
    const amount = Number($("transactionAmount")?.value);
    const type = $("transactionType")?.value;
    const category = $("transactionCategory")?.value;
    const date = $("transactionDate")?.value;

    if (!title || !Number.isFinite(amount) || amount <= 0 || !date) {
        alert("Please enter valid transaction details.");
        return;
    }

    if (!["income", "expense"].includes(type)) {
        alert("Please select a valid transaction type.");
        return;
    }

    if (date > today() || !isValidDate(date)) {
        alert("Please enter a valid transaction date that is not in the future.");
        return;
    }

    const transactionData = {
        title,
        amount,
        type,
        category: category || "Other",
        date
    };

    if (editingTransactionId) {
        const index = transactions.findIndex(
            t => t.id === editingTransactionId
        );

        if (index === -1) {
            alert("Transaction not found.");
            closeModal();
            return;
        }

        transactions[index] = {
            ...transactions[index],
            ...transactionData
        };

    } else {
        transactions.push({
            id: crypto.randomUUID(),
            ...transactionData,
            createdAt: Date.now()
        });
    }

    saveTransactions();
    renderDashboard();
    updateCharts();
    closeModal();
});

/* =========================================
   DELETE TRANSACTION
========================================= */

function deleteTransaction(id) {
    if (!confirm("Are you sure you want to delete this transaction?")) {
        return;
    }

    transactions = transactions.filter(t => t.id !== id);

    saveTransactions();
    renderDashboard();
    updateCharts();
}

/* Make functions available to inline HTML buttons */
window.editTransaction = editTransaction;
window.deleteTransaction = deleteTransaction;

/* =========================================
   DASHBOARD
========================================= */

function renderDashboard() {
    updateMonthFilter();
    renderTransactions();
    updateBudget();
    updateStatistics();
}

/* =========================================
   STATISTICS
========================================= */

function updateStatistics() {
    const currentTransactions = transactions.filter(isCurrentMonth);

    const income = currentTransactions
        .filter(t => t.type === "income")
        .reduce((sum, t) => sum + Number(t.amount), 0);

    const expenses = currentTransactions
        .filter(t => t.type === "expense")
        .reduce((sum, t) => sum + Number(t.amount), 0);

    const balance = transactions.reduce((sum, t) => {
        return sum + (
            t.type === "income"
                ? Number(t.amount)
                : -Number(t.amount)
        );
    }, 0);

    const savings = income - expenses;

    if ($("totalBalance")) $("totalBalance").textContent = money(balance);
    if ($("totalIncome")) $("totalIncome").textContent = money(income);
    if ($("totalExpenses")) $("totalExpenses").textContent = money(expenses);
    if ($("totalSavings")) $("totalSavings").textContent = money(savings);

    updateAdvancedAnalytics(income, expenses, savings);
}

/* =========================================
   MONTH FILTER
========================================= */

function updateMonthFilter() {
    const filter = $("transactionMonthFilter");
    if (!filter) return;

    const selectedMonth = filter.value || "all";

    const months = [...new Set(
        transactions.map(t => getMonthKey(t.date))
    )].sort().reverse();

    filter.innerHTML = '<option value="all">All Months</option>';

    months.forEach(month => {
        const [year, monthNumber] = month.split("-");

        const label = new Date(
            Number(year),
            Number(monthNumber) - 1
        ).toLocaleDateString("en-IN", {
            month: "long",
            year: "numeric"
        });

        const option = document.createElement("option");
        option.value = month;
        option.textContent = label;

        filter.appendChild(option);
    });

    filter.value = months.includes(selectedMonth)
        ? selectedMonth
        : "all";
}

/* =========================================
   TRANSACTION SEARCH AND LIST
========================================= */

function renderTransactions() {
    const list = $("transactionList");
    if (!list) return;

    const searchText = $("transactionSearch")?.value.trim().toLowerCase() || "";
    const selectedMonth = $("transactionMonthFilter")?.value || "all";

    const filtered = transactions
        .map((transaction, index) => ({
            ...transaction,
            _index: index
        }))
        .filter(t => {
            const matchesSearch =
                String(t.title || "").toLowerCase().includes(searchText) ||
                String(t.category || "").toLowerCase().includes(searchText) ||
                String(t.type || "").toLowerCase().includes(searchText);

            const matchesMonth =
                selectedMonth === "all" ||
                getMonthKey(t.date) === selectedMonth;

            return matchesSearch && matchesMonth;
        });

    const sorted = filtered.sort((a, b) =>
        b.date.localeCompare(a.date) || b._index - a._index
    );

    if (sorted.length === 0) {
        list.innerHTML = `
            <tr>
                <td colspan="4" class="empty-state">
                    No matching transactions found.
                </td>
            </tr>
        `;
        return;
    }

    list.innerHTML = sorted.slice(0, 10).map(t => `
        <tr>
            <td>
                <span class="transaction-name">
                    ${escapeHTML(t.title)}
                </span>
            </td>

            <td>
                <span class="transaction-category">
                    ${escapeHTML(t.category)}
                </span>
            </td>

            <td>
                ${new Date(t.date + "T00:00:00").toLocaleDateString("en-IN")}
            </td>

            <td>
                <span class="${t.type === "income" ? "income-amount" : "expense-amount"}">
                    ${t.type === "income" ? "+" : "-"}${money(t.amount)}
                </span>

                <button
                    type="button"
                    onclick="editTransaction('${escapeHTML(t.id)}')"
                    title="Edit transaction"
                    aria-label="Edit ${escapeHTML(t.title)}"
                    style="background:none;border:none;color:#60a5fa;margin-left:8px;cursor:pointer;"
                >✎</button>

                <button
                    type="button"
                    onclick="deleteTransaction('${escapeHTML(t.id)}')"
                    title="Delete transaction"
                    aria-label="Delete ${escapeHTML(t.title)}"
                    style="background:none;border:none;color:#f06464;margin-left:8px;cursor:pointer;"
                >×</button>
            </td>
        </tr>
    `).join("");
}

$("transactionSearch")?.addEventListener("input", renderTransactions);
$("transactionMonthFilter")?.addEventListener("change", renderTransactions);

/* =========================================
   MONTHLY BUDGET
========================================= */

function updateBudget() {
    const expenses = transactions
        .filter(t => t.type === "expense" && isCurrentMonth(t))
        .reduce((sum, t) => sum + Number(t.amount), 0);

    const percentage = monthlyBudget > 0
        ? (expenses / monthlyBudget) * 100
        : 0;

    if ($("budgetSpent")) {
        $("budgetSpent").textContent = money(expenses);
    }

    if ($("budgetLimit")) {
        $("budgetLimit").textContent = `of ${money(monthlyBudget)}`;
    }

    const progress = $("budgetProgress");

    if (progress) {
        progress.style.width = `${Math.min(percentage, 100)}%`;

        progress.style.background =
            percentage >= 100 ? "#f06464" :
            percentage >= 80 ? "#f59e0b" :
            "#16c784";
    }

    if ($("budgetMessage")) {
        $("budgetMessage").textContent =
            percentage >= 100
                ? "You have exceeded your monthly budget!"
                : percentage >= 80
                    ? "Warning: You are approaching your budget limit."
                    : `You have used ${percentage.toFixed(1)}% of your monthly budget.`;
    }
}

$("editBudgetBtn")?.addEventListener("click", () => {
    const value = prompt(
        "Enter your monthly budget in INR:",
        monthlyBudget
    );

    if (value === null) return;

    const newBudget = Number(value);

    if (!Number.isFinite(newBudget) || newBudget <= 0) {
        alert("Please enter a valid budget greater than zero.");
        return;
    }

    monthlyBudget = newBudget;
    saveBudget();

    updateBudget();
    updateStatistics();
});

/* =========================================
   ADVANCED ANALYTICS
========================================= */

function updateAdvancedAnalytics(income, expenses, savings) {

    /* SAVINGS RATE */

    const savingsRateElement = $("savingsRate");
    const savingsMessage = $("savingsRateMessage");

    if (income > 0) {
        const rate = (savings / income) * 100;

        if (savingsRateElement) {
            savingsRateElement.textContent = rate.toFixed(1) + "%";
        }

        if (savingsMessage) {
            savingsMessage.textContent =
                rate >= 20
                    ? "Great! You are saving a healthy portion of your income."
                    : rate >= 0
                        ? "Try to increase your monthly savings."
                        : "Your expenses are higher than your income.";
        }
    } else {
        if (savingsRateElement) savingsRateElement.textContent = "N/A";

        if (savingsMessage) {
            savingsMessage.textContent =
                "Add income to calculate your savings rate.";
        }
    }

    /* FINANCIAL HEALTH SCORE */

    const scoreElement = $("healthScore");
    const healthMessage = $("healthMessage");

    if (income <= 0) {
        if (scoreElement) scoreElement.textContent = "N/A";

        if (healthMessage) {
            healthMessage.textContent =
                "Add income to calculate your financial health.";
        }
    } else {
        const savingsRate = (savings / income) * 100;

        const savingsScore = Math.max(
            0,
            Math.min(100, savingsRate * 2)
        );

        const budgetUsage = monthlyBudget > 0
            ? expenses / monthlyBudget
            : 1;

        const budgetScore = Math.max(
            0,
            Math.min(100, (1 - budgetUsage) * 100)
        );

        const score = Math.round(
            savingsScore * 0.7 + budgetScore * 0.3
        );

        if (scoreElement) {
            scoreElement.textContent = score + "/100";
        }

        if (healthMessage) {
            healthMessage.textContent =
                score >= 80 ? "Excellent financial habits!" :
                score >= 60 ? "Good progress. Keep it up!" :
                score >= 40 ? "There is room to improve." :
                "Review your spending and budget.";
        }
    }

    /* FINANCIAL INSIGHTS */

    const insights = [];

    if (income === 0 && expenses === 0) {
        insights.push("No income or expenses recorded this month yet.");
    } else {
        if (income > 0) {
            insights.push(`Your income this month is ${money(income)}.`);
        }

        if (expenses > 0) {
            insights.push(`You have spent ${money(expenses)} this month.`);
        }

        if (income > 0 && savings >= 0) {
            insights.push(`You have saved ${money(savings)} this month.`);
        } else if (income > 0 && savings < 0) {
            insights.push(`You spent ${money(Math.abs(savings))} more than your income.`);
        }

        if (expenses > monthlyBudget) {
            insights.push("You have exceeded your monthly budget.");
        } else if (expenses >= monthlyBudget * 0.8) {
            insights.push("You are approaching your monthly budget limit.");
        } else {
            insights.push("Your spending is currently within your budget.");
        }
    }

    const insightsContainer = $("financialInsights");

    if (insightsContainer) {
        insightsContainer.innerHTML = insights.map(insight => `
            <div class="insight-item">
                <span class="insight-dot"></span>
                <p>${escapeHTML(insight)}</p>
            </div>
        `).join("");
    }
}

/* =========================================
   CHART CONFIGURATION
========================================= */

if (typeof Chart !== "undefined") {
    Chart.defaults.color = "#8492a6";
    Chart.defaults.font.family = "Inter";
    Chart.defaults.font.size = 11;
}

function getLastMonths(count) {
    const result = [];
    const now = new Date();

    for (let i = count - 1; i >= 0; i--) {
        const date = new Date(
            now.getFullYear(),
            now.getMonth() - i,
            1
        );

        result.push({
            key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`,
            label: date.toLocaleDateString("en-IN", {
                month: "short",
                year: "2-digit"
            })
        });
    }

    return result;
}

/* =========================================
   MONTHLY INCOME VS EXPENSES CHART
========================================= */

function createSpendingChart() {
    const canvas = $("spendingChart");
    if (!canvas || typeof Chart === "undefined") return;

    const period = Number($("chartPeriod")?.value) || 6;
    const months = getLastMonths(period);

    const incomeData = months.map(month =>
        transactions
            .filter(t =>
                t.type === "income" &&
                getMonthKey(t.date) === month.key
            )
            .reduce((sum, t) => sum + Number(t.amount), 0)
    );

    const expenseData = months.map(month =>
        transactions
            .filter(t =>
                t.type === "expense" &&
                getMonthKey(t.date) === month.key
            )
            .reduce((sum, t) => sum + Number(t.amount), 0)
    );

    if (spendingChart) spendingChart.destroy();

    spendingChart = new Chart(canvas, {
        type: "bar",

        data: {
            labels: months.map(m => m.label),

            datasets: [
                {
                    label: "Income",
                    data: incomeData,
                    backgroundColor: "#16c784",
                    borderRadius: 5
                },
                {
                    label: "Expenses",
                    data: expenseData,
                    backgroundColor: "#f06464",
                    borderRadius: 5
                }
            ]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            interaction: {
                intersect: false,
                mode: "index"
            },

            plugins: {
                legend: {
                    position: "top",
                    align: "end",
                    labels: {
                        usePointStyle: true,
                        boxWidth: 8,
                        padding: 15
                    }
                },

                tooltip: {
                    callbacks: {
                        label: context =>
                            `${context.dataset.label}: ${money(context.raw)}`
                    }
                }
            },

            scales: {
                x: {
                    grid: { display: false },
                    border: { display: false }
                },

                y: {
                    beginAtZero: true,
                    border: { display: false },
                    grid: {
                        color: "rgba(255,255,255,0.06)"
                    },
                    ticks: {
                        callback: value =>
                            "₹" + Number(value).toLocaleString("en-IN")
                    }
                }
            }
        }
    });
}

/* =========================================
   CATEGORY DOUGHNUT CHART
========================================= */

function createCategoryChart() {
    const canvas = $("categoryChart");
    if (!canvas || typeof Chart === "undefined") return;

    const currentExpenses = transactions.filter(
        t => t.type === "expense" && isCurrentMonth(t)
    );

    const categoryTotals = {};

    currentExpenses.forEach(t => {
        categoryTotals[t.category] =
            (categoryTotals[t.category] || 0) + Number(t.amount);
    });

    const categories = Object.keys(categoryTotals);
    const amounts = categories.map(c => categoryTotals[c]);

    if (categoryChart) categoryChart.destroy();

    categoryChart = new Chart(canvas, {
        type: "doughnut",

        data: {
            labels: categories,

            datasets: [{
                data: amounts,
                backgroundColor: categories.map(
                    (_, index) => COLORS[index % COLORS.length]
                ),
                borderColor: "#151f30",
                borderWidth: 4,
                hoverOffset: 8
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: "72%",

            plugins: {
                legend: { display: false },

                tooltip: {
                    callbacks: {
                        label: context =>
                            `${context.label}: ${money(context.raw)}`
                    }
                }
            }
        }
    });

    const legend = $("categoryLegend");
    if (!legend) return;

    if (categories.length === 0) {
        legend.innerHTML = `
            <p class="empty-state" style="grid-column:1/-1;">
                No expenses this month.
            </p>
        `;
        return;
    }

    legend.innerHTML = categories.map((category, index) => `
        <div class="legend-item">
            <span
                class="legend-color"
                style="background:${COLORS[index % COLORS.length]}"
            ></span>
            <span>${escapeHTML(category)}</span>
        </div>
    `).join("");
}

/* =========================================
   MONTHLY SPENDING TREND CHART
========================================= */

function createMonthlyTrendChart() {
    const canvas = $("monthlyTrendChart");
    if (!canvas || typeof Chart === "undefined") return;

    const months = getLastMonths(6);

    const expenseData = months.map(month =>
        transactions
            .filter(t =>
                t.type === "expense" &&
                getMonthKey(t.date) === month.key
            )
            .reduce((sum, t) => sum + Number(t.amount), 0)
    );

    if (monthlyTrendChart) monthlyTrendChart.destroy();

    monthlyTrendChart = new Chart(canvas, {
        type: "line",

        data: {
            labels: months.map(month => month.label),

            datasets: [{
                label: "Monthly Expenses",
                data: expenseData,
                borderColor: "#16c784",
                backgroundColor: "rgba(22, 199, 132, 0.12)",
                fill: true,
                tension: 0.4,
                pointRadius: 4,
                pointHoverRadius: 7
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            plugins: {
                legend: { display: false },

                tooltip: {
                    callbacks: {
                        label: context =>
                            "Expenses: " + money(context.raw)
                    }
                }
            },

            scales: {
                x: {
                    grid: { display: false }
                },

                y: {
                    beginAtZero: true,
                    grid: {
                        color: "rgba(255,255,255,0.06)"
                    },
                    ticks: {
                        callback: value =>
                            "₹" + Number(value).toLocaleString("en-IN")
                    }
                }
            }
        }
    });
}

/* =========================================
   CHART INITIALIZATION AND UPDATES
========================================= */

function initializeCharts() {
    createSpendingChart();
    createCategoryChart();
    createMonthlyTrendChart();
}

function updateCharts() {
    createSpendingChart();
    createCategoryChart();
    createMonthlyTrendChart();
}

$("chartPeriod")?.addEventListener("change", createSpendingChart);

/* =========================================
   CSV EXPORT
========================================= */

$("exportBtn")?.addEventListener("click", () => {
    if (transactions.length === 0) {
        alert("There are no transactions to export.");
        return;
    }

    const headers = ["Title", "Amount", "Type", "Category", "Date"];

    const rows = transactions.map(t => [
        t.title,
        t.amount,
        t.type,
        t.category,
        t.date
    ]);

    const csv = [headers, ...rows]
        .map(row =>
            row.map(value =>
                `"${String(value).replace(/"/g, '""')}"`
            ).join(",")
        )
        .join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
        type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "fintrack-transactions.csv";
    link.click();

    URL.revokeObjectURL(url);
});

/* =========================================
   CSV IMPORT
========================================= */

$("csvInput")?.addEventListener("change", async event => {
    const file = event.target.files[0];
    if (!file) return;

    try {
        if (file.size > 5 * 1024 * 1024) {
            throw new Error("CSV file must be smaller than 5 MB.");
        }

        const rows = parseCSV(await file.text());

        if (rows.length < 2) {
            throw new Error("CSV file contains no transaction rows.");
        }

        const headers = rows[0].map(h =>
            h.trim()
                .replace(/^\uFEFF/, "")
                .toLowerCase()
                .replace(/[^a-z0-9]/g, "")
        );

        const findColumn = (...names) =>
            headers.findIndex(h => names.includes(h));

        const titleIndex = findColumn("title", "description", "name", "merchant");
        const amountIndex = findColumn("amount", "value");
        const typeIndex = findColumn("type", "transactiontype");
        const categoryIndex = findColumn("category");
        const dateIndex = findColumn("date", "transactiondate");

        if (titleIndex < 0 || amountIndex < 0 || dateIndex < 0) {
            throw new Error("Required columns: Title, Amount and Date.");
        }

        const imported = [];

        rows.slice(1).forEach(row => {
            if (!row.some(value => value.trim())) return;

            const title = row[titleIndex]?.trim();
            const amount = Number(row[amountIndex]);
            const date = normalizeDate(row[dateIndex]?.trim());

            const rawType = typeIndex >= 0
                ? row[typeIndex]?.trim().toLowerCase()
                : "expense";

            const type = rawType === "income" ? "income" : "expense";

            const category = categoryIndex >= 0
                ? row[categoryIndex]?.trim() || "Other"
                : "Other";

            if (
                !title ||
                !Number.isFinite(amount) ||
                amount <= 0 ||
                !date ||
                date > today()
            ) return;

            imported.push({
                id: crypto.randomUUID(),
                title,
                amount,
                type,
                category,
                date,
                createdAt: Date.now()
            });
        });

        if (imported.length === 0) {
            throw new Error("No valid transactions found in CSV.");
        }

        if (!confirm(`Import ${imported.length} transactions?`)) return;

        transactions.push(...imported);

        saveTransactions();
        renderDashboard();
        updateCharts();

        alert(`${imported.length} transactions imported successfully!`);

    } catch (error) {
        alert(error.message);
    } finally {
        event.target.value = "";
    }
});

/* =========================================
   CSV PARSER
========================================= */

function parseCSV(text) {
    const rows = [];
    let row = [];
    let field = "";
    let insideQuotes = false;

    for (let i = 0; i < text.length; i++) {
        const char = text[i];

        if (char === '"') {
            if (insideQuotes && text[i + 1] === '"') {
                field += '"';
                i++;
            } else {
                insideQuotes = !insideQuotes;
            }
        } else if (char === "," && !insideQuotes) {
            row.push(field);
            field = "";
        } else if ((char === "\n" || char === "\r") && !insideQuotes) {
            if (char === "\r" && text[i + 1] === "\n") i++;

            row.push(field);
            rows.push(row);
            row = [];
            field = "";
        } else {
            field += char;
        }
    }

    if (insideQuotes) {
        throw new Error("CSV contains an unclosed quotation mark.");
    }

    if (field.length || row.length) {
        row.push(field);
        rows.push(row);
    }

    return rows;
}

/* =========================================
   DATE VALIDATION AND NORMALIZATION
========================================= */

function isValidDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(year, month - 1, day);

    return (
        date.getFullYear() === year &&
        date.getMonth() === month - 1 &&
        date.getDate() === day
    );
}

function normalizeDate(value) {
    if (!value) return null;

    let match;
    let normalized;

    // YYYY-MM-DD or YYYY-M-D
    if ((match = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) {
        const [, year, month, day] = match;

        normalized =
            `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
    }

    // DD/MM/YYYY or DD-MM-YYYY
    else if ((match = value.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/))) {
        const [, day, month, year] = match;

        normalized =
            `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
    }

    else {
        return null;
    }

    return isValidDate(normalized) ? normalized : null;
}

/* =========================================
   VIEW ALL TRANSACTIONS
========================================= */

$("viewAllBtn")?.addEventListener("click", () => {
    const sorted = [...transactions].sort((a, b) =>
        b.date.localeCompare(a.date)
    );

    if (sorted.length === 0) {
        alert("No transactions available yet.");
        return;
    }

    alert(
        sorted.map(t =>
            `${t.date} | ${t.title} | ${t.category} | ${t.type} | ${money(t.amount)}`
        ).join("\n")
    );
});

/* =========================================
   START APPLICATION
========================================= */

initializeDashboard();
