// Rock's Phone — shop management, v1, offline-first, localStorage only
const KEY='rocksphone_shop_v1', AUTH='rocksphone_auth_v1', CUST_AUTH='rocksphone_cust_auth_v1', CUST_SESS='rocksphone_cust_session_v1', SUPA_CFG='rocksphone_supabase_config';
const STATUSES=['استلمنا','قيد التشخيص','قيد التصليح','جاهز','تم التسليم'];
let state=null, user=null;
function $(id){return document.getElementById(id)}
function fmt(n){return (Number(n)||0).toLocaleString('en-US')+' دج'}
function today(){return new Date().toISOString().slice(0,10)}
function esc(s){return String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
function waNum(p){p=String(p||'').replace(/[^0-9]/g,'');if(p.startsWith('0'))p='213'+p.slice(1);if(!p.startsWith('213'))p='213'+p;return p}
function waLink(p,msg){return 'https://wa.me/'+waNum(p)+'?text='+encodeURIComponent(msg)}
async function sha(s){try{const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}catch(e){let h=0;for(const c of s)h=(h*31+c.charCodeAt(0))>>>0;return 'h'+h}}
function seed(){return {seq:1004,repairs:[
 {id:'RP-1001',name:'أمين',phone:'0655123456',model:'iPhone 13',problem:'شاشة مكسورة',status:'جاهز',est:12000,final:12000,part:'شاشة iPhone 13',qty:1,paid:12000,date:'2026-12-04'},
 {id:'RP-1002',name:'سارة',phone:'0666789012',model:'Samsung A54',problem:'بطارية تنفد بسرعة',status:'قيد التصليح',est:6500,final:6500,part:'بطارية Samsung A54',qty:1,paid:0,date:'2026-12-04'},
 {id:'RP-1003',name:'يوسف',phone:'0677001122',model:'iPhone 11',problem:'لا يشحن',status:'قيد التشخيص',est:4000,final:0,part:'',qty:0,paid:0,date:'2026-12-04'}],
 products:[
 {name:'شاشة iPhone 13',cat:'شاشات',buy:8000,sell:12000,qty:3,low:2},
 {name:'شاشة iPhone 11',cat:'شاشات',buy:6500,sell:10000,qty:5,low:2},
 {name:'بطارية Samsung A54',cat:'بطاريات',buy:3500,sell:6500,qty:2,low:2},
 {name:'كابل USB-C',cat:'إكسسوارات',buy:500,sell:1200,qty:20,low:5},
 {name:'واقي شاشة',cat:'إكسسوارات',buy:200,sell:600,qty:30,low:5}],
 customers:[
 {name:'أمين',phone:'0655123456',visits:7,balance:0},
 {name:'سارة',phone:'0666789012',visits:3,balance:6500},
 {name:'يوسف',phone:'0677001122',visits:1,balance:0}],
 sales:[{id:'INV-1',date:'2026-12-04',product:'كابل USB-C',qty:2,total:2400,paid:2400,phone:'0655123456',name:'أمين'},
 {id:'INV-2',date:'2026-12-04',product:'واقي شاشة',qty:1,total:600,paid:600,phone:'0666789012',name:'سارة'}],
 expenses:[{date:'2026-12-04',type:'كراء',amt:40000,note:'كراء ديسمبر'},{date:'2026-12-04',type:'كهرباء',amt:3500,note:''}],
 requested:[{item:'شاشة iPhone 15 Pro',who:'كريم — 0655998877',date:'2026-12-03',done:false}],
 logs:[], settings:{lat:'35.5550',lng:'6.1740',radius:300}};}
function load(){try{state=JSON.parse(localStorage.getItem(KEY))}catch(e){state=null} if(!state||!state.repairs){state=seed();save()} }
function save(){localStorage.setItem(KEY,JSON.stringify(state));try{if(window.RockSync)window.RockSync.queueSync()}catch(e){}}
// Hooks used by sync.js (offline-first Supabase sync, optional)
window.__rockState=function(){return state};
window.__rockReload=function(){try{fillPartSelect();renderDashboard()}catch(e){}};
// --- WhatsApp Business API (optional) — falls back to wa.me links ---
function waBusinessConfigured(){try{return !!(window.WHATSAPP_CONFIG&&window.WHATSAPP_CONFIG.accessToken&&window.WHATSAPP_CONFIG.phoneNumberId)}catch(e){return false}}
async function sendWhatsAppBusiness(phone,msg,template){
 if(!waBusinessConfigured())return false;
 try{
  const cfg=window.WHATSAPP_CONFIG;
  const res=await fetch('https://graph.facebook.com/v19.0/'+cfg.phoneNumberId+'/messages',{method:'POST',
   headers:{'Authorization':'Bearer '+cfg.accessToken,'Content-Type':'application/json'},
   body:JSON.stringify({messaging_product:'whatsapp',to:waNum(phone),type:'template',
    template:{name:template||cfg.templateReady||'repair_ready',language:{code:'ar'},
     components:[{type:'body',parameters:[{type:'text',text:msg}]}]}})});
  if(!res.ok)return false;
  state.logs.push({date:new Date().toLocaleString('ar'),text:'واتساب Business أُرسلت إلى '+phone+': '+msg});save();
  return true;
 }catch(e){return false}}
// --- Geofence (customer opt-in only, checked once when the customer asks) ---
function shopCoords(){const s=(state&&state.settings)||{};return {lat:parseFloat(s.lat||'35.5550'),lng:parseFloat(s.lng||'6.1740'),radius:parseInt(s.radius||300,10)}}
function haversineM(a,b,c,d){const R=6371000,toRad=x=>x*Math.PI/180;const dLa=toRad(c-a),dLo=toRad(d-b);const h=Math.sin(dLa/2)**2+Math.cos(toRad(a))*Math.cos(toRad(c))*Math.sin(dLo/2)**2;return 2*R*Math.asin(Math.sqrt(h))}
function geoOptIn(){try{return localStorage.getItem('rocksphone_geo_optin')==='1'}catch(e){return false}}
function setGeoOptIn(on){try{localStorage.setItem('rocksphone_geo_optin',on?'1':'0')}catch(e){}const el=$('geoBox');if(el)el.classList.toggle('hidden',!on);const cb=$('geoOpt');if(cb)cb.checked=!!on}
function checkGeofence(){
 const out=$('geoOut');if(!geoOptIn()){if(out)out.textContent='فعّل أولاً خيار "تذكيرني عند اقترابي من المحل" أعلاه.';return}
 if(!navigator.geolocation){if(out)out.textContent='متصفحك لا يدعم تحديد الموقع.';return}
 if(out)out.textContent='جارٍ تحديد موقعك… (مرة واحدة فقط، ولا يُرسل موقعك إلى أي خادم)';
 navigator.geolocation.getCurrentPosition(function(pos){
  const s=shopCoords();const d=Math.round(haversineM(pos.coords.latitude,pos.coords.longitude,s.lat,s.lng));
  if(d<=s.radius){
   if(out)out.innerHTML='📍 أنت قريب من المحل! المسافة: '+d+' متر. <b>Rock\'s Phone — باتنة</b><br><a class="btn" target="_blank" href="https://www.google.com/maps/dir/?api=1&destination='+s.lat+','+s.lng+'">الاتجاهات إلى المحل</a> <a class="btn ghost" target="_blank" href="'+waLink('0655585356','مرحباً، أنا قريب من المحل.')+'">تواصل واتساب</a>';
  }else{
   if(out)out.textContent='أنت بعيد عن المحل الآن ('+d+' متر). عندما تقترب لأقل من '+s.radius+' متر ستظهر لك هذه البطاقة هنا.';
  }
 },function(err){if(out)out.textContent='تعذّر تحديد الموقع. تأكد من السماح للمتصفح بالوصول إلى موقعك.'},{enableHighAccuracy:false,timeout:10000,maximumAge:60000})}
function getAuth(){try{return JSON.parse(localStorage.getItem(AUTH))}catch(e){return null}}
function setAuth(a){localStorage.setItem(AUTH,JSON.stringify(a))}
function findCust(phone){return state.customers.find(c=>c.phone===String(phone).replace(/[^0-9]/g,''))}
function upsertCust(name,phone){phone=String(phone).replace(/[^0-9]/g,'');let c=findCust(phone);if(!c){c={name:name||'زبون',phone,visits:0,balance:0};state.customers.push(c)}else if(name)c.name=name;return c}
function loyalty(c){ // returns {discount:0|0.2, willBe10th}
 const next=(c.visits||0)+1; if(next>=10) return {discount:0.2,willBe10th:true}; return {discount:0,willBe10th:false}; }
function applyVisit(c,discountApplied){ if(discountApplied){c.visits=0}else{c.visits=(c.visits||0)+1} }
// --- Auth ---
function showLogin(){const a=getAuth();const fr=$('firstRun'),lf=$('loginForm'),lv=$('loginView'),av=$('appView');if(fr)fr.classList.toggle('hidden',!!a);if(lf)lf.classList.toggle('hidden',!a);if(lv)lv.classList.remove('hidden');if(av)av.classList.add('hidden')}
async function setOwnerPass(){const p=$('newPass').value;if(p.length<4){alert('اختر كلمة سر من 4 أحرف على الأقل');return} setAuth({owner:await sha(p),employee:null});alert('تم حفظ كلمة السر. سجّل الدخول الآن باسم riiles');showLogin()}
async function login(){const u=$('uName').value.trim(),p=$('uPass').value,a=getAuth();if(!a){showLogin();return}
 const h=await sha(p);
 if(u==='riiles'&&h===a.owner){user={name:'riiles',role:'owner'}}
 else if(a.employee&&u===a.employee.user&&h===a.employee.pass){user={name:u,role:'employee'}}
 else{$('loginErr').textContent='اسم المستخدم أو كلمة السر غير صحيحة';return}
 $('loginErr').textContent='';enterApp()}
async function saveEmployee(){const a=getAuth();if(!a)return;const u=$('empUser').value.trim(),p=$('empPass').value;if(!u||p.length<4){alert('أدخل اسم مستخدم وكلمة سر (4 أحرف على الأقل)');return} a.employee={user:u,pass:await sha(p)};setAuth(a);alert('تم حفظ حساب الموظف')}
function logout(){user=null;showLogin()}
// --- Customer self-signup (customer opens his own account from the app) ---
function getCustAuth(){try{return JSON.parse(localStorage.getItem(CUST_AUTH))||{}}catch(e){return {}}}
function setCustAuth(a){localStorage.setItem(CUST_AUTH,JSON.stringify(a))}
function custSession(){try{return sessionStorage.getItem(CUST_SESS)}catch(e){return null}}
function setCustSession(p){try{if(p)sessionStorage.setItem(CUST_SESS,p);else sessionStorage.removeItem(CUST_SESS)}catch(e){}}
function cleanPhone(p){return String(p||'').replace(/[^0-9]/g,'')}
async function custSignup(){const name=($('cName')?.value||'').trim(),phone=cleanPhone($('cPhone')?.value),pass=$('cPass')?.value||'';
 const msg=$('custMsg');if(msg)msg.textContent='';
 if(!name){alert('أدخل اسمك');return}
 if(phone.length<10){alert('أدخل رقم هاتف صحيح (10 أرقام، مثل 06xxxxxxxx)');return}
 if(pass.length<4){alert('اختر كلمة سر من 4 أحرف على الأقل');return}
 const auth=getCustAuth();if(auth[phone]){if(msg)msg.textContent='هذا الرقم له حساب already — سجّل الدخول من الأسفل.';alert('هذا الرقم له حساب من قبل، سجّل الدخول');return}
 upsertCust(name,phone);auth[phone]={name,pass:await sha(pass)};setCustAuth(auth);setCustSession(phone);save();renderCustAccount();if(msg)msg.textContent='تم إنشاء حسابك يا '+name+'، أهلاً بك زبوناً وفياً في Rock\'s Phone.';alert('تم إنشاء حسابك بنجاح')}
async function custLogin(){const phone=cleanPhone($('clPhone')?.value),pass=$('clPass')?.value||'';const msg=$('custMsg');
 const auth=getCustAuth();const a=auth[phone];if(!a){if(msg)msg.textContent='لا يوجد حساب بهذا الرقم، أنشئ حسابك من الأعلى.';return}
 if(await sha(pass)!==a.pass){if(msg)msg.textContent='كلمة السر غير صحيحة';return}
 setCustSession(phone);renderCustAccount();if(msg)msg.textContent=''}
function custLogout(){setCustSession(null);renderCustAccount()}
function renderCustAccount(){const forms=$('custForms'),acc=$('custAccount');if(!forms||!acc)return;
 const phone=custSession();const auth=getCustAuth();
 if(!phone||!auth[phone]){forms.classList.remove('hidden');acc.classList.add('hidden');return}
 const c=findCust(phone)||{name:auth[phone].name,phone,visits:0,balance:0};
 const reps=state.repairs.filter(r=>cleanPhone(r.phone)===phone);
 const pct=Math.min(100,((c.visits||0)/10)*100);
 forms.classList.add('hidden');acc.classList.remove('hidden');
 $('custInfo').innerHTML=`<p><b>أهلاً ${esc(c.name)}</b> — ${esc(c.phone)}</p><p>الولاء: ${c.visits||0}/10</p><div class="progress"><i style="width:${pct}%"></i></div><p>${(c.visits||0)>=9?'المرة القادمة خصم 20% 🎉':'بقي لك '+(10-(c.visits||0))+' زيارة للخصم 20% في المرة العاشرة'}</p><p>دين عليك للمحل: ${fmt(c.balance||0)}</p>`;
 $('custRepairs').innerHTML=reps.length?reps.map(r=>`<p>${esc(r.id)} — ${esc(r.model)} — <span class="badge">${esc(r.status)}</span> — ${fmt(r.final||r.est)}</p>`).join(''):'<p>لا توجد تصليحات بعد. عند أول تصليح عندنا تُحسب لك زيارة.</p>'}
function initCustTrack(){try{renderCustAccount();setGeoOptIn(geoOptIn())}catch(e){}}
function importData(ev){const f=ev&&ev.target&&ev.target.files&&ev.target.files[0];if(!f)return;const rd=new FileReader();
 rd.onload=function(){try{const d=JSON.parse(rd.result);
  if(!d||!Array.isArray(d.repairs)||!Array.isArray(d.products)||!Array.isArray(d.customers))throw new Error('bad file');
  state=d;if(!state.settings)state.settings={lat:'35.5550',lng:'6.1740',radius:300};
  if(!state.logs)state.logs=[];if(!state.sales)state.sales=[];if(!state.expenses)state.expenses=[];if(!state.requested)state.requested=[];
  save();fillPartSelect();showView('dashboard');alert('تم استيراد النسخة الاحتياطية بنجاح');
 }catch(e){alert('ملف غير صالح: يجب أن يكون نسخة احتياطية من هذا النظام (JSON).')}};
 rd.readAsText(f);ev.target.value=''}
function enterApp(){$('loginView').classList.add('hidden');$('appView').classList.remove('hidden');$('who').textContent='👤 '+esc(user.name)+' ('+(user.role==='owner'?'صاحب المحل':'موظف')+')';
 const nav=[['dashboard','🏠 لوحة التحكم'],['repairs','🔧 التصليحات'],['inventory','📦 المخزون'],['sales','🧾 المبيعات'],['customers','👥 الزبائن'],['reports','🏆 التقارير والطلبات'],['track','🔍 تتبع زبون'],['assistant','💬 مساعد المحل']];
 if(user.role==='owner')nav.push(['expenses','💰 المصاريف والأرباح'],['settings','⚙️ الإعدادات']);
 $('nav').innerHTML=nav.map(([k,l])=>`<button data-v="${k}" onclick="showView('${k}')">${l}</button>`).join('');
 showView('dashboard')}
function showView(v){document.querySelectorAll('.view').forEach(s=>s.classList.add('hidden'));const el=$('view-'+v);if(el)el.classList.remove('hidden');
 document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('active',b.dataset.v===v));
 if(v==='dashboard')renderDashboard();if(v==='repairs')renderRepairs();if(v==='inventory')renderInventory();if(v==='sales')renderSales();if(v==='customers')renderCustomers();if(v==='expenses')renderExpenses();if(v==='reports')renderReports();if(v==='settings')loadSettings();if(v==='track')initCustTrack();}
