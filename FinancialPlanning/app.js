// ── STATE & STORAGE ──────────────────────────────────────
const STORAGE_KEY = 'finplan_v1';

const EXPENSE_CATS = ['Alimentação', 'Moradia', 'Transporte', 'Lazer', 'Saúde', 'Educação', 'Outros'];
const INCOME_CATS  = ['Salário', 'Freelance', 'Investimentos', 'Outros'];

let state = { transactions: [], budgets: [], goals: [] };
let charts = {};

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) state = { ...state, ...JSON.parse(saved) };
  } catch (e) {}
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

// ── HELPERS ──────────────────────────────────────────────
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function fmt(value) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
}

function fmtDate(d) {
  const [y, m, day] = d.split('-');
  return `${day}/${m}/${y}`;
}

function currentMonth() {
  return new Date().toISOString().slice(0, 7);
}

function monthLabel(str) {
  const [y, m] = str.split('-');
  const names = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
  return `${names[parseInt(m) - 1]}/${y}`;
}

function txByMonth(month) {
  return state.transactions.filter(t => t.date.startsWith(month));
}

function monthIncome(month) {
  return txByMonth(month).filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
}

function monthExpenses(month) {
  return txByMonth(month).filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
}

function totalBalance() {
  return state.transactions.reduce((s, t) => s + (t.type === 'income' ? t.amount : -t.amount), 0);
}

function catExpenses(month, cat) {
  return txByMonth(month)
    .filter(t => t.type === 'expense' && t.category === cat)
    .reduce((s, t) => s + t.amount, 0);
}

function getBudget(month, cat) {
  return state.budgets.find(b => b.month === month && b.category === cat);
}

function pctColor(pct) {
  return pct >= 100 ? '#ef4444' : pct >= 80 ? '#f59e0b' : '#10b981';
}

// ── NAVIGATION ───────────────────────────────────────────
let activePage = 'dashboard';

function navigate(page) {
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
  document.querySelector(`[data-page="${page}"]`).classList.add('active');
  document.querySelectorAll('.page').forEach(el => el.classList.remove('active'));
  document.getElementById(`page-${page}`).classList.add('active');
  activePage = page;
  renderPage(page);
}

function renderPage(page) {
  const map = {
    dashboard:    renderDashboard,
    transactions: renderTransactions,
    budget:       renderBudget,
    goals:        renderGoals,
    reports:      renderReports,
    timeline:     renderTimeline,
  };
  map[page]?.();
}

// ── MODAL ────────────────────────────────────────────────
function openModal(title, html) {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = html;
  document.getElementById('modal').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('modal').classList.add('hidden');
}

// ── DASHBOARD ────────────────────────────────────────────
function renderDashboard() {
  const month = currentMonth();
  const income   = monthIncome(month);
  const expenses = monthExpenses(month);
  const balance  = totalBalance();
  const savings  = income - expenses;

  const recent = [...state.transactions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);

  const budgetRows = EXPENSE_CATS.map(cat => {
    const spent  = catExpenses(month, cat);
    const budget = getBudget(month, cat);
    if (!budget) return '';
    const pct = Math.min((spent / budget.limit) * 100, 100);
    return `
      <div class="budget-mini">
        <div class="budget-mini-header">
          <span>${cat}</span>
          <span>${fmt(spent)} / ${fmt(budget.limit)}</span>
        </div>
        <div class="progress-bar">
          <div class="progress-fill" style="width:${pct}%;background:${pctColor(pct)}"></div>
        </div>
      </div>`;
  }).join('');

  const goalRows = state.goals.slice(0, 3).map(g => {
    const pct = Math.min((g.currentAmount / g.targetAmount) * 100, 100);
    return `
      <div class="goal-mini">
        <div class="goal-mini-header"><span>${g.name}</span><span>${pct.toFixed(0)}%</span></div>
        <div class="progress-bar">
          <div class="progress-fill" style="width:${pct}%;background:#6366f1"></div>
        </div>
        <div class="goal-mini-values">${fmt(g.currentAmount)} de ${fmt(g.targetAmount)}</div>
      </div>`;
  }).join('');

  const recentRows = recent.length
    ? recent.map(t => `
        <div class="transaction-item">
          <div class="transaction-info">
            <span class="transaction-category">${t.category}</span>
            <span class="transaction-desc">${t.description || '—'}</span>
            <span class="transaction-date">${fmtDate(t.date)}</span>
          </div>
          <span class="transaction-amount ${t.type === 'income' ? 'positive' : 'negative'}">
            ${t.type === 'income' ? '+' : '−'}${fmt(t.amount)}
          </span>
        </div>`).join('')
    : '<p class="empty-state">Nenhuma transação ainda.</p>';

  document.getElementById('page-dashboard').innerHTML = `
    <div class="page-header">
      <h1>Dashboard</h1>
      <span class="month-badge">${monthLabel(month)}</span>
    </div>

    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-label">Saldo Total</div>
        <div class="stat-value ${balance >= 0 ? 'positive' : 'negative'}">${fmt(balance)}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Receitas do Mês</div>
        <div class="stat-value positive">${fmt(income)}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Despesas do Mês</div>
        <div class="stat-value negative">${fmt(expenses)}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Economia do Mês</div>
        <div class="stat-value ${savings >= 0 ? 'positive' : 'negative'}">${fmt(savings)}</div>
      </div>
    </div>

    <div class="dashboard-grid">
      <div class="card">
        <div class="card-title">Orçamento do Mês</div>
        ${budgetRows || '<p class="empty-state">Nenhum limite definido ainda.</p>'}
      </div>
      <div class="card">
        <div class="card-title">Metas</div>
        ${goalRows || '<p class="empty-state">Nenhuma meta criada ainda.</p>'}
      </div>
    </div>

    <div class="card">
      <div class="card-title">Últimas Transações</div>
      ${recentRows}
    </div>`;
}

