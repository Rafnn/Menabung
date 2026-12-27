(() => {
  'use strict';

  const Storage = window.NabungStorage;

  // App State
  let state = {
    partner1Name: 'Orang 1',
    partner2Name: 'Orang 2',
    targetAmount: 10000000,
    transactions: []
  };
  let activeFilter = 'all';
  let lastDeletedTx = null;
  let toastTimer = null;

  // DOM Elements
  const exportPdfBtn = document.getElementById('export-pdf-btn');
  const toggleSettingsBtn = document.getElementById('toggle-settings-btn');
  const closeSettingsBtn = document.getElementById('close-settings-btn');
  const settingsPanel = document.getElementById('settings-panel');
  const settingsForm = document.getElementById('settings-form');
  const partner1Input = document.getElementById('partner1-input');
  const partner2Input = document.getElementById('partner2-input');
  const targetInput = document.getElementById('target-input');
  const settingsError = document.getElementById('settings-error');
  const saveSettingsBtn = document.getElementById('save-settings-btn');

  const totalSavedEl = document.getElementById('total-saved');
  const goalBadgeEl = document.getElementById('goal-badge');
  const progressPercentEl = document.getElementById('progress-percent');
  const progressTrackEl = document.querySelector('.progress-track');
  const progressBarFillEl = document.getElementById('progress-bar-fill');
  const totalIncomeEl = document.getElementById('total-income');
  const totalExpenseEl = document.getElementById('total-expense');
  const targetDisplayEl = document.getElementById('target-display');
  const remainingLabelEl = document.getElementById('remaining-label');
  const remainingTargetEl = document.getElementById('remaining-target');

  const p1AvatarEl = document.getElementById('p1-avatar');
  const p1NameEl = document.getElementById('p1-name');
  const p1CountEl = document.getElementById('p1-count');
  const p1PercentEl = document.getElementById('p1-percent');
  const p1AmountEl = document.getElementById('p1-amount');
  const p1IncomeEl = document.getElementById('p1-income');
  const p1ExpenseEl = document.getElementById('p1-expense');
  const p1SharedNoteEl = document.getElementById('p1-shared-note');

  const p2AvatarEl = document.getElementById('p2-avatar');
  const p2NameEl = document.getElementById('p2-name');
  const p2CountEl = document.getElementById('p2-count');
  const p2PercentEl = document.getElementById('p2-percent');
  const p2AmountEl = document.getElementById('p2-amount');
  const p2IncomeEl = document.getElementById('p2-income');
  const p2ExpenseEl = document.getElementById('p2-expense');
  const p2SharedNoteEl = document.getElementById('p2-shared-note');

  const sharedCountEl = document.getElementById('shared-count');
  const sharedAmountEl = document.getElementById('shared-amount');
  const sharedP1NameEl = document.getElementById('shared-p1-name');
  const sharedP1ShareEl = document.getElementById('shared-p1-share');
  const sharedP2NameEl = document.getElementById('shared-p2-name');
  const sharedP2ShareEl = document.getElementById('shared-p2-share');

  const splitCaptionEl = document.getElementById('split-caption');
  const splitBar1El = document.getElementById('split-bar-1');
  const splitBar2El = document.getElementById('split-bar-2');

  const depositForm = document.getElementById('deposit-form');
  const txTypeRadios = document.querySelectorAll('input[name="tx-type"]');
  const saverRadios = document.querySelectorAll('input[name="saver"]');
  const saverGroupLabel = document.getElementById('saver-group-label');
  const saverP1Label = document.getElementById('saver-p1-label');
  const saverP2Label = document.getElementById('saver-p2-label');
  const saverSharedRadio = document.getElementById('saver-shared-radio');
  const amountLabel = document.getElementById('amount-label');
  const amountInput = document.getElementById('amount-input');
  const clearAmountBtn = document.getElementById('clear-amount-btn');
  const amountError = document.getElementById('amount-error');
  const splitPreviewBox = document.getElementById('split-preview-box');
  const splitPreviewP1Name = document.getElementById('split-preview-p1-name');
  const splitPreviewP1Amount = document.getElementById('split-preview-p1-amount');
  const splitPreviewP2Name = document.getElementById('split-preview-p2-name');
  const splitPreviewP2Amount = document.getElementById('split-preview-p2-amount');
  const expenseCategoryGroup = document.getElementById('expense-category-group');
  const dateInput = document.getElementById('date-input');
  const noteInput = document.getElementById('note-input');
  const submitTxBtn = document.getElementById('submit-tx-btn');
  const submitTxIcon = document.getElementById('submit-tx-icon');
  const submitTxLabel = document.getElementById('submit-tx-label');
  const quickAmountBtns = document.querySelectorAll('.chip-btn[data-amount]');

  const historyCountEl = document.getElementById('history-count');
  const filterBtns = document.querySelectorAll('.filter-pill[data-filter]');
  const emptyHistoryEl = document.getElementById('empty-history');
  const emptyTitleEl = document.getElementById('empty-title');
  const emptySubtitleEl = document.getElementById('empty-subtitle');
  const transactionListEl = document.getElementById('transaction-list');

  const toastEl = document.getElementById('toast');
  const toastMessageEl = document.getElementById('toast-message');
  const toastUndoBtn = document.getElementById('toast-undo-btn');
  const syncStatusBadge = document.getElementById('sync-status-badge');
  const syncStatusText = document.getElementById('sync-status-text');

  // Formatters
  const numberFormatter = new Intl.NumberFormat('id-ID');
  const percentFormatter = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 1
  });
  const dateFormatter = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
  const dateOnlyFormatter = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });

  function getTodayLocalDate() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function formatTxDate(tx) {
    if (tx.dateOnly && typeof tx.txDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(tx.txDate)) {
      const [y, m, d] = tx.txDate.split('-').map(Number);
      return dateOnlyFormatter.format(new Date(y, m - 1, d));
    }
    const parsedDate = new Date(tx.createdAt);
    if (!Number.isNaN(parsedDate.getTime())) {
      return dateFormatter.format(parsedDate);
    }
    if (typeof tx.txDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(tx.txDate)) {
      const [y, m, d] = tx.txDate.split('-').map(Number);
      return dateOnlyFormatter.format(new Date(y, m - 1, d));
    }
    return '';
  }

  function formatRupiah(value) {
    const rounded = Number.isFinite(value) ? Math.round(value) : 0;
    const prefix = rounded < 0 ? '- Rp ' : 'Rp ';
    return `${prefix}${numberFormatter.format(Math.abs(rounded))}`;
  }

  function formatThousands(value) {
    if (!value || value <= 0) return '';
    return numberFormatter.format(Math.round(value));
  }

  function parseNumericInput(raw) {
    const digits = String(raw || '').replace(/\D/g, '');
    return digits ? parseInt(digits, 10) : 0;
  }

  function formatPercent(value) {
    const safeVal = Number.isFinite(value) ? Math.max(0, value) : 0;
    return `${percentFormatter.format(safeVal)}%`;
  }

  function splitFiftyFifty(amount) {
    const safe = Math.max(0, Math.round(amount));
    const share1 = Math.floor(safe / 2);
    const share2 = safe - share1;
    return [share1, share2];
  }

  function getInitials(name, fallback) {
    const cleaned = String(name || '').trim();
    if (!cleaned) return fallback;
    const parts = cleaned.split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return cleaned.slice(0, 2).toUpperCase();
  }

  // Numeric Input Masking with Cursor Preservation
  function bindRupiahInput(inputEl, onUpdate) {
    inputEl.addEventListener('input', () => {
      const prevValue = inputEl.value;
      const selectionStart = inputEl.selectionStart || 0;
      const digitsBeforeCursor = prevValue.slice(0, selectionStart).replace(/\D/g, '').length;

      const numericValue = parseNumericInput(prevValue);
      const formatted = formatThousands(numericValue);
      inputEl.value = formatted;

      let newPos = 0;
      let digitsSeen = 0;
      while (newPos < formatted.length && digitsSeen < digitsBeforeCursor) {
        if (/\d/.test(formatted[newPos])) {
          digitsSeen++;
        }
        newPos++;
      }
      inputEl.setSelectionRange(newPos, newPos);

      if (onUpdate) onUpdate(numericValue);
    });
  }

  // Settings Panel Controls
  function openSettings() {
    partner1Input.value = state.partner1Name;
    partner2Input.value = state.partner2Name;
    targetInput.value = formatThousands(state.targetAmount);
    settingsError.hidden = true;
    settingsPanel.hidden = false;
    toggleSettingsBtn.setAttribute('aria-expanded', 'true');
    partner1Input.focus();
  }

  function closeSettings() {
    settingsPanel.hidden = true;
    toggleSettingsBtn.setAttribute('aria-expanded', 'false');
    settingsError.hidden = true;
  }

  toggleSettingsBtn.addEventListener('click', () => {
    if (settingsPanel.hidden) {
      openSettings();
    } else {
      closeSettings();
    }
  });

  closeSettingsBtn.addEventListener('click', closeSettings);

  settingsForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const p1 = partner1Input.value.trim();
    const p2 = partner2Input.value.trim();
    const target = parseNumericInput(targetInput.value);

    if (!p1 || !p2) {
      settingsError.textContent = 'Nama Orang 1 dan Orang 2 tidak boleh kosong.';
      settingsError.hidden = false;
      return;
    }

    if (target <= 0) {
      settingsError.textContent = 'Target tabungan harus lebih besar dari Rp 0.';
      settingsError.hidden = false;
      return;
    }

    saveSettingsBtn.disabled = true;
    saveSettingsBtn.textContent = 'Menyimpan...';
    try {
      state = await Storage.saveSettings({
        partner1Name: p1,
        partner2Name: p2,
        targetAmount: target
      });
      renderAll();
      closeSettings();
      if (typeof Storage.getStatus === 'function' && Storage.getStatus() === 'online') {
        showToast('Pengaturan pasangan & target tersimpan ke Supabase.');
      } else {
        showToast('Pengaturan disimpan lokal (gagal/offline ke Supabase, cek console).');
      }
    } catch (err) {
      console.error('[NabungBerdua] Error saat menyimpan pengaturan:', err);
      showToast('Gagal menyimpan pengaturan.');
    } finally {
      saveSettingsBtn.disabled = false;
      saveSettingsBtn.textContent = 'Simpan Pengaturan';
    }
  });

  // Transaction Form Controls
  function getSelectedTxType() {
    const typeEl = depositForm.querySelector('input[name="tx-type"]:checked');
    return typeEl && typeEl.value === 'expense' ? 'expense' : 'deposit';
  }

  function getSelectedPartner() {
    const saverEl = depositForm.querySelector('input[name="saver"]:checked');
    return saverEl ? saverEl.value : 'p1';
  }

  function updateSplitPreview() {
    const isSharedExpense =
      getSelectedTxType() === 'expense' && getSelectedPartner() === 'shared';

    splitPreviewBox.hidden = !isSharedExpense;
    if (!isSharedExpense) return;

    const amount = parseNumericInput(amountInput.value);
    const [share1, share2] = splitFiftyFifty(amount);

    splitPreviewP1Name.textContent = state.partner1Name;
    splitPreviewP2Name.textContent = state.partner2Name;
    splitPreviewP1Amount.textContent = formatRupiah(share1);
    splitPreviewP2Amount.textContent = formatRupiah(share2);
  }

  function syncFormMode() {
    const isExpense = getSelectedTxType() === 'expense';

    saverSharedRadio.disabled = !isExpense;
    if (!isExpense && getSelectedPartner() === 'shared') {
      const p1Radio = depositForm.querySelector('input[name="saver"][value="p1"]');
      if (p1Radio) p1Radio.checked = true;
    }

    expenseCategoryGroup.hidden = !isExpense;

    if (isExpense) {
      saverGroupLabel.textContent = 'Pengeluaran atas nama siapa?';
      amountLabel.textContent = 'Nominal Pengeluaran';
      noteInput.placeholder = 'Contoh: Makan malam, bayar listrik, belanja...';
      submitTxLabel.textContent = 'Simpan Pengeluaran';
      submitTxBtn.classList.remove('btn-app-primary');
      submitTxBtn.classList.add('btn-expense');
      submitTxIcon.innerHTML = '<line x1="5" y1="12" x2="19" y2="12" />';
    } else {
      saverGroupLabel.textContent = 'Siapa yang menabung?';
      amountLabel.textContent = 'Nominal Setoran';
      noteInput.placeholder = 'Contoh: Sisa uang jajan, bonus bulanan...';
      submitTxLabel.textContent = 'Simpan Setoran';
      submitTxBtn.classList.remove('btn-expense');
      submitTxBtn.classList.add('btn-app-primary');
      submitTxIcon.innerHTML =
        '<line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />';
    }

    updateSplitPreview();
  }

  txTypeRadios.forEach((radio) => {
    radio.addEventListener('change', () => {
      amountError.hidden = true;
      syncFormMode();
    });
  });

  saverRadios.forEach((radio) => {
    radio.addEventListener('change', updateSplitPreview);
  });

  bindRupiahInput(targetInput);
  bindRupiahInput(amountInput, (val) => {
    clearAmountBtn.hidden = val <= 0;
    if (val > 0) amountError.hidden = true;
    updateSplitPreview();
  });

  clearAmountBtn.addEventListener('click', () => {
    amountInput.value = '';
    clearAmountBtn.hidden = true;
    updateSplitPreview();
    amountInput.focus();
  });

  quickAmountBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const addVal = parseInt(btn.dataset.amount, 10) || 0;
      const currentVal = parseNumericInput(amountInput.value);
      const nextVal = currentVal + addVal;
      amountInput.value = formatThousands(nextVal);
      clearAmountBtn.hidden = nextVal <= 0;
      amountError.hidden = true;
      updateSplitPreview();
    });
  });

  depositForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const type = getSelectedTxType();
    const partner = getSelectedPartner();
    const amount = parseNumericInput(amountInput.value);
    const txDate = dateInput.value || getTodayLocalDate();
    const note = noteInput.value.trim();
    const catEl = depositForm.querySelector('input[name="tx-category"]:checked');
    const category = type === 'expense' && catEl ? catEl.value : '';

    if (amount <= 0) {
      amountError.textContent =
        type === 'expense'
          ? 'Masukkan nominal pengeluaran yang valid (minimal Rp 1).'
          : 'Masukkan nominal setoran yang valid (minimal Rp 1).';
      amountError.hidden = false;
      amountInput.focus();
      return;
    }

    submitTxBtn.disabled = true;
    try {
      const result = await Storage.addTransaction({
        type,
        partner,
        category,
        amount,
        note,
        txDate
      });
      state = result.state;
      renderAll();

      amountInput.value = '';
      noteInput.value = '';
      dateInput.value = getTodayLocalDate();
      clearAmountBtn.hidden = true;
      amountError.hidden = true;
      updateSplitPreview();

      if (type === 'expense' && partner === 'shared') {
        showToast(`Pengeluaran patungan ${formatRupiah(amount)} (50:50) dicatat.`);
      } else {
        const actorName = partner === 'p1' ? state.partner1Name : state.partner2Name;
        const actionText = type === 'expense' ? 'mencatat pengeluaran' : 'menabung';
        showToast(`${actorName} ${actionText} ${formatRupiah(amount)}`);
      }
    } catch {
      showToast('Gagal menyimpan transaksi.');
    } finally {
      submitTxBtn.disabled = false;
    }
  });

  // History Filter Controls
  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.filter;
      filterBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
      renderHistory();
    });
  });

  // Delete & Undo
  async function deleteTransaction(id) {
    try {
      const { state: nextState, removed, index } = await Storage.deleteTransaction(id);
      if (!removed) return;

      state = nextState;
      lastDeletedTx = { tx: removed, index };
      renderAll();

      const label = Storage.getTxType(removed) === 'expense' ? 'Pengeluaran' : 'Setoran';
      showToast(`${label} ${formatRupiah(removed.amount)} dihapus.`, true);
    } catch {
      showToast('Gagal menghapus transaksi.');
    }
  }

  toastUndoBtn.addEventListener('click', async () => {
    if (!lastDeletedTx) return;
    const { tx, index } = lastDeletedTx;
    lastDeletedTx = null;
    try {
      state = await Storage.restoreTransaction(tx, index);
      renderAll();
      hideToast();
    } catch {
      showToast('Gagal memulihkan transaksi.');
    }
  });

  function showToast(message, allowUndo = false) {
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }

    toastMessageEl.textContent = message;
    toastUndoBtn.hidden = !allowUndo;
    if (!allowUndo) {
      lastDeletedTx = null;
    }

    toastEl.hidden = false;
    toastTimer = setTimeout(() => {
      hideToast();
    }, 4500);
  }

  function hideToast() {
    toastEl.hidden = true;
    toastUndoBtn.hidden = true;
    lastDeletedTx = null;
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
  }

  // Render Functions
  function computeStats() {
    let totalIncome = 0;
    let totalExpense = 0;
    let p1Income = 0;
    let p2Income = 0;
    let p1DirectExpense = 0;
    let p2DirectExpense = 0;
    let p1SharedShare = 0;
    let p2SharedShare = 0;
    let sharedExpenseTotal = 0;

    let p1DepositCount = 0;
    let p1ExpenseCount = 0;
    let p2DepositCount = 0;
    let p2ExpenseCount = 0;
    let sharedExpenseCount = 0;

    for (const tx of state.transactions) {
      const isExpense = Storage.getTxType(tx) === 'expense';
      if (isExpense) {
        totalExpense += tx.amount;
        if (tx.partner === 'shared') {
          sharedExpenseTotal += tx.amount;
          sharedExpenseCount++;
          const [s1, s2] = splitFiftyFifty(tx.amount);
          p1SharedShare += s1;
          p2SharedShare += s2;
        } else if (tx.partner === 'p1') {
          p1DirectExpense += tx.amount;
          p1ExpenseCount++;
        } else {
          p2DirectExpense += tx.amount;
          p2ExpenseCount++;
        }
      } else {
        totalIncome += tx.amount;
        if (tx.partner === 'p1') {
          p1Income += tx.amount;
          p1DepositCount++;
        } else {
          p2Income += tx.amount;
          p2DepositCount++;
        }
      }
    }

    const p1Expense = p1DirectExpense + p1SharedShare;
    const p2Expense = p2DirectExpense + p2SharedShare;
    const p1Net = p1Income - p1Expense;
    const p2Net = p2Income - p2Expense;
    const totalSaved = totalIncome - totalExpense;

    const target = state.targetAmount;
    const rawProgress = target > 0 ? Math.max(0, (totalSaved / target) * 100) : 0;
    const barProgress = Math.max(0, Math.min(100, rawProgress));
    const remaining = Math.max(0, target - totalSaved);
    const surplus = Math.max(0, totalSaved - target);

    const p1Weight = Math.max(0, p1Net);
    const p2Weight = Math.max(0, p2Net);
    const totalWeight = p1Weight + p2Weight;
    const p1Share = totalWeight > 0 ? (p1Weight / totalWeight) * 100 : 0;
    const p2Share = totalWeight > 0 ? (p2Weight / totalWeight) * 100 : 0;

    return {
      totalIncome,
      totalExpense,
      p1Income,
      p2Income,
      p1Expense,
      p2Expense,
      p1SharedShare,
      p2SharedShare,
      sharedExpenseTotal,
      sharedExpenseCount,
      p1Net,
      p2Net,
      p1DepositCount,
      p1ExpenseCount,
      p2DepositCount,
      p2ExpenseCount,
      totalSaved,
      target,
      rawProgress,
      barProgress,
      remaining,
      surplus,
      p1Share,
      p2Share,
      totalWeight
    };
  }

  function formatPartnerTxSummary(depositCount, expenseCount) {
    if (expenseCount === 0) {
      return `${depositCount} setoran`;
    }
    return `${depositCount} setor · ${expenseCount} keluar`;
  }

  function renderSummary() {
    const stats = computeStats();

    totalSavedEl.textContent = formatRupiah(stats.totalSaved);
    totalSavedEl.classList.toggle('is-negative', stats.totalSaved < 0);
    progressPercentEl.textContent = formatPercent(stats.rawProgress);
    progressBarFillEl.style.width = `${stats.barProgress}%`;
    progressTrackEl.setAttribute('aria-valuenow', String(Math.round(stats.barProgress)));

    totalIncomeEl.textContent = `+ ${formatRupiah(stats.totalIncome)}`;
    totalExpenseEl.textContent = `- ${formatRupiah(stats.totalExpense)}`;

    targetDisplayEl.textContent = formatRupiah(stats.target);

    if (stats.totalSaved >= stats.target) {
      goalBadgeEl.hidden = false;
      remainingLabelEl.textContent = stats.surplus > 0 ? 'Kelebihan dari Target' : 'Status Target';
      remainingTargetEl.textContent =
        stats.surplus > 0 ? `+ ${formatRupiah(stats.surplus)}` : 'Rp 0 (Lunas)';
    } else {
      goalBadgeEl.hidden = true;
      remainingLabelEl.textContent = 'Sisa Target';
      remainingTargetEl.textContent = formatRupiah(stats.remaining);
    }

    // Names & labels
    p1NameEl.textContent = state.partner1Name;
    p2NameEl.textContent = state.partner2Name;
    p1AvatarEl.textContent = getInitials(state.partner1Name, 'O1');
    p2AvatarEl.textContent = getInitials(state.partner2Name, 'O2');
    saverP1Label.textContent = state.partner1Name;
    saverP2Label.textContent = state.partner2Name;

    // Partner 1 Card
    p1AmountEl.textContent = formatRupiah(stats.p1Net);
    p1AmountEl.classList.toggle('text-expense', stats.p1Net < 0);
    p1PercentEl.textContent = formatPercent(stats.p1Share);
    p1CountEl.textContent = formatPartnerTxSummary(stats.p1DepositCount, stats.p1ExpenseCount);
    p1IncomeEl.textContent = `+ ${formatRupiah(stats.p1Income)}`;
    p1ExpenseEl.textContent = `- ${formatRupiah(stats.p1Expense)}`;
    if (stats.p1SharedShare > 0) {
      p1SharedNoteEl.textContent = `Termasuk patungan 50%: ${formatRupiah(stats.p1SharedShare)}`;
      p1SharedNoteEl.hidden = false;
    } else {
      p1SharedNoteEl.hidden = true;
    }

    // Partner 2 Card
    p2AmountEl.textContent = formatRupiah(stats.p2Net);
    p2AmountEl.classList.toggle('text-expense', stats.p2Net < 0);
    p2PercentEl.textContent = formatPercent(stats.p2Share);
    p2CountEl.textContent = formatPartnerTxSummary(stats.p2DepositCount, stats.p2ExpenseCount);
    p2IncomeEl.textContent = `+ ${formatRupiah(stats.p2Income)}`;
    p2ExpenseEl.textContent = `- ${formatRupiah(stats.p2Expense)}`;
    if (stats.p2SharedShare > 0) {
      p2SharedNoteEl.textContent = `Termasuk patungan 50%: ${formatRupiah(stats.p2SharedShare)}`;
      p2SharedNoteEl.hidden = false;
    } else {
      p2SharedNoteEl.hidden = true;
    }

    // Shared Expense Card
    sharedCountEl.textContent = `${stats.sharedExpenseCount} patungan`;
    sharedAmountEl.textContent = `- ${formatRupiah(stats.sharedExpenseTotal)}`;
    sharedP1NameEl.textContent = `Porsi ${state.partner1Name} (50%)`;
    sharedP2NameEl.textContent = `Porsi ${state.partner2Name} (50%)`;
    sharedP1ShareEl.textContent = `- ${formatRupiah(stats.p1SharedShare)}`;
    sharedP2ShareEl.textContent = `- ${formatRupiah(stats.p2SharedShare)}`;

    // Split Bar
    if (stats.totalWeight === 0) {
      splitBar1El.style.width = '50%';
      splitBar2El.style.width = '50%';
      splitCaptionEl.textContent =
        state.transactions.length === 0 ? 'Belum ada transaksi' : 'Saldo bersih Rp 0';
    } else {
      splitBar1El.style.width = `${stats.p1Share}%`;
      splitBar2El.style.width = `${stats.p2Share}%`;
      splitCaptionEl.textContent = `${state.partner1Name} ${formatPercent(stats.p1Share)} · ${state.partner2Name} ${formatPercent(stats.p2Share)}`;
    }

    updateSplitPreview();
  }

  function renderHistory() {
    const filtered = state.transactions.filter((tx) => {
      if (activeFilter === 'all') return true;
      return Storage.getTxType(tx) === activeFilter;
    });

    historyCountEl.textContent = String(filtered.length);
    transactionListEl.textContent = '';

    if (filtered.length === 0) {
      if (activeFilter === 'deposit') {
        emptyTitleEl.textContent = 'Belum ada catatan setoran';
        emptySubtitleEl.textContent = 'Setoran yang kalian catat akan muncul di sini.';
      } else if (activeFilter === 'expense') {
        emptyTitleEl.textContent = 'Belum ada catatan pengeluaran';
        emptySubtitleEl.textContent = 'Pengeluaran pribadi maupun patungan akan muncul di sini.';
      } else {
        emptyTitleEl.textContent = 'Belum ada catatan transaksi';
        emptySubtitleEl.textContent = 'Mulai catat setoran atau pengeluaran dana melalui form di samping.';
      }
      emptyHistoryEl.hidden = false;
      transactionListEl.hidden = true;
      return;
    }

    emptyHistoryEl.hidden = true;
    transactionListEl.hidden = false;

    const fragment = document.createDocumentFragment();

    for (const tx of filtered) {
      const isExpense = Storage.getTxType(tx) === 'expense';
      const isShared = tx.partner === 'shared';
      const isP1 = tx.partner === 'p1';

      let actorLabel;
      let avatarClass;
      let initials;

      if (isShared) {
        actorLabel = 'Berdua (Patungan)';
        avatarClass = 'avatar-shared';
        initials = '50%';
      } else if (isP1) {
        actorLabel = state.partner1Name;
        avatarClass = 'avatar-1';
        initials = getInitials(state.partner1Name, 'O1');
      } else {
        actorLabel = state.partner2Name;
        avatarClass = 'avatar-2';
        initials = getInitials(state.partner2Name, 'O2');
      }

      const li = document.createElement('li');
      li.className = 'tx-item';

      const left = document.createElement('div');
      left.className = 'tx-left';

      const avatar = document.createElement('div');
      avatar.className = `tx-avatar ${avatarClass}`;
      avatar.setAttribute('aria-hidden', 'true');
      avatar.textContent = initials;

      const info = document.createElement('div');
      info.className = 'tx-info';

      const whoRow = document.createElement('div');
      whoRow.className = 'tx-who-row';

      const who = document.createElement('span');
      who.className = 'tx-who';
      who.textContent = actorLabel;

      const badge = document.createElement('span');
      badge.className = `tx-type-badge ${isExpense ? 'is-expense' : 'is-deposit'}`;
      badge.textContent = isExpense ? 'Pengeluaran' : 'Setoran';

      whoRow.append(who, badge);

      if (isExpense && tx.category) {
        const catBadge = document.createElement('span');
        catBadge.className = 'tx-cat-badge';
        catBadge.textContent = tx.category;
        whoRow.appendChild(catBadge);
      }

      info.appendChild(whoRow);

      if (isExpense && isShared) {
        const [s1, s2] = splitFiftyFifty(tx.amount);
        const splitInfo = document.createElement('span');
        splitInfo.className = 'tx-split-note';
        splitInfo.textContent =
          s1 === s2
            ? `Patungan 50:50 (${formatRupiah(s1)} / orang)`
            : `${state.partner1Name} ${formatRupiah(s1)} · ${state.partner2Name} ${formatRupiah(s2)}`;
        info.appendChild(splitInfo);
      }

      const note = document.createElement('span');
      note.className = tx.note ? 'tx-note' : 'tx-note is-empty';
      note.textContent = tx.note || (isExpense ? 'Pengeluaran dana' : 'Setoran tabungan');

      const date = document.createElement('span');
      date.className = 'tx-date';
      date.textContent = formatTxDate(tx);

      info.append(note, date);
      left.append(avatar, info);

      const right = document.createElement('div');
      right.className = 'tx-right';

      const amount = document.createElement('span');
      amount.className = `tx-amount ${isExpense ? 'is-expense' : 'is-deposit'}`;
      amount.textContent = `${isExpense ? '-' : '+'} ${formatRupiah(tx.amount)}`;

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'tx-delete-btn';
      const typeLabel = isExpense ? 'pengeluaran' : 'setoran';
      deleteBtn.setAttribute('aria-label', `Hapus ${typeLabel} ${actorLabel} sebesar ${formatRupiah(tx.amount)}`);
      deleteBtn.title = `Hapus ${typeLabel}`;
      deleteBtn.innerHTML =
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path></svg>';
      deleteBtn.addEventListener('click', () => deleteTransaction(tx.id));

      right.append(amount, deleteBtn);
      li.append(left, right);
      fragment.appendChild(li);
    }

    transactionListEl.appendChild(fragment);
  }

  function renderAll() {
    renderSummary();
    renderHistory();
  }

  // Export PDF
  function exportToPDF() {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      showToast('Library PDF belum termuat. Coba refresh halaman.');
      return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const stats = computeStats();
    const today = new Date();
    const printedAt = new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(today);

    // Header Hijau
    doc.setFillColor(59, 140, 120);
    doc.rect(0, 0, 210, 32, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.setFont(undefined, 'bold');
    doc.text('Laporan Tabungan & Pengeluaran Berdua', 14, 15);
    doc.setFontSize(10);
    doc.setFont(undefined, 'normal');
    doc.text(`${state.partner1Name} & ${state.partner2Name}  |  Dicetak: ${printedAt}`, 14, 24);

    // Ringkasan Utama
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(12);
    doc.setFont(undefined, 'bold');
    doc.text('1. Ringkasan Saldo', 14, 43);

    doc.autoTable({
      startY: 47,
      theme: 'grid',
      headStyles: { fillColor: [241, 245, 249], textColor: [30, 41, 59], fontStyle: 'bold' },
      styles: { fontSize: 10, cellPadding: 3.5 },
      head: [['Keterangan', 'Nilai']],
      body: [
        ['Saldo Bersih (Setoran - Pengeluaran)', formatRupiah(stats.totalSaved)],
        ['Total Pemasukan (Setoran)', `+ ${formatRupiah(stats.totalIncome)}`],
        ['Total Pengeluaran', `- ${formatRupiah(stats.totalExpense)}`],
        ['Target Tabungan', formatRupiah(stats.target)],
        ['Progress Target', formatPercent(stats.rawProgress)],
        [
          stats.totalSaved >= stats.target ? 'Kelebihan dari Target' : 'Sisa Target',
          stats.totalSaved >= stats.target
            ? `+ ${formatRupiah(stats.surplus)}`
            : formatRupiah(stats.remaining)
        ]
      ]
    });

    // Rincian per Orang
    let nextY = doc.lastAutoTable.finalY + 10;
    doc.setFontSize(12);
    doc.setFont(undefined, 'bold');
    doc.text('2. Rincian per Orang', 14, nextY);

    doc.autoTable({
      startY: nextY + 4,
      theme: 'grid',
      headStyles: { fillColor: [241, 245, 249], textColor: [30, 41, 59], fontStyle: 'bold' },
      styles: { fontSize: 9.5, cellPadding: 3.5 },
      head: [['Nama', 'Setoran', 'Pengeluaran', 'Termasuk Patungan 50%', 'Saldo Bersih']],
      body: [
        [
          state.partner1Name,
          `+ ${formatRupiah(stats.p1Income)}`,
          `- ${formatRupiah(stats.p1Expense)}`,
          formatRupiah(stats.p1SharedShare),
          formatRupiah(stats.p1Net)
        ],
        [
          state.partner2Name,
          `+ ${formatRupiah(stats.p2Income)}`,
          `- ${formatRupiah(stats.p2Expense)}`,
          formatRupiah(stats.p2SharedShare),
          formatRupiah(stats.p2Net)
        ]
      ]
    });

    // Riwayat Transaksi
    nextY = doc.lastAutoTable.finalY + 10;
    doc.setFontSize(12);
    doc.setFont(undefined, 'bold');
    doc.text(`3. Riwayat Transaksi (${state.transactions.length})`, 14, nextY);

    const txRows = state.transactions.map((tx) => {
      const isExpense = Storage.getTxType(tx) === 'expense';
      const actor =
        tx.partner === 'shared'
          ? 'Berdua (50:50)'
          : tx.partner === 'p1'
            ? state.partner1Name
            : state.partner2Name;

      return [
        formatTxDate(tx),
        actor,
        isExpense ? 'Pengeluaran' : 'Setoran',
        isExpense && tx.category ? tx.category : '-',
        tx.note || (isExpense ? 'Pengeluaran dana' : 'Setoran tabungan'),
        `${isExpense ? '-' : '+'} ${formatRupiah(tx.amount)}`
      ];
    });

    doc.autoTable({
      startY: nextY + 4,
      theme: 'striped',
      headStyles: { fillColor: [59, 140, 120], textColor: [255, 255, 255], fontStyle: 'bold' },
      styles: { fontSize: 8.5, cellPadding: 3 },
      columnStyles: {
        5: { halign: 'right', fontStyle: 'bold' }
      },
      head: [['Tanggal', 'Oleh', 'Jenis', 'Kategori', 'Catatan', 'Nominal']],
      body: txRows.length ? txRows : [['-', '-', '-', '-', 'Belum ada transaksi', '-']],
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 5) {
          const val = String(data.cell.raw || '');
          if (val.startsWith('+')) {
            data.cell.styles.textColor = [22, 163, 74];
          } else if (val.startsWith('- ')) {
            data.cell.styles.textColor = [220, 38, 38];
          }
        }
      }
    });

    // Nomor Halaman
    const pageCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text(
        `Nabung & Pengeluaran Berdua  ·  Halaman ${i} dari ${pageCount}`,
        14,
        290
      );
    }

    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    doc.save(`Laporan-Nabung-Berdua-${yyyy}-${mm}-${dd}.pdf`);
    showToast('Laporan PDF berhasil di-download!');
  }

  if (exportPdfBtn) {
    exportPdfBtn.addEventListener('click', exportToPDF);
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator && window.location.protocol !== 'file:') {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      });
    }
  }

  function updateSyncBadge(status) {
    syncStatusBadge.classList.remove('is-online', 'is-offline', 'is-connecting');
    if (status === 'online') {
      syncStatusBadge.classList.add('is-online');
      syncStatusText.textContent = 'Online · Tersinkron';
      syncStatusBadge.title = 'Terhubung ke Supabase secara realtime';
    } else if (status === 'offline') {
      syncStatusBadge.classList.add('is-offline');
      syncStatusText.textContent = 'Offline · Lokal';
      syncStatusBadge.title = 'Menggunakan penyimpanan lokal (akan sinkron saat online)';
    } else {
      syncStatusBadge.classList.add('is-connecting');
      syncStatusText.textContent = 'Menghubungkan...';
      syncStatusBadge.title = 'Menghubungkan ke Supabase...';
    }
  }

  async function init() {
    dateInput.value = getTodayLocalDate();
    syncFormMode();
    registerServiceWorker();

    if (typeof Storage.onStatusChange === 'function') {
      Storage.onStatusChange(updateSyncBadge);
    }

    try {
      state = await Storage.getState();
    } catch {
      showToast('Gagal memuat data tabungan.');
    }
    renderAll();

    if (typeof Storage.subscribeRealtime === 'function') {
      Storage.subscribeRealtime((freshState) => {
        state = freshState;
        renderAll();
      });
    }
  }

  init();
})();