function goTrack(){if(!user){location.hash='track';} showView('track');window.scrollTo(0,0)}
// --- Dashboard ---
function incomeToday(){const t=today();return state.sales.filter(s=>s.date===t).reduce((a,s)=>a+s.total,0)+state.repairs.filter(r=>r.date===t&&r.status==='تم التسليم').reduce((a,r)=>a+(r.final||0),0)}
function profitMonth(){const m=today().slice(0,7);const inc=state.sales.filter(s=>s.date.startsWith(m)).reduce((a,s)=>a+s.total,0)+state.repairs.filter(r=>r.date.startsWith(m)).reduce((a,r)=>a+(r.final||0),0);
 const exp=state.expenses.filter(e=>e.date.startsWith(m)).reduce((a,e)=>a+e.amt,0);
 let cogs=0;state.sales.forEach(s=>{const p=state.products.find(x=>x.name===s.product);if(p)cogs+=p.buy*s.qty});
 state.repairs.forEach(r=>{if(r.part){const p=state.products.find(x=>x.name===r.part);if(p)cogs+=p.buy*(r.qty||0)}});
 return {inc,exp,cogs,profit:inc-exp-cogs}}
function renderDashboard(){const t=today();const inProg=state.repairs.filter(r=>['قيد التشخيص','قيد التصليح'].includes(r.status)).length;
 const ready=state.repairs.filter(r=>r.status==='جاهز'&&r.date===t).length;const pm=profitMonth();
 $('stats').innerHTML=`<div class="stat"><span>دخل اليوم</span><b>${fmt(incomeToday())}</b></div><div class="stat"><span>تصليحات قيد العمل</span><b>${inProg}</b></div><div class="stat"><span>جاهزة اليوم</span><b>${ready}</b></div><div class="stat"><span>ربح هذا الشهر</span><b>${fmt(pm.profit)}</b></div>`;
 const low=state.products.filter(p=>p.qty<=p.low);$('lowStock').innerHTML=low.length?low.map(p=>`<p>⚠️ ${esc(p.name)} — بقي ${p.qty} فقط</p>`).join(''):'<p>لا توجد تنبيهات — المخزون جيد.</p>';
 $('dashRepairs').innerHTML=state.repairs.filter(r=>r.status!=='تم التسليم').map(r=>`<p>${esc(r.id)} — ${esc(r.model)} (${esc(r.name)}) — <span class="badge">${esc(r.status)}</span> — ${fmt(r.final||r.est)}</p>`).join('')||'<p>لا توجد تصليحات قيد العمل.</p>'}