// ── TRANSACTIONS ─────────────────────────────────────────
let txFilter = { month: currentMonth(), type: 'all', category: 'all' };

function renderTransactions() {
  const filtered = state.transactions
    .filter(t => {
      if (txFilter.month && !t.date.startsWith(txFilter.month)) return false;
      if (txFilter.type !== 'all' && t.type !== txFilter.type) return false;
      if (txFilter.category !== 'all' && t.category !== txFilter.category) return false;
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  const allCats = [...INCOME_CATS, ...EXPENSE_CATS].filter((c, i, a) => a.indexOf(c) === i);
  const catOpts = allCats.map(c =>
    `<option value="${c}" ${txFilter.category === c ? 'selected' : ''}>${c}</option>`
  ).join('');

  const rows = filtered.length
    ? filtered.map(t => `
        <div class="transaction-row">
          <div class="tx-date">${fmtDate(t.date)}</div>
          <div class="tx-category">
            <span class="badge badge-${t.type === 'income' ? 'income' : 'expense'}">${t.category}</span>
          </div>
          <div class="tx-desc">${t.description || '—'}</div>
          <div class="tx-amount ${t.type === 'income' ? 'positive' : 'negative'}">
            ${t.type === 'income' ? '+' : '−'}${fmt(t.amount)}
          </div>
          <div class="tx-actions">
            <button class="btn-icon" onclick="deleteTransaction('${t.id}')">🗑️</button>
          </div>
        </div>`).join('')
    : '<p class="empty-state centered">Nenhuma transação encontrada.</p>';

  document.getElementById('page-transactions').innerHTML = `
    <div class="page-header">
      <h1>Transações</h1>
      <button class="btn-primary" onclick="openAddTransaction()">+ Nova Transação</button>
    </div>

    <div class="filter-bar">
      <input type="month" value="${txFilter.month}" class="filter-input"
        onchange="txFilter.month=this.value;renderTransactions()">
      <select class="filter-input" onchange="txFilter.type=this.value;renderTransactions()">
        <option value="all" ${txFilter.type==='all'?'selected':''}>Todos</option>
        <option value="income" ${txFilter.type==='income'?'selected':''}>Receitas</option>
        <option value="expense" ${txFilter.type==='expense'?'selected':''}>Despesas</option>
      </select>
      <select class="filter-input" onchange="txFilter.category=this.value;renderTransactions()">
        <option value="all">Todas categorias</option>
        ${catOpts}
      </select>
    </div>

    <div class="card">
      <div class="transaction-header">
        <span>Data</span><span>Categoria</span><span>Descrição</span><span>Valor</span><span></span>
      </div>
      ${rows}
    </div>`;
}

function openAddTransaction() {
  const today = new Date().toISOString().split('T')[0];
  openModal('Nova Transação', `
    <form onsubmit="submitTransaction(event)">
      <div class="form-group">
        <label>Tipo</label>
        <div class="radio-group">
          <label class="radio-label">
            <input type="radio" name="type" value="expense" checked onchange="updateCatOptions(this.value)"> Despesa
          </label>
          <label class="radio-label">
            <input type="radio" name="type" value="income" onchange="updateCatOptions(this.value)"> Receita
          </label>
        </div>
      </div>
      <div class="form-group">
        <label>Data</label>
        <input type="date" name="txdate" value="${today}" required class="form-input">
      </div>
      <div class="form-group">
        <label>Categoria</label>
        <select name="category" id="cat-select" required class="form-input">
          ${EXPENSE_CATS.map(c => `<option>${c}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>Descrição</label>
        <input type="text" name="description" placeholder="Ex: Supermercado" class="form-input">
      </div>
      <div class="form-group">
        <label>Valor (R$)</label>
        <input type="number" name="amount" min="0.01" step="0.01" required placeholder="0,00" class="form-input">
      </div>
      <div class="form-actions">
        <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
        <button type="submit" class="btn-primary">Salvar</button>
      </div>
    </form>`);
}

function updateCatOptions(type) {
  const sel = document.getElementById('cat-select');
  if (!sel) return;
  const cats = type === 'income' ? INCOME_CATS : EXPENSE_CATS;
  sel.innerHTML = cats.map(c => `<option>${c}</option>`).join('');
}

function submitTransaction(e) {
  e.preventDefault();
  const f = e.target;
  state.transactions.push({
    id: uid(),
    type: f.querySelector('[name="type"]:checked').value,
    date: f.txdate.value,
    category: f.category.value,
    description: f.description.value.trim(),
    amount: parseFloat(f.amount.value),
  });
  saveState();
  closeModal();
  renderTransactions();
}

function deleteTransaction(id) {
  if (!confirm('Remover esta transação?')) return;
  state.transactions = state.transactions.filter(t => t.id !== id);
  saveState();
  renderTransactions();
}

// ── BUDGET ───────────────────────────────────────────────
let budgetMonth = currentMonth();

function renderBudget() {
  const cards = EXPENSE_CATS.map(cat => {
    const spent  = catExpenses(budgetMonth, cat);
    const budget = getBudget(budgetMonth, cat);
    const limit  = budget ? budget.limit : 0;
    const pct    = limit > 0 ? Math.min((spent / limit) * 100, 100) : 0;
    const status = limit === 0 ? 'none' : pct >= 100 ? 'over' : pct >= 80 ? 'warning' : '';

    return `
      <div class="budget-card ${status}">
        <div class="budget-card-header">
          <h4>${cat}</h4>
          <button class="btn-sm" onclick="openSetBudget('${cat}')">
            ${limit > 0 ? 'Editar' : 'Definir Limite'}
          </button>
        </div>
        ${limit > 0 ? `
          <div class="budget-amounts">
            <span>Gasto: <strong>${fmt(spent)}</strong></span>
            <span>Limite: <strong>${fmt(limit)}</strong></span>
          </div>
          <div class="progress-bar">
            <div class="progress-fill" style="width:${pct}%;background:${pctColor(pct)}"></div>
          </div>
          <div class="budget-pct">${pct.toFixed(0)}% utilizado</div>
        ` : `
          <div class="budget-no-limit">
            <span>Gasto: ${fmt(spent)}</span>
            <span class="no-limit-label">Sem limite</span>
          </div>
        `}
      </div>`;
  }).join('');

  document.getElementById('page-budget').innerHTML = `
    <div class="page-header">
      <h1>Orçamento</h1>
      <input type="month" value="${budgetMonth}" class="filter-input"
        onchange="budgetMonth=this.value;renderBudget()">
    </div>
    <div class="budget-grid">${cards}</div>`;
}

function openSetBudget(cat) {
  const b = getBudget(budgetMonth, cat);
  openModal(`Limite — ${cat}`, `
    <form onsubmit="submitBudget(event,'${cat}')">
      <div class="form-group">
        <label>Limite mensal (R$)</label>
        <input type="number" name="limit" min="0" step="0.01" required
          value="${b ? b.limit : ''}" placeholder="0,00" class="form-input" autofocus>
      </div>
      <div class="form-actions">
        <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
        <button type="submit" class="btn-primary">Salvar</button>
      </div>
    </form>`);
}

function submitBudget(e, cat) {
  e.preventDefault();
  const limit = parseFloat(e.target.limit.value);
  const idx = state.budgets.findIndex(b => b.month === budgetMonth && b.category === cat);
  if (idx >= 0) {
    state.budgets[idx].limit = limit;
  } else {
    state.budgets.push({ month: budgetMonth, category: cat, limit });
  }
  saveState();
  closeModal();
  renderBudget();
}

// ── GOALS ────────────────────────────────────────────────
function renderGoals() {
  const cards = state.goals.length
    ? state.goals.map(g => {
        const pct  = Math.min((g.currentAmount / g.targetAmount) * 100, 100);
        const left = g.targetAmount - g.currentAmount;
        const done = left <= 0;
        return `
          <div class="goal-card">
            <div class="goal-card-header">
              <h3>${g.name}</h3>
              <div class="goal-actions">
                <button class="btn-sm" onclick="openContribution('${g.id}')">+ Aportar</button>
                <button class="btn-icon" onclick="deleteGoal('${g.id}')">🗑️</button>
              </div>
            </div>
            ${g.description ? `<p class="goal-desc">${g.description}</p>` : ''}
            <div class="goal-values">
              <div>
                <div class="goal-label">Acumulado</div>
                <div class="goal-amount">${fmt(g.currentAmount)}</div>
              </div>
              <div>
                <div class="goal-label">Meta</div>
                <div class="goal-amount">${fmt(g.targetAmount)}</div>
              </div>
              <div>
                <div class="goal-label">Restante</div>
                <div class="goal-amount ${done ? 'goal-achieved' : ''}">${done ? '✓ Atingida!' : fmt(left)}</div>
              </div>
            </div>
            <div class="progress-bar large">
              <div class="progress-fill" style="width:${pct}%;background:${done ? '#10b981' : '#6366f1'}"></div>
            </div>
            <div class="goal-footer">
              <span>${pct.toFixed(1)}% concluído</span>
              ${g.deadline ? `<span>Prazo: ${fmtDate(g.deadline)}</span>` : ''}
            </div>
          </div>`;
      }).join('')
    : '<p class="empty-state centered">Nenhuma meta criada ainda. Crie a sua primeira!</p>';

  document.getElementById('page-goals').innerHTML = `
    <div class="page-header">
      <h1>Metas Financeiras</h1>
      <button class="btn-primary" onclick="openAddGoal()">+ Nova Meta</button>
    </div>
    <div class="goals-grid">${cards}</div>`;
}

function openAddGoal() {
  openModal('Nova Meta', `
    <form onsubmit="submitGoal(event)">
      <div class="form-group">
        <label>Nome da Meta</label>
        <input type="text" name="name" required placeholder="Ex: Reserva de Emergência" class="form-input">
      </div>
      <div class="form-group">
        <label>Valor Alvo (R$)</label>
        <input type="number" name="target" min="0.01" step="0.01" required placeholder="0,00" class="form-input">
      </div>
      <div class="form-group">
        <label>Valor Inicial (R$)</label>
        <input type="number" name="current" min="0" step="0.01" value="0" class="form-input">
      </div>
      <div class="form-group">
        <label>Prazo (opcional)</label>
        <input type="date" name="deadline" class="form-input">
      </div>
      <div class="form-group">
        <label>Descrição (opcional)</label>
        <textarea name="description" placeholder="Detalhes da meta..." class="form-input" rows="2"></textarea>
      </div>
      <div class="form-actions">
        <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
        <button type="submit" class="btn-primary">Criar Meta</button>
      </div>
    </form>`);
}

function submitGoal(e) {
  e.preventDefault();
  const f = e.target;
  state.goals.push({
    id: uid(),
    name: f.name.value.trim(),
    targetAmount:  parseFloat(f.target.value),
    currentAmount: parseFloat(f.current.value) || 0,
    deadline: f.deadline.value || null,
    description: f.description.value.trim(),
  });
  saveState();
  closeModal();
  renderGoals();
}

function openContribution(id) {
  const g = state.goals.find(x => x.id === id);
  openModal(`Aporte — ${g.name}`, `
    <form onsubmit="submitContribution(event,'${id}')">
      <div class="form-group">
        <label>Valor do Aporte (R$)</label>
        <input type="number" name="amount" min="0.01" step="0.01" required
          placeholder="0,00" class="form-input" autofocus>
      </div>
      <div class="form-actions">
        <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
        <button type="submit" class="btn-primary">Aportar</button>
      </div>
    </form>`);
}

function submitContribution(e, id) {
  e.preventDefault();
  const g = state.goals.find(x => x.id === id);
  if (g) {
    g.currentAmount = Math.min(g.currentAmount + parseFloat(e.target.amount.value), g.targetAmount);
    saveState();
  }
  closeModal();
  renderGoals();
}

function deleteGoal(id) {
  if (!confirm('Remover esta meta?')) return;
  state.goals = state.goals.filter(g => g.id !== id);
  saveState();
  renderGoals();
}

// ── REPORTS ──────────────────────────────────────────────
function renderReports() {
  document.getElementById('page-reports').innerHTML = `
    <div class="page-header"><h1>Relatórios</h1></div>
    <div class="reports-grid">
      <div class="card">
        <div class="card-title">Despesas por Categoria (Mês Atual)</div>
        <div class="chart-container"><canvas id="chart-cat"></canvas></div>
      </div>
      <div class="card">
        <div class="card-title">Receitas vs Despesas (Últimos 6 Meses)</div>
        <div class="chart-container"><canvas id="chart-bar"></canvas></div>
      </div>
      <div class="card full-width">
        <div class="card-title">Saldo Acumulado ao Longo do Tempo</div>
        <div class="chart-container"><canvas id="chart-line"></canvas></div>
      </div>
    </div>`;

  Object.values(charts).forEach(c => c.destroy());
  charts = {};

  buildCategoryChart();
  buildBarChart();
  buildLineChart();
}

function buildCategoryChart() {
  const month = currentMonth();
  const data  = EXPENSE_CATS.map(c => catExpenses(month, c));
  if (!data.some(v => v > 0)) {
    document.getElementById('chart-cat').parentElement.innerHTML =
      '<p class="empty-state centered">Sem despesas no mês atual.</p>';
    return;
  }
  charts.cat = new Chart(document.getElementById('chart-cat'), {
    type: 'doughnut',
    data: {
      labels: EXPENSE_CATS,
      datasets: [{
        data,
        backgroundColor: ['#f59e0b','#3b82f6','#8b5cf6','#ec4899','#10b981','#06b6d4','#94a3b8'],
        borderWidth: 2,
        borderColor: '#fff',
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'right' },
        tooltip: { callbacks: { label: ctx => ` ${fmt(ctx.parsed)}` } },
      },
    },
  });
}

function buildBarChart() {
  const months = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(d.toISOString().slice(0, 7));
  }
  charts.bar = new Chart(document.getElementById('chart-bar'), {
    type: 'bar',
    data: {
      labels: months.map(monthLabel),
      datasets: [
        { label: 'Receitas',  data: months.map(monthIncome),    backgroundColor: '#10b981' },
        { label: 'Despesas',  data: months.map(monthExpenses),  backgroundColor: '#ef4444' },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { tooltip: { callbacks: { label: ctx => ` ${fmt(ctx.parsed.y)}` } } },
      scales: { y: { ticks: { callback: v => fmt(v) } } },
    },
  });
}

function buildLineChart() {
  if (!state.transactions.length) {
    document.getElementById('chart-line').parentElement.innerHTML =
      '<p class="empty-state centered">Sem transações para exibir.</p>';
    return;
  }
  const sorted = [...state.transactions].sort((a, b) => a.date.localeCompare(b.date));
  let bal = 0;
  const labels = [], data = [];
  sorted.forEach(t => {
    bal += t.type === 'income' ? t.amount : -t.amount;
    labels.push(fmtDate(t.date));
    data.push(bal);
  });
  charts.line = new Chart(document.getElementById('chart-line'), {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'Saldo',
        data,
        borderColor: '#6366f1',
        backgroundColor: 'rgba(99,102,241,0.1)',
        fill: true,
        tension: 0.4,
        pointRadius: 3,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { tooltip: { callbacks: { label: ctx => ` ${fmt(ctx.parsed.y)}` } } },
      scales: { y: { ticks: { callback: v => fmt(v) } } },
    },
  });
}

// ── TIMELINE / FINANCIAL PLANNING ────────────────────────
const PROJ_KEY = 'finplan_proj';
let projConfig = {
  returnRate: 0.8,
  horizon: 240,
  incomeGrowth: 5,
  expenseInflation: 4,
  currentAge: 30,
  retirementAge: 65,
};

function loadProjConfig() {
  try {
    const s = localStorage.getItem(PROJ_KEY);
    if (s) projConfig = { ...projConfig, ...JSON.parse(s) };
  } catch (e) {}
}

function saveProjConfig() {
  localStorage.setItem(PROJ_KEY, JSON.stringify(projConfig));
}

function calcDiagnosis() {
  const balance = totalBalance();

  const now = new Date();
  const candidates = [];
  for (let i = 0; i < 6; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    candidates.push(d.toISOString().slice(0, 7));
  }
  const active = candidates.filter(m => txByMonth(m).length > 0);

  let avgIncome = 0, avgExpenses = 0, avgSavings = 0, savingsRate = 0;
  if (active.length > 0) {
    avgIncome   = active.reduce((s, m) => s + monthIncome(m), 0)   / active.length;
    avgExpenses = active.reduce((s, m) => s + monthExpenses(m), 0) / active.length;
    avgSavings  = avgIncome - avgExpenses;
    savingsRate = avgIncome > 0 ? (avgSavings / avgIncome) * 100 : 0;
  }

  const emergencyTarget = avgExpenses * 6;
  const emergencyMonths = avgExpenses > 0 ? balance / avgExpenses : 0;

  // Regra dos 25× (4% rule): patrimônio necessário para IF
  const ifTarget   = avgExpenses * 12 * 25;
  const ifProgress = ifTarget > 0 ? Math.min((balance / ifTarget) * 100, 100) : 0;

  return { balance, avgIncome, avgExpenses, avgSavings, savingsRate, emergencyTarget, emergencyMonths, ifTarget, ifProgress };
}

function calcProjection(d) {
  const r = projConfig.returnRate / 100;
  const incomeGrowthMonthly  = Math.pow(1 + projConfig.incomeGrowth     / 100, 1 / 12) - 1;
  const inflationMonthly     = Math.pow(1 + projConfig.expenseInflation  / 100, 1 / 12) - 1;
  const n = projConfig.horizon;

  const patrimonyValues = [d.balance];
  const incomeValues    = [d.avgIncome];
  const expenseValues   = [d.avgExpenses];

  let bal      = d.balance;
  let income   = d.avgIncome;
  let expenses = d.avgExpenses;

  for (let i = 1; i <= n; i++) {
    income   *= (1 + incomeGrowthMonthly);
    expenses *= (1 + inflationMonthly);
    const savings = income - expenses;
    bal = bal * (1 + r) + savings;
    patrimonyValues.push(Math.round(bal * 100) / 100);
    incomeValues.push(Math.round(income * 100) / 100);
    expenseValues.push(Math.round(expenses * 100) / 100);
  }

  return { patrimonyValues, incomeValues, expenseValues };
}

function calcMilestones(d, patrimonyValues) {
  const now = new Date();
  const milestones = [];

  if (d.emergencyTarget > 0 && d.balance < d.emergencyTarget) {
    const idx = patrimonyValues.findIndex(v => v >= d.emergencyTarget);
    if (idx > 0) {
      milestones.push({
        type: 'emergency', icon: '🛡️',
        label: 'Reserva de Emergência completa',
        monthsFromNow: idx,
        date: new Date(now.getFullYear(), now.getMonth() + idx, 1),
        patrimony: patrimonyValues[idx],
      });
    }
  }

  if (d.ifTarget > 0) {
    const idx = patrimonyValues.findIndex(v => v >= d.ifTarget);
    if (idx > 0) {
      const ifDate = new Date(now.getFullYear(), now.getMonth() + idx, 1);
      const ageAtIF = projConfig.currentAge > 0
        ? (projConfig.currentAge + idx / 12).toFixed(1)
        : null;
      milestones.push({
        type: 'if', icon: '🏁',
        label: 'Independência Financeira',
        monthsFromNow: idx,
        date: ifDate,
        patrimony: patrimonyValues[idx],
        sub: ageAtIF ? `aos ${ageAtIF} anos de idade` : null,
        monthlyIncome: Math.round(d.ifTarget * 0.04 / 12),
      });
    }
  }

  if (projConfig.currentAge > 0 && projConfig.retirementAge > projConfig.currentAge) {
    const monthsTo = Math.round((projConfig.retirementAge - projConfig.currentAge) * 12);
    const pat = monthsTo < patrimonyValues.length ? patrimonyValues[monthsTo] : null;
    const monthlyIncome = pat ? Math.round(pat * 0.04 / 12) : null;
    milestones.push({
      type: 'retirement', icon: '🌅',
      label: `Aposentadoria aos ${projConfig.retirementAge} anos`,
      monthsFromNow: monthsTo,
      date: new Date(now.getFullYear(), now.getMonth() + monthsTo, 1),
      patrimony: pat,
      monthlyIncome,
    });
  }

  return milestones.sort((a, b) => a.monthsFromNow - b.monthsFromNow);
}

function timeFromNow(months) {
  if (months <= 0) return 'este mês';
  if (months < 12) return `${months} ${months === 1 ? 'mês' : 'meses'}`;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return m === 0 ? `${y} ${y === 1 ? 'ano' : 'anos'}` : `${y}a ${m}m`;
}

function projLabels(horizon) {
  const labels = [];
  const now = new Date();
  for (let i = 0; i <= horizon; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    labels.push(monthLabel(d.toISOString().slice(0, 7)));
  }
  return labels;
}

function renderTimeline() {
  loadProjConfig();
  const d = calcDiagnosis();
  const { patrimonyValues, incomeValues, expenseValues } = calcProjection(d);
  const milestones = calcMilestones(d, patrimonyValues);

  const savingsClass = d.savingsRate >= 20 ? 'positive' : d.savingsRate >= 10 ? 'warn-text' : 'negative';
  const emergClass   = d.emergencyMonths >= 6 ? 'positive' : d.emergencyMonths >= 3 ? 'warn-text' : 'negative';
  const annualRate   = ((Math.pow(1 + projConfig.returnRate / 100, 12) - 1) * 100).toFixed(1);

  const milestoneCards = milestones.map(m => {
    const dateStr = m.date.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });
    return `
      <div class="milestone-card ${m.type}">
        <div class="milestone-icon">${m.icon}</div>
        <div class="milestone-body">
          <div class="milestone-label">${m.label}</div>
          <div class="milestone-date">${dateStr} · <strong>em ${timeFromNow(m.monthsFromNow)}</strong></div>
          ${m.sub ? `<div class="milestone-sub">${m.sub}</div>` : ''}
          ${m.patrimony != null ? `<div class="milestone-patrimony">Patrimônio: <strong>${fmt(m.patrimony)}</strong></div>` : ''}
          ${m.monthlyIncome ? `<div class="milestone-income">Renda passiva (~4%/a): <strong class="positive">${fmt(m.monthlyIncome)}/mês</strong></div>` : ''}
        </div>
      </div>`;
  }).join('');

  document.getElementById('page-timeline').innerHTML = `
    <div class="page-header"><h1>Planejamento Financeiro</h1></div>

    <div class="diag-grid">
      <div class="diag-card">
        <div class="diag-icon">🏦</div>
        <div class="diag-label">Patrimônio Atual</div>
        <div class="diag-value ${d.balance >= 0 ? 'positive' : 'negative'}">${fmt(d.balance)}</div>
        <div class="diag-sub">saldo acumulado total</div>
      </div>
      <div class="diag-card">
        <div class="diag-icon">📊</div>
        <div class="diag-label">Taxa de Poupança</div>
        <div class="diag-value ${savingsClass}">${d.savingsRate.toFixed(1)}%</div>
        <div class="diag-sub">meta recomendada: ≥ 20%</div>
        <div class="progress-bar" style="margin-top:8px">
          <div class="progress-fill" style="width:${Math.min(d.savingsRate / 20 * 100, 100)}%;background:${d.savingsRate >= 20 ? '#10b981' : d.savingsRate >= 10 ? '#f59e0b' : '#ef4444'}"></div>
        </div>
      </div>
      <div class="diag-card">
        <div class="diag-icon">🛡️</div>
        <div class="diag-label">Reserva de Emergência</div>
        <div class="diag-value ${emergClass}">${d.emergencyMonths.toFixed(1)} meses</div>
        <div class="diag-sub">meta: 6 meses · ${fmt(d.emergencyTarget)}</div>
        <div class="progress-bar" style="margin-top:8px">
          <div class="progress-fill" style="width:${Math.min(d.emergencyMonths / 6 * 100, 100)}%;background:${d.emergencyMonths >= 6 ? '#10b981' : d.emergencyMonths >= 3 ? '#f59e0b' : '#ef4444'}"></div>
        </div>
      </div>
      <div class="diag-card">
        <div class="diag-icon">🏁</div>
        <div class="diag-label">Independência Financeira</div>
        <div class="diag-value">${d.ifProgress.toFixed(1)}%</div>
        <div class="diag-sub">meta: ${fmt(d.ifTarget)} (regra dos 25×)</div>
        <div class="progress-bar" style="margin-top:8px">
          <div class="progress-fill" style="width:${d.ifProgress}%;background:#6366f1"></div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-title">Linha da Vida · Marcos Futuros</div>
      <div class="life-today">
        <span class="life-today-dot"></span>
        <span class="life-today-label">HOJE · ${new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</span>
        <span class="life-today-patrimony">Patrimônio: ${fmt(d.balance)}</span>
      </div>
      ${milestones.length
        ? `<div class="milestone-list">${milestoneCards}</div>`
        : `<p class="empty-state">Adicione transações para ver os marcos futuros.</p>`}
    </div>

    <div class="card">
      <div class="card-title">Configuração da Projeção</div>
      <div class="proj-config">
        <div class="proj-field">
          <label>Retorno a.m. (%)</label>
          <input type="number" id="proj-rate" value="${projConfig.returnRate}" min="0" max="5" step="0.1" class="form-input" oninput="updateProj()">
          <span class="proj-field-hint" id="proj-annual-hint">≈ ${annualRate}% a.a.</span>
        </div>
        <div class="proj-field">
          <label>Crescimento de renda a.a. (%)</label>
          <input type="number" id="proj-income-growth" value="${projConfig.incomeGrowth}" min="0" max="30" step="0.5" class="form-input" oninput="updateProj()">
          <span class="proj-field-hint">ex: aumento salarial anual</span>
        </div>
        <div class="proj-field">
          <label>Inflação de gastos a.a. (%)</label>
          <input type="number" id="proj-inflation" value="${projConfig.expenseInflation}" min="0" max="30" step="0.5" class="form-input" oninput="updateProj()">
          <span class="proj-field-hint">ex: IPCA ≈ 4%</span>
        </div>
        <div class="proj-field">
          <label>Idade atual</label>
          <input type="number" id="proj-age" value="${projConfig.currentAge}" min="1" max="99" step="1" class="form-input" oninput="updateProj()">
        </div>
        <div class="proj-field">
          <label>Aposentadoria (idade)</label>
          <input type="number" id="proj-ret-age" value="${projConfig.retirementAge}" min="1" max="99" step="1" class="form-input" oninput="updateProj()">
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-title">Projeção de Patrimônio</div>
      <div class="chart-container" style="height:300px"><canvas id="chart-proj"></canvas></div>
    </div>

    <div class="card">
      <div class="card-title">Projeção de Receita vs Gastos</div>
      <div class="chart-container" style="height:260px"><canvas id="chart-flow"></canvas></div>
    </div>

    <div class="section-label">Histórico por Mês</div>
    ${buildHistoryHtml()}
  `;

  buildProjectionChart(patrimonyValues, incomeValues, expenseValues, d);
  buildFlowChart(incomeValues, expenseValues);
}

function buildHistoryHtml() {
  if (!state.transactions.length)
    return '<p class="empty-state centered">Nenhuma transação registrada ainda.</p>';

  const byMonth = {};
  state.transactions.forEach(t => {
    const m = t.date.slice(0, 7);
    (byMonth[m] = byMonth[m] || []).push(t);
  });

  const months = Object.keys(byMonth).sort().reverse();

  return '<div class="timeline">' + months.map((m, i) => {
    const txs      = byMonth[m].sort((a, b) => b.date.localeCompare(a.date));
    const income   = txs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expenses = txs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const net      = income - expenses;
    const rate     = income > 0 ? ((net / income) * 100).toFixed(0) : null;

    const rows = txs.map(t => `
      <div class="timeline-tx">
        <span class="badge badge-${t.type === 'income' ? 'income' : 'expense'}">${t.category}</span>
        <span class="timeline-tx-desc">${t.description || '—'} <small>${fmtDate(t.date)}</small></span>
        <span class="transaction-amount ${t.type === 'income' ? 'positive' : 'negative'}">
          ${t.type === 'income' ? '+' : '−'}${fmt(t.amount)}
        </span>
      </div>`).join('');

    return `
      <div class="timeline-month">
        <div class="timeline-marker">
          <div class="timeline-dot"></div>
          ${i < months.length - 1 ? '<div class="timeline-line"></div>' : ''}
        </div>
        <div class="timeline-content">
          <div class="timeline-month-header">
            <h3>${monthLabel(m)}</h3>
            <div class="timeline-summary">
              <span class="positive">+${fmt(income)}</span>
              <span class="negative">−${fmt(expenses)}</span>
              <span class="${net >= 0 ? 'positive' : 'negative'} bold">${net >= 0 ? '+' : ''}${fmt(net)}</span>
              ${rate !== null ? `<span class="sr-tag ${net >= 0 ? 'sr-pos' : 'sr-neg'}">${rate}% poupado</span>` : ''}
            </div>
          </div>
          ${rows}
        </div>
      </div>`;
  }).join('') + '</div>';
}

function buildProjectionChart(patrimonyValues, incomeValues, expenseValues, d) {
  if (charts.proj) { charts.proj.destroy(); delete charts.proj; }
  const canvas = document.getElementById('chart-proj');
  if (!canvas) return;

  const n      = patrimonyValues.length;
  const labels = projLabels(projConfig.horizon);

  // Retirement vertical line index
  const retMonths = projConfig.currentAge > 0 && projConfig.retirementAge > projConfig.currentAge
    ? Math.round((projConfig.retirementAge - projConfig.currentAge) * 12)
    : -1;

  const datasets = [{
    label: 'Patrimônio Projetado',
    data: patrimonyValues,
    borderColor: '#6366f1',
    backgroundColor: 'rgba(99,102,241,0.07)',
    fill: true,
    tension: 0.4,
    pointRadius: 0,
    pointHoverRadius: 5,
    borderWidth: 2,
  }];

  if (d.emergencyTarget > 0) datasets.push({
    label: 'Reserva de Emergência (6m)',
    data: Array(n).fill(d.emergencyTarget),
    borderColor: '#f59e0b', borderDash: [5, 4], borderWidth: 1.5, pointRadius: 0, fill: false,
  });

  if (d.ifTarget > 0) datasets.push({
    label: 'Meta IF (25× despesas anuais)',
    data: Array(n).fill(d.ifTarget),
    borderColor: '#ef4444', borderDash: [7, 4], borderWidth: 1.5, pointRadius: 0, fill: false,
  });

  charts.proj = new Chart(canvas, {
    type: 'line',
    data: { labels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label}: ${fmt(ctx.parsed.y)}` } },
        legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 12 } } },
      },
      scales: {
        x: { ticks: { maxTicksLimit: 12 } },
        y: { ticks: { callback: v => fmt(v) } },
      },
    },
  });
}

