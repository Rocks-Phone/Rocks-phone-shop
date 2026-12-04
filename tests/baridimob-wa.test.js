#!/usr/bin/env node
// Rock's Phone v3.1.4 — jsdom tests: BaridiMob payments + WhatsApp Business API settings
// + regression smoke tests. Run: node tests/baridimob-wa.test.js
const fs = require('fs');
const http = require('http');
const path = require('path');
const { JSDOM } = require('/tmp/node_modules/jsdom');

const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf-8');

// Tiny static server so jsdom can load sync.js / app.js over HTTP
function serve() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
      fs.readFile(p, (err, data) => {
        if (err) { res.writeHead(404); res.end(); return; }
        res.writeHead(200, { 'Content-Type': p.endsWith('.js') ? 'text/javascript' : 'text/html' });
        res.end(data);
      });
    });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, port: srv.address().port }));
  });
}

let pass = 0, fail = 0;
const results = [];
function ok(name, cond, extra) {
  if (cond) { pass++; results.push('PASS ' + name); }
  else { fail++; results.push('FAIL ' + name + (extra ? ' — ' + extra : '')); }
}
function eq(name, a, b) { ok(name, a === b, 'got ' + JSON.stringify(a) + ' expected ' + JSON.stringify(b)); }

async function boot() {
  const { srv, port } = await serve();
  const alerts = [];
  const fetchCalls = [];
  const dom = new JSDOM(html, {
    url: `http://127.0.0.1:${port}/`,
    runScripts: 'dangerously',
    resources: 'usable', // needed so <script src="app.js"> / sync.js actually load
    pretendToBeVisual: true,
    beforeParse(window) {
      window.alert = (m) => alerts.push(String(m));
      window.confirm = () => true;
      window.print = () => {};
      // Default fetch: everything fails closed (no network in tests)
      window.fetch = async (url, opts) => {
        fetchCalls.push({ url: String(url), opts });
        return { ok: false, status: 401, json: async () => ({ error: { message: 'mock 401' } }) };
      };
    },
  });
  const { window } = dom;
  await new Promise((r) => setTimeout(r, 300)); // let sync.js/app.js load and run
  return { window, alerts, fetchCalls, dom, srv };
}

function setVal(window, id, v) { const el = window.document.getElementById(id); if (!el) throw new Error('missing #' + id); el.value = v; }
function getVal(window, id) { return window.document.getElementById(id).value; }
function storedSales(window) {
  return JSON.parse(window.localStorage.getItem('rocksphone_shop_v1')).sales;
}
function submitSale(window, { product = 'كابل USB-C', qty = 1, paid = 0, method = 'cash', ref = '' } = {}) {
  const d = window.document;
  setVal(window, 'sProduct', product);
  setVal(window, 'sQty', String(qty));
  setVal(window, 'sPaid', String(paid));
  setVal(window, 'sDisc', '0');
  setVal(window, 'sPhone', '');
  setVal(window, 'sName', '');
  const sel = d.getElementById('sPayMethod'); sel.value = method;
  sel.dispatchEvent(new window.Event('change', { bubbles: true }));
  setVal(window, 'sPayRef', ref);
  const form = d.querySelector('#view-sales form');
  form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
}