// --- Repairs ---
function fillPartSelect(){const s=$('rPart');if(s)s.innerHTML='<option value="">— بدون قطعة —</option>'+state.products.map(p=>`<option>${esc(p.name)}</option>`).join('');const sp=$('sProduct');if(sp)sp.innerHTML=state.products.map(p=>`<option>${esc(p.name)}</option>`).join('')}
function addRepair(e){e.preventDefault();const name=$('rName').value.trim(),phone=$('rPhone').value.trim(),model=$('rModel').value.trim(),prob=$('rProblem').value.trim();
 const est=+($('rEst').value||0),part=$('rPart').value,qty=+($('rQty').value||1),paid=+($('rPaid').value||0);
 const c=upsertCust(name,phone);const loy=loyalty(c);let final=est;let discNote='';
 if(loy.willBe10th){final=Math.round(est*0.8);discNote=' — خصم ولاء 20% (المرة العاشرة)';applyVisit(c,true)}else{applyVisit(c,false)}
 if(part){const p=state.products.find(x=>x.name===part);if(p){if(p.qty<qty){alert('الكمية غير كافية في المخزون');return}p.qty-=qty}}
 const id='RP-'+(state.seq++);const r={id,name,phone,model,problem:prob,status:'استلمنا',est,final,part,qty:part?qty:0,paid,date:today()};
 state.repairs.unshift(r);c.balance=Math.max(0,(c.balance||0)+(final-paid));save();renderRepairs();fillPartSelect();
 $('receipt').classList.remove('hidden');$('receipt').innerHTML=`<h3>وصل استلام — Rock's Phone</h3><p>رقم التتبع: <b>${id}</b> — التاريخ: ${r.date}</p><p>الزبون: ${esc(name)} — ${esc(phone)}</p><p>الجهاز: ${esc(model)} — المشكلة: ${esc(prob)}</p><p>السعر التقديري: ${fmt(est)} — السعر بعد الخصم: ${fmt(final)}${discNote}</p><p>الحالة: استلمنا — تتبع عبر صفحة التتبع برقم ${id}</p><button class="btn noprint" onclick="window.print()">طباعة الوصل</button> <a class="btn ghost noprint" target="_blank" href="${waLink(phone,'مرحباً '+name+'، استلمنا هاتفك '+model+' في Rock\'s Phone. رقم التتبع '+id+'، السعر التقديري '+final+' دج.')}">إرسال واتساب للزبون</a>`;
 e.target.reset();$('rEst').value=0;$('rQty').value=1;$('rPaid').value=0}