function buildFlowChart(incomeValues, expenseValues) {
  if (charts.flow) { charts.flow.destroy(); delete charts.flow; }
  const canvas = document.getElementById('chart-flow');
  if (!canvas) return;

  if (!incomeValues.some(v => v > 0)) {
    canvas.parentElement.innerHTML = '<p class="empty-state centered">Adicione transações para ver a projeção de fluxo.</p>';
    return;
  }

  // Sample every 3 months to keep chart readable
  const step = Math.max(1, Math.floor(projConfig.horizon / 60));
  const labels = [], income = [], expenses = [], savings = [];
  const allLabels = projLabels(projConfig.horizon);

  for (let i = 0; i < incomeValues.length; i += step) {
    labels.push(allLabels[i]);
    income.push(incomeValues[i]);
    expenses.push(expenseValues[i]);
    savings.push(Math.max(0, incomeValues[i] - expenseValues[i]));
  }

  charts.flow = new Chart(canvas, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Receita Projetada',
          data: income,
          borderColor: '#10b981',
          backgroundColor: 'rgba(16,185,129,0.08)',
          fill: true, tension: 0.4, pointRadius: 0, borderWidth: 2,
        },
        {
          label: 'Gastos Projetados',
          data: expenses,
          borderColor: '#ef4444',
          backgroundColor: 'rgba(239,68,68,0.08)',
          fill: true, tension: 0.4, pointRadius: 0, borderWidth: 2,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label}: ${fmt(ctx.parsed.y)}/mês` } },
        legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 12 } } },
      },
      scales: {
        x: { ticks: { maxTicksLimit: 12 } },
        y: { ticks: { callback: v => fmt(v) } },
      },
    },
  });
}

function updateProj() {
  const rate        = parseFloat(document.getElementById('proj-rate')?.value);
  const incomeGrow  = parseFloat(document.getElementById('proj-income-growth')?.value);
  const inflation   = parseFloat(document.getElementById('proj-inflation')?.value);
  const age         = parseInt(document.getElementById('proj-age')?.value);
  const retAge      = parseInt(document.getElementById('proj-ret-age')?.value);

  if ([rate, incomeGrow, inflation, age, retAge].some(isNaN)) return;

  projConfig = { returnRate: rate, incomeGrowth: incomeGrow, expenseInflation: inflation, currentAge: age, retirementAge: retAge, horizon: projConfig.horizon };
  saveProjConfig();

  const annualHint = document.getElementById('proj-annual-hint');
  if (annualHint) annualHint.textContent = `≈ ${((Math.pow(1 + rate / 100, 12) - 1) * 100).toFixed(1)}% a.a.`;

  const d = calcDiagnosis();
  const { patrimonyValues, incomeValues, expenseValues } = calcProjection(d);
  const milestones = calcMilestones(d, patrimonyValues);

  // Rebuild milestone cards without full page re-render
  const list = document.querySelector('.milestone-list');
  if (list) {
    list.innerHTML = milestones.map(m => {
      const dateStr = m.date.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });
      return `
        <div class="milestone-card ${m.type}">
          <div class="milestone-icon">${m.icon}</div>
          <div class="milestone-body">
            <div class="milestone-label">${m.label}</div>
            <div class="milestone-date">${dateStr} · <strong>em ${timeFromNow(m.monthsFromNow)}</strong></div>
            ${m.sub ? `<div class="milestone-sub">${m.sub}</div>` : ''}
            ${m.patrimony != null ? `<div class="milestone-patrimony">Patrimônio: <strong>${fmt(m.patrimony)}</strong></div>` : ''}
            ${m.monthlyIncome ? `<div class="milestone-income">Renda passiva (~4%/a): <strong class="positive">${fmt(m.monthlyIncome)}/mês</strong></div>` : ''}
          </div>
        </div>`;
    }).join('');
  }

  buildProjectionChart(patrimonyValues, incomeValues, expenseValues, d);
  buildFlowChart(incomeValues, expenseValues);
}

// ── INIT ─────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  loadState();

  document.querySelectorAll('.nav-item').forEach(el => {
    el.addEventListener('click', e => { e.preventDefault(); navigate(el.dataset.page); });
  });

  document.getElementById('modal').addEventListener('click', e => {
    if (e.target.id === 'modal') closeModal();
  });

  renderDashboard();
});