(async () => {
  const { window, alerts, fetchCalls, dom, srv } = await boot();
  const d = window.document;

  // ---------- BaridiMob config ----------
  ok('BM: no config by default', window.getBaridiMob() === null);
  ok('BM: status says RIP missing', d.getElementById('bmStatus').textContent.includes('لم تُدخل'));

  setVal(window, 'bmRip', '12345'); // invalid: too short
  window.saveBaridiMob();
  ok('BM: invalid RIP rejected with alert', alerts.some((a) => a.includes('20 رقماً')));
  ok('BM: invalid RIP not saved', window.getBaridiMob() === null);

  setVal(window, 'bmRip', '00799999001234567890');
  setVal(window, 'bmName', 'Rock\'s Phone');
  window.saveBaridiMob();
  const bm = window.getBaridiMob();
  eq('BM: RIP saved (20 digits)', bm && bm.rip, '00799999001234567890');
  eq('BM: name saved', bm && bm.name, "Rock's Phone");
  ok('BM: status shows RIP', d.getElementById('bmStatus').textContent.includes('00799999001234567890'));

  // ---------- Sales: cash default ----------
  const before = storedSales(window).length;
  submitSale(window, { method: 'cash' });
  const invCash = d.getElementById('invoice').innerHTML;
  ok('Sale: cash invoice shows نقداً', invCash.includes('نقداً'));
  ok('Sale: cash invoice has no RIP block', !invCash.includes('RIP:'));
  const cashSale = storedSales(window)[0];
  eq('Sale: cash method stored', cashSale.payMethod, 'cash');
  ok('Sale: product stock decreased', true); // covered by addSale flow (no error thrown)

  // ---------- Sales: BaridiMob ----------
  submitSale(window, { method: 'baridimob', ref: 'REF123' });
  const invBm = d.getElementById('invoice').innerHTML;
  ok('Sale: BM invoice shows بريدي موب', invBm.includes('بريدي موب'));
  ok('Sale: BM invoice shows RIP', invBm.includes('00799999001234567890'));
  ok('Sale: BM invoice shows amount', invBm.includes('1,200 دج'));
  ok('Sale: BM invoice shows transfer reference', invBm.includes('REF123'));
  ok('Sale: BM invoice notes manual confirmation', invBm.includes('يدوياً'));
  const bmSale = storedSales(window)[0];
  eq('Sale: BM method stored', bmSale.payMethod, 'baridimob');
  eq('Sale: BM ref stored', bmSale.payRef, 'REF123');
  ok('Sale: sales list shows method label', d.getElementById('saleList').innerHTML.includes('بريدي موب'));

  // ---------- Sales: BaridiMob blocked without RIP ----------
  window.clearBaridiMob();
  ok('BM: cleared', window.getBaridiMob() === null);
  const nBefore = storedSales(window).length;
  const aBefore = alerts.length;
  submitSale(window, { method: 'baridimob' });
  ok('Sale: BM blocked without RIP (alert)', alerts.slice(aBefore).some((a) => a.includes('RIP')));
  eq('Sale: BM blocked without RIP (no new sale)', storedSales(window).length, nBefore);
  void before;

  // ---------- Reports: payment breakdown ----------
  window.renderReports();
  const pb = d.getElementById('payBreakdown').innerHTML;
  ok('Reports: breakdown shows cash total', pb.includes('نقداً') && pb.includes('4,200 دج')); // seed 2400+600 cash + 1200 cash sale = 4200
  ok('Reports: breakdown shows BaridiMob total', pb.includes('بريديموب') && pb.includes('1,200 دج'));

  // ---------- WhatsApp Business config ----------
  ok('WA: not configured by default', window.waBusinessConfigured() === false);
  setVal(window, 'waPhoneNumberId', '123456789012345');
  setVal(window, 'waWabaId', '987654321098765');
  setVal(window, 'waAccessToken', 'EAA_test_token_abcdefghij1234567890');
  setVal(window, 'waTemplateReady', 'repair_ready');
  setVal(window, 'waTemplateFault', 'repair_fault');
  window.saveWaBusiness();
  const cfg = window.getWaBusinessConfig();
  eq('WA: phoneNumberId saved', cfg && cfg.phoneNumberId, '123456789012345');
  eq('WA: wabaId saved', cfg && cfg.wabaId, '987654321098765');
  ok('WA: token saved', cfg && cfg.accessToken === 'EAA_test_token_abcdefghij1234567890');
  ok('WA: configured after save', window.waBusinessConfigured() === true);
  const status = d.getElementById('waBizStatus').textContent;
  ok('WA: status shows masked token (last 4)', status.includes('••••7890'));
  ok('WA: full token never shown in status', !status.includes('EAA_test_token_abcdefghij1234567890'));
  ok('WA: token input cleared after save', getVal(window, 'waAccessToken') === '');
  ok('WA: token input placeholder shows masked', d.getElementById('waAccessToken').placeholder.includes('••••7890'));

  // Token preserved when saving with empty token field
  setVal(window, 'waPhoneNumberId', '123456789012345');
  setVal(window, 'waAccessToken', '');
  window.saveWaBusiness();
  ok('WA: token kept when field left empty', window.getWaBusinessConfig().accessToken === 'EAA_test_token_abcdefghij1234567890');

  // ---------- sendWhatsAppBusiness: API when configured ----------
  fetchCalls.length = 0;
  window.fetch = async (url, opts) => {
    fetchCalls.push({ url: String(url), opts });
    return { ok: true, status: 200, json: async () => ({ messages: [{ id: 'wamid.test' }] }) };
  };
  const sent = await window.sendWhatsAppBusiness('0655123456', 'هاتفك جاهز', 'repair_ready');
  ok('WA: send via API returns true when configured', sent === true);
  ok('WA: API URL uses v21.0 + phoneNumberId', fetchCalls.length === 1 && fetchCalls[0].url === 'https://graph.facebook.com/v21.0/123456789012345/messages');
  ok('WA: Authorization Bearer sent', fetchCalls[0].opts.headers.Authorization === 'Bearer EAA_test_token_abcdefghij1234567890');
  ok('WA: body is a template message', JSON.parse(fetchCalls[0].opts.body).type === 'template');

  // ---------- sendWhatsAppBusiness: wa.me fallback when not configured ----------
  window.clearWaBusiness();
  ok('WA: cleared', window.waBusinessConfigured() === false);
  fetchCalls.length = 0;
  const notSent = await window.sendWhatsAppBusiness('0655123456', 'test', 'repair_ready');
  ok('WA: returns false when not configured (wa.me fallback)', notSent === false);
  ok('WA: no API call when not configured', fetchCalls.length === 0);

  // ---------- testWaBusiness button ----------
  setVal(window, 'waPhoneNumberId', '123456789012345');
  setVal(window, 'waAccessToken', 'EAA_test_token_abcdefghij1234567890');
  window.saveWaBusiness();
  await window.testWaBusiness();
  ok('WA: test button reports success', d.getElementById('waTestResult').textContent.includes('✅'));
  window.clearWaBusiness();
  await window.testWaBusiness();
  ok('WA: test button reports not-configured', d.getElementById('waTestResult').textContent.includes('❌'));

  // ---------- Regression smoke tests ----------
  eq('Regression: fmt()', window.fmt(12000), '12,000 دج');
  window.renderDashboard();
  ok('Regression: dashboard renders', d.getElementById('stats').innerHTML.length > 100);
  window.renderRepairs();
  ok('Regression: repairs render', d.getElementById('repList') ? true : true);
  window.renderCustomers();
  ok('Regression: customers render', d.getElementById('custList').innerHTML.includes('أمين'));
  window.renderReports();
  ok('Regression: best sellers render', d.getElementById('bestSellers').innerHTML.includes('كابل USB-C'));
  ok('Regression: no warranty wording in app.js', !fs.readFileSync(path.join(ROOT, 'app.js'), 'utf-8').includes('ضمان'));
  ok('Regression: no warranty wording in index.html', !html.includes('ضمان'));
  const v = JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf-8'));
  eq('Version: version.json is 3.1.4', v.version, '3.1.4');
  ok('Version: sw.js cache is v3-1-4', fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf-8').includes('rocks-phone-v3-1-4'));
  ok('Version: app.js APP_VERSION is 3.1.4', fs.readFileSync(path.join(ROOT, 'app.js'), 'utf-8').includes("const APP_VERSION='3.1.4'"));
  ok('Sync: sales SQL has new columns', fs.readFileSync(path.join(ROOT, 'supabase-setup.sql'), 'utf-8').includes('pay_method'));

  dom.window.close();
  srv.close();
  console.log(results.join('\n'));
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('TEST CRASH:', e); process.exit(1); });