function renderRepairs(q=''){q=(q||'').toLowerCase();const list=state.repairs.filter(r=>!q||(r.name+r.phone+r.model+r.id+r.problem).toLowerCase().includes(q));
 $('repairList').innerHTML=list.length?`<table><tr><th>التتبع</th><th>الزبون / الجهاز</th><th>الحالة</th><th>السعر</th><th>إجراءات</th></tr>${list.map(r=>`<tr><td><b>${r.id}</b><br><span class="muted">${r.date}</span></td><td>${esc(r.name)} — ${esc(r.phone)}<br>${esc(r.model)}: ${esc(r.problem)}${r.part?`<br><span class="muted">قطعة: ${esc(r.part)} × ${r.qty}</span>`:''}</td><td><select onchange="changeStatus('${r.id}',this.value)">${STATUSES.map(s=>`<option ${s===r.status?'selected':''}>${s}</option>`).join('')}</select></td><td>تقديري: ${fmt(r.est)}<br>نهائي: ${fmt(r.final||0)}</td><td><a class="btn small ghost" target="_blank" href="${waLink(r.phone,'مرحباً '+r.name+'، حالة هاتفك '+r.model+' ('+r.id+') هي: '+r.status+'. السعر: '+(r.final||r.est)+' دج — Rock\'s Phone')}">واتساب</a> <button class="btn small danger" onclick="delRepair('${r.id}')">حذف</button></td></tr>`).join('')}</table>`:'<p>لا توجد تصليحات.</p>'}
