// Rock's Phone — sync layer (offline-first, free Supabase sync when configured)
// ---------------------------------------------------------------------------
// How it works:
// - The app ALWAYS works on localStorage first (offline). Nothing here blocks
//   the UI, and if Supabase is not configured, nothing is sent anywhere.
// - Configure from the app itself: Settings -> "المزامنة المشتركة" has two
//   fields (Project URL + Publishable key), saved in this browser's
//   localStorage under 'rocksphone_supabase_config' — never in a file, never
//   uploaded to GitHub. The old file method (copy supabase-config.example.js
//   to supabase-config.js) still works as a fallback.
// - When configured, every save() is queued and pushed to Supabase (upsert
//   per table). "مزامنة الآن" in Settings pulls remote rows and merges them
//   (a row that exists only remotely is added locally).
// - Config files are loaded dynamically; a missing file is simply ignored.
// - No passwords, tokens or keys are stored in this file.
(function () {
  var cfg = null, timer = null, lastStatus = 'local';
  var STORAGE_KEY = 'rocksphone_supabase_config';

  function readStoredConfig() {
    try {
      if (typeof localStorage === 'undefined') return null;
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var c = JSON.parse(raw);
      if (c && c.url && (c.anonKey || c.key)) return { url: String(c.url).trim(), anonKey: String(c.anonKey || c.key).trim() };
    } catch (e) {}
    return null;
  }

  function loadConfigFile(src, onload) {
    try {
      if (typeof document === 'undefined') return;
      var s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = function () { try { onload(); } catch (e) {} };
      s.onerror = function () {};
      document.head.appendChild(s);
    } catch (e) {}
  }

  function getConfig() {
    if (cfg) return cfg;
    // 1) Settings UI config saved in localStorage (no file editing needed)
    var stored = readStoredConfig();
    if (stored) { cfg = stored; return cfg; }
    // 2) Fallback: optional supabase-config.js file
    var c = (typeof window !== 'undefined' && window.SUPABASE_CONFIG) || null;
    if (c && c.url && c.anonKey) { cfg = c; return cfg; }
    return null;
  }

  function refreshConfig() { cfg = null; }

  function headers() {
    var c = getConfig();
    return { 'apikey': c.anonKey, 'Authorization': 'Bearer ' + c.anonKey,
      'Content-Type': 'application/json', 'Prefer': 'resolution=merge-duplicates' };
  }

  function rest(path, method, body) {
    var c = getConfig(); if (!c) return Promise.reject(new Error('supabase not configured'));
    return fetch(c.url.replace(/\/$/, '') + '/rest/v1/' + path, {
      method: method || 'GET', headers: headers(), body: body ? JSON.stringify(body) : undefined
    }).then(function (r) {
      if (!r.ok) throw new Error('Supabase HTTP ' + r.status);
      return r.status === 204 ? null : r.json().catch(function () { return null; });
    });
  }

  // Map local collections to Supabase tables. Repairs use id as key,
  // products use name, customers use phone, sales use id, expenses/requested
  // use the whole row (no natural key -> plain insert, de-duplicated by date+text).
  function rowsFor(table, st) {
    if (!st) return [];
    if (table === 'repairs') return st.repairs || [];
    if (table === 'products') return st.products || [];
    if (table === 'customers') return st.customers || [];
    if (table === 'sales') return st.sales || [];
    if (table === 'expenses') return st.expenses || [];
    if (table === 'requested') return st.requested || [];
    return [];
  }
  function onConflict(table) {
    if (table === 'repairs') return 'id';
    if (table === 'products') return 'name';
    if (table === 'customers') return 'phone';
    if (table === 'sales') return 'id';
    return '';
  }

  function pushTable(table, st) {
    var rows = rowsFor(table, st);
    if (!rows.length) return Promise.resolve(0);
    var q = onConflict(table) ? ('?on_conflict=' + onConflict(table)) : '';
    function post(rs) { return rest(table + q, 'POST', rs); }
    return post(rows).catch(function (e) {
      // v3.1.4: sales carry pay_method/pay_ref. If the Supabase table does not
      // have those columns yet (owner has not run the ALTER in supabase-setup.sql),
      // PostgREST answers 400 — retry with the base columns so sync keeps working.
      if (table === 'sales' && /400/.test(String(e && e.message))) {
        var base = rows.map(function (s) { return {id: s.id, date: s.date, product: s.product, qty: s.qty, total: s.total, paid: s.paid, phone: s.phone, name: s.name}; });
        return post(base);
      }
      throw e;
    }).then(function () { return rows.length; });
  }

  function pullTable(table) {
    return rest(table + '?select=*&limit=1000', 'GET').then(function (rows) { return rows || []; });
  }

  function mergeInto(state, table, remoteRows) {
    if (!remoteRows || !remoteRows.length) return 0;
    var added = 0;
    if (table === 'repairs') {
      var ids = {}; state.repairs.forEach(function (r) { ids[r.id] = 1; });
      remoteRows.forEach(function (r) { if (r.id && !ids[r.id]) { state.repairs.push(r); added++; } });
    } else if (table === 'products') {
      var names = {}; state.products.forEach(function (p) { names[p.name] = 1; });
      remoteRows.forEach(function (p) { if (p.name && !names[p.name]) { state.products.push(p); added++; } });
    } else if (table === 'customers') {
      var phones = {}; state.customers.forEach(function (c) { phones[c.phone] = 1; });
      remoteRows.forEach(function (c) { if (c.phone && !phones[c.phone]) { state.customers.push(c); added++; } });
    } else if (table === 'sales') {
      var sids = {}; state.sales.forEach(function (s) { sids[s.id] = 1; });
      remoteRows.forEach(function (s) { if (s.id && !sids[s.id]) { state.sales.push(s); added++; } });
    }
    return added;
  }

  function setStatus(text) {
    lastStatus = text;
    try {
      var el = document.getElementById('syncStatus');
      if (el) el.textContent = text;
    } catch (e) {}
  }

  function getState() {
    try {
      if (typeof window !== 'undefined' && typeof window.__rockState === 'function') return window.__rockState();
      var raw = localStorage.getItem('rocksphone_shop_v1');
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function queueSync() {
    if (!getConfig()) { setStatus('محلي فقط — لم تُضبط المزامنة بعد (أدخل الرابط والمفتاح في الإعدادات).'); return; }
    setStatus('مزامنة معلّقة…');
    if (timer) clearTimeout(timer);
    timer = setTimeout(function () { syncNow(true); }, 1500);
  }

  function syncNow(quiet) {
    var c = getConfig();
    if (!c) { setStatus('المزامنة غير مفعّلة — أدخل رابط المشروع والمفتاح في الإعدادات ← المزامنة المشتركة.'); return Promise.resolve(false); }
    var st = getState();
    if (!st) return Promise.resolve(false);
    setStatus('جارٍ المزامنة مع Supabase…');
    var tables = ['repairs', 'products', 'customers', 'sales'];
    var chain = Promise.resolve();
    tables.forEach(function (t) { chain = chain.then(function () { return pushTable(t, st).catch(function (e) { throw e; }); }); });
    return chain.then(function () {
      var pulls = tables.map(function (t) { return pullTable(t).catch(function () { return []; }); });
      return Promise.all(pulls).then(function (results) {
        var added = 0;
        tables.forEach(function (t, i) { added += mergeInto(st, t, results[i]); });
        if (added > 0) {
          try { localStorage.setItem('rocksphone_shop_v1', JSON.stringify(st)); } catch (e) {}
          try { if (typeof window !== 'undefined' && window.__rockReload) window.__rockReload(); } catch (e) {}
        }
        setStatus('تمت المزامنة ✓ — آخر مزامنة: ' + new Date().toLocaleString('ar'));
        return true;
      });
    }).catch(function (e) {
      setStatus('تعذّرت المزامنة: ' + (e && e.message ? e.message : e) + ' — البيانات المحلية سليمة، أعد المحاولة لاحقاً.');
      if (!quiet && typeof alert === 'function') alert('تعذّرت المزامنة. تحقق من الرابط والمفتاح في الإعدادات.');
      return false;
    });
  }

  // Try to load the (optional) config files. Missing files are ignored.
  loadConfigFile('supabase-config.js', function () { if (getConfig()) setStatus('المزامنة مفعّلة — Supabase جاهز.'); });
  loadConfigFile('whatsapp-config.js', function () {});
  // Settings-UI config (localStorage) needs no file: show its status at once.
  try { if (getConfig()) setStatus('المزامنة مفعّلة — Supabase جاهز.'); } catch (e) {}

  window.RockSync = {
    isConfigured: function () { return !!getConfig(); },
    status: function () { return lastStatus; },
    queueSync: queueSync,
    syncNow: syncNow,
    refreshConfig: refreshConfig
  };
})();
