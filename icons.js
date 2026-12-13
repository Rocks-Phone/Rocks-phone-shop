/* Rock's Phone — Frandroid-style line icons (owner's pick, 2026-12-13).
   Thin rounded outline strokes in white with ONE small colorful accent,
   like the Frandroid category icons (phone / bolt / laptop outlines).
   Single reusable set: rpIcon(name, accent?) returns an inline SVG string.
   Accent defaults to the section color (--sec / nav --nc) via CSS.
   Static HTML uses <span class="rp-ic" data-icon="gift"></span> placeholders,
   hydrated below. No emoji, no gold/yellow. */
(function(){
var P={
home:'<path d="M4 11.5 12 4l8 7.5"/><path d="M6 9.5V20h12V9.5"/><path class="rp-acc" d="M10 20v-5h4v5"/>',
grid:'<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect class="rp-acc-fill" x="13" y="13" width="7" height="7" rx="2"/>',
wrench:'<path d="M14.8 6.2a4.6 4.6 0 0 0-6.1 6.1L3.5 17.5a2.1 2.1 0 0 0 3 3l5.2-5.2a4.6 4.6 0 0 0 6.1-6.1l-3.4 3.4-2.8-.7-.7-2.8 3.9-2.9z"/><circle class="rp-acc-fill" cx="17.6" cy="17.6" r="1.5"/>',
bolt:'<path class="rp-acc" d="M13 2.5 4.5 13.5H11L9.8 21.5 18.5 10H12l1-7.5z"/>',
shield:'<path d="M12 3l7 2.6v5.6c0 4.6-3 7.7-7 9.3-4-1.6-7-4.7-7-9.3V5.6L12 3z"/><path class="rp-acc" d="m9 11.6 2.2 2.2L15.4 9.6"/>',
box:'<path d="M12 3.2 20 7v10l-8 3.8L4 17V7l8-3.8z"/><path d="M4 7l8 3.8L20 7"/><path class="rp-acc" d="M12 10.8V20.8"/>',
receipt:'<path d="M6 3.5h12V21l-2-1.4L14 21l-2-1.4L10 21l-2-1.4L6 21V3.5z"/><path d="M9 8h6M9 12h6"/><path class="rp-acc" d="M9 16h4"/>',
bag:'<path d="M5.5 8h13l-1.1 12.5H6.6L5.5 8z"/><path class="rp-acc" d="M9 10.5V6.8a3 3 0 0 1 6 0v3.7"/>',
users:'<circle cx="9" cy="8.5" r="3.4"/><path d="M3.5 20c.6-3.2 2.8-4.8 5.5-4.8s4.9 1.6 5.5 4.8"/><circle class="rp-acc" cx="17" cy="9.5" r="2.6"/><path d="M16.6 15.4c2.2.3 3.6 1.8 4 4.1"/>',
chart:'<path d="M4 4v15.5h16.5"/><path d="M8.5 16v-5"/><path class="rp-acc" d="M12.5 16V8"/><path d="M16.5 16v-3"/>',
trophy:'<path d="M7.5 4h9v5.5a4.5 4.5 0 0 1-9 0V4z"/><path d="M7.5 5.5H4.8a2.7 2.7 0 0 0 2.8 4.4M16.5 5.5h2.7a2.7 2.7 0 0 1-2.8 4.4"/><path d="M12 14v3.2M8.5 20.5h7M12 17.2c-1.6 0-2.6 1.4-2.8 3.3h5.6c-.2-1.9-1.2-3.3-2.8-3.3z"/><circle class="rp-acc-fill" cx="12" cy="8.6" r="1.4"/>',
search:'<circle class="rp-acc" cx="10.8" cy="10.8" r="6.3"/><path d="m15.5 15.5 5 5"/>',
pin:'<path d="M12 21.2S5.5 15.8 5.5 10.4a6.5 6.5 0 0 1 13 0c0 5.4-6.5 10.8-6.5 10.8z"/><circle class="rp-acc-fill" cx="12" cy="10.4" r="2.3"/>',
chat:'<path d="M4.5 5.5h15v10.5h-9L6 20v-4H4.5v-10.5z"/><circle class="rp-acc-fill" cx="8.6" cy="10.8" r="1.15"/><circle cx="12" cy="10.8" r="1.15" fill="#fff" stroke="none"/><circle cx="15.4" cy="10.8" r="1.15" fill="#fff" stroke="none"/>',
wallet:'<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h11V3.8"/><path d="M4 7.5V18a2 2 0 0 0 2 2h14v-9.5H6.2A2.2 2.2 0 0 1 4 8.3"/><circle class="rp-acc-fill" cx="16.4" cy="15.2" r="1.4"/>',
gear:'<circle cx="12" cy="12" r="3.2"/><path d="M12 3.2v3M12 17.8v3M3.2 12h3M17.8 12h3M5.8 5.8l2.1 2.1M16.1 16.1l2.1 2.1M18.2 5.8l-2.1 2.1M7.9 16.1l-2.1 2.1"/><circle class="rp-acc-fill" cx="12" cy="12" r="1.2"/>',
menu:'<path d="M4.5 7h15"/><path class="rp-acc" d="M4.5 12h15"/><path d="M4.5 17h15"/>',
gift:'<rect x="4" y="10" width="16" height="10" rx="1.6"/><path d="M3.5 6.8h17V10h-17z"/><path class="rp-acc" d="M12 6.8V20M12 6.8c-2.8 0-4.2-1-4.2-2.4C7.8 3 9 2.4 10 3c1.2.7 2 2.2 2 3.8zm0 0c2.8 0 4.2-1 4.2-2.4 0-1.4-1.2-2-2.2-1.4-1.2.7-2 2.2-2 3.8z"/>',
camera:'<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.6-2.5h5.8L16.5 7h2A1.5 1.5 0 0 1 20 8.5V18a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18V8.5z"/><circle class="rp-acc" cx="12" cy="13" r="3.4"/>',
phone:'<rect x="7.5" y="3" width="9" height="18" rx="2.4"/><path d="M11 17.8h2"/><circle class="rp-acc-fill" cx="4.6" cy="15.5" r="1.9"/>',
card:'<rect x="3" y="5.5" width="18" height="13" rx="2.4"/><path class="rp-acc" d="M3 10h18"/><path d="M6.5 15h4"/>',
cash:'<rect x="3" y="6.5" width="18" height="11" rx="2"/><circle class="rp-acc" cx="12" cy="12" r="2.8"/><path d="M6.2 9.7h.01M17.8 14.3h.01"/>',
eye:'<path d="M2.8 12S6 5.8 12 5.8 21.2 12 21.2 12 18 18.2 12 18.2 2.8 12 2.8 12z"/><circle class="rp-acc" cx="12" cy="12" r="3"/>',
save:'<path d="M5.5 3.5h11L20 7v13.5H5.5v-17z"/><path d="M8 3.5v5h8v-5"/><rect class="rp-acc" x="8" y="13.5" width="8" height="7"/>',
clipboard:'<rect x="6" y="4.5" width="12" height="17" rx="2"/><rect class="rp-acc" x="9.2" y="2.8" width="5.6" height="3.6" rx="1.2"/><path d="M9.3 11h5.4M9.3 15h5.4"/>',
mic:'<rect x="9.2" y="3" width="5.6" height="11" rx="2.8"/><path d="M5.8 11.5a6.2 6.2 0 0 0 12.4 0M12 17.7V21"/><circle class="rp-acc-fill" cx="12" cy="8" r="1.3"/>',
download:'<path class="rp-acc" d="M12 3.5v11M7.2 10.5 12 15.3l4.8-4.8"/><path d="M4.5 19.5h15"/>',
refresh:'<path d="M20 12a8 8 0 1 1-2.3-5.6"/><path class="rp-acc" d="M20.4 3.6v4.6h-4.6"/>',
sparkles:'<path d="M11 4l1.5 4.8L17.3 10l-4.8 1.5L11 16.3l-1.5-4.8L4.7 10l4.8-1.2L11 4z"/><path class="rp-acc" d="M18.2 14.8l.8 2.4 2.4.8-2.4.8-.8 2.4-.8-2.4-2.4-.8 2.4-.8.8-2.4z"/>',
flask:'<path d="M10 3.5h4M10.8 3.5v5.2L5.6 18a2 2 0 0 0 1.8 3h9.2a2 2 0 0 0 1.8-3L13.2 8.7V3.5"/><path class="rp-acc" d="M8 15h8"/>',
send:'<path d="M21 3.5 10.8 13.7M21 3.5 14.5 21l-3.7-7.3L3.5 10 21 3.5z"/><circle class="rp-acc-fill" cx="17.8" cy="6.7" r="1.2"/>',
bot:'<rect x="4.5" y="8.5" width="15" height="11" rx="3"/><path d="M12 8.5V5"/><circle class="rp-acc-fill" cx="12" cy="3.8" r="1.4"/><circle cx="9" cy="13.5" r="1.1" fill="#fff" stroke="none"/><circle cx="15" cy="13.5" r="1.1" fill="#fff" stroke="none"/><path d="M9.5 17h5"/>',
moon:'<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/><path class="rp-acc" d="M17.8 3.8l.6 1.7 1.7.6-1.7.6-.6 1.7-.6-1.7-1.7-.6 1.7-.6.6-1.7z"/>',
clock:'<circle cx="12" cy="12" r="8.5"/><path class="rp-acc" d="M12 7.5V12l3.2 2"/>',
next:'<path d="M6 5.5v13l8.5-6.5L6 5.5z"/><path class="rp-acc" d="M17.5 5.5v13"/>',
check:'<path class="rp-acc" d="m4.5 12.8 5 5L19.5 6.8"/>',
checkCircle:'<circle cx="12" cy="12" r="8.5"/><path class="rp-acc" d="m8.4 12.4 2.5 2.5 4.7-5.2"/>',
alert:'<path d="M12 4 21.5 20h-19L12 4z"/><path class="rp-acc" d="M12 10v4.2"/><circle class="rp-acc-fill" cx="12" cy="17.2" r="1.1"/>',
plus:'<path d="M12 5v14"/><path class="rp-acc" d="M5 12h14"/>',
square:'<rect x="5" y="5" width="14" height="14" rx="3.5"/><circle class="rp-acc-fill" cx="12" cy="12" r="1.5"/>',
user:'<circle cx="12" cy="8.2" r="3.8"/><path class="rp-acc" d="M5 20.2c.8-3.6 3.6-5.4 7-5.4s6.2 1.8 7 5.4"/>',
mail:'<rect x="3.5" y="5.5" width="17" height="13" rx="2.4"/><path class="rp-acc" d="m4.5 7.5 7.5 5.5 7.5-5.5"/>',
phoneCall:'<path d="M5.5 4h3.6l1.7 4.6-2.3 1.8a13.5 13.5 0 0 0 5.1 5.1l1.8-2.3L20 14.9v3.6a1.9 1.9 0 0 1-2 1.9C10.6 19.7 4.3 13.4 3.6 6a1.9 1.9 0 0 1 1.9-2z"/><circle class="rp-acc-fill" cx="17.6" cy="5.4" r="1.4"/>',
dashboard:'<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect class="rp-acc-fill" x="13" y="13" width="7" height="7" rx="2"/>',
repairs:'<path d="M14.8 6.2a4.6 4.6 0 0 0-6.1 6.1L3.5 17.5a2.1 2.1 0 0 0 3 3l5.2-5.2a4.6 4.6 0 0 0 6.1-6.1l-3.4 3.4-2.8-.7-.7-2.8 3.9-2.9z"/><circle class="rp-acc-fill" cx="17.6" cy="17.6" r="1.5"/>',
flash:'<path class="rp-acc" d="M13 2.5 4.5 13.5H11L9.8 21.5 18.5 10H12l1-7.5z"/>',
phonecheck:'<rect x="7.5" y="3" width="9" height="18" rx="2.4"/><path class="rp-acc" d="m10 12.4 1.8 1.8 3.2-3.6"/>',
inventory:'<path d="M12 3.2 20 7v10l-8 3.8L4 17V7l8-3.8z"/><path d="M4 7l8 3.8L20 7"/><path class="rp-acc" d="M12 10.8V20.8"/>',
sales:'<path d="M6 3.5h12V21l-2-1.4L14 21l-2-1.4L10 21l-2-1.4L6 21V3.5z"/><path d="M9 8h6M9 12h6"/><path class="rp-acc" d="M9 16h4"/>',
customers:'<circle cx="9" cy="8.5" r="3.4"/><path d="M3.5 20c.6-3.2 2.8-4.8 5.5-4.8s4.9 1.6 5.5 4.8"/><circle class="rp-acc" cx="17" cy="9.5" r="2.6"/><path d="M16.6 15.4c2.2.3 3.6 1.8 4 4.1"/>',
reports:'<path d="M4 4v15.5h16.5"/><path d="M8.5 16v-5"/><path class="rp-acc" d="M12.5 16V8"/><path d="M16.5 16v-3"/>',
track:'<circle class="rp-acc" cx="10.8" cy="10.8" r="6.3"/><path d="m15.5 15.5 5 5"/>',
assistant:'<path d="M4.5 5.5h15v10.5h-9L6 20v-4H4.5v-10.5z"/><circle class="rp-acc-fill" cx="8.6" cy="10.8" r="1.15"/><circle cx="12" cy="10.8" r="1.15" fill="#fff" stroke="none"/><circle cx="15.4" cy="10.8" r="1.15" fill="#fff" stroke="none"/>',
expenses:'<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h11V3.8"/><path d="M4 7.5V18a2 2 0 0 0 2 2h14v-9.5H6.2A2.2 2.2 0 0 1 4 8.3"/><circle class="rp-acc-fill" cx="16.4" cy="15.2" r="1.4"/>',
settings:'<circle cx="12" cy="12" r="3.2"/><path d="M12 3.2v3M12 17.8v3M3.2 12h3M17.8 12h3M5.8 5.8l2.1 2.1M16.1 16.1l2.1 2.1M18.2 5.8l-2.1 2.1M7.9 16.1l-2.1 2.1"/><circle class="rp-acc-fill" cx="12" cy="12" r="1.2"/>'
};
var ACCENT={dashboard:'#3b6cff',repairs:'#14d8c4',flash:'#a855f7',phonecheck:'#34d399',inventory:'#ec4899',sales:'#ff7a59',customers:'#8b5cf6',reports:'#f472b6',track:'#38bdf8',assistant:'#c084fc',expenses:'#2dd4bf',settings:'#7aa2ff'};
function rpIcon(name,accent){
  var body=P[name]||P.sparkles;
  var acc=accent||ACCENT[name]||'';
  var style=acc?' style="--ic-accent:'+acc+'"':'';
  return '<span class="rp-ic"'+style+' aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+body+'</svg></span>';
}
/* Frandroid colorful dot-grid motif */
function rpDotGrid(){
  var cols=['#8b5cf6','#a855f7','#7c3aed','#ec4899','#f472b6','#3b6cff','#ff7a59','#38bdf8','#2f6bff'];
  return '<span class="dotgrid" aria-hidden="true">'+cols.map(function(c){return '<i style="background:'+c+'"></i>'}).join('')+'</span>';
}
function hydrate(){
  document.querySelectorAll('[data-icon]').forEach(function(el){
    el.outerHTML=rpIcon(el.getAttribute('data-icon'),el.getAttribute('data-accent')||undefined);
  });
  document.querySelectorAll('[data-dotgrid]').forEach(function(el){el.outerHTML=rpDotGrid();});
}
window.rpIcon=rpIcon;window.rpDotGrid=rpDotGrid;window.RP_ACCENT=ACCENT;
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',hydrate);else hydrate();
})();