function changeStatus(id,st){const r=state.repairs.find(x=>x.id===id);if(!r)return;const old=r.status;r.status=st;if(st==='تم التسليم'){r.final=r.final||r.est}
 let msg='';
 if(st==='جاهز'){msg='مرحباً '+r.name+'، هاتفك '+r.model+' أصبح جاهزاً للاستلام في Rock\'s Phone — باتنة. السعر: '+(r.final||r.est)+' دج. رقم التتبع '+r.id}
 if(st==='قيد التشخيص'&&old==='استلمنا'){msg='مرحباً '+r.name+'، بدأنا تشخيص هاتفك '+r.model+' ('+r.id+') في Rock\'s Phone. سنعلمك بالنتيجة والسعر النهائي.'}
 if(msg){
  const tpl=st==='جاهز'?'repair_ready':'repair_fault';
  sendWhatsAppBusiness(r.phone,msg,tpl).then(function(sent){
   if(sent){alert('تم إرسال رسالة واتساب تلقائياً إلى '+r.name+' عبر WhatsApp Business.')}
   else{state.logs.push({date:new Date().toLocaleString('ar'),text:'واتساب جاهز لـ '+r.name+' ('+r.id+'): '+msg});save();
    alert('تم إعداد رسالة واتساب تلقائياً:\n'+msg+'\n\nاستعمل زر واتساب بجانب التصليح لإرسالها.');}
  });
 }
 save();renderRepairs();renderDashboard()}
function delRepair(id){if(!confirm('حذف هذا التصليح؟'))return;state.repairs=state.repairs.filter(r=>r.id!==id);save();renderRepairs()}
// --- Inventory ---
function addProduct(e){e.preventDefault();const name=$('pName').value.trim(),cat=$('pCat').value,buy=+($('pBuy').value||0),sell=+($('pSell').value||0),qty=+($('pQty').value||0),low=+($('pLow').value||2);
 const ex=state.products.find(p=>p.name===name);if(ex){Object.assign(ex,{cat,buy,sell,qty:ex.qty+qty,low})}else{state.products.push({name,cat,buy,sell,qty,low})}save();renderInventory();fillPartSelect();e.target.reset()}
