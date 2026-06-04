import React, { useState, useEffect, useRef } from 'react';
import './App.css';

const BACKEND_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://127.0.0.1:5000' : '');
const CATEGORIES = ['Food', 'Home', 'Fun', 'Work'];

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

const getLocalDateString = (date = new Date()) => {
  const offset = date.getTimezoneOffset();
  const localDate = new Date(date.getTime() - (offset * 60 * 1000));
  return localDate.toISOString().substring(0, 10);
};

const getLocalDatePart = (isoString) => {
  try {
    const date = new Date(isoString);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  } catch (e) {
    return isoString.substring(0, 10);
  }
};

function App() {
  const [expenses, setExpenses] = useState([]);
  const [budget, setBudget] = useState('2000');

  // Form input states
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Food');
  const [expenseDate, setExpenseDate] = useState(getLocalDateString());

  // Calendar and filter state
  const [selectedDate, setSelectedDate] = useState(null); // YYYY-MM-DD
  const [currentMonth, setCurrentMonth] = useState(new Date());

  // Toast notification state
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const toastTimeoutRef = useRef(null);
  const budgetTimeoutRef = useRef(null);

  const showNotification = (message, type = 'success') => {
    setToast({ show: true, message, type });

    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }

    toastTimeoutRef.current = setTimeout(() => {
      setToast((prev) => ({ ...prev, show: false }));
    }, 3000);
  };

  // Fetch initial data
  useEffect(() => {
    async function initData() {
      try {
        const [expRes, budRes] = await Promise.all([
          fetch(`${BACKEND_URL}/api/expenses`),
          fetch(`${BACKEND_URL}/api/budget`)
        ]);

        if (expRes.ok) {
          const expData = await expRes.json();
          setExpenses(expData);
        }
        if (budRes.ok) {
          const budData = await budRes.json();
          setBudget(budData.budget);
        }
      } catch (error) {
        console.error('Error fetching data from API:', error);
      }
    }
    initData();
  }, []);

  // Calculate stats
  const spent = expenses.reduce((sum, exp) => sum + exp.amount, 0);
  const budgetVal = Math.max(Number(budget) || 0, 0);
  const remaining = budgetVal - spent;
  const usagePercent = budgetVal > 0 ? Math.min((spent / budgetVal) * 100, 100) : 0;

  // Category totals
  const categorySummary = CATEGORIES.map((cat) => {
    const total = expenses
      .filter((exp) => exp.category === cat)
      .reduce((sum, exp) => sum + exp.amount, 0);
    return { category: cat, total };
  });

  // Handlers
  const handleBudgetChange = (e) => {
    const val = e.target.value;
    setBudget(val);

    if (budgetTimeoutRef.current) {
      clearTimeout(budgetTimeoutRef.current);
    }

    budgetTimeoutRef.current = setTimeout(async () => {
      try {
        await fetch(`${BACKEND_URL}/api/budget`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ budget: Number(val) || 0 })
        });
      } catch (error) {
        console.error('Error updating budget:', error);
      }
    }, 500);
  };

  const handleAddExpense = async (e) => {
    e.preventDefault();
    const amountNum = Number(amount);

    if (!name.trim() || isNaN(amountNum) || amountNum <= 0) {
      return;
    }

    // Combine selected local date string with current local time to form a complete timestamp
    const now = new Date();
    const timeString = now.toTimeString().split(' ')[0]; // HH:MM:SS
    const combinedDate = new Date(`${expenseDate}T${timeString}`);

    const newExpense = {
      id: crypto.randomUUID(),
      name: name.trim(),
      amount: amountNum,
      category,
      date: combinedDate.toISOString()
    };

    try {
      const response = await fetch(`${BACKEND_URL}/api/expenses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newExpense)
      });

      if (response.ok) {
        setExpenses((prev) => [newExpense, ...prev]);
        setName('');
        setAmount('');
        setExpenseDate(getLocalDateString());
        showNotification('Expense added successfully!', 'success');
      } else {
        showNotification('Failed to save expense to server.', 'error');
      }
    } catch (error) {
      console.error('Error saving expense:', error);
      showNotification('Network error: Could not connect to backend.', 'error');
    }
  };

  const handleDeleteExpense = async (id) => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/expenses/${id}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        setExpenses((prev) => prev.filter((exp) => exp.id !== id));
        showNotification('Expense deleted successfully!', 'success');
      } else {
        showNotification('Failed to delete expense from server.', 'error');
      }
    } catch (error) {
      console.error('Error deleting expense:', error);
      showNotification('Network error: Could not connect to backend.', 'error');
    }
  };

  const handleResetExpenses = async () => {
    if (!expenses.length || !confirm('Are you sure you want to reset all expenses?')) {
      return;
    }

    try {
      const response = await fetch(`${BACKEND_URL}/api/expenses`, {
        method: 'DELETE'
      });

      if (response.ok) {
        setExpenses([]);
        showNotification('All expenses cleared!', 'info');
      } else {
        showNotification('Failed to reset expenses on server.', 'error');
      }
    } catch (error) {
      console.error('Error resetting expenses:', error);
      showNotification('Network error: Could not connect to backend.', 'error');
    }
  };

  const handleDownloadCSV = () => {
    const headers = ['Name', 'Amount', 'Category', 'Date'];
    const rows = expenses.map((exp) => [
      exp.name,
      exp.amount.toFixed(2),
      exp.category,
      new Date(exp.date).toLocaleDateString()
    ]);

    const csvContent = [headers, ...rows]
      .map((row) => row.map((val) => `"${String(val).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'expenses.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  // Calendar and Date Filtering Logic
  const DAYS_OF_WEEK = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

  const getCalendarDays = () => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();

    const firstDayIndex = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const prevTotalDays = new Date(year, month, 0).getDate();

    const days = [];

    // Previous month padding days
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      days.push({
        dayNum: prevTotalDays - i,
        isCurrentMonth: false,
        dateString: null
      });
    }

    // Current month days
    for (let i = 1; i <= totalDays; i++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
      days.push({
        dayNum: i,
        isCurrentMonth: true,
        dateString: dateStr
      });
    }

    // Next month padding days to fill grid to 42 cells
    const remainingCells = 42 - days.length;
    for (let i = 1; i <= remainingCells; i++) {
      days.push({
        dayNum: i,
        isCurrentMonth: false,
        dateString: null
      });
    }

    return days;
  };

  const calendarDays = getCalendarDays();

  const filteredExpenses = selectedDate
    ? expenses.filter((exp) => getLocalDatePart(exp.date) === selectedDate)
    : expenses;

  return (
    <main className="app-shell">
      {/* Sidebar Panel */}
      <section className="summary-panel" aria-labelledby="dashboard-title">
        <div className="title-row">
          <div>
            <p className="eyebrow">Monthly Budget</p>
            <h1 id="dashboard-title">Expense Tracker</h1>
          </div>
          <button
            className="icon-button"
            onClick={handleResetExpenses}
            title="Reset all expenses"
            aria-label="Reset all expenses"
          >
            &#8634;
          </button>
        </div>

        <div className="budget-control">
          <span>Budget ($)</span>
          <input
            type="number"
            min="0"
            step="1"
            value={budget}
            onChange={handleBudgetChange}
          />
        </div>

        <div className="meter" aria-label="Budget usage">
          <span
            className="meter-bar"
            style={{
              width: `${usagePercent}%`,
              background: remaining < 0 ? 'var(--warning)' : 'var(--accent)'
            }}
          ></span>
        </div>

        <div className="stats-grid">
          <article>
            <span>Total Spent</span>
            <strong className="stat-highlight">{currencyFormatter.format(spent)}</strong>
          </article>
          <article>
            <span>Remaining</span>
            <strong
              className="stat-highlight"
              style={{ color: remaining < 0 ? 'var(--warning)' : 'var(--text)' }}
            >
              {currencyFormatter.format(remaining)}
            </strong>
          </article>
          <article>
            <span>Entries</span>
            <strong className="stat-highlight">{expenses.length}</strong>
          </article>
        </div>

        <div className="category-list" aria-label="Expenses by category">
          {categorySummary.map(({ category, total }) => (
            <div className="category-item" key={category}>
              <span>{category}</span>
              <strong>{currencyFormatter.format(total)}</strong>
            </div>
          ))}
        </div>
      </section>

      {/* Forms & Tables Panel */}
      <section className="entry-panel" aria-labelledby="entry-title">
        <h2 id="entry-title">Add Expense</h2>
        <form onSubmit={handleAddExpense}>
          <div className="form-fields">
            <div className="form-group full-width">
              <label htmlFor="expenseName">Name</label>
              <input
                id="expenseName"
                type="text"
                placeholder="Groceries"
                required
                maxLength={40}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label htmlFor="expenseAmount">Amount</label>
              <input
                id="expenseAmount"
                type="number"
                min="0.01"
                step="0.01"
                placeholder="25.00"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label htmlFor="expenseCategory">Category</label>
              <select
                id="expenseCategory"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="expenseDate">Date</label>
              <input
                id="expenseDate"
                type="date"
                required
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
              />
            </div>
          </div>

          <button className="primary-button" type="submit">Add Expense</button>
        </form>

        <div className="dashboard-workspace">
          {/* Expenses Table Section */}
          <div className="table-section">
            <div className="table-header">
              <div>
                <h2>
                  {selectedDate
                    ? `Expenses for ${new Date(selectedDate + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`
                    : 'Recent Expenses'}
                </h2>
                {selectedDate && <span className="filter-badge">Filter active</span>}
              </div>
              <div className="table-actions">
                {selectedDate && (
                  <button className="text-button clear-btn" onClick={() => setSelectedDate(null)} type="button">
                    Show All
                  </button>
                )}
                <button className="text-button" onClick={handleDownloadCSV} type="button">
                  Download CSV
                </button>
              </div>
            </div>

            <div className={`expense-table-wrap ${filteredExpenses.length > 0 ? 'has-rows' : ''}`}>
              {filteredExpenses.length > 0 ? (
                <table>
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Category</th>
                      <th>Amount</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredExpenses.map((exp) => (
                      <tr key={exp.id}>
                        <td>{exp.name}</td>
                        <td>{exp.category}</td>
                        <td>{currencyFormatter.format(exp.amount)}</td>
                        <td>
                          <button
                            className="delete-button"
                            type="button"
                            onClick={() => handleDeleteExpense(exp.id)}
                            aria-label={`Delete ${exp.name}`}
                            title="Delete expense"
                          >
                            &times;
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="empty-state">
                  {selectedDate ? 'No expenses on this date.' : 'No expenses yet. Add your first one above.'}
                </p>
              )}
            </div>
          </div>

          {/* Interactive Calendar Section */}
          <div className="calendar-card">
            <div className="calendar-header">
              <button
                type="button"
                className="cal-nav-btn"
                onClick={() => {
                  setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
                }}
                aria-label="Previous month"
              >
                &larr;
              </button>
              <h3>
                {currentMonth.toLocaleDateString('default', { month: 'long', year: 'numeric' })}
              </h3>
              <button
                type="button"
                className="cal-nav-btn"
                onClick={() => {
                  setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));
                }}
                aria-label="Next month"
              >
                &rarr;
              </button>
            </div>

            <div className="calendar-grid-header">
              {DAYS_OF_WEEK.map(day => (
                <div key={day} className="calendar-grid-day-name">{day}</div>
              ))}
            </div>

            <div className="calendar-grid-days">
              {calendarDays.map((day, idx) => {
                const isSelected = day.dateString && day.dateString === selectedDate;
                const dayExpenses = day.dateString
                  ? expenses.filter(e => getLocalDatePart(e.date) === day.dateString)
                  : [];
                const hasExpenses = dayExpenses.length > 0;
                const dayTotal = dayExpenses.reduce((sum, e) => sum + e.amount, 0);

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!day.isCurrentMonth}
                    onClick={() => {
                      if (day.dateString) {
                        setSelectedDate(selectedDate === day.dateString ? null : day.dateString);
                      }
                    }}
                    className={`calendar-day-cell ${!day.isCurrentMonth ? 'other-month' : ''} ${isSelected ? 'selected' : ''} ${hasExpenses ? 'has-expenses' : ''}`}
                    title={day.dateString ? `${day.dateString}: ${currencyFormatter.format(dayTotal)} spent` : undefined}
                  >
                    <span className="day-number">{day.dayNum}</span>
                    {hasExpenses && day.isCurrentMonth && (
                      <span className="day-badge"></span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Custom Toast Notification */}
      <div className={`toast-notification ${toast.type} ${toast.show ? 'show' : ''}`}>
        <span className="toast-icon">
          {toast.type === 'success' && '✓'}
          {toast.type === 'error' && '❌'}
          {toast.type === 'info' && 'ℹ️'}
        </span>
        <span className="toast-message">{toast.message}</span>
      </div>
    </main>
  );
}

export default App;
