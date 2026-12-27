(() => {
  'use strict';

  const SUPABASE_URL = 'https://fjxfzskhnmfixztsnuir.supabase.co';
  const SUPABASE_ANON_KEY =
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZqeGZ6c2tobm1maXh6dHNudWlyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgzNDI0NDMsImV4cCI6MjExMzkxODQ0M30.OPwkzvBSEWsymYgb5f4UHQ-7FFFG7-keZpUsGyFKyIA';
  const SETTINGS_ROW_ID = 'default';

  const STORAGE_KEY = 'nabung_berdua_state_v1';
  const PENDING_QUEUE_KEY = 'nabung_berdua_pending_queue_v1';
  const MIGRATED_FLAG_KEY = 'nabung_berdua_supabase_migrated_v1';

  const DEFAULT_STATE = {
    partner1Name: 'Orang 1',
    partner2Name: 'Orang 2',
    targetAmount: 10000000,
    transactions: []
  };

  const VALID_PARTNERS = new Set(['p1', 'p2', 'shared']);
  const VALID_CATEGORIES = new Set(['Makan', 'Jalan-jalan', 'Tagihan', 'Belanja', 'Lainnya']);

  let syncStatus = 'connecting'; // 'online' | 'offline' | 'connecting'
  const statusListeners = new Set();
  let realtimeChannel = null;
  let realtimeDebounceTimer = null;
  let flushPromise = null;

  function createClientSafe() {
    if (
      typeof window !== 'undefined' &&
      window.supabase &&
      typeof window.supabase.createClient === 'function'
    ) {
      try {
        return window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
          global: {
            headers: {
              apikey: SUPABASE_ANON_KEY,
              Authorization: `Bearer ${SUPABASE_ANON_KEY}`
            }
          }
        });
      } catch (err) {
        console.error('[NabungStorage] Gagal inisialisasi Supabase client:', err);
        return null;
      }
    }
    console.error('[NabungStorage] SDK Supabase JS belum termuat (window.supabase tidak ditemukan).');
    return null;
  }

  const supabaseClient = createClientSafe();

  function isNavigatorOnline() {
    if (typeof navigator === 'undefined') return true;
    return navigator.onLine !== false;
  }

  function setStatus(nextStatus) {
    if (syncStatus === nextStatus) return;
    syncStatus = nextStatus;
    for (const listener of statusListeners) {
      try {
        listener(syncStatus);
      } catch {
        // Ignore listener errors
      }
    }
  }

  function onStatusChange(listener) {
    if (typeof listener !== 'function') return () => {};
    statusListeners.add(listener);
    listener(syncStatus);
    return () => statusListeners.delete(listener);
  }

  function normalizeType(type) {
    if (type && typeof type === 'object') {
      return type.type === 'expense' ? 'expense' : 'deposit';
    }
    return type === 'expense' ? 'expense' : 'deposit';
  }

  function normalizePartner(partner, type) {
    if (VALID_PARTNERS.has(partner)) {
      if (type === 'deposit' && partner === 'shared') {
        return 'p1';
      }
      return partner;
    }
    return 'p1';
  }

  function normalizeCategory(category, type) {
    if (type !== 'expense') return '';
    if (typeof category === 'string' && VALID_CATEGORIES.has(category.trim())) {
      return category.trim();
    }
    return 'Lainnya';
  }

  function toLocalDateString(dateObj) {
    const d = dateObj instanceof Date && !Number.isNaN(dateObj.getTime()) ? dateObj : new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function isValidDateString(str) {
    return typeof str === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(str);
  }

  function normalizeTransaction(tx) {
    const numericAmount = typeof tx?.amount === 'string' ? Number(tx.amount) : tx?.amount;
    if (
      !tx ||
      typeof tx.id !== 'string' ||
      !VALID_PARTNERS.has(tx.partner) ||
      typeof numericAmount !== 'number' ||
      !Number.isFinite(numericAmount) ||
      numericAmount <= 0
    ) {
      return null;
    }

    const type = normalizeType(tx.type);
    const partner = normalizePartner(tx.partner, type);
    const category = normalizeCategory(tx.category, type);
    const createdAt =
      typeof tx.createdAt === 'string' && tx.createdAt
        ? tx.createdAt
        : new Date().toISOString();
    const txDate = isValidDateString(tx.txDate)
      ? tx.txDate
      : toLocalDateString(new Date(createdAt));

    return {
      id: tx.id,
      type,
      partner,
      category,
      amount: Math.round(numericAmount),
      note: typeof tx.note === 'string' ? tx.note : '',
      txDate,
      dateOnly: Boolean(tx.dateOnly),
      createdAt
    };
  }

  function sortTransactionsDesc(list) {
    return [...list].sort((a, b) => {
      if (a.txDate !== b.txDate) {
        return a.txDate < b.txDate ? 1 : -1;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }

  function normalizeState(rawState) {
    if (!rawState || typeof rawState !== 'object') {
      return { ...DEFAULT_STATE, transactions: [] };
    }

    const partner1Name =
      typeof rawState.partner1Name === 'string' && rawState.partner1Name.trim()
        ? rawState.partner1Name.trim()
        : DEFAULT_STATE.partner1Name;

    const partner2Name =
      typeof rawState.partner2Name === 'string' && rawState.partner2Name.trim()
        ? rawState.partner2Name.trim()
        : DEFAULT_STATE.partner2Name;

    const parsedTarget =
      typeof rawState.targetAmount === 'string'
        ? Number(rawState.targetAmount)
        : rawState.targetAmount;
    const targetAmount =
      typeof parsedTarget === 'number' &&
      Number.isFinite(parsedTarget) &&
      parsedTarget > 0
        ? Math.round(parsedTarget)
        : DEFAULT_STATE.targetAmount;

    const transactions = Array.isArray(rawState.transactions)
      ? sortTransactionsDesc(rawState.transactions.map(normalizeTransaction).filter(Boolean))
      : [];

    return {
      partner1Name,
      partner2Name,
      targetAmount,
      transactions
    };
  }

  function cloneState(state) {
    return {
      ...state,
      transactions: state.transactions.map((tx) => ({ ...tx }))
    };
  }

  // ============================================================
  // LocalStorage & Offline Queue Helpers
  // ============================================================
  function readLocalState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return normalizeState(null);
      return normalizeState(JSON.parse(raw));
    } catch {
      return normalizeState(null);
    }
  }

  function writeLocalState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeState(state)));
    } catch {
      // Ignore storage quota errors
    }
  }

  function readPendingQueue() {
    try {
      const raw = localStorage.getItem(PENDING_QUEUE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function writePendingQueue(queue) {
    try {
      localStorage.setItem(PENDING_QUEUE_KEY, JSON.stringify(queue));
    } catch {
      // Ignore storage quota errors
    }
  }

  function enqueuePendingOp(entry) {
    const queue = readPendingQueue();

    if (entry.op === 'deleteTransaction') {
      const offlineAddIdx = queue.findIndex(
        (item) => item.op === 'addTransaction' && item.payload?.id === entry.id
      );
      if (offlineAddIdx !== -1) {
        queue.splice(offlineAddIdx, 1);
        writePendingQueue(queue);
        return;
      }
    }

    if (entry.op === 'saveSettings') {
      const filtered = queue.filter((item) => item.op !== 'saveSettings');
      filtered.push(entry);
      writePendingQueue(filtered);
      return;
    }

    queue.push(entry);
    writePendingQueue(queue);
  }

  // ============================================================
  // Supabase Helpers & Row Mappers
  // ============================================================
  function mapTxToRow(tx) {
    return {
      id: tx.id,
      type: tx.type,
      partner: tx.partner,
      category: tx.category || '',
      amount: tx.amount,
      note: tx.note || '',
      tx_date: tx.txDate,
      date_only: Boolean(tx.dateOnly),
      created_at: tx.createdAt
    };
  }

  function mapRowToTx(row) {
    return normalizeTransaction({
      id: String(row.id),
      type: row.type,
      partner: row.partner,
      category: row.category || '',
      amount: Number(row.amount),
      note: row.note || '',
      txDate: row.tx_date || '',
      dateOnly: Boolean(row.date_only),
      createdAt: row.created_at
    });
  }

  async function upsertRemoteSettings({ partner1Name, partner2Name, targetAmount }) {
    const payload = {
      partner1_name: partner1Name,
      partner2_name: partner2Name,
      target_amount: targetAmount,
      updated_at: new Date().toISOString()
    };

    // Coba UPDATE baris id = 'default' terlebih dahulu, lalu UPSERT jika baris belum ada
    const { data: updatedRows, error: updateErr } = await supabaseClient
      .from('settings')
      .update(payload)
      .eq('id', SETTINGS_ROW_ID)
      .select('id, partner1_name, partner2_name, target_amount');

    if (updateErr) throw updateErr;

    if (Array.isArray(updatedRows) && updatedRows.length > 0) {
      return updatedRows[0];
    }

    const { data: upsertedRow, error: upsertErr } = await supabaseClient
      .from('settings')
      .upsert(
        { id: SETTINGS_ROW_ID, ...payload },
        { onConflict: 'id' }
      )
      .select('id, partner1_name, partner2_name, target_amount')
      .single();

    if (upsertErr) throw upsertErr;
    return upsertedRow;
  }

  async function flushPendingQueue() {
    if (!supabaseClient || !isNavigatorOnline()) return false;
    if (flushPromise) return flushPromise;

    flushPromise = (async () => {
      const queue = readPendingQueue();
      if (queue.length === 0) return true;

      const remaining = [...queue];
      while (remaining.length > 0) {
        const item = remaining[0];
        if (item.op === 'saveSettings') {
          await upsertRemoteSettings(item.payload);
        } else if (item.op === 'addTransaction') {
          const tx = normalizeTransaction(item.payload);
          if (tx) {
            const { error } = await supabaseClient
              .from('transactions')
              .upsert(mapTxToRow(tx), { onConflict: 'id' });
            if (error) throw error;
          }
        } else if (item.op === 'deleteTransaction') {
          const { error } = await supabaseClient
            .from('transactions')
            .delete()
            .eq('id', item.id);
          if (error) throw error;
        }

        remaining.shift();
        writePendingQueue(remaining);
      }
      return true;
    })()
      .catch((err) => {
        console.error('[NabungStorage] Gagal flush antrean offline ke Supabase:', err);
        return false;
      })
      .finally(() => {
        flushPromise = null;
      });

    return flushPromise;
  }

  async function migrateInitialLocalDataIfNeeded(remoteSettings, remoteTransactions) {
    if (!supabaseClient) return { settings: remoteSettings, transactions: remoteTransactions };
    if (localStorage.getItem(MIGRATED_FLAG_KEY) === '1') {
      return { settings: remoteSettings, transactions: remoteTransactions };
    }

    const local = readLocalState();
    const hasLocalTx = local.transactions.length > 0;
    const hasCustomLocalSettings =
      local.partner1Name !== DEFAULT_STATE.partner1Name ||
      local.partner2Name !== DEFAULT_STATE.partner2Name ||
      local.targetAmount !== DEFAULT_STATE.targetAmount;

    if (remoteTransactions.length === 0 && (hasLocalTx || hasCustomLocalSettings)) {
      if (hasCustomLocalSettings) {
        await upsertRemoteSettings({
          partner1Name: local.partner1Name,
          partner2Name: local.partner2Name,
          targetAmount: local.targetAmount
        });
      }

      if (hasLocalTx) {
        const rows = local.transactions.map(mapTxToRow);
        const { error: txMigErr } = await supabaseClient
          .from('transactions')
          .upsert(rows, { onConflict: 'id' });
        if (txMigErr) throw txMigErr;
      }

      localStorage.setItem(MIGRATED_FLAG_KEY, '1');
      return {
        settings: hasCustomLocalSettings
          ? {
              partner1_name: local.partner1Name,
              partner2_name: local.partner2Name,
              target_amount: local.targetAmount
            }
          : remoteSettings,
        transactions: hasLocalTx ? local.transactions.map(mapTxToRow) : remoteTransactions
      };
    }

    localStorage.setItem(MIGRATED_FLAG_KEY, '1');
    return { settings: remoteSettings, transactions: remoteTransactions };
  }

  async function fetchRemoteState() {
    if (!supabaseClient || !isNavigatorOnline()) {
      throw new Error('Offline');
    }

    const hadPendingOps = readPendingQueue().length > 0;

    let [{ data: settingsRow, error: settingsErr }, { data: txRows, error: txErr }] =
      await Promise.all([
        supabaseClient
          .from('settings')
          .select('partner1_name, partner2_name, target_amount')
          .eq('id', SETTINGS_ROW_ID)
          .maybeSingle(),
        supabaseClient
          .from('transactions')
          .select('id, type, partner, category, amount, note, tx_date, date_only, created_at')
          .order('tx_date', { ascending: false })
          .order('created_at', { ascending: false })
      ]);

    if (settingsErr) throw settingsErr;
    if (txErr) throw txErr;

    const migrated = await migrateInitialLocalDataIfNeeded(settingsRow, txRows || []);
    settingsRow = migrated.settings;
    txRows = migrated.transactions;

    if (hadPendingOps) {
      const flushed = await flushPendingQueue();
      if (flushed) {
        const [refetchedSettings, refetchedTx] = await Promise.all([
          supabaseClient
            .from('settings')
            .select('partner1_name, partner2_name, target_amount')
            .eq('id', SETTINGS_ROW_ID)
            .maybeSingle(),
          supabaseClient
            .from('transactions')
            .select('id, type, partner, category, amount, note, tx_date, date_only, created_at')
            .order('tx_date', { ascending: false })
            .order('created_at', { ascending: false })
        ]);
        if (refetchedSettings.error) throw refetchedSettings.error;
        if (refetchedTx.error) throw refetchedTx.error;
        settingsRow = refetchedSettings.data;
        txRows = refetchedTx.data || [];
      }
    }

    // Pastikan baris default di tabel settings tersedia
    if (!settingsRow) {
      const local = readLocalState();
      settingsRow = await upsertRemoteSettings({
        partner1Name: local.partner1Name,
        partner2Name: local.partner2Name,
        targetAmount: local.targetAmount
      });
    }

    const remoteState = normalizeState({
      partner1Name: settingsRow?.partner1_name,
      partner2Name: settingsRow?.partner2_name,
      targetAmount: Number(settingsRow?.target_amount),
      transactions: (txRows || []).map(mapRowToTx).filter(Boolean)
    });

    writeLocalState(remoteState);
    setStatus('online');
    return cloneState(remoteState);
  }

  // ============================================================
  // Public Storage API (Supabase + LocalStorage Fallback)
  // ============================================================
  async function getState() {
    try {
      return await fetchRemoteState();
    } catch (err) {
      if (err && err.message !== 'Offline') {
        console.error('[NabungStorage] Gagal memuat data dari Supabase, beralih ke localStorage:', err);
      }
      setStatus('offline');
      return cloneState(readLocalState());
    }
  }

  async function saveSettings({ partner1Name, partner2Name, targetAmount }) {
    const current = readLocalState();
    const next = normalizeState({
      ...current,
      partner1Name,
      partner2Name,
      targetAmount
    });
    writeLocalState(next);

    const settingsPayload = {
      partner1Name: next.partner1Name,
      partner2Name: next.partner2Name,
      targetAmount: next.targetAmount
    };

    if (supabaseClient && isNavigatorOnline()) {
      try {
        const savedRow = await upsertRemoteSettings(settingsPayload);
        const syncedState = normalizeState({
          ...next,
          partner1Name: savedRow?.partner1_name ?? next.partner1Name,
          partner2Name: savedRow?.partner2_name ?? next.partner2Name,
          targetAmount: Number(savedRow?.target_amount ?? next.targetAmount)
        });
        writeLocalState(syncedState);
        setStatus('online');
        return cloneState(syncedState);
      } catch (err) {
        console.error('[NabungStorage] Gagal menyimpan pengaturan ke Supabase (id = default):', err);
      }
    } else if (!supabaseClient) {
      console.error('[NabungStorage] saveSettings tidak terkirim ke Supabase karena supabaseClient null.');
    }

    enqueuePendingOp({ op: 'saveSettings', payload: settingsPayload });
    setStatus('offline');
    return cloneState(next);
  }

  async function addTransaction({ type, partner, category, amount, note, txDate }) {
    const current = readLocalState();
    const todayStr = toLocalDateString(new Date());
    const chosenDate = isValidDateString(txDate) ? txDate : todayStr;
    const isCustomDate = chosenDate !== todayStr;

    let createdAt;
    if (isCustomDate) {
      const [y, m, d] = chosenDate.split('-').map(Number);
      createdAt = new Date(y, m - 1, d, 12, 0, 0).toISOString();
    } else {
      createdAt = new Date().toISOString();
    }

    const newTx = normalizeTransaction({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type,
      partner,
      category,
      amount,
      note,
      txDate: chosenDate,
      dateOnly: isCustomDate,
      createdAt
    });

    if (!newTx) {
      throw new Error('Data transaksi tidak valid.');
    }

    current.transactions = sortTransactionsDesc([newTx, ...current.transactions]);
    writeLocalState(current);

    if (supabaseClient && isNavigatorOnline()) {
      try {
        const { error } = await supabaseClient
          .from('transactions')
          .upsert(mapTxToRow(newTx));
        if (error) throw error;
        setStatus('online');
        return {
          state: cloneState(current),
          transaction: { ...newTx }
        };
      } catch (err) {
        console.error('[NabungStorage] Gagal menambah transaksi ke Supabase:', err);
      }
    }

    enqueuePendingOp({ op: 'addTransaction', payload: newTx });
    setStatus('offline');
    return {
      state: cloneState(current),
      transaction: { ...newTx }
    };
  }

  async function deleteTransaction(id) {
    const current = readLocalState();
    const index = current.transactions.findIndex((tx) => tx.id === id);
    if (index === -1) {
      return { state: cloneState(current), removed: null, index: -1 };
    }

    const [removed] = current.transactions.splice(index, 1);
    writeLocalState(current);

    if (supabaseClient && isNavigatorOnline()) {
      try {
        const { error } = await supabaseClient
          .from('transactions')
          .delete()
          .eq('id', id);
        if (error) throw error;
        setStatus('online');
        return {
          state: cloneState(current),
          removed: { ...removed },
          index
        };
      } catch (err) {
        console.error('[NabungStorage] Gagal menghapus transaksi di Supabase:', err);
      }
    }

    enqueuePendingOp({ op: 'deleteTransaction', id });
    setStatus('offline');
    return {
      state: cloneState(current),
      removed: { ...removed },
      index
    };
  }

  async function restoreTransaction(tx, index) {
    const current = readLocalState();
    const normalized = normalizeTransaction(tx);
    if (!normalized) {
      return cloneState(current);
    }

    const insertIndex =
      typeof index === 'number' && index >= 0
        ? Math.min(index, current.transactions.length)
        : 0;
    current.transactions.splice(insertIndex, 0, normalized);
    current.transactions = sortTransactionsDesc(current.transactions);
    writeLocalState(current);

    if (supabaseClient && isNavigatorOnline()) {
      try {
        const { error } = await supabaseClient
          .from('transactions')
          .upsert(mapTxToRow(normalized));
        if (error) throw error;
        setStatus('online');
        return cloneState(current);
      } catch (err) {
        console.error('[NabungStorage] Gagal memulihkan transaksi ke Supabase:', err);
      }
    }

    enqueuePendingOp({ op: 'addTransaction', payload: normalized });
    setStatus('offline');
    return cloneState(current);
  }

  // ============================================================
  // Realtime Subscription & Network Listeners
  // ============================================================
  function subscribeRealtime(onStateChange) {
    if (typeof onStateChange !== 'function') return () => {};

    const triggerSync = () => {
      if (realtimeDebounceTimer) {
        clearTimeout(realtimeDebounceTimer);
      }
      realtimeDebounceTimer = setTimeout(async () => {
        const fresh = await getState();
        onStateChange(fresh);
      }, 180);
    };

    const handleOnline = () => {
      triggerSync();
    };

    const handleOffline = () => {
      setStatus('offline');
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
    }

    if (supabaseClient) {
      if (realtimeChannel) {
        supabaseClient.removeChannel(realtimeChannel);
      }

      realtimeChannel = supabaseClient
        .channel('nabung-berdua-realtime')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'settings' },
          triggerSync
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'transactions' },
          triggerSync
        )
        .subscribe((status) => {
          if (status === 'SUBSCRIBED' && isNavigatorOnline()) {
            setStatus('online');
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            if (!isNavigatorOnline()) setStatus('offline');
          }
        });
    }

    return () => {
      if (realtimeDebounceTimer) {
        clearTimeout(realtimeDebounceTimer);
        realtimeDebounceTimer = null;
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      }
      if (supabaseClient && realtimeChannel) {
        supabaseClient.removeChannel(realtimeChannel);
        realtimeChannel = null;
      }
    };
  }

  window.NabungStorage = {
    getTxType: normalizeType,
    getState,
    saveSettings,
    addTransaction,
    deleteTransaction,
    restoreTransaction,
    subscribeRealtime,
    onStatusChange,
    getStatus: () => syncStatus,
    // Expose internal helpers for testing/debugging
    _internals: {
      readLocalState,
      readPendingQueue,
      normalizeTransaction,
      sortTransactionsDesc
    }
  };
})();