function renderInventory(q=''){q=(q||'').toLowerCase();const list=state.products.filter(p=>!q||(p.name+p.cat).toLowerCase().includes(q));
 $('invList').innerHTML=`<table><tr><th>المنتج</th><th>الفئة</th><th>شراء / بيع</th><th>الكمية</th><th>حذف</th></tr>${list.map(p=>`<tr><td><b>${esc(p.name)}</b>${p.qty<=p.low?' <span class="badge red">ناقص</span>':''}</td><td>${esc(p.cat)}</td><td>${fmt(p.buy)} / ${fmt(p.sell)}</td><td>${p.qty}</td><td><button class="btn small danger" onclick="delProduct('${esc(p.name)}')">حذف</button></td></tr>`).join('')}</table>`}
function delProduct(n){if(!confirm('حذف '+n+'؟'))return;state.products=state.products.filter(p=>p.name!==n);save();renderInventory();fillPartSelect()}
// --- Sales ---
function addSale(e){e.preventDefault();const prod=$('sProduct').value,qty=+($('sQty').value||1),phone=$('sPhone').value.trim(),name=$('sName').value.trim(),paid=+($('sPaid').value||0),extra=+($('sDisc').value||0);
 const p=state.products.find(x=>x.name===prod);if(!p){alert('اختر منتجاً');return}if(p.qty<qty){alert('الكمية غير كافية في المخزون');return}
 const c=phone?upsertCust(name||'زبون',phone):null;const loy=c?loyalty(c):{discount:0};let total=p.sell*qty;let notes=[];
 if(loy.discount){total=Math.round(total*0.8);notes.push('خصم ولاء 20% (المرة العاشرة)');applyVisit(c,true)}else if(c)applyVisit(c,false);
 if(extra)total=Math.round(total*(1-extra/100));
 p.qty-=qty;const id='INV-'+Date.now().toString().slice(-6);state.sales.unshift({id,date:today(),product:prod,qty,total,paid,phone:phone||'',name:name||''});
 if(c)c.balance=Math.max(0,(c.balance||0)+(total-paid));save();renderSales();fillPartSelect();
 $('invoice').classList.remove('hidden');$('invoice').innerHTML=`<h3>فاتورة — Rock's Phone — باتنة</h3><p>رقم: ${id} — ${today()} — هاتف المحل: 0655585356 — Rocks.dz.phone@gmail.com</p><p>الزبون: ${esc(name||'زبون')} ${esc(phone)}</p><p>المنتج: ${esc(prod)} × ${qty} — الإجمالي: ${fmt(total)} ${notes.join(' ')}</p><p>المدفوع: ${fmt(paid)} — المتبقي: ${fmt(total-paid)}</p><button class="btn noprint" onclick="window.print()">طباعة الفاتورة</button>`;
 e.target.reset();$('sQty').value=1;$('sPaid').value=0;$('sDisc').value=0}
function renderSales(){$('saleList').innerHTML=state.sales.length?`<table><tr><th>الفاتورة</th><th>المنتج</th><th>الزبون</th><th>الإجمالي</th></tr>${state.sales.map(s=>`<tr><td>${s.id}<br><span class="muted">${s.date}</span></td><td>${esc(s.product)} × ${s.qty}</td><td>${esc(s.name||'')} ${esc(s.phone||'')}</td><td>${fmt(s.total)} (مدفوع ${fmt(s.paid)})</td></tr>`).join('')}</table>`:'<p>لا توجد مبيعات بعد.</p>'}
// --- Customers ---
function renderCustomers(q=''){q=(q||'').toLowerCase();const list=state.customers.filter(c=>!q||(c.name+c.phone).toLowerCase().includes(q));
 $('custList').innerHTML=list.map(c=>{const pct=Math.min(100,((c.visits||0)/10)*100);const reps=state.repairs.filter(r=>r.phone===c.phone);return `<div class="card"><b>${esc(c.name)}</b> — ${esc(c.phone)}<br>الولاء: ${c.visits||0}/10 <div class="progress"><i style="width:${pct}%"></i></div>${(c.visits||0)>=9?'<span class="badge">المرة القادمة خصم 20%</span>':''}<br>دين عليه للمحل: ${fmt(c.balance||0)}<br>سجل التصليحات: ${reps.map(r=>r.id+' ('+r.status+')').join('، ')||'—'}<br><a class="btn small ghost" target="_blank" href="${waLink(c.phone,'مرحباً '+c.name+'، معك Rock\'s Phone — باتنة.')}">واتساب</a> <button class="btn small danger" onclick="delCust('${c.phone}')">حذف</button></div>`}).join('')||'<p>لا يوجد زبائن.</p>'}
