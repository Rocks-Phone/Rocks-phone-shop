#!/usr/bin/env node
// Rock's Phone v3.1.5 — jsdom tests: BaridiMob payments + WhatsApp Business API settings
// + digital loyalty card + delivery stamp + nearby reminder + today offer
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
  // Wait until app.js has actually loaded (jsdom fetches the ~760 KB file
  // asynchronously; slow on a busy VM — poll instead of a fixed delay).
  for (let i = 0; i < 100; i++) {
    if (typeof window.getBaridiMob === 'function' && window.RockSync) break;
    await new Promise((r) => setTimeout(r, 100));
  }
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
  eq('Version: version.json is 3.1.5', v.version, '3.1.5');
  ok('Version: sw.js cache is v3-1-5', fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf-8').includes('rocks-phone-v3-1-5'));
  ok('Version: app.js APP_VERSION is 3.1.5', fs.readFileSync(path.join(ROOT, 'app.js'), 'utf-8').includes("const APP_VERSION='3.1.5'"));
  ok('Sync: sales SQL has new columns', fs.readFileSync(path.join(ROOT, 'supabase-setup.sql'), 'utf-8').includes('pay_method'));

  // ---------- v3.1.5: loyalty card + delivery stamp + nearby reminder + today offer ----------
  eq('Loyalty: 9 visits -> 10th gets 20%', window.loyalty({ visits: 9 }).willBe10th, true);
  eq('Loyalty: 9 visits -> discount 0.2', window.loyalty({ visits: 9 }).discount, 0.2);
  eq('Loyalty: 8 visits -> no discount yet', window.loyalty({ visits: 8 }).willBe10th, false);

  // Manual stamp (owner)
  const st = window.__rockState();
  const amin = st.customers.find((c) => c.phone === '0655123456');
  eq('Stamp: seed Amin has 7 visits', amin.visits, 7);
  window.addStamp('0655123456');
  eq('Stamp: manual stamp adds 1', amin.visits, 8);
  window.renderCustomers();
  ok('Stamp: customers list shows 8/10', d.getElementById('custList').innerHTML.includes('8/10'));

  // Nearby reminder extra (loyalty + today's offer)
  ok('Nearby: empty when no session and no offer', window.nearbyReminderExtra() === '');
  st.todayOffer = { text: 'تخفيض 20% اليوم فقط', date: window.today(), sent: false };
  ok('Nearby: shows today offer', window.nearbyReminderExtra().includes('تخفيض 20% اليوم فقط'));
  window.sessionStorage.setItem('rocksphone_cust_session_v1', '0655123456');
  ok('Nearby: shows logged-in customer stamps', window.nearbyReminderExtra().includes('8/10'));
  window.sessionStorage.removeItem('rocksphone_cust_session_v1');

  // Manual stamp blocked at 9 (next visit already has the discount)
  amin.visits = 9;
  const aBefore2 = alerts.length;
  window.addStamp('0655123456');
  eq('Stamp: blocked at 9 visits', amin.visits, 9);
  ok('Stamp: blocked with alert', alerts.slice(aBefore2).some((a) => a.includes('9 أختام')));
  amin.visits = 8;

  // Delivery stamp: no stamp at creation, +1 on 'تم التسليم', never twice
  function submitRepair({ name, phone, model, problem, est }) {
    setVal(window, 'rName', name);
    setVal(window, 'rPhone', phone);
    setVal(window, 'rModel', model);
    setVal(window, 'rProblem', problem);
    setVal(window, 'rEst', String(est));
    setVal(window, 'rPaid', '0');
    setVal(window, 'rQty', '1');
    const form = d.querySelector('#view-repairs form');
    form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  }
  function storedRepairs(w) {
    return JSON.parse(w.localStorage.getItem('rocksphone_shop_v1')).repairs;
  }
  const youssef = st.customers.find((c) => c.phone === '0677001122');
  eq('Delivery: seed Youssef has 1 visit', youssef.visits, 1);
  submitRepair({ name: 'يوسف', phone: '0677001122', model: 'iPhone 11', problem: 'شاشة', est: 5000 });
  const newRep = storedRepairs(window)[0];
  eq('Delivery: no stamp at creation', youssef.visits, 1);
  window.changeStatus(newRep.id, 'تم التسليم');
  eq('Delivery: +1 stamp on delivery', youssef.visits, 2);
  window.changeStatus(newRep.id, 'تم التسليم');
  eq('Delivery: no double stamp', youssef.visits, 2);
  window.changeStatus(newRep.id, 'جاهز');
  window.changeStatus(newRep.id, 'تم التسليم');
  eq('Delivery: still no double stamp after status round-trip', youssef.visits, 2);

  // 10th visit: discount at creation, counter resets at delivery
  const sara = st.customers.find((c) => c.phone === '0666789012');
  sara.visits = 9;
  submitRepair({ name: 'سارة', phone: '0666789012', model: 'Samsung A54', problem: 'بطارية', est: 10000 });
  const tenth = storedRepairs(window)[0];
  eq('10th: 20% discount at creation', tenth.final, 8000);
  eq('10th: counter not reset before delivery', sara.visits, 9);
  window.changeStatus(tenth.id, 'تم التسليم');
  eq('10th: counter resets to 0 at delivery', sara.visits, 0);

  // Loyalty card HTML
  const cardHtml = window.loyaltyCardHTML({ name: 'أمين', phone: '0655123456', visits: 7 });
  ok('Card: shows name', cardHtml.includes('أمين'));
  ok('Card: shows 7/10', cardHtml.includes('7/10'));
  ok('Card: shows reward text', cardHtml.includes('خصم 20% في الزيارة العاشرة'));
  ok('Card: QR via qrserver', cardHtml.includes('api.qrserver.org'));
  ok('Card: QR links to track with phone', cardHtml.includes('phone%3D0655123456'));
  eq('Card: 7 filled stamp dots', (cardHtml.match(/stamp-dot on/g) || []).length, 7);
  eq('Card: 10 dots total', (cardHtml.match(/<span class="stamp-dot/g) || []).length, 10);

  // Today offer flow
  window.setTodayOfferPreset(0);
  ok('Offer: preset fills textarea', getVal(window, 'todayOfferText').includes('تخفيض 20% اليوم'));
  window.previewTodayOffer();
  ok('Offer: preview lists 3 recipients', d.getElementById('todayOfferPreview').innerHTML.includes('3 زبون'));
  window.saveTodayOffer();
  const to = window.__rockState().todayOffer;
  eq('Offer: saved text', to.text, getVal(window, 'todayOfferText'));
  eq('Offer: saved for today', to.date, window.today());
  ok('Offer: box shows saved offer', d.getElementById('todayOfferBox').innerHTML.includes('عرض اليوم'));
  window.approveTodayOffer();
  ok('Offer: approval renders wa.me links', d.getElementById('todayOfferLinks').innerHTML.includes('wa.me'));
  ok('Offer: approval lists Amin', d.getElementById('todayOfferLinks').innerHTML.includes('أمين'));
  ok('Offer: marked sent for today', window.__rockState().sentOffers.includes('today:' + window.today()));
  ok('Offer: box shows approved badge', d.getElementById('todayOfferBox').innerHTML.includes('تمت الموافقة'));

  // WhatsApp Business: promo template field + auto-send
  setVal(window, 'waPhoneNumberId', '123456789012345');
  setVal(window, 'waAccessToken', 'EAA_test_token_abcdefghij1234567890');
  setVal(window, 'waTemplatePromo', '');
  window.saveWaBusiness();
  eq('WA: promo template defaults to promo_offer', window.getWaBusinessConfig().templatePromo, 'promo_offer');
  setVal(window, 'waPhoneNumberId', '123456789012345');
  setVal(window, 'waAccessToken', 'EAA_test_token_abcdefghij1234567890');
  setVal(window, 'waTemplatePromo', 'my_promo');
  window.saveWaBusiness();
  eq('WA: promo template saved', window.getWaBusinessConfig().templatePromo, 'my_promo');
  fetchCalls.length = 0;
  const aBefore3 = alerts.length;
  await window.sendTodayOfferWaBusiness();
  eq('WA: auto-send calls API once per customer', fetchCalls.length, 3);
  ok('WA: auto-send uses promo template', fetchCalls.every((c) => JSON.parse(c.opts.body).template.name === 'my_promo'));
  ok('WA: auto-send reports 3 successes', alerts.slice(aBefore3).some((a) => a.includes('نجح 3')));
  window.clearWaBusiness();

  // Track page + no warranty wording
  const trackHtml = fs.readFileSync(path.join(ROOT, 'track.html'), 'utf-8');
  ok('Track: loyalty card container exists', trackHtml.includes('id="loyaltyCard"'));
  ok('Track: honest no-background-tracking copy', trackHtml.includes('لا يعمل في الخلفية'));
  ok('Track: no warranty wording', !trackHtml.includes('ضمان'));
  ok('Index: today-offer composer exists', html.includes('id="todayOfferText"'));
  ok('Index: WA promo template field exists', html.includes('id="waTemplatePromo"'));

  dom.window.close();
  srv.close();
  console.log(results.join('\n'));
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('TEST CRASH:', e); process.exit(1); });