function delCust(p){if(!confirm('حذف هذا الزبون؟'))return;state.customers=state.customers.filter(c=>c.phone!==p);save();renderCustomers()}
function promoLinks(){const msg=$('promoText').value;$('promoOut').innerHTML=state.customers.map(c=>`<p><a target="_blank" href="${waLink(c.phone,msg)}">إرسال لـ ${esc(c.name)} (${esc(c.phone)})</a></p>`).join('')}
// --- Expenses ---
function addExpense(e){e.preventDefault();state.expenses.unshift({date:today(),type:$('eType').value,amt:+($('eAmt').value||0),note:$('eNote').value});save();renderExpenses();e.target.reset()}
function renderExpenses(){const pm=profitMonth();$('profitBox').innerHTML=`<div class="card"><h3>الأرباح</h3><p>الدخل هذا الشهر: ${fmt(pm.inc)}</p><p>المصاريف: ${fmt(pm.exp)}</p><p>تكلفة السلع: ${fmt(pm.cogs)}</p><p><b>الربح الصافي: ${fmt(pm.profit)}</b></p></div>`;
 $('expList').innerHTML=state.expenses.length?`<table><tr><th>التاريخ</th><th>النوع</th><th>المبلغ</th><th>ملاحظة</th></tr>${state.expenses.map((x,i)=>`<tr><td>${x.date}</td><td>${esc(x.type)}</td><td>${fmt(x.amt)}</td><td>${esc(x.note||'')}</td></tr>`).join('')}</table>`:'<p>لا توجد مصاريف.</p>'}
// --- Reports / requested ---
function renderReports(){const agg={};state.sales.forEach(s=>agg[s.product]=(agg[s.product]||0)+s.qty);const best=Object.entries(agg).sort((a,b)=>b[1]-a[1]);
 $('bestSellers').innerHTML=best.length?best.map(([n,q],i)=>`<p>${i+1}. ${esc(n)} — بيع ${q} ${q>1?'قطع':'قطعة'}</p>`).join(''):'<p>لا توجد مبيعات بعد.</p>';
 const parts={};state.repairs.forEach(r=>{if(r.part)parts[r.part]=(parts[r.part]||0)+(r.qty||1)});const mp=Object.entries(parts).sort((a,b)=>b[1]-a[1]);
 $('mostParts').innerHTML=mp.length?mp.map(([n,q],i)=>`<p>${i+1}. ${esc(n)} — استُعملت ${q} ${q>1?'مرات':'مرة'}</p>`).join(''):'<p>لا توجد قطع مستعملة بعد.</p>';
 $('reqList').innerHTML=state.requested.map((r,i)=>`<p>${r.done?'✅':'⏳'} ${esc(r.item)} — ${esc(r.who)} — ${r.date} ${r.done?'':'<button class="btn small" onclick="markReq('+i+',true)">أصبح متوفراً</button>'} <button class="btn small ghost" onclick="notifyReq(${i})">إشعار واتساب</button></p>`).join('')||'<p>لا توجد طلبات.</p>'}
function addRequested(e){e.preventDefault();state.requested.unshift({item:$('qItem').value,who:$('qWho').value,date:today(),done:false});save();renderReports();e.target.reset()}
function markReq(i,d){state.requested[i].done=d;save();renderReports()}
function notifyReq(i){const r=state.requested[i];const m=r.who.match(/0[0-9]{8,}/);const ph=m?m[0]:'';if(!ph){alert('لا يوجد رقم هاتف في هذا الطلب');return}window.open(waLink(ph,'مرحباً، معك Rock\'s Phone — باتنة. المنتج الذي طلبته "'+r.item+'" أصبح متوفراً الآن!'))}
// --- Tracking ---
function doTrack(){const q=$('tQuery').value.trim().toLowerCase();const list=state.repairs.filter(r=>r.id.toLowerCase()===q||r.phone.replace(/[^0-9]/g,'')===q.replace(/[^0-9]/g,''));
 $('trackOut').innerHTML=list.length?list.map(r=>{const steps=['استلمنا','قيد التشخيص','قيد التصليح','جاهز','تم التسليم'];const cur=steps.indexOf(r.status);return `<div class="card"><h3>${r.id} — ${esc(r.model)}</h3><p>الزبون: ${esc(r.name)} — المشكلة: ${esc(r.problem)}</p><p>السعر التقديري من البداية: <b>${fmt(r.est)}</b> — السعر النهائي: <b>${fmt(r.final||0)}</b></p><ul class="timeline">${steps.map((s,i)=>`<li>${i<=cur?'✅':'⬜'} ${s}</li>`).join('')}</ul><p>الحالة الحالية: <span class="badge green">${esc(r.status)}</span></p></div>`}).join(''):'<p>لم نجد تصليحاً بهذا الرقم أو الهاتف. تأكد من الرقم وحاول مجدداً.</p>'}
// --- Assistant ---
function askAssistant(){const q=$('chatIn').value.trim();if(!q)return;const box=$('chatBox');box.innerHTML+=`<p><b>أنت:</b> ${esc(q)}</p>`;
 const norm=s=>s.toLowerCase().replace(/[أإآ]/g,'ا').replace(/ة/g,'ه');
 const hit=state.products.find(p=>norm(p.name).includes(norm(q).replace(/هل عندنا|هل يوجد|كم|شاشه|شاشة/g,'').trim())||norm(q).includes(norm(p.name))||p.name.split(' ').some(w=>norm(q).includes(norm(w))&&w.length>3));
 let ans;
 if(hit){ans=hit.qty>0?`نعم، عندنا ${hit.name}: الكمية ${hit.qty}، سعر البيع ${fmt(hit.sell)}، وسعر الشراء ${fmt(hit.buy)}.`:`${hit.name} موجود في القائمة لكن الكمية 0 — غير متوفر حالياً.`}
 else{const found=state.products.filter(p=>norm(q).split(' ').some(w=>w.length>3&&norm(p.name).includes(norm(w))));ans=found.length?found.map(p=>`${p.name}: ${p.qty} قطعة، ${fmt(p.sell)}${p.qty===0?' (غير متوفر)':''}`).join(' — '):'لم أجد هذا المنتج في المخزون. جرّب اسماً آخر، أو سجّله في قائمة الطلبات غير المتوفرة.'}
 box.innerHTML+=`<p><b>المساعد:</b> ${esc(ans)}</p>`;$('chatIn').value='';box.scrollTop=box.scrollHeight}
// --- Settings / data ---
function loadSettings(){$('setLat').value=state.settings.lat;$('setLng').value=state.settings.lng;$('setRadius').value=state.settings.radius;
 fillSupabaseConfig();
 try{const el=$('syncStatus');if(el)el.textContent=(window.RockSync&&window.RockSync.isConfigured())?'المزامنة مفعّلة — Supabase جاهز.':'محلي فقط — لم تُضبط المزامنة بعد (أدخل الرابط والمفتاح في الإعدادات أدناه).'}catch(e){}
 try{const w=$('waStatus');if(w)w.textContent=waBusinessConfigured()?'WhatsApp Business مفعّل — الإرسال تلقائي.':'واتساب: روابط wa.me فقط (الإرسال التلقائي يحتاج إعداد WhatsApp Business، انظر README).'}catch(e){}}
// --- Supabase sync config from the Settings UI (saved on this device only) ---
function getSupabaseConfig(){try{const raw=localStorage.getItem(SUPA_CFG);if(!raw)return null;const c=JSON.parse(raw);if(c&&c.url&&c.anonKey)return {url:String(c.url).trim(),anonKey:String(c.anonKey).trim()}}catch(e){}return null}
function fillSupabaseConfig(){const c=getSupabaseConfig();const u=$('sbUrl'),k=$('sbKey');if(u)u.value=c?c.url:'';if(k)k.value=c?c.anonKey:''}
function saveSupabaseConfig(){const url=($('sbUrl')?.value||'').trim(),key=($('sbKey')?.value||'').trim();
 if(!url.startsWith('https://')||!url.includes('.supabase.co')){alert('أدخل رابط مشروع صحيح، يبدا بـ https:// وينتهي بـ .supabase.co');return}
 if(key.length<10){alert('أدخل المفتاح (Publishable key) كاملاً');return}
 try{localStorage.setItem(SUPA_CFG,JSON.stringify({url,anonKey:key}))}catch(e){alert('تعذّر حفظ الإعدادات في هذا المتصفح');return}
 try{if(window.RockSync&&window.RockSync.refreshConfig)window.RockSync.refreshConfig()}catch(e){}
 try{const el=$('syncStatus');if(el)el.textContent='المزامنة مفعّلة — Supabase جاهز.'}catch(e){}
 alert('تم حفظ إعدادات المزامنة. اضغط "مزامنة الآن" للتجربة.')}
function clearSupabaseConfig(){try{localStorage.removeItem(SUPA_CFG)}catch(e){}
 try{if(window.RockSync&&window.RockSync.refreshConfig)window.RockSync.refreshConfig()}catch(e){}
 const u=$('sbUrl'),k=$('sbKey');if(u)u.value='';if(k)k.value='';
 try{const el=$('syncStatus');if(el)el.textContent='محلي فقط — لم تُضبط المزامنة بعد (أدخل الرابط والمفتاح في الإعدادات أدناه).'}catch(e){}
 alert('تم مسح إعدادات المزامنة. التطبيق يعمل محلياً فقط.')}
function saveSettings(){state.settings={lat:$('setLat').value,lng:$('setLng').value,radius:+($('setRadius').value||300)};save();alert('تم حفظ إعدادات الموقع والتذكير. التذكير الكامل يحتاج تطبيق الزبون + إذن الموقع + موافقته.')}
function exportData(){const b=new Blob([JSON.stringify(state,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='rocks-phone-backup.json';a.click()}
function resetDemo(){if(!confirm('إعادة تعيين بيانات العرض؟ سيتم استبدال كل البيانات الحالية.'))return;state=seed();save();fillPartSelect();showView('dashboard');alert('تمت إعادة تعيين بيانات العرض')}
function clearAll(){if(!confirm('مسح كل البيانات نهائياً؟'))return;localStorage.removeItem(KEY);state=seed();save();fillPartSelect();showView('dashboard')}
load();fillPartSelect();if(location.hash==='#track'||location.pathname.endsWith('track.html')){showLogin();const lv=$('loginView'),av=$('appView'),nv=$('nav'),wh=$('who');if(lv)lv.classList.add('hidden');if(av)av.classList.remove('hidden');if(nv)nv.innerHTML='';if(wh)wh.textContent='وضع الزبون — تتبع فقط';document.querySelectorAll('.view').forEach(s=>s.classList.add('hidden'));const vt=$('view-track');if(vt)vt.classList.remove('hidden');initCustTrack()}else{showLogin()}
