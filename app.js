'use strict';
/* Mise — web app. Served by the engine on the Mac (Mac app window and iPhone at http://mise.local). */

const AISLES = ['Fruit & veg', 'Fresh herbs', 'Meat & fish', 'Dairy & eggs', 'Bread & bakery', 'Rice, pasta & grains',
  'Tins & jars', 'Spices & seasoning', 'Baking', 'Oils, sauces & condiments', 'Nuts & seeds', 'World foods', 'Frozen',
  'Drinks', 'Other'];
const COUNT_UNITS = ['', 'piece', 'pieces', 'clove', 'cloves', 'sprig', 'sprigs', 'bunch', 'can', 'cans', 'slice',
  'slices', 'leaf', 'leaves', 'stick', 'sticks', 'sheet', 'sheets', 'head'];

const $app = document.getElementById('app');
const S = { me: null, settings: null, recipes: null, jobs: [], select: null, recipe: null, tab: 'shop', query: '', mine: new Set() };
const ENV = {
  mac: document.documentElement.classList.contains('in-mac-app'),
  ios: /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
  standalone: matchMedia('(display-mode: standalone)').matches || navigator.standalone === true,
  touch: matchMedia('(pointer: coarse)').matches,
};
let pollTimer = null;

/* ================================================================ helpers */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const svg = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
const ICON = {
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>', 'stroke-width="1.8"'),
  back: svg('<path d="M15 18l-6-6 6-6"/>'),
  more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>',
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  timer: svg('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>'),
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>',
  share: svg('<path d="M12 3v13M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>'),
  cook: svg('<path d="M4 11h16a8 8 0 0 1-16 0zM12 3v4M8 5v2M16 5v2"/>'),
  paste: svg('<rect x="8" y="3" width="8" height="4" rx="1"/><path d="M16 5h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2"/>'),
  upload: svg('<path d="M12 16V4M7 9l5-5 5 5M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>'),
  list: svg('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'),
  check: svg('<path d="M5 12l5 5 9-10"/>'),
  phone: svg('<rect x="7" y="2" width="10" height="20" rx="2.5"/><path d="M11 18h2"/>'),
  text: svg('<path d="M4 7V5h16v2M9 19h6M12 5v14"/>'),
  grid: svg('<rect x="3" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5"/>'),
  rows: svg('<rect x="3" y="4" width="5" height="5" rx="1.2"/><rect x="3" y="15" width="5" height="5" rx="1.2"/><path d="M11 6.5h10M11 17.5h10"/>'),
  star: svg('<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>'),
  starFill: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/></svg>',
  basket: svg('<path d="M3 10h18l-1.6 9.2a2 2 0 0 1-2 1.8H6.6a2 2 0 0 1-2-1.8zM7.5 10l3-6M16.5 10l-3-6"/>'),
  trash: svg('<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>'),
  speaker: svg('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>'),
  wand: svg('<path d="M4 20l11-11M14 4v3M12.5 5.5h3M19 9v3M17.5 10.5h3M18 3l.01.01"/>'),
};

async function api(path, opts = {}) {
  if (CLOUD) return CLOUD.api(path, opts);          // Mise anywhere (web): data from Supabase, see cloud.js
  const o = { method: opts.method || 'GET', headers: { 'X-Mise': '1' }, credentials: 'same-origin' };
  if (opts.body !== undefined) { o.body = JSON.stringify(opts.body); o.headers['Content-Type'] = 'application/json'; }
  let r;
  try { r = await fetch('api/' + path, o); }
  catch { throw new Error(ENV.mac ? 'The engine isn\'t responding. Quit and reopen Mise.' : 'Can\'t reach Mise. Is it open on your Mac, and are you on the same Wi-Fi?'); }
  const data = await r.json().catch(() => ({}));
  if (r.status === 401) { S.me = { paired: false }; viewPair(); throw new Error('This device isn\'t connected.'); }
  if (!r.ok) throw new Error(data.error || `Error ${r.status}`);
  return data;
}

function toast(msg, ms = 2600, action) {
  const t = document.getElementById('toast');
  t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button>${esc(action.label)}</button>` : ''}`;
  t.hidden = false;
  if (action) t.querySelector('button').onclick = () => { t.hidden = true; clearTimeout(toast._t); action.run(); };
  clearTimeout(toast._t); toast._t = setTimeout(() => (t.hidden = true), ms);
}

/* In-app dialog (works the same on iPhone and in the Mac app). Resolves to the chosen action's value. */
function dialog({ title, body = '', actions = [{ label: 'OK', value: true, primary: true }], html = false }) {
  return new Promise(res => {
    const d = document.createElement('div');
    d.className = 'sheet-wrap';
    d.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><h3>${esc(title)}</h3>
      ${body ? `<div class="sheet-body">${html ? body : `<p>${esc(body)}</p>`}</div>` : ''}
      <div class="sheet-actions">${actions.map((a, i) => `<button class="btn ${a.primary ? 'primary' : a.danger ? 'danger-solid' : 'ghost'}" data-ai="${i}">${esc(a.label)}</button>`).join('')}</div></div>`;
    const done = v => { d.classList.add('out'); setTimeout(() => d.remove(), 160); document.removeEventListener('keydown', key); res(v); };
    const key = e => { if (e.key === 'Escape') done(null); };
    d.addEventListener('click', e => {
      if (e.target === d) return done(null);
      const b = e.target.closest('[data-ai]'); if (b) return done(actions[+b.dataset.ai].value);
      const v = e.target.closest('[data-value]'); if (v) return done(JSON.parse(v.dataset.value));   // custom choices inside the body
    });
    document.addEventListener('keydown', key);
    document.body.appendChild(d);
    d.querySelector('.btn.primary, .btn')?.focus();
  });
}

const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const pref = (k, d) => { try { const v = localStorage.getItem('mise.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } };
const setPref = (k, v) => { try { localStorage.setItem('mise.' + k, JSON.stringify(v)); } catch {} };
const mins = m => { if (!m) return ''; const h = Math.floor(m / 60), r = Math.round(m % 60); return h ? `${h} h${r ? ' ' + r + ' min' : ''}` : `${r} min`; };
const mmss = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
const isUrl = s => /^\s*(https?:\/\/|www\.)\S+\s*$/i.test(s);

/* ================================================================ quantities */
function frac(n) {
  const whole = Math.floor(n + 1e-9), f = n - whole;
  const opts = [[0, ''], [1 / 8, '⅛'], [1 / 4, '¼'], [1 / 3, '⅓'], [1 / 2, '½'], [2 / 3, '⅔'], [3 / 4, '¾'], [1, '']];
  let best = opts[0];
  for (const o of opts) if (Math.abs(f - o[0]) < Math.abs(f - best[0])) best = o;
  if (best[0] === 1) return String(whole + 1);
  if (!best[1]) return String(whole || (n > 0 ? '⅛' : '0'));
  return (whole || '') + best[1];
}
function roundMetric(n) {
  if (n < 5) return Math.round(n * 2) / 2;
  if (n < 20) return Math.round(n);
  if (n < 250) return Math.round(n / 5) * 5;
  return Math.round(n / 10) * 10;
}
function fmtNum(n, unit) {
  if (['g', 'ml'].includes(unit)) return String(roundMetric(n));
  if (['kg', 'l'].includes(unit)) return String(Math.round(n * 100) / 100);
  if (['cm', '°C'].includes(unit)) return String(Math.round(n));
  if (COUNT_UNITS.includes(unit) && n >= 1) return n < 3 ? frac(Math.round(n * 2) / 2) : String(Math.round(n));
  if (n >= 10) return String(Math.round(n));
  return frac(n);
}
function convert(q, unit, scale, qmax) {
  if (q == null) return ['', unit];
  let a = q * scale, b = qmax != null ? qmax * scale : null, u = (unit || '').trim();
  if (u === 'g' && a >= 1000) { a /= 1000; b = b && b / 1000; u = 'kg'; }
  if (u === 'ml' && a >= 1000) { a /= 1000; b = b && b / 1000; u = 'l'; }
  if (S.settings?.units === 'us') {
    const map = {
      g: v => v < 454 ? [v / 28.35, 'oz'] : [v / 453.6, 'lb'], kg: v => [v * 2.205, 'lb'],
      ml: v => v < 15 ? [v / 4.93, 'tsp'] : v < 59 ? [v / 14.79, 'tbsp'] : [v / 236.6, 'cup'], l: v => [v * 4.227, 'cup'],
    };
    if (map[u]) {
      const [na, nu] = map[u](a), f = na / a;
      a = na; b = b && b * f; u = nu;
      if (u === 'oz' || u === 'lb') { a = Math.round(a * 4) / 4; b = b && Math.round(b * 4) / 4; }
    }
  }
  let text = fmtNum(a, u);
  if (b != null && b > a) text += '–' + fmtNum(b, u);
  if (u === 'cup' && a > 1) u = 'cups';
  if (['clove', 'sprig', 'slice', 'stick', 'sheet', 'can', 'leaf', 'piece', 'head', 'bunch'].includes(u) && (b || a) > 1)
    u = u === 'leaf' ? 'leaves' : u === 'bunch' ? 'bunches' : u + 's';
  return [text, u];
}
const amount = (it, scale) => convert(it.qty, it.unit, scale, it.qty_max).filter(Boolean).join(' ');

/* ================================================================ recipe helpers */
function ingMap(r) { const m = {}; r.ingredient_groups.forEach(g => g.items.forEach(i => (m[i.id] = i))); return m; }
function scaleOf(r) { const v = r.user?.servings; if (!v) return 1; return r.servings ? v / r.servings : v; }
function stepHTML(r, text, scale) {
  const m = ingMap(r);
  return esc(text).replace(/\{([\w-]+)\}/g, (_, id) => {
    const it = m[id]; if (!it) return '';
    const a = amount(it, scale);
    return a ? `<b>${esc(a)}</b> ${esc(it.name)}` : esc(it.name);
  });
}
function stepPlain(r, text, scale) { const d = document.createElement('div'); d.innerHTML = stepHTML(r, text, scale); return d.textContent; }
function stepUses(r, text) { const m = ingMap(r), out = []; for (const [, id] of text.matchAll(/\{([\w-]+)\}/g)) if (m[id] && !out.includes(m[id])) out.push(m[id]); return out; }
const safeUrl = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };   // links open only http(s)
function videoLink(r, t) {
  const u = safeUrl(r.source?.url); if (!u || t == null) return null;
  try {
    const url = new URL(u);
    if (r.source.youtube || /youtu/.test(url.host)) { url.searchParams.set('t', Math.floor(t) + 's'); return url.toString(); }
    if (/vimeo/.test(url.host)) return u + '#t=' + Math.floor(t) + 's';
  } catch {}
  return u;
}
function shopName(s) {
  if (S.settings?.dutch_names && s.name_nl && s.name_nl.toLowerCase() !== s.name.toLowerCase()) return [s.name_nl, s.name];
  return [s.name, ''];
}
function groupAisles(items) {
  const g = new Map(AISLES.map(a => [a, []]));
  for (const s of items) (g.get(s.aisle) || g.get('Other')).push(s);
  return [...g].filter(([, l]) => l.length);
}
function shopText(title, items, scale) {
  const L = [title, ''];
  for (const [aisle, list] of groupAisles(items.filter(s => !s.pantry))) {
    L.push(aisle);
    for (const s of list) { const a = amount(s, s._scale ?? scale); L.push(`• ${a ? a + ' ' : ''}${shopName(s)[0]}`); }
    L.push('');
  }
  const pantry = items.filter(s => s.pantry);
  if (pantry.length) L.push('Check you have: ' + pantry.map(s => shopName(s)[0]).join(', '));
  return L.join('\n').trim();
}
async function shareText(title, text) {
  if (navigator.share && ENV.touch) {
    try { await navigator.share({ title, text }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  if (await copyText(text)) toast('Copied'); else dialog({ title: 'Copy this', body: `<textarea class="notes" readonly>${esc(text)}</textarea>`, html: true });
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  try { const t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select();
    const ok = document.execCommand('copy'); t.remove(); return ok; } catch { return false; }
}
const TILE = ['#3F6B57', '#506A92', '#8B6B45', '#6D5A86', '#3D7380', '#8A5757'];   // muted, distinct, white letter
const tileColor = s => TILE[[...String(s || '')].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % TILE.length];
const tileHTML = (r, cls) => `<span class="${cls} ph" style="background:${tileColor(r.title)}">${esc((r.title || '?').trim()[0]?.toUpperCase() || '?')}</span>`;
const thumbHTML = (r, cls = 'thumb') => r.thumb && CLOUD
  ? `<img class="${cls}" decoding="async" src="${CLOUD.thumbSrc(r.id, r.thumb)}" data-tid="${esc(r.id)}" data-tv="${esc(r.thumb)}" alt="" data-fallback="${esc((r.title || '?').trim()[0]?.toUpperCase() || '?')}" data-color="${tileColor(r.title)}">`
  : r.thumb
  ? `<img class="${cls}" loading="lazy" decoding="async" src="api/thumb/${esc(r.id)}?v=${esc(r.thumb === true ? (r.updated | 0) : r.thumb)}" alt="" data-fallback="${esc((r.title || '?').trim()[0]?.toUpperCase() || '?')}" data-color="${tileColor(r.title)}">`
  : tileHTML(r, cls);
document.addEventListener('error', e => { const i = e.target; if (i.tagName === 'IMG' && i.dataset.fallback) { const s = document.createElement('span'); s.className = i.className + ' ph'; s.style.background = i.dataset.color; s.textContent = i.dataset.fallback; i.replaceWith(s); } }, true);

/* Mise anywhere: pick up what the Mac changed when the app comes back to the front. */
document.addEventListener('visibilitychange', () => {
  if (CLOUD && document.visibilityState === 'visible' && S.me?.paired && document.getElementById('lib')) { loadLibrary(); pollJobs(); }
});

/* ================================================================ router */
window.addEventListener('hashchange', route);
async function route() {
  closeMenu();
  document.querySelectorAll('.cook').forEach(c => c._close ? c._close(true) : c.remove());
  if (CLOUD && /[#&]join=/.test(location.hash)) {
    const ok = CLOUD.join(location.hash);
    history.replaceState(null, '', location.pathname + '#/');
    S.me = null; S.settings = null;
    if (!ok) toast('That link isn\'t complete — open it again from the Mac.', 5000);
    else toast('Connected ✓');
  }
  if (!S.me && CLOUD) S.me = await CLOUD.api('whoami');
  if (!S.me) {
    try { S.me = await (await fetch('api/whoami', { credentials: 'same-origin' })).json(); }
    catch { $app.innerHTML = offlineHTML(); bindClicks(); return; }
  }
  if (!S.me.paired) return CLOUD ? viewJoin() : viewPair();
  if (!S.settings) { try { S.settings = await api('settings'); } catch { S.settings = { units: 'metric', dutch_names: false }; } }
  const parts = (location.hash.slice(1) || '/').split('/').filter(Boolean);
  window.scrollTo(0, 0);
  if (parts[0] === 'r' && parts[1]) return viewRecipe(parts[1], parts[2] === 'cook');
  if (parts[0] === 'list' && parts[1]) return viewList(parts[1].split(','));
  if (parts[0] === 'settings') return viewSettings();
  return viewHome();
}
const offlineHTML = () => `<div class="center-screen"><img src="icons/icon.svg" class="big-icon" alt=""><h2>Mise isn't reachable</h2>
  <p class="muted">Open Mise on your Mac, and make sure this ${ENV.ios ? 'iPhone' : 'device'} is on the same Wi-Fi.</p>
  <button class="btn primary" data-act="reload">Try again</button></div>`;

document.addEventListener('focusin', e => { if (e.target.matches?.('[data-selectall]')) e.target.select(); });
/* delegated clicks for simple actions (no inline handlers — strict CSP) */
function bindClicks() {}
document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]'); if (!a) return;
  const act = a.dataset.act;
  if (act === 'home') location.hash = '#/';
  if (act === 'back') history.length > 1 ? history.back() : (location.hash = '#/');
  if (act === 'reload') location.reload();
  if (act === 'settings') location.hash = '#/settings';
});

/* ================================================================ pairing (iPhone) */
function viewPair() {
  const code = new URLSearchParams(location.search).get('code') || '';
  $app.innerHTML = `
    <div class="center-screen pair">
      <img src="icons/icon.svg" class="big-icon" alt="">
      <h1>Connect to Mise</h1>
      <p class="muted">On your Mac, open <b>Mise</b> → <b>Settings</b> → <b>Connect iPhone</b>, then type the 6-digit code.</p>
      ${ENV.ios && !ENV.standalone ? `<div class="hint" style="text-align:left;max-width:380px"><div><b>First, add Mise to your Home Screen</b><br>
        Tap <span class="kbd">${ICON.share}</span> Share → <b>Add to Home Screen</b>, open Mise from there, and type the code. It stays connected there.</div></div>` : ''}
      <input id="code" class="code-input" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="••••••" value="${esc(code.replace(/\D/g, '').slice(0, 6))}" aria-label="Code">
      <button class="btn primary wide" id="go">Connect</button>
      <p class="err" id="err" hidden></p>
    </div>`;
  const inp = document.getElementById('code'), err = document.getElementById('err');
  const go = async () => {
    const c = inp.value.replace(/\D/g, '');
    if (c.length !== 6) { err.textContent = 'The code has 6 digits.'; err.hidden = false; return; }
    document.getElementById('go').disabled = true;
    try {
      const r = await fetch('api/pair', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin',
        body: JSON.stringify({ code: c, name: ENV.ios ? (/iPad/.test(navigator.userAgent) ? 'iPad' : 'iPhone') : 'Browser' }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'Couldn\'t connect');
      S.me = null; history.replaceState(null, '', location.pathname + '#/');
      toast('Connected');
      route();
    } catch (e) { err.textContent = e.message; err.hidden = false; inp.select(); document.getElementById('go').disabled = false; }
  };
  inp.addEventListener('input', () => { inp.value = inp.value.replace(/\D/g, '').slice(0, 6); err.hidden = true; if (inp.value.length === 6) go(); });
  document.getElementById('go').onclick = go;
  if (code.length === 6) go(); else setTimeout(() => inp.focus(), 100);
}

/* Mise anywhere: connect with the link (QR) from the Mac. */
function viewJoin() {
  $app.innerHTML = `
    <div class="center-screen pair">
      <img src="icons/icon.svg" class="big-icon" alt="">
      <h1>Mise anywhere</h1>
      <p class="muted">On your Mac, open <b>Mise</b> → <b>Settings</b> → <b>Mise anywhere</b> and scan the code with the iPhone camera.${ENV.ios && !ENV.standalone ? ' Then add Mise to your Home Screen from Safari.' : ''}</p>
      <input id="code" class="code-input wide-input" placeholder="Or paste the link" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Link">
      <button class="btn primary wide" id="go">Connect</button>
      <p class="err" id="err" hidden></p>
    </div>`;
  const inp = document.getElementById('code'), err = document.getElementById('err');
  const go = () => {
    if (!CLOUD.join(inp.value)) { err.textContent = 'That isn\'t a Mise anywhere link. Copy it again on the Mac.'; err.hidden = false; return; }
    S.me = null; S.settings = null; toast('Connected ✓'); location.hash = '#/'; route();
  };
  document.getElementById('go').onclick = go;
  inp.addEventListener('paste', () => setTimeout(go, 30));
}

/* ================================================================ home */
async function viewHome() {
  document.title = 'Mise';
  const canPaste = ENV.mac || (window.isSecureContext && navigator.clipboard?.readText);
  const showA2HS = ENV.ios && !ENV.standalone && !pref('a2hs.dismissed', false);
  $app.innerHTML = `
    <div class="bar"><div class="brand"><img src="icons/icon.svg" alt="">Mise</div>
      <button class="icon-btn" data-act="settings" aria-label="Settings">${ICON.gear}</button></div>
    ${showA2HS ? `<div class="hint"><div><b>Put Mise on your Home Screen</b><br>Tap <span class="kbd">${ICON.share}</span> Share, then <b>Add to Home Screen</b>.</div>
      <button class="icon-btn" id="a2hs-x" aria-label="Dismiss">${ICON.close}</button></div>` : ''}
    <section class="add">
      <h1>What are we cooking?</h1>
      <p class="muted">A recipe page, a YouTube / Instagram / TikTok video, a photo of a cookbook, or just the text.</p>
      <div class="field" id="drop">
        <textarea id="inp" rows="1" placeholder="${ENV.touch ? 'Tap here and paste a link' : 'Paste a link or recipe text'}" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go"></textarea>
        <div class="field-actions">
          ${canPaste ? `<button class="btn ghost" id="paste">${ICON.paste}<span>Paste</span></button>` : ''}
          <label class="btn ghost up" for="file" aria-label="${CLOUD ? 'Add a photo' : 'Add a video or photo'}">${ICON.upload}<span>${CLOUD ? 'Photo' : 'Video or photo'}</span></label>
          <button class="btn primary" id="go">Get recipe</button>
        </div>
        <input type="file" id="file" accept="${CLOUD ? 'image/*' : 'video/*,image/*'}" hidden>
      </div>
    </section>
    <section id="jobs"></section>
    <section id="lib"></section>`;
  const inp = document.getElementById('inp');
  const grow = () => { inp.style.height = 'auto'; inp.style.height = Math.min(inp.scrollHeight, 240) + 'px'; };
  inp.addEventListener('input', grow);
  inp.addEventListener('paste', () => setTimeout(() => { grow(); if (isUrl(inp.value)) submit(inp.value); }, 30));   // paste a link → starts immediately
  inp.addEventListener('keydown', e => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey || (!e.shiftKey && isUrl(inp.value)))) { e.preventDefault(); submit(inp.value); }
  });
  document.getElementById('go').onclick = () => submit(inp.value);
  const p = document.getElementById('paste');
  if (p) p.onclick = async () => {
    const t = await readClipboard();
    if (t && t.trim()) { inp.value = t.trim(); grow(); submit(t); } else { inp.focus(); toast('Nothing to paste'); }
  };
  document.getElementById('file').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) uploadFile(f, inp.value); };
  const x = document.getElementById('a2hs-x'); if (x) x.onclick = () => { setPref('a2hs.dismissed', true); x.closest('.hint').remove(); };
  const drop = document.getElementById('drop');
  drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', e => {
    e.preventDefault(); drop.classList.remove('over');
    const f = e.dataTransfer.files[0]; if (f) return uploadFile(f, inp.value);
    const t = e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain'); if (t) submit(t.split('\n')[0]);
  });
  renderJobs();
  loadLibrary();
  pollJobs();
}

function readClipboard() {
  if (ENV.mac && window.webkit?.messageHandlers?.mise) {
    return new Promise(res => { window.__misePaste = t => { window.__misePaste = null; res(t); }; window.webkit.messageHandlers.mise.postMessage('paste'); setTimeout(() => res(''), 1500); });
  }
  return navigator.clipboard.readText().catch(() => '');
}

async function submit(text, force = false) {
  text = (text || '').trim();
  if (!text) return toast('Paste a link or some recipe text');
  try {
    const r = await api('extract', { method: 'POST', body: { input: text, force } });
    if (r.existing) {
      const v = await dialog({ title: 'Already in your library', body: 'You added this one before.',
        actions: [{ label: 'Open it', value: 'open', primary: true }, { label: 'Make it again', value: 'again' }, { label: 'Cancel', value: null }] });
      if (v === 'open') location.hash = '#/r/' + r.existing;
      if (v === 'again') submit(text, true);
      return;
    }
    clearInput();
    S.mine.add(r.id);
    S.jobs = [r, ...S.jobs.filter(j => j.id !== r.id)];
    renderJobs(); pollJobs();
  } catch (e) { toast(e.message, 4000); }
}
function clearInput() { const i = document.getElementById('inp'); if (i) { i.value = ''; i.style.height = 'auto'; i.blur(); } }

function uploadFile(file, note) {
  if (CLOUD) {
    if (!/^image\//.test(file.type)) return toast('Add videos on your Mac — or paste the video\'s link here.', 4500);
    const tmp = { id: 'up' + Date.now(), input: file.name || 'Photo', status: 'running', steps: [{ label: 'Uploading', state: 'active', detail: '' }] };
    S.jobs = [tmp, ...S.jobs]; renderJobs();
    CLOUD.photo(file, note).then(j => { clearInput(); S.mine.add(j.id); S.jobs = [j, ...S.jobs.filter(x => x !== tmp)]; renderJobs(); pollJobs(); })
      .catch(e => { tmp.status = 'error'; tmp.steps[0].state = 'failed'; tmp.error = e.message; renderJobs(); });
    return;
  }
  if (!/^(video|image)\//.test(file.type)) return toast('Choose a video or a photo');
  if (file.size > 500 * 1024 * 1024) return toast('That file is over 500 MB');
  const tmp = { id: 'up' + Date.now(), input: file.name, status: 'running', steps: [{ label: 'Uploading', state: 'active', detail: '0%' }] };
  S.jobs = [tmp, ...S.jobs]; renderJobs();
  const xhr = new XMLHttpRequest();
  xhr.open('POST', 'api/upload');
  xhr.setRequestHeader('X-Mise', '1');
  xhr.setRequestHeader('Content-Type', file.type);
  xhr.setRequestHeader('X-File-Name', encodeURIComponent(file.name));
  xhr.upload.onprogress = e => { if (e.lengthComputable) { tmp.steps[0].detail = Math.round(e.loaded / e.total * 100) + '%'; renderJobs(); } };
  xhr.onerror = () => { tmp.status = 'error'; tmp.steps[0].state = 'failed'; tmp.error = 'Upload failed. Is Mise still open on the Mac?'; renderJobs(); };
  xhr.onload = async () => {
    let d = {}; try { d = JSON.parse(xhr.responseText); } catch {}
    if (xhr.status !== 200) { tmp.status = 'error'; tmp.steps[0].state = 'failed'; tmp.error = d.error || 'Upload failed'; return renderJobs(); }
    try {
      const j = await api('extract', { method: 'POST', body: { upload: d.upload, input: note || '' } });
      clearInput();
      S.mine.add(j.id);
      S.jobs = [j, ...S.jobs.filter(x => x !== tmp)]; renderJobs(); pollJobs();
    } catch (e) { tmp.status = 'error'; tmp.error = e.message; renderJobs(); }
  };
  xhr.send(file);
}

async function pollJobs() {
  clearTimeout(pollTimer);
  try {
    const jobs = await api('jobs');
    const dismissed = pref('dismissed', []);
    const local = S.jobs.filter(j => String(j.id).startsWith('up'));
    const before = new Map(S.jobs.map(j => [j.id, j.status]));
    S.jobs = [...local, ...jobs.filter(j => !dismissed.includes(j.id))];
    let changed = false, open = null;
    S.opened = S.opened || new Set();
    for (const j of S.jobs) {
      if (j.preview && S.mine.has(j.id) && !S.opened.has(j.id)) { S.opened.add(j.id); open = j.preview; changed = true; }   // instant preview
      if (j.status === 'done' && before.get(j.id) && before.get(j.id) !== 'done') {
        changed = true;
        if (j.existing && S.mine.has(j.id)) toast('Already in your library');
        if (S.mine.has(j.id) && !j.replace && !S.opened.has(j.id)) { S.opened.add(j.id); open = j.recipe_id; }
      }
    }
    if (open && document.getElementById('jobs')) { location.hash = '#/r/' + open; return; }
    if (changed) loadLibrary();
    renderJobs();
  } catch {}
  if (S.jobs.some(j => j.status === 'running' || j.status === 'queued') && document.getElementById('jobs')) pollTimer = setTimeout(pollJobs, CLOUD ? CLOUD.pollMs() : 1000);
}

function renderJobs() {
  const el = document.getElementById('jobs'); if (!el) return;
  const visible = S.jobs.filter(j => j.status !== 'done');
  el.innerHTML = visible.map(j => `
    <div class="job">
      <div class="src">${esc(j.input)}</div>
      <ul class="steps-live">${(j.steps.length ? j.steps : [{ label: 'Starting…', state: 'active', detail: '' }]).map(s => `
        <li><span class="st ${s.state}"></span><span>${esc(s.label)}${s.detail ? `<span class="d">${esc(s.detail)}</span>` : ''}</span></li>`).join('')}
      </ul>
      ${j.progress ? `<div class="prog"><div class="prog-lab"><span>${esc(j.progress.label)}…</span><span>${j.progress.pct}%</span></div><div class="prog-bar"><i style="width:${j.progress.pct}%"></i></div></div>` : ''}
      ${(j.status === 'running' || j.waiting) && ENV.touch && !String(j.id).startsWith('up') ? `<p class="muted tiny" style="margin:12px 0 0">You can leave this screen${j.waiting ? ' or close the app' : ''} — it ${j.waiting ? 'waits for' : 'keeps going on'} your Mac.</p>` : ''}
      ${j.error ? `<div class="err">${esc(j.error)}</div>
        <div class="row" style="margin-top:12px">${String(j.id).startsWith('up') ? '' : `<button class="btn ghost" data-retry="${esc(j.id)}">Try again</button>`}
        <button class="btn ghost" data-dismiss="${esc(j.id)}">Dismiss</button></div>` : ''}
    </div>`).join('');
  el.querySelectorAll('[data-dismiss]').forEach(b => b.onclick = () => {
    setPref('dismissed', [...pref('dismissed', []).slice(-50), b.dataset.dismiss]);
    S.jobs = S.jobs.filter(j => String(j.id) !== b.dataset.dismiss); renderJobs();
  });
  el.querySelectorAll('[data-retry]').forEach(b => b.onclick = () => {
    const j = S.jobs.find(x => x.id === b.dataset.retry);
    setPref('dismissed', [...pref('dismissed', []).slice(-50), j.id]);
    S.jobs = S.jobs.filter(x => x.id !== j.id);
    submit(j.input, true);
  });
}

async function loadLibrary() {
  try { S.recipes = await api('recipes'); } catch (e) { S.recipes = S.recipes || []; if (S.me?.paired) toast(e.message, 4000); }
  renderLibrary();
}

function renderLibrary() {
  const el = document.getElementById('lib'); if (!el) return;
  const all = S.recipes || [], sel = S.select, view = pref('view', 'grid'), f = S.filter || 'all';
  const q = S.query.toLowerCase();
  const cuisines = [...new Set(all.map(r => (r.cuisine || '').split('(')[0].trim()).filter(Boolean))].sort().slice(0, 8);
  let list = all.filter(r => {
    if (q && ![r.title, r.source?.site, r.source?.uploader, r.cuisine].join(' ').toLowerCase().includes(q)) return false;
    if (f === 'fav') return r.fav;
    if (f === '30') return r.total_min && r.total_min <= 30;
    if (f === '60') return r.total_min && r.total_min <= 60;
    if (f.startsWith('c:')) return (r.cuisine || '').startsWith(f.slice(2));
    return true;
  });
  list = [...list.filter(r => r.fav), ...list.filter(r => !r.fav)];          // favourites first
  const meta = r => [r.source?.site, mins(r.total_min), r.servings ? r.servings + ' servings' : ''].filter(Boolean).join(' · ');
  const chip = (v, l) => `<button class="fchip ${f === v ? 'on' : ''}" data-f="${esc(v)}">${l}</button>`;
  el.innerHTML = `
    <div class="lib-head"><h2>Library</h2>
      ${all.length > 1 ? `<button class="btn ghost small-btn" id="sel">${sel ? 'Cancel' : 'Combine lists'}</button>` : ''}
      ${all.length ? `<button class="icon-btn" id="view" aria-label="${view === 'grid' ? 'List view' : 'Grid view'}">${view === 'grid' ? ICON.rows : ICON.grid}</button>` : ''}</div>
    ${all.length > 5 ? `<input class="search" id="q" type="search" placeholder="Search recipes" value="${esc(S.query)}">` : ''}
    ${all.length > 2 ? `<div class="filters">${chip('all', 'All')}${all.some(r => r.fav) ? chip('fav', `${ICON.starFill} Favourites`) : ''}${chip('30', '≤ 30 min')}${chip('60', '≤ 1 hour')}${cuisines.map(c => chip('c:' + c, esc(c))).join('')}</div>` : ''}
    ${sel ? `<p class="muted small" style="margin:4px 0 6px">Tap recipes to make one shopping list.</p>` : ''}
    ${!all.length ? `<div class="empty">Recipes you add will appear here.</div>` : !list.length ? `<div class="empty">Nothing matches.</div>` :
      view === 'grid' ? `<ul class="grid">${list.map(r => `
        <li class="rcard" data-id="${esc(r.id)}" tabindex="0">
          <div class="card-img">${thumbHTML(r, 'cover')}${sel ? `<span class="tick ${sel.has(r.id) ? 'on' : ''}"></span>` : ''}${r.fav ? `<span class="fav-badge">${ICON.starFill}</span>` : ''}</div>
          <div class="card-body"><div class="t">${esc(r.title)}</div><div class="m">${esc(meta(r))}</div></div>
          ${sel ? '' : `<button class="card-more" data-more="${esc(r.id)}" aria-label="More">${ICON.more}</button>`}
        </li>`).join('')}</ul>`
      : `<ul class="list">${list.map(r => `
        <li class="item swipe" data-id="${esc(r.id)}" tabindex="0">
          <div class="swipe-del">${ICON.trash}Delete</div>
          <div class="swipe-row">
            ${sel ? `<span class="tick ${sel.has(r.id) ? 'on' : ''}"></span>` : ''}
            ${thumbHTML(r)}
            <div class="grow"><div class="t">${r.fav ? `<span class="star-in">${ICON.starFill}</span>` : ''}${esc(r.title)}</div><div class="m">${esc(meta(r))}</div></div>
            ${sel ? '' : `<button class="icon-btn row-more" data-more="${esc(r.id)}" aria-label="More">${ICON.more}</button>`}
          </div>
        </li>`).join('')}</ul>`}
    ${sel && sel.size ? `<div class="bottom-bar"><div class="bar-actions">
      <button class="btn ghost" id="mk">Shopping list (${sel.size})</button>
      ${S.settings?.mand_connected ? `<button class="btn primary" id="mk-mand">${ICON.basket}Send to Mand</button>` : ''}</div></div>` : ''}`;
  const sb = document.getElementById('sel');
  if (sb) sb.onclick = () => { S.select = S.select ? null : new Set(); renderLibrary(); };
  const vb = document.getElementById('view');
  if (vb) vb.onclick = () => { setPref('view', view === 'grid' ? 'list' : 'grid'); renderLibrary(); };
  el.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { S.filter = b.dataset.f === S.filter ? 'all' : b.dataset.f; renderLibrary(); });
  const qi = document.getElementById('q');
  if (qi) qi.oninput = () => { S.query = qi.value; const pos = qi.selectionStart; renderLibrary(); const n = document.getElementById('q'); n.focus(); n.setSelectionRange(pos, pos); };
  el.querySelectorAll('[data-id]').forEach(li => {
    const id = li.dataset.id;
    const open = () => {
      if (S.select) { S.select.has(id) ? S.select.delete(id) : S.select.add(id); renderLibrary(); }
      else location.hash = '#/r/' + id;
    };
    li.addEventListener('click', e => {
      if (li._suppress) { li._suppress = false; return; }
      if (e.target.closest('[data-more]')) { e.stopPropagation(); return recipeMenu(id, e.target.closest('[data-more]')); }
      open();
    });
    li.onkeydown = e => { if (e.key === 'Enter') open(); };
    li.addEventListener('contextmenu', e => { if (S.select) return; e.preventDefault(); recipeMenu(id, null, e.clientX, e.clientY); });
    // long-press on touch
    let lp = null;
    li.addEventListener('touchstart', e => {
      if (S.select) return;
      lp = setTimeout(() => { li._suppress = true; navigator.vibrate?.(10); recipeMenu(id); }, 480);
    }, { passive: true });
    const cancel = () => clearTimeout(lp);
    li.addEventListener('touchmove', cancel, { passive: true });
    li.addEventListener('touchend', cancel);
    if (li.classList.contains('swipe') && !S.select) swipeToDelete(li, id);
  });
  const mk = document.getElementById('mk');
  if (mk) mk.onclick = () => { const ids = [...S.select]; S.select = null; location.hash = '#/list/' + ids.join(','); };
  const mm = document.getElementById('mk-mand');
  if (mm) mm.onclick = () => { const ids = [...S.select]; S.select = null; renderLibrary(); sendToMand(ids); };
}

function swipeToDelete(li, id) {
  const row = li.querySelector('.swipe-row');
  let x0 = null, y0 = null, dx = 0, horizontal = null;
  li.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; horizontal = null; row.style.transition = 'none'; }, { passive: true });
  li.addEventListener('touchmove', e => {
    if (x0 == null) return;
    const mx = e.touches[0].clientX - x0, my = e.touches[0].clientY - y0;
    if (horizontal === null && (Math.abs(mx) > 8 || Math.abs(my) > 8)) horizontal = Math.abs(mx) > Math.abs(my);
    if (!horizontal) return;
    dx = Math.min(0, mx); row.style.transform = `translateX(${dx}px)`; li.classList.toggle('arm', dx < -110);
  }, { passive: true });
  li.addEventListener('touchend', () => {
    row.style.transition = '';
    if (horizontal) li._suppress = true;
    if (dx < -110) { row.style.transform = 'translateX(-100%)'; setTimeout(() => deleteRecipe(id), 160); }
    else { row.style.transform = ''; li.classList.remove('arm'); }
    x0 = null;
  });
}

/* Menu for a recipe in the library (⋯, long-press or right-click) */
function recipeMenu(id, anchor, x, y) {
  closeMenu();
  const r = (S.recipes || []).find(z => z.id === id); if (!r) return;
  const items = [
    ['cook', ICON.cook, 'Start cooking'],
    ['share', ICON.share, 'Share shopping list'],
    ...(S.settings?.mand_connected ? [['mand', ICON.basket, 'Send to Mand']] : []),
    ['combine', ICON.list, 'Add to a combined list'],
    ['fav', r.fav ? ICON.starFill : ICON.star, r.fav ? 'Remove from favourites' : 'Add to favourites'],
    ['redo', ICON.upload, 'Make again from source'],
    ['del', ICON.trash, 'Delete'],
  ];
  const m = document.createElement('div');
  m.className = 'menu';
  m.innerHTML = `<div class="menu-title">${esc(r.title)}</div>` + items.map(([a, ic, l]) => `<button data-a="${a}" class="${a === 'del' ? 'danger' : ''}">${ic}${esc(l)}</button>`).join('');
  document.body.appendChild(m);
  if (ENV.touch && x == null) m.classList.add('as-sheet');
  else {
    const rect = anchor ? anchor.getBoundingClientRect() : { right: x, bottom: y, left: x, top: y };
    const w = m.offsetWidth, h = m.offsetHeight;
    m.style.left = Math.max(8, Math.min(innerWidth - w - 8, (anchor ? rect.right - w : rect.left))) + 'px';
    m.style.top = (window.scrollY + Math.max(8, Math.min(innerHeight - h - 8, rect.bottom + 4))) + 'px';
  }
  m.onclick = async ev => {
    const b = ev.target.closest('[data-a]'); if (!b) return;
    closeMenu();
    const a = b.dataset.a;
    if (a === 'cook') location.hash = '#/r/' + id + '/cook';
    if (a === 'share') { try { const full = await api('recipes/' + id); shareText(full.title, shopText(full.title + ' — shopping', full.shopping, scaleOf(full))); } catch (e) { toast(e.message); } }
    if (a === 'mand') sendToMand([id]);
    if (a === 'combine') { S.select = new Set([id]); renderLibrary(); window.scrollTo({ top: document.getElementById('lib').offsetTop - 60, behavior: 'smooth' }); }
    if (a === 'fav') { r.fav = !r.fav; renderLibrary(); try { await api('recipes/' + id, { method: 'PATCH', body: { fav: r.fav } }); } catch (e) { toast(e.message); } }
    if (a === 'redo') { try { const j = await api(`recipes/${id}/redo`, { method: 'POST', body: {} }); S.jobs = [j, ...S.jobs]; renderJobs(); pollJobs(); toast('Making it again'); } catch (e) { toast(e.message); } }
    if (a === 'del') deleteRecipe(id);
  };
  setTimeout(() => document.addEventListener('click', e => { if (!m.contains(e.target)) closeMenu(); }, { once: true }));
}

/* Delete straight away, with Undo (the engine keeps it in a trash for a day) */
async function deleteRecipe(id, after) {
  const r = (S.recipes || []).find(z => z.id === id);
  try { await api('recipes/' + id, { method: 'DELETE' }); } catch (e) { toast(e.message); return; }
  S.recipes = (S.recipes || []).filter(z => z.id !== id);
  localStorage.removeItem('mise.cook.' + id);
  renderLibrary();
  after?.();
  toast(`Deleted “${(r?.title || 'recipe').slice(0, 40)}”`, 5000, { label: 'Undo', run: async () => {
    try { await api(`recipes/${id}/restore`, { method: 'POST', body: {} }); await loadLibrary(); if (after) location.hash = '#/r/' + id; } catch (e) { toast(e.message); }
  } });
}

async function sendToMand(ids) {
  try {
    const r = await api('mand/send', { method: 'POST', body: { recipe_ids: ids } });
    const what = r.added || r.updated ? `${r.added} new${r.updated ? `, ${r.updated} added up` : ''}` : 'nothing new to buy';
    toast(r.recipes === false ? `Sent to Mand · ${what}. To cook from Mand too, run Mand's latest setup SQL.` : `Sent to Mand · ${what} · recipe ready to cook there`, 4500);
  } catch (e) { toast(e.message, 5000); }
}

/* ================================================================ recipe */
const saveUser = debounce(async (id, patch) => { try { await api('recipes/' + id, { method: 'PATCH', body: patch }); } catch (e) { toast(e.message); } }, 400);
const pending = {};
function patchUser(r, patch) { Object.assign(pending, patch); Object.assign(r.user, patch); saveUser(r.id, { ...pending }); setTimeout(() => { for (const k in patch) delete pending[k]; }, 450); }

async function viewRecipe(id, cook) {
  $app.innerHTML = `<div class="bar"><button class="icon-btn" data-act="home" aria-label="Back">${ICON.back}</button></div><div class="empty">Loading…</div>`;
  let r;
  try { r = await api('recipes/' + id); }
  catch (e) { $app.innerHTML = `<div class="bar"><button class="icon-btn" data-act="home">${ICON.back}</button></div><div class="empty">${esc(e.message)}</div>`; return; }
  S.recipe = r;
  r.user = r.user || { notes: '', checked: [], servings: null };
  document.title = r.title + ' · Mise';
  renderRecipe();
  if (cook && S.cookAt != null) { const at = S.cookAt; S.cookAt = null; openCook(at); }
  else if (cook) startCook();
  if (r.enhancing) watchEnhance(r.id);
}

/* Instant preview: the recipe is shown from the page right away; refresh when the AI has finished it. */
async function watchEnhance(id) {
  for (let i = 0; i < 120; i++) {
    await new Promise(res => setTimeout(res, 1500));
    if (S.recipe?.id !== id || !location.hash.includes(id)) return;
    let r; try { r = await api('recipes/' + id); } catch { continue; }
    if (!r.enhancing) {
      if (document.querySelector('.cook')) { r.user = S.recipe.user; S.recipe = r; return; }   // don't disturb cooking
      const y = window.scrollY; S.recipe = r; renderRecipe(); window.scrollTo(0, y);
      toast(r.verified ? (r.verified.fixed?.length ? `Double-checked · fixed ${r.verified.fixed.length}` : 'Double-checked · all correct') : 'Shopping list sorted by aisle ✓', 2400);
      return;
    }
    const jobs = await api('jobs').catch(() => []);
    const j = jobs.find(x => x.preview === id);
    const lab = document.getElementById('enh-lab');
    if (lab && j?.progress) lab.textContent = `${j.progress.label}… ${j.progress.pct}%`;
  }
}

function renderRecipe() {
  const r = S.recipe, scale = scaleOf(r), src = r.source || {};
  const target = r.servings ? (r.user.servings || r.servings) : null;
  const facts = [
    r.total_min ? `<span><b>${mins(r.total_min)}</b></span>` : '',
    r.prep_min && r.cook_min ? `<span>${mins(r.prep_min)} prep · ${mins(r.cook_min)} cook</span>` : '',
    r.cuisine ? `<span>${esc(r.cuisine)}</span>` : '',
    src.kind === 'variant' ? `<span>Your version of <a href="#/r/${esc(src.parent_id)}">${esc(src.parent_title || 'the original')}</a> · “${esc(src.request)}”</span>` :
    safeUrl(src.url) ? `<a href="${esc(safeUrl(src.url))}" target="_blank" rel="noopener noreferrer">${esc(src.site || 'Source')}${src.uploader && src.site !== src.uploader ? ' · ' + esc(src.uploader) : ''} ↗</a>` : `<span>${esc(src.site || '')}</span>`,
    safeUrl(src.blog_url) ? `<a href="${esc(safeUrl(src.blog_url))}" target="_blank" rel="noopener noreferrer">Written recipe ↗</a>` : '',
  ].filter(Boolean).join('');
  $app.innerHTML = `
    <div class="bar"><button class="icon-btn" data-act="back" aria-label="Back">${ICON.back}</button><div class="title" id="bt"></div>
      <button class="icon-btn" id="more" aria-label="More">${ICON.more}</button></div>
    ${r.thumb ? `<div class="cover-hero">${thumbHTML(r, 'cover-img')}<div class="cover-text"><h1>${esc(r.title)}</h1>${r.original_title ? `<div class="orig">${esc(r.original_title)}</div>` : ''}</div></div>
      ${r.summary ? `<p class="sum">${esc(r.summary)}</p>` : ''}`
    : `<div class="hero"><div><h1>${esc(r.title)}</h1>${r.original_title ? `<div class="orig">${esc(r.original_title)}</div>` : ''}
      ${r.summary ? `<p class="sum">${esc(r.summary)}</p>` : ''}</div></div>`}
    <div class="facts">${facts}</div>
    ${r.enhancing ? `<div class="enhancing"><span class="st active"></span><span id="enh-lab">${r.enhancing === 'checking' ? 'Double-checking it against the source…' : 'Adding aisles and Dutch names…'}</span></div>` : ''}
    ${checkHTML(r)}
    <div class="controls">
      <div class="stepper"><button id="minus" aria-label="Fewer">−</button>
        <span id="srv">${target ? `${fmtServings(target)} serving${target === 1 ? '' : 's'}` : `×${fmtServings(scale)}`}</span>
        <button id="plus" aria-label="More">+</button></div>
      <button class="btn primary desk-only" id="cook">${ICON.cook}Start cooking</button>
      <button class="btn ghost" id="change">${ICON.wand}Change it</button>
    </div>
    ${(() => { const p = prepNotes(r); return p.length ? `<div class="prep"><b>Before you start</b>${esc(p.map(x => x.text).join('  ·  '))}</div>` : ''; })()}
    <div class="seg" role="tablist">
      ${[['shop', 'Shop'], ['ing', 'Ingredients'], ['steps', 'Steps']].map(([k, l]) => `<button role="tab" data-tab="${k}" class="${S.tab === k ? 'on' : ''}">${l}</button>`).join('')}
    </div>
    <div id="tab"></div>
    <div class="sec" style="margin-top:30px">Notes</div>
    <textarea class="notes" id="notes" placeholder="Your notes — tweaks, what worked…">${esc(r.user.notes || '')}</textarea>
    <div class="bottom-bar mobile-only"><button class="btn primary wide big" id="cook2">${ICON.cook}Start cooking</button></div>`;
  document.getElementById('more').onclick = openMenu;
  document.getElementById('cook').onclick = startCook;
  document.getElementById('cook2').onclick = startCook;
  document.getElementById('change').onclick = changeRecipe;
  document.querySelectorAll('.seg button').forEach(b => b.onclick = () => { S.tab = b.dataset.tab; document.querySelectorAll('.seg button').forEach(x => x.classList.toggle('on', x === b)); renderTab(); });
  const step = dir => {
    let n;
    if (r.servings) {
      const cur = r.user.servings || r.servings;
      const opts = [...new Set([1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24, 30, 40, 50, r.servings])].sort((a, b) => a - b);
      let i = opts.indexOf(cur); if (i < 0) i = Math.max(0, opts.findIndex(o => o > cur));
      n = opts[Math.max(0, Math.min(opts.length - 1, i + dir))];
      patchUser(r, { servings: n === r.servings ? null : n });
    } else {
      const opts = [0.5, 1, 1.5, 2, 3, 4], cur = r.user.servings || 1;
      let i = opts.indexOf(cur); if (i < 0) i = 1;
      n = opts[Math.max(0, Math.min(opts.length - 1, i + dir))];
      patchUser(r, { servings: n === 1 ? null : n });
    }
    const t = r.servings ? (r.user.servings || r.servings) : null;
    document.getElementById('srv').textContent = t ? `${fmtServings(t)} serving${t === 1 ? '' : 's'}` : `×${fmtServings(scaleOf(r))}`;
    renderTab();
  };
  document.getElementById('minus').onclick = () => step(-1);
  document.getElementById('plus').onclick = () => step(1);
  document.getElementById('notes').oninput = e => patchUser(r, { notes: e.target.value });
  bindChecks(r);
  const bt = document.getElementById('bt'), h1 = document.querySelector('.cover-hero h1, .hero h1');
  new IntersectionObserver(([e]) => (bt.textContent = e.isIntersecting ? '' : r.title)).observe(h1);
  renderTab();
}
const fmtServings = n => Number.isInteger(n) ? String(n) : frac(n);

/* Quality notes: what the double-check fixed, rule-check notes worth a look (dismissible). */
function checkHTML(r) {
  if (r.enhancing) return '';
  const v = r.verified, notes = (r.checks || []), show = notes.length && !r.user?.checks_ok;
  const fixedTxt = [...(v?.fixed?.length ? [`fixed ${v.fixed.length} thing${v.fixed.length > 1 ? 's' : ''}`] : []), ...(r.fixes || [])];
  return `${v ? `<button class="verified" id="verified">${ICON.check}<span>Checked against the ${esc(v.against)}${fixedTxt.length ? ' · ' + esc(fixedTxt.join(', ')) : ''}</span></button>`
    : r.fixes?.length ? `<p class="verified plain">${ICON.check}<span>Mise ${esc(r.fixes.join(', '))}</span></p>` : ''}
    ${show ? `<div class="worth"><div class="worth-h">Worth a look</div><ul>${notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>
      <div class="row"><button class="btn ghost small-btn" id="checks-ok">Looks right</button>${S.me?.local ? '' : ''}</div></div>` : ''}`;
}
function bindChecks(r) {
  const ok = document.getElementById('checks-ok');
  if (ok) ok.onclick = () => { patchUser(r, { checks_ok: true }); document.querySelector('.worth')?.remove(); };
  const vb = document.getElementById('verified');
  if (vb && r.verified?.fixed?.length) vb.onclick = () => dialog({ title: 'What the double-check fixed', html: true,
    body: `<ul class="tips">${r.verified.fixed.map(f => `<li>${esc(f)}</li>`).join('')}</ul>` });
}
const estMark = '<span class="est" title="Estimated — the source didn\'t give this amount">≈</span> ';

function renderTab() {
  const r = S.recipe, scale = scaleOf(r), el = document.getElementById('tab');
  if (S.tab === 'shop') {
    const checked = new Set(r.user.checked || []);
    const items = r.shopping.map((s, i) => ({ ...s, _i: i }));
    const row = s => { const [n, sub] = shopName(s); const a = amount(s, scale); const on = checked.has(s._i);
      return `<li data-i="${s._i}" class="${on ? 'done' : ''}" role="checkbox" aria-checked="${on}" tabindex="0"><span class="tick ${on ? 'on' : ''}"></span>
        <div class="grow"><span class="q">${s.estimated && a ? estMark : ''}${esc(a)}</span> ${esc(n)}${sub ? `<div class="nl">${esc(sub)}</div>` : ''}</div></li>`; };
    const buy = items.filter(s => !s.pantry), pantry = items.filter(s => s.pantry);
    const left = buy.filter(s => !checked.has(s._i)).length;
    el.innerHTML = `
      <div class="tab-head"><span class="muted small">${left ? `${left} to buy` : 'All set ✓'}</span>
        <span class="row">${checked.size ? '<button class="btn ghost small-btn" id="clr">Clear</button>' : ''}
        <button class="btn ghost small-btn" id="shr">${ICON.share}Share</button>
        ${S.settings?.mand_connected ? `<button class="btn primary small-btn" id="tomand">${ICON.basket}Mand</button>` : ''}</span></div>
      ${groupAisles(buy).map(([a, l]) => `<div class="sec">${esc(a)}</div><ul class="list shop">${l.map(row).join('')}</ul>`).join('')}
      ${pantry.length ? `<details class="pantry"><summary>Probably in your kitchen (${pantry.length})</summary><ul class="list shop">${pantry.map(row).join('')}</ul></details>` : ''}`;
    el.querySelectorAll('.shop li').forEach(li => {
      const t = () => { const i = +li.dataset.i, c = new Set(r.user.checked || []); c.has(i) ? c.delete(i) : c.add(i); patchUser(r, { checked: [...c] }); renderTab(); };
      li.onclick = t; li.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); t(); } };
    });
    const clr = document.getElementById('clr'); if (clr) clr.onclick = () => { patchUser(r, { checked: [] }); renderTab(); };
    document.getElementById('shr').onclick = () => shareText(r.title, shopText(r.title + ' — shopping', items.filter(s => !checked.has(s._i)), scale));
    const tm = document.getElementById('tomand'); if (tm) tm.onclick = () => sendToMand([r.id]);
  } else if (S.tab === 'ing') {
    el.innerHTML = r.ingredient_groups.map(g => `
      ${g.name ? `<div class="sec">${esc(g.name)}</div>` : ''}
      <ul class="list ing">${g.items.map(it => { const a = amount(it, scale);
        return `<li><span class="q">${it.estimated && a ? estMark : ''}${esc(a)}</span>
        <span>${esc(it.name)}${it.prep ? `<span class="p">, ${esc(it.prep)}</span>` : ''}${it.note ? `<span class="p"> (${esc(it.note)})</span>` : ''}${it.optional ? '<span class="tag">optional</span>' : ''}</span></li>`; }).join('')}</ul>`).join('') +
      (r.equipment?.length ? `<div class="sec">Equipment</div><div class="chips">${r.equipment.map(e => `<span class="chip">${esc(e)}</span>`).join('')}</div>` : '') +
      (r.ingredient_groups.some(g => g.items.some(i => i.estimated)) ? `<p class="muted tiny" style="margin-top:14px"><span class="est">≈</span> estimated — the source didn't give this amount.</p>` : '');
  } else {
    let sec = null;
    el.innerHTML = r.steps.map((s, i) => {
      const head = s.section && s.section !== sec ? `<div class="sec">${esc(s.section)}</div>` : '';
      sec = s.section || sec;
      const v = videoLink(r, s.t);
      return `${head}<div class="step-row" data-i="${i}"><span class="num">${i + 1}</span><div><div class="txt">${stepHTML(r, s.text, scale)}</div>
        ${s.minutes || v ? `<div class="meta">${s.minutes ? `<button class="pill" data-timer="${i}">${ICON.timer}${mins(s.minutes)}</button>` : ''}
        ${v ? `<a class="pill" href="${esc(v)}" target="_blank" rel="noopener noreferrer">${ICON.play}${mmss(s.t)}</a>` : ''}
        <button class="pill" data-cookfrom="${i}">Cook from here</button></div>` : `<div class="meta"><button class="pill" data-cookfrom="${i}">Cook from here</button></div>`}</div></div>`;
    }).join('') +
    (r.tips?.length ? `<div class="sec">Tips</div><ul class="tips">${r.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '') +
    (r.source_notes ? `<div class="note">${esc(r.source_notes)}</div>` : '');
    el.querySelectorAll('[data-timer]').forEach(b => b.onclick = () => { const i = +b.dataset.timer; startTimer(r, i); });
    el.querySelectorAll('[data-cookfrom]').forEach(b => b.onclick = () => openCook(+b.dataset.cookfrom));
  }
}

/* Change it: the AI makes a new version of the recipe; the original stays. */
async function changeRecipe() {
  const r = S.recipe;
  const ideas = ['Make it vegetarian', 'Make it vegan', 'Less spicy', 'No oven', 'Dairy-free', 'Gluten-free', 'Quicker, under 30 minutes', 'Air fryer'];
  const p = dialog({ title: 'Change this recipe', html: true, body: `
    <p>Say what you'd like. You'll get a new version; “${esc(r.title)}” stays as it is.</p>
    <textarea class="notes" id="vreq" placeholder="e.g. no coconut, use what I have: chickpeas and spinach" maxlength="500"></textarea>
    <div class="chips vchips">${ideas.map(i => `<button class="chip" data-fill="${esc(i)}">${esc(i)}</button>`).join('')}</div>`,
    actions: [{ label: 'Make my version', value: 'go', primary: true }, { label: 'Cancel', value: null }] });
  const ta = document.getElementById('vreq');
  document.querySelectorAll('[data-fill]').forEach(b => b.onclick = e => { e.stopPropagation(); ta.value = ta.value ? ta.value.replace(/[.\s]*$/, '') + ', ' + b.dataset.fill.toLowerCase() : b.dataset.fill; ta.focus(); });
  setTimeout(() => ta?.focus(), 200);
  const v = await p, req = ta.value.trim();
  if (v !== 'go') return;
  if (req.length < 3) return toast('Say how to change it');
  try {
    const j = await api(`recipes/${r.id}/variant`, { method: 'POST', body: { request: req } });
    S.mine.add(j.id); S.jobs = [j, ...S.jobs.filter(x => x.id !== j.id)];
    location.hash = '#/';
    toast('Making your version…', 2500);
  } catch (e) { toast(e.message, 4000); }
}

/* overflow menu */
function openMenu(e) {
  e.stopPropagation();
  if (document.querySelector('.menu')) return closeMenu();
  const r = S.recipe, m = document.createElement('div');
  m.className = 'menu';
  const canRedo = r.source?.kind !== 'variant' && (r.source?.input_url || r.source?.url);
  m.innerHTML = `<button data-a="fav">${r.user.fav ? ICON.starFill + 'Remove from favourites' : ICON.star + 'Add to favourites'}</button>
    ${S.settings?.mand_connected ? `<button data-a="mand">${ICON.basket}Send to Mand</button>` : ''}
    <button data-a="copy">${ICON.paste}Copy recipe as text</button>${!ENV.touch ? `<button data-a="print">${ICON.list}Print</button>` : ''}
    ${canRedo ? `<button data-a="redo">${ICON.upload}Make again from source</button>` : ''}<button data-a="del" class="danger">${ICON.trash}Delete</button>`;
  document.body.appendChild(m);
  m.style.right = '12px';
  m.style.top = (window.scrollY + 58) + 'px';
  m.onclick = async ev => {
    const a = ev.target.closest('[data-a]')?.dataset.a; closeMenu();
    if (a === 'copy') shareText(r.title, recipeText(r));
    if (a === 'print') { S.tab = 'ing'; renderRecipe(); setTimeout(() => window.print(), 50); }
    if (a === 'redo') { try { await api(`recipes/${r.id}/redo`, { method: 'POST', body: {} }); toast('Making it again — it updates when done'); location.hash = '#/'; } catch (err) { toast(err.message); } }
    if (a === 'del') deleteRecipe(r.id, () => { location.hash = '#/'; });
    if (a === 'fav') { patchUser(r, { fav: !r.user.fav }); toast(r.user.fav ? 'Added to favourites' : 'Removed from favourites'); }
    if (a === 'mand') sendToMand([r.id]);
  };
  setTimeout(() => document.addEventListener('click', closeMenu, { once: true }));
}
function closeMenu() { document.querySelectorAll('.menu').forEach(m => m.remove()); }
function recipeText(r) {
  const scale = scaleOf(r), L = [r.title, ''];
  if (r.source?.url) L.push(r.source.url, '');
  for (const g of r.ingredient_groups) {
    L.push(g.name ? g.name.toUpperCase() : 'INGREDIENTS');
    for (const it of g.items) L.push(`• ${[amount(it, scale), it.name].filter(Boolean).join(' ')}${it.prep ? ', ' + it.prep : ''}`);
    L.push('');
  }
  L.push('METHOD');
  r.steps.forEach((s, i) => L.push(`${i + 1}. ${stepPlain(r, s.text, scale)}`));
  return L.join('\n');
}

/* ================================================================ reading aloud */
const SPEECH = { on: pref('cook.read', false) };
function speakable(t) {
  return String(t)
    .replace(/(\d)\s*½/g, '$1 and a half').replace(/½/g, 'half')
    .replace(/(\d)\s*¼/g, '$1 and a quarter').replace(/¼/g, 'a quarter')
    .replace(/(\d)\s*¾/g, '$1 and three quarters').replace(/¾/g, 'three quarters')
    .replace(/⅓/g, 'a third').replace(/⅔/g, 'two thirds').replace(/⅛/g, 'an eighth')
    .replace(/(\d)\s*–\s*(\d)/g, '$1 to $2').replace(/≈/g, 'about ')
    .replace(/\btbsp\b/g, 'tablespoons').replace(/\btsp\b/g, 'teaspoons')
    .replace(/(\d)\s?kg\b/g, '$1 kilograms').replace(/(\d)\s?g\b/g, '$1 grams')
    .replace(/(\d)\s?ml\b/g, '$1 millilitres').replace(/(\d)\s?l\b/g, '$1 litres')
    .replace(/(\d)\s?cm\b/g, '$1 centimetres').replace(/°\s?C\b/g, ' degrees');
}
function pickVoice() {
  try {
    const vs = speechSynthesis.getVoices().filter(v => /^en[-_]/i.test(v.lang));
    const score = v => (/premium|enhanced/i.test(v.name) ? 4 : 0) + (/en[-_](GB|IE|IN)/i.test(v.lang) ? 2 : 0) + (v.localService ? 1 : 0);
    return vs.sort((a, b) => score(b) - score(a))[0] || null;
  } catch { return null; }
}
function say(text) {
  if (!('speechSynthesis' in window) || !text) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(speakable(text));
  const v = pickVoice(); if (v) u.voice = v;
  u.lang = v?.lang || 'en-GB'; u.rate = 0.96;
  speechSynthesis.speak(u);
}
const hush = () => { try { speechSynthesis.cancel(); } catch {} };
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = () => {};

/* ================================================================ cook mode */
/* Screen 0 "Get ready" (mise en place checklist) → one step per screen → "Done".
   Big text, the step's ingredients with amounts, a timer built into the step, next-step preview,
   jump list, text size, swipe/arrow keys, screen kept awake, progress remembered. */
let wake = null, noSleep = null;
async function keepAwake(on) {
  try {
    if (on) {
      if ('wakeLock' in navigator && window.isSecureContext) { wake = await navigator.wakeLock.request('screen'); return; }
      if (!noSleep) { noSleep = document.createElement('video'); noSleep.src = 'nosleep.mp4'; noSleep.muted = true; noSleep.loop = true;
        noSleep.setAttribute('playsinline', ''); noSleep.setAttribute('muted', ''); noSleep.className = 'nosleep'; document.body.appendChild(noSleep); }
      await noSleep.play();
    } else {
      if (wake) { await wake.release(); wake = null; }
      if (noSleep) { noSleep.pause(); noSleep.remove(); noSleep = null; }
    }
  } catch {}
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && document.querySelector('.cook')) keepAwake(true); });

async function startCook() {
  const r = S.recipe, saved = pref('cook.' + r.id, null);
  unlockAudio();
  keepAwake(true);   // must start inside the tap
  if (saved && saved.idx > 0 && saved.idx < r.steps.length && Date.now() - saved.at < 12 * 3600e3) {
    const v = await dialog({ title: 'Pick up where you left off?', body: `You were on step ${saved.idx + 1} of ${r.steps.length}.`,
      actions: [{ label: `Continue at step ${saved.idx + 1}`, value: 'go', primary: true }, { label: 'Start over', value: 'over' }] });
    if (v === null) { keepAwake(false); return; }
    if (v === 'over') { localStorage.removeItem('mise.used.' + r.id); localStorage.removeItem('mise.ready.' + r.id); }
    return openCook(v === 'go' ? saved.idx : -1);
  }
  openCook(-1);
}

function openCook(start) {
  const r = S.recipe, n = r.steps.length;
  let idx = Math.max(-1, Math.min(start, n - 1));
  const ready = new Set(pref('ready.' + r.id, []));
  const used = new Set(pref('used.' + r.id, []));
  let size = pref('cook.size', 1);
  unlockAudio(); keepAwake(true);
  const el = document.createElement('div');
  el.className = 'cook';
  el.setAttribute('role', 'dialog');
  document.body.appendChild(el);
  document.body.classList.add('cooking');
  const save = () => setPref('cook.' + r.id, { idx: Math.max(0, idx), at: Date.now() });
  const screenText = () => {
    const scale = scaleOf(r);
    if (idx === -1) return 'Get everything ready. ' + prepNotes(r).map(p => p.text + '.').join(' ') + ' ' + r.ingredient_groups.flatMap(g => g.items.map(it => [amount(it, scale), it.name].filter(Boolean).join(' '))).join('. ') + '.';
    if (idx === n) return 'Done. Enjoy your meal!';
    const s = r.steps[idx];
    return `${s.section ? s.section + '. ' : ''}Step ${idx + 1}. ${stepPlain(r, s.text, scale)}${s.minutes ? ` There's a ${mins(s.minutes)} timer for this step.` : ''}`;
  };

  const draw = () => {
    const scale = scaleOf(r);
    el.style.setProperty('--cook-size', size);
    el.dataset.rid = r.id; el.dataset.step = idx;
    const segs = Array.from({ length: n }, (_, i) => `<i class="${i < idx ? 'done' : i === idx ? 'now' : ''}"></i>`).join('');
    const s = idx >= 0 && idx < n ? r.steps[idx] : null;
    const running = s && TIMERS.find(t => t.rid === r.id && t.step === idx);
    // One-tap timer in the top bar: start this step's timer (the running one is shown in the mini timer at the top).
    const timerBtn = s?.minutes && !running ? `<button class="tbtn" data-go="timer">${ICON.timer}${mins(s.minutes)}</button>` : '';
    let side = '', body, nav;
    if (idx === -1) {
      const total = r.ingredient_groups.reduce((a, g) => a + g.items.length, 0), prep = prepNotes(r);
      body = `<div class="ready-head"><h2>Get everything ready</h2><p class="muted">Tick things off as you set them out · ${ready.size}/${total}</p></div>
        ${prep.length ? `<div class="prep"><b>Before you start</b>${esc(prep.map(p => p.text).join('  ·  '))}</div>` : ''}
        ${r.ingredient_groups.map(g => `${g.name ? `<div class="sec">${esc(g.name)}</div>` : ''}<ul class="list ready">${g.items.map(it => {
          const on = ready.has(it.id), a = amount(it, scale);
          return `<li data-id="${esc(it.id)}" class="${on ? 'done' : ''}" role="checkbox" aria-checked="${on}"><span class="tick ${on ? 'on' : ''}"></span>
            <div class="grow"><b>${esc(a)}</b> ${esc(it.name)}${it.prep ? `<span class="p">, ${esc(it.prep)}</span>` : ''}</div></li>`; }).join('')}</ul>`).join('')}
        ${r.equipment?.length ? `<div class="sec">You'll need</div><div class="chips">${r.equipment.map(e => `<span class="chip">${esc(e)}</span>`).join('')}</div>` : ''}`;
      nav = `<button class="btn primary wide big" data-go="next">Start cooking</button>`;
    } else if (idx === n) {
      body = `<div class="finish"><div class="finish-mark">${ICON.check}</div><h2>Done. Enjoy!</h2>
        <p class="muted">Anything to remember next time?</p>
        <textarea class="notes" id="cook-notes" placeholder="e.g. less chilli, 5 more minutes in the oven">${esc(r.user.notes || '')}</textarea></div>`;
      nav = `<button class="btn ghost" data-go="prev">Back</button><button class="btn primary" data-go="close">Close</button>`;
    } else {
      const uses = stepUses(r, s.text), v = videoLink(r, s.t), next = r.steps[idx + 1];
      // The ingredient strip stays put while the step text scrolls (and sits beside it on an iPad in landscape).
      side = uses.length ? `<div class="side"><div class="uses">${uses.map(u => `<button class="chip use ${used.has(u.id) ? 'on' : ''}" data-use="${esc(u.id)}" aria-pressed="${used.has(u.id)}"><span class="ck"></span><b>${esc(amount(u, scale))}</b> ${esc(u.name)}</button>`).join('')}</div></div>` : '';
      body = `${s.section ? `<div class="section">${esc(s.section)}</div>` : ''}
        <div class="txt">${stepHTML(r, s.text, scale)}</div>
        ${v ? `<a class="watch" href="${esc(v)}" target="_blank" rel="noopener noreferrer" aria-label="Watch this step">${ICON.play}${mmss(s.t)}</a>` : ''}
        ${next ? `<div class="next-up"><span>Next</span><p>${esc(stepPlain(r, next.text, scale))}</p></div>` : ''}`;
      nav = `<button class="btn ghost" data-go="prev">Back</button><button class="btn primary" data-go="next">${idx === n - 1 ? 'Finish' : 'Next'}</button>`;
    }
    el.innerHTML = `
      <div class="top">
        <button class="icon-btn" data-go="close" aria-label="Close">${ICON.close}</button>
        <button class="step-count" data-go="list">${idx === -1 ? 'Get ready' : idx === n ? 'Done' : `Step ${idx + 1} <span>of ${n}</span>`}</button>
        ${timerBtn}
        ${'speechSynthesis' in window ? `<button class="icon-btn speak ${SPEECH.on ? 'on' : ''}" data-go="read" aria-label="Read aloud" aria-pressed="${SPEECH.on}">${ICON.speaker}</button>` : ''}
        <button class="icon-btn" data-go="size" aria-label="Text size">${ICON.text}</button>
      </div>
      <div class="segs">${segs}</div>
      <div class="cook-main ${side ? 'has-side' : ''}">${side}<div class="body" id="cbody">${body}</div></div>
      <div class="nav">${nav}</div>`;
    el.querySelector('#cbody').scrollTop = 0;
    el.querySelectorAll('.ready li').forEach(li => li.onclick = () => {
      ready.has(li.dataset.id) ? ready.delete(li.dataset.id) : ready.add(li.dataset.id); setPref('ready.' + r.id, [...ready]); draw();
    });
    el.querySelectorAll('[data-use]').forEach(b => b.onclick = () => {
      const id = b.dataset.use; used.has(id) ? used.delete(id) : used.add(id); setPref('used.' + r.id, [...used]);
      b.classList.toggle('on', used.has(id)); b.setAttribute('aria-pressed', used.has(id));
    });
    const notes = el.querySelector('#cook-notes'); if (notes) notes.oninput = () => patchUser(r, { notes: notes.value });
    const txt = el.querySelector('.txt'); if (txt) txt.onclick = () => { if (SPEECH.on) say(screenText()); };
    if (SPEECH.on) say(screenText());
    if (idx >= 0 && idx < n) save();
    renderIsland();
  };
  el._redraw = draw;
  el._goto = i => { idx = Math.max(-1, Math.min(i, n)); draw(); };

  const go = async a => {
    if (a === 'next') { if (idx < n) { idx++; draw(); } }
    if (a === 'prev') { if (idx > -1) { idx--; draw(); } }
    if (a === 'close') close();
    if (a === 'timer') { startTimer(r, idx); draw(); }
    if (a === 'read') {
      SPEECH.on = !SPEECH.on; setPref('cook.read', SPEECH.on);
      const b = el.querySelector('.speak'); b?.classList.toggle('on', SPEECH.on); b?.setAttribute('aria-pressed', SPEECH.on);
      if (SPEECH.on) say(screenText()); else hush();
      toast(SPEECH.on ? 'Reading each step aloud' : 'Reading aloud off', 1600);
    }
    if (a === 'size') { size = size >= 1.3 ? 0.85 : Math.round((size + 0.15) * 100) / 100; setPref('cook.size', size); el.style.setProperty('--cook-size', size); }
    if (a === 'list') {
      const pick = await dialog({ title: 'Go to step', html: true, body: `<ol class="jump">${['Get ready', ...r.steps.map(s => stepPlain(r, s.text, scaleOf(r)))].map((t, i) =>
        `<li><button data-value="${i}" class="${i - 1 === idx ? 'on' : ''}"><span>${i ? i : '·'}</span>${esc(t)}</button></li>`).join('')}</ol>`, actions: [{ label: 'Close', value: null }] });
      if (typeof pick === 'number') { idx = pick - 1; draw(); }
    }
  };
  el.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go); });
  const key = e => {
    if (document.querySelector('.sheet-wrap') || e.target.tagName === 'TEXTAREA') return;
    if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); go('next'); }
    if (e.key === 'ArrowLeft') go('prev');
    if (e.key === 'Escape') close();
  };
  let x0 = null, y0 = null;
  el.addEventListener('touchstart', e => { if (e.target.closest('textarea, .side')) return; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  el.addEventListener('touchend', e => {
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 'next' : 'prev');
  });
  document.addEventListener('keydown', key);
  function close(fromRoute) {
    document.removeEventListener('keydown', key);
    el.remove(); document.body.classList.remove('cooking'); hush(); renderIsland();
    if (idx === n) localStorage.removeItem('mise.cook.' + r.id);
    if (!TIMERS.some(t => !t.done)) keepAwake(false);
    if (!fromRoute && location.hash.endsWith('/cook')) history.replaceState(null, '', location.hash.replace(/\/cook$/, ''));
  }
  el._close = close;
  draw();
}

/* “Before you start”: oven, soaking, marinating, resting — found in the steps, so it also works for older recipes. */
function prepNotes(r) {
  const out = [], seen = new Set(), add = (key, text, i) => { if (!seen.has(key)) { seen.add(key); out.push({ text: text + (i != null ? ` (step ${i + 1})` : '') }); } };
  const dur = t => { const m = t.match(/(\d+(?:[.,]\d+)?)\s*(?:–|-|to)?\s*(\d+(?:[.,]\d+)?)?\s*(hours?|hrs?|h\b|minutes?|mins?)/i); if (!m) return '';
    const v = m[2] || m[1]; return /^h/i.test(m[3]) ? `${v} h` : `${v} min`; };
  r.steps.forEach((s, i) => {
    const t = stepPlain(r, s.text, 1);
    const oven = t.match(/(\d{2,3})\s*°\s*C(?:[^.]*?\b(fan)\b)?/i);
    if (oven && /oven|bake|roast|preheat/i.test(t)) add('oven', `Oven ${oven[1]} °C${oven[2] ? ' fan' : ''}`, i);
    if (/overnight/i.test(t)) add('night', 'Start the day before — something sits overnight', i);
    for (const [k, word] of [['soak', /\bsoak/i], ['marinate', /\bmarinat/i], ['rest', /\b(rest|chill|prove|rise|ferment)\b/i]]) {
      if (word.test(t)) { const d = dur(t); if (d && (k !== 'rest' || /h$/.test(d) || parseInt(d) >= 30)) add(k, `${k === 'rest' ? 'Rest' : k[0].toUpperCase() + k.slice(1)} ${d}`, i); }
    }
  });
  return out.slice(0, 4);
}

/* ================================================================ timers + mini timer (top of the screen, on every page) */
const TIMERS = [];
let audioCtx = null;
function unlockAudio() { try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); audioCtx.resume(); } catch {} }
function startTimer(r, i) {
  unlockAudio();
  const s = r.steps[i];
  if (!s?.minutes || TIMERS.some(t => t.rid === r.id && t.step === i)) return;
  TIMERS.push({ id: Math.random().toString(36).slice(2), rid: r.id, step: i, label: `${r.title.split(' ').slice(0, 3).join(' ')} · step ${i + 1}`,
    end: Date.now() + s.minutes * 60000, done: false, paused: false, left: 0 });
  keepAwake(true);
  tickTimers();
}
function beep() {
  if (!audioCtx) return;
  const t0 = audioCtx.currentTime;
  for (let k = 0; k < 3; k++) {
    const o = audioCtx.createOscillator(), g = audioCtx.createGain(), t = t0 + k * 0.32;
    o.type = 'sine'; o.frequency.value = k === 2 ? 1175 : 880; o.connect(g); g.connect(audioCtx.destination);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
    o.start(t); o.stop(t + 0.3);
  }
}
function removeTimer(t) { clearInterval(t.ring); TIMERS.splice(TIMERS.indexOf(t), 1); document.querySelector('.cook')?._redraw?.(); renderIsland(); }
const leftOf = t => (t.paused ? t.left : t.end - Date.now()) / 1000;
let tickHandle = null;
function tickTimers() {
  clearTimeout(tickHandle);
  for (const t of TIMERS) if (!t.done && !t.paused && leftOf(t) <= 0) {
    t.done = true; t.open = true; beep(); navigator.vibrate?.([400, 200, 400]);
    let k = 0; t.ring = setInterval(() => { beep(); navigator.vibrate?.(300); if (++k > 40) clearInterval(t.ring); }, 3000);
  }
  renderIsland();
  if (TIMERS.length) tickHandle = setTimeout(tickTimers, 1000 - (Date.now() % 1000) + 5);
}
/* The mini timer: the timer that ends first (or one that's done). Tap to open its controls. */
function renderIsland() {
  const isl = document.getElementById('island');
  if (!TIMERS.length) { isl.hidden = true; document.body.classList.remove('has-island'); return; }
  const t = TIMERS.find(x => x.done) || [...TIMERS].sort((a, b) => leftOf(a) - leftOf(b))[0];
  const more = TIMERS.length - 1;
  isl.hidden = false; document.body.classList.add('has-island');
  isl.className = (t.done ? 'done ' : '') + (t.open ? 'open' : '');
  isl.innerHTML = `<button class="isl-main" data-isl="toggle">${ICON.timer}<b>${t.done ? 'Time\'s up' : mmss(Math.ceil(leftOf(t)))}</b><span>${esc(t.label)}${more ? ` · +${more}` : ''}</span></button>
    ${t.open ? `<div class="isl-acts">
      ${t.done ? `<button data-isl="add">+1 min</button><button data-isl="stop" class="strong">Stop</button>`
        : `<button data-isl="${t.paused ? 'resume' : 'pause'}">${t.paused ? 'Resume' : 'Pause'}</button><button data-isl="add">+1 min</button><button data-isl="stop">Cancel</button>`}
      <button data-isl="go">Go to step</button></div>` : ''}`;
  isl.onclick = e => {
    const a = e.target.closest('[data-isl]')?.dataset.isl; if (!a) return;
    if (a === 'toggle') t.open = !t.open;
    if (a === 'pause') { t.left = t.end - Date.now(); t.paused = true; }
    if (a === 'resume') { t.end = Date.now() + t.left; t.paused = false; }
    if (a === 'add') { if (t.done) { clearInterval(t.ring); t.done = false; t.end = Date.now() + 60e3; } else if (t.paused) t.left += 60e3; else t.end += 60e3; }
    if (a === 'stop') return removeTimer(t);
    if (a === 'go') {
      t.open = false;
      const c = document.querySelector('.cook');
      if (c && c.dataset.rid === t.rid) c._goto(t.step);
      else { S.cookAt = t.step; location.hash = `#/r/${t.rid}/cook`; }
    }
    tickTimers();
  };
}

/* ================================================================ combined list */
async function viewList(ids) {
  document.title = 'Shopping list · Mise';
  $app.innerHTML = `<div class="bar"><button class="icon-btn" data-act="home">${ICON.back}</button><div class="title">Shopping list</div></div><div class="empty">Loading…</div>`;
  const recipes = (await Promise.all(ids.map(id => api('recipes/' + id).catch(() => null)))).filter(Boolean);
  const merged = new Map();
  for (const r of recipes) {
    const sc = scaleOf(r);
    for (const s of r.shopping) {
      const key = s.name.toLowerCase().replace(/(es|s)$/, '') + '|' + (s.unit || '').toLowerCase();
      const m = merged.get(key), q = s.qty == null ? null : s.qty * sc;
      if (!m) merged.set(key, { ...s, qty: q, _scale: 1, from: [r.title] });
      else {
        m.qty = m.qty == null ? q : q == null ? m.qty : m.qty + q;
        m.estimated ||= s.estimated; m.pantry &&= s.pantry;
        if (!m.from.includes(r.title)) m.from.push(r.title);
      }
    }
  }
  const items = [...merged.values()].map((s, i) => ({ ...s, _i: i, qty_max: null }));
  const key = 'list.' + ids.slice().sort().join(',');
  const draw = () => {
    const checked = new Set(pref(key, []));
    const row = s => { const [n, sub] = shopName(s); const on = checked.has(s._i);
      return `<li data-i="${s._i}" class="${on ? 'done' : ''}" role="checkbox" aria-checked="${on}"><span class="tick ${on ? 'on' : ''}"></span>
      <div class="grow"><span class="q">${s.estimated && s.qty != null ? estMark : ''}${esc(amount(s, 1))}</span> ${esc(n)}
      ${sub ? `<div class="nl">${esc(sub)}</div>` : ''}${s.from.length > 1 ? `<div class="from">${esc(s.from.join(' · '))}</div>` : ''}</div></li>`; };
    const buy = items.filter(s => !s.pantry), pantry = items.filter(s => s.pantry);
    $app.innerHTML = `
      <div class="bar"><button class="icon-btn" data-act="home">${ICON.back}</button><div class="title">Shopping list</div>
        ${S.settings?.mand_connected ? `<button class="icon-btn" id="tomand" aria-label="Send to Mand">${ICON.basket}</button>` : ''}
        <button class="icon-btn" id="shr" aria-label="Share">${ICON.share}</button></div>
      <p class="muted small" style="margin-top:0">${recipes.map(r => esc(r.title)).join(' · ')}</p>
      ${groupAisles(buy).map(([a, l]) => `<div class="sec">${esc(a)}</div><ul class="list shop">${l.map(row).join('')}</ul>`).join('')}
      ${pantry.length ? `<details class="pantry"><summary>Probably in your kitchen (${pantry.length})</summary><ul class="list shop">${pantry.map(row).join('')}</ul></details>` : ''}`;
    $app.querySelectorAll('.shop li').forEach(li => li.onclick = () => {
      const c = new Set(pref(key, [])), i = +li.dataset.i; c.has(i) ? c.delete(i) : c.add(i); setPref(key, [...c]); draw();
    });
    document.getElementById('shr').onclick = () => shareText('Shopping list', shopText('Shopping list', items.filter(s => !checked.has(s._i)), 1));
    const tm = document.getElementById('tomand'); if (tm) tm.onclick = () => sendToMand(ids);
  };
  draw();
}

/* ================================================================ settings */
async function viewSettings() {
  document.title = 'Settings · Mise';
  if (CLOUD) return viewCloudSettings();
  if (!S.me?.local) return viewPhoneSettings();   // everything else is set on the Mac
  try { S.settings = await api('settings'); } catch (e) { toast(e.message); }
  const s = S.settings || {}, local = true;
  const seg = (k, opts) => `<div class="mini-seg" data-k="${k}">${opts.map(([v, l]) => `<button data-v="${v}" class="${String(s[k]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const sw = k => `<button class="switch ${s[k] ? 'on' : ''}" data-switch="${k}" role="switch" aria-checked="${!!s[k]}" aria-label="${k}"></button>`;
  $app.innerHTML = `
    <div class="bar"><button class="icon-btn" data-act="home" aria-label="Back">${ICON.back}</button><div class="title">Settings</div></div>
    ${local ? `<section class="set"><h2>iPhone</h2><div class="card">
      <div class="opt"><div class="grow"><div class="h">iPhone access</div><div class="d" id="lanline">${s.lan_enabled ? 'On while Mise is open' : 'Off — Mise only listens on this Mac'}</div></div>${sw('lan_enabled')}</div>
      <div class="opt"><div class="grow"><div class="h">Connect an iPhone</div><div class="d">Shows a one-time code to type on the phone</div></div>
        <button class="btn primary" id="pair">${ICON.phone}Connect</button></div>
      ${s.cloud_on ? '' : `<div class="opt"><div class="grow"><div class="h">iPhone Share shortcut</div><div class="d">Saves “Mise.shortcut” to Downloads — AirDrop it to the iPhone and tap Add Shortcut. (Or get it in Mise on the iPhone → Settings.)</div></div>
        <button class="btn ghost" id="mksc">Make it</button></div>`}
      <div id="devs"></div>
    </div></section>
    <section class="set"><h2>Mise anywhere</h2><div class="card" id="cloud"><div class="opt"><div class="grow muted">Checking…</div></div></div></section>` : ''}
    <section class="set"><h2>Shopping list app</h2><div class="card">
      ${local ? `<div class="opt"><div class="grow"><div class="h">Mand</div><div class="d">${s.mand_connected ? 'Connected — use “Send to Mand” on any recipe' : 'In Mand: Settings → Connect Mise → copy the code, and paste it here'}</div></div>
        <input type="password" id="mandcode" placeholder="${s.mand_connected ? 'Replace code' : 'Paste connect code'}" autocomplete="off"></div>
        ${s.mand_connected ? '<div class="opt"><div class="grow muted small">Disconnect Mand</div><button class="btn ghost danger small-btn" id="manddis">Disconnect</button></div>' : ''}`
      : `<div class="opt"><div class="grow"><div class="h">Mand</div><div class="d">${s.mand_connected ? 'Connected — use “Send to Mand” on any recipe' : 'Connect it on the Mac: Mise → Settings'}</div></div></div>`}
    </div></section>
    <section class="set"><h2>Display</h2><div class="card">
      <div class="opt"><div class="grow"><div class="h">Units</div></div>${seg('units', [['metric', 'Metric'], ['us', 'US']])}</div>
      <div class="opt"><div class="grow"><div class="h">Dutch names on shopping lists</div><div class="d">komijn, koriander… with English underneath</div></div>${sw('dutch_names')}</div>
    </div></section>
    <section class="set"><h2>AI</h2><div class="card">
      ${local ? `<div class="opt"><div class="grow"><div class="h">Gemini API key</div><div class="d">${s.gemini_key_set ? 'Saved ' + esc(s.gemini_key_hint) : 'Free from aistudio.google.com/apikey'}</div></div>
        <input type="password" id="key" placeholder="${s.gemini_key_set ? 'Replace key' : 'Paste key'}" autocomplete="off"></div>` : ''}
      <div class="opt"><div class="grow"><div class="h">Webpages & pasted text</div><div class="d">Local runs on your Mac with Ollama and frees its memory after each recipe. Videos and photos always use Gemini.</div></div>${seg('web_ai', [['gemini', 'Gemini'], ['local', 'Local']])}</div>
      <div class="opt"><div class="grow"><div class="h">Double-check recipes</div><div class="d">Gemini compares each video or page recipe with its source and fixes mistakes (one extra request)</div></div>${sw('double_check')}</div>
      <div class="opt"><div class="grow"><div class="h">Check all recipes</div><div class="d">Runs the quick checks on your whole library</div></div><button class="btn ghost small-btn" id="checkall">Check</button></div>
      <div class="opt"><div class="grow"><div class="h">Let Gemini watch videos</div><div class="d">Auto: short or silent ones, for on-screen amounts</div></div>${seg('watch_video', [['auto', 'Auto'], ['always', 'Always'], ['never', 'Never']])}</div>
      <div class="opt"><div class="grow"><div class="h">Gemini model</div><div class="d">Videos, photos and pages without a recipe card</div></div><input type="text" data-text="gemini_model" value="${esc(s.gemini_model)}"></div>
      <div class="opt"><div class="grow"><div class="h">Fast model</div><div class="d">Pages with a recipe card — they open instantly, then get sorted by aisle</div></div><input type="text" data-text="gemini_lite_model" value="${esc(s.gemini_lite_model)}"></div>
      <div class="opt"><div class="grow"><div class="h">Local model</div><div class="d" id="ol">${local ? 'Checking Ollama…' : ''}</div></div><input type="text" data-text="ollama_model" value="${esc(s.ollama_model)}"></div>
    </div></section>
    ${local ? `<section class="set"><h2>Mac</h2><div class="card">
      <div class="opt"><div class="grow"><div class="h">Quit when not used for</div><div class="d">Closes Mise and its ports automatically</div></div>${seg('idle_quit_min', [['30', '30 min'], ['60', '1 h'], ['180', '3 h'], ['0', 'Never']])}</div>
      <div class="opt"><div class="grow"><div class="h">Use logins from</div><div class="d">For Instagram/Facebook posts that need you signed in</div></div>
        <select data-select="cookies_browser">${[['', 'None'], ['firefox', 'Firefox'], ['chrome', 'Chrome'], ['safari', 'Safari'], ['brave', 'Brave'], ['edge', 'Edge']].map(([v, l]) => `<option value="${v}" ${s.cookies_browser === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="opt"><div class="grow"><div class="h">Speech-to-text model</div><div class="d">For videos without captions</div></div><input type="text" data-text="whisper_model" value="${esc(s.whisper_model)}"></div>
    </div></section>
    <section class="set"><h2>Engine</h2><div class="card" id="eng"><div class="opt"><div class="grow muted">Checking…</div></div></div></section>` : `
    <section class="set"><h2>Share sheet</h2><div class="card"><div class="howto">
      Add recipes straight from YouTube, Instagram or Safari with <b>Share → Mise</b>.
      <ol class="pair-steps">
        <li>Tap <b>Get the shortcut</b>, then <b>Download</b>.</li>
        <li>Open it (Safari's <b>Downloads</b>, or the Files app) and tap <b>Add Shortcut</b>.</li>
        <li>In any app: <b>Share → Mise</b>. Works on your home Wi-Fi while Mise is open on the Mac.</li>
      </ol>
      <a class="btn primary wide" href="api/shortcut" download="Mise.shortcut" id="getsc">Get the shortcut</a>
      <details class="byhand"><summary>Set it up by hand instead</summary><button class="btn ghost" id="sc" style="margin-top:10px">Show the steps</button></details>
    </div></div></section>
    <section class="set"><h2>This ${ENV.ios ? 'iPhone' : 'device'}</h2><div class="card">
      <div class="opt"><div class="grow"><div class="h">Connected to Mise</div><div class="d">Works while Mise is open on your Mac and you're on the same Wi-Fi</div></div>
      <button class="btn ghost danger" id="unpair">Disconnect</button></div></div></section>`}`;
  const save = async patch => { try { S.settings = await api('settings', { method: 'POST', body: patch }); } catch (e) { toast(e.message); } };
  $app.querySelectorAll('.mini-seg').forEach(g => g.querySelectorAll('button').forEach(b => b.onclick = async () => {
    const v = g.dataset.k === 'idle_quit_min' ? +b.dataset.v : b.dataset.v;
    g.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); await save({ [g.dataset.k]: v });
  }));
  $app.querySelectorAll('[data-switch]').forEach(b => b.onclick = async () => {
    const k = b.dataset.switch, v = !b.classList.contains('on');
    b.classList.toggle('on', v); b.setAttribute('aria-checked', v); await save({ [k]: v });
    if (k === 'lan_enabled') { const l = document.getElementById('lanline'); if (l) l.textContent = v ? 'On while Mise is open' : 'Off — Mise only listens on this Mac'; }
  });
  $app.querySelectorAll('[data-text]').forEach(i => i.onchange = () => save({ [i.dataset.text]: i.value }));
  $app.querySelectorAll('[data-select]').forEach(i => i.onchange = () => save({ [i.dataset.select]: i.value }));
  const key = document.getElementById('key');
  if (key) key.onchange = async () => { if (key.value.trim()) { await save({ gemini_key: key.value.trim() }); toast('Key saved'); viewSettings(); } };
  const pairBtn = document.getElementById('pair'); if (pairBtn) pairBtn.onclick = showPairing;
  const ca = document.getElementById('checkall');
  if (ca) ca.onclick = async () => { ca.disabled = true;
    try { const r = await api('check-all', { method: 'POST', body: {} }); toast(`Checked ${r.checked} recipes · ${r.flagged} worth a look · ${r.fixed} fixed`, 4000); }
    catch (e) { toast(e.message); } ca.disabled = false; };
  const mc = document.getElementById('mandcode');
  if (mc) mc.onchange = async () => { const v = mc.value.trim(); if (!v) return;
    try { S.settings = await api('settings', { method: 'POST', body: { mand_code: v } }); toast('Mand connected ✓'); viewSettings(); } catch (e) { toast(e.message, 5000); } };
  const md = document.getElementById('manddis');
  if (md) md.onclick = async () => { await save({ mand_code: '' }); viewSettings(); };
  const sc = document.getElementById('sc'); if (sc) sc.onclick = setupShortcut;
  const gs = document.getElementById('getsc');
  if (gs) gs.onclick = () => toast('Making your shortcut…', 4000);
  const mk = document.getElementById('mksc');
  if (mk) mk.onclick = async () => {
    mk.disabled = true; mk.textContent = 'Making…';
    try { await api('shortcut/save', { method: 'POST', body: {} }); toast('Saved to Downloads — AirDrop it to your iPhone', 4500); renderDevices(); }
    catch (e) { toast(e.message, 6000); }
    mk.disabled = false; mk.textContent = 'Make it';
  };
  const un = document.getElementById('unpair');
  if (un) un.onclick = async () => {
    if (!await dialog({ title: 'Disconnect this device?', body: 'You\'ll need a new code from the Mac to connect again.', actions: [{ label: 'Disconnect', value: true, danger: true }, { label: 'Cancel', value: false }] })) return;
    try { await api('unpair', { method: 'POST', body: {} }); } catch {}
    S.me = null; location.hash = '#/'; route();
  };
  if (local) { renderDevices(); renderEngine(); renderCloud(); }
}

/* Mise anywhere (web): only what belongs to this phone. */
async function viewCloudSettings() {
  $app.innerHTML = `
    <div class="bar"><button class="icon-btn" data-act="home" aria-label="Back">${ICON.back}</button><div class="title">Settings</div></div>
    <section class="set"><h2>Your Mac</h2><div class="card"><div class="opt"><div class="grow"><div class="h" id="macst">Checking…</div>
      <div class="d">New recipes are made on the Mac while Mise is open there. Everything else works here, any time.</div></div></div></div></section>
    <section class="set"><h2>Share → Mise</h2><div class="card"><div class="howto">
      Add recipes from YouTube, Instagram or Safari from anywhere: on the Mac, open Mise → <b>Settings</b> → <b>Mise anywhere</b> → <b>Make the shortcut</b>, AirDrop it to this iPhone and tap <b>Add Shortcut</b>.
    </div></div></section>
    <section class="set"><h2>This ${ENV.ios ? 'iPhone' : 'device'}</h2><div class="card">
      <div class="opt"><div class="grow"><div class="h">Connected to your library</div><div class="d">Units, Dutch names and everything else are set on the Mac.</div></div>
      <button class="btn ghost danger" id="unpair">Disconnect</button></div></div></section>`;
  const st = await CLOUD.loadState(true);
  const el = document.getElementById('macst');
  if (el) el.textContent = CLOUD.macOn() ? 'Mise is open on your Mac' : st?.mac_seen ? `Mac last seen ${ago(Date.parse(st.mac_seen))}` : 'Not seen yet — open Mise on the Mac';
  document.getElementById('unpair').onclick = async () => {
    if (!await dialog({ title: 'Disconnect this device?', body: 'Your recipes stay on the Mac. Scan the code on the Mac again to reconnect.', actions: [{ label: 'Disconnect', value: true, danger: true }, { label: 'Cancel', value: false }] })) return;
    await CLOUD.disconnect(); S.me = null; S.recipes = null; location.hash = '#/'; route();
  };
}
const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 2 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 * 2 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`; };

/* The iPhone only gets what belongs to the phone itself. */
function viewPhoneSettings() {
  $app.innerHTML = `
    <div class="bar"><button class="icon-btn" data-act="home" aria-label="Back">${ICON.back}</button><div class="title">Settings</div></div>
    <section class="set"><h2>Share → Mise</h2><div class="card"><div class="howto">
      Add recipes straight from YouTube, Instagram or Safari.
      <ol class="pair-steps">
        <li>Tap <b>Get the shortcut</b>, then <b>Download</b>.</li>
        <li>Open it (Safari's <b>Downloads</b>, or Files) and tap <b>Add Shortcut</b>.</li>
        <li>In any app: <b>Share → Mise</b>.</li>
      </ol>
      <a class="btn primary wide" href="api/shortcut" download="Mise.shortcut" id="getsc">Get the shortcut</a>
    </div></div></section>
    <section class="set"><h2>This ${ENV.ios ? 'iPhone' : 'device'}</h2><div class="card">
      <div class="opt"><div class="grow"><div class="h">Connected to Mise</div><div class="d">Works on your Wi-Fi while Mise is open on the Mac. Other settings are on the Mac.</div></div>
      <button class="btn ghost danger" id="unpair">Disconnect</button></div></div></section>`;
  document.getElementById('getsc').onclick = () => toast('Making your shortcut…', 4000);
  document.getElementById('unpair').onclick = async () => {
    if (!await dialog({ title: 'Disconnect this device?', body: 'You\'ll need a new code from the Mac to connect again.', actions: [{ label: 'Disconnect', value: true, danger: true }, { label: 'Cancel', value: false }] })) return;
    try { await api('unpair', { method: 'POST', body: {} }); } catch {}
    S.me = null; location.hash = '#/'; route();
  };
}

async function renderCloud() {
  const el = document.getElementById('cloud'); if (!el) return;
  let c; try { c = await api('cloud'); } catch (e) { el.innerHTML = `<div class="opt"><div class="grow err">${esc(e.message)}</div></div>`; return; }
  const sqlBtn = '<button class="btn ghost small-btn" id="cl-sql">Copy setup SQL</button>';
  if (!c.on) {
    el.innerHTML = `<div class="opt"><div class="grow"><div class="h">Use Mise on your iPhone anywhere</div>
        <div class="d">Your library, cooking and Send to Mand work away from home and with this Mac off. New links wait for the Mac. Uses Mand's Supabase project.</div></div>
        <button class="btn primary" id="cl-on">Turn on</button></div>
      <div class="opt"><div class="grow"><div class="h">First time only</div><div class="d">Supabase → SQL editor → paste → Run</div></div>${sqlBtn}</div>`;
  } else {
    const line = c.error ? `<span class="err">${esc(c.error)}</span>` : c.ok_at ? `Synced ${ago(c.ok_at * 1000)} · ${c.recipes} recipes` : 'Syncing…';
    el.innerHTML = `<div class="opt"><div class="grow"><div class="h">On</div><div class="d" id="cl-line">${line}</div></div><button class="btn ghost small-btn" id="cl-now">Sync now</button></div>
      <div class="opt cloud-join"><img class="qr" src="api/cloud/qr?t=${Date.now()}" alt="QR code">
        <div class="grow"><div class="h">Connect your iPhone</div><div class="d">Scan with the iPhone camera, open the link, then Share → <b>Add to Home Screen</b>. The link is the key to your library — only share it with your own devices.</div>
        <button class="btn ghost small-btn" id="cl-copy" style="margin-top:10px">Copy link</button></div></div>
      <div class="opt"><div class="grow"><div class="h">Share → Mise, anywhere</div><div class="d">Saves “Mise.shortcut” to Downloads — AirDrop it to the iPhone and tap Add Shortcut. It replaces the home-Wi-Fi one.</div></div>
        <button class="btn ghost small-btn" id="cl-sc">Make the shortcut</button></div>
      <div class="opt"><div class="grow"><div class="h">Setup SQL</div><div class="d">Run again after updates if Mise asks</div></div>${sqlBtn}</div>
      <div class="opt"><div class="grow muted small">Turn off and delete the cloud copy</div><button class="btn ghost danger small-btn" id="cl-off">Turn off</button></div>`;
  }
  const on = document.getElementById('cl-on');
  if (on) on.onclick = async () => { on.disabled = true; try { await api('cloud/enable', { method: 'POST', body: {} }); toast('Mise anywhere is on — first sync running'); } catch (e) { toast(e.message, 7000); } renderCloud(); };
  const sq = document.getElementById('cl-sql');
  if (sq) sq.onclick = async () => { try { const t = await (await fetch('api/cloud/sql', { headers: { 'X-Mise': '1' }, credentials: 'same-origin' })).text(); toast(await copyText(t) ? 'Setup SQL copied — paste it in Supabase → SQL editor' : 'Couldn\'t copy', 4500); } catch (e) { toast(e.message); } };
  const cp = document.getElementById('cl-copy');
  if (cp) cp.onclick = async () => toast(await copyText(c.link) ? 'Link copied' : 'Couldn\'t copy');
  const nw = document.getElementById('cl-now');
  if (nw) nw.onclick = async () => { await api('cloud/sync', { method: 'POST', body: {} }).catch(() => {}); setTimeout(renderCloud, 2500); };
  const sc = document.getElementById('cl-sc');
  if (sc) sc.onclick = async () => { sc.disabled = true; sc.textContent = 'Making…';
    try { await api('shortcut/save', { method: 'POST', body: {} }); toast('Saved to Downloads — AirDrop it to your iPhone', 4500); } catch (e) { toast(e.message, 6000); }
    sc.disabled = false; sc.textContent = 'Make the shortcut'; };
  const off = document.getElementById('cl-off');
  if (off) off.onclick = async () => {
    if (!await dialog({ title: 'Turn off Mise anywhere?', body: 'The cloud copy of your library is deleted and connected iPhones stop working away from home. Your recipes on this Mac stay.', actions: [{ label: 'Turn off', value: true, danger: true }, { label: 'Cancel', value: false }] })) return;
    try { await api('cloud/disable', { method: 'POST', body: { remove: true } }); } catch (e) { toast(e.message); } renderCloud();
  };
  clearTimeout(renderCloud._t);
  const tickLine = async () => {
    const l = document.getElementById('cl-line'); if (!l) return;
    try { const x = await api('cloud'); l.innerHTML = x.error ? `<span class="err">${esc(x.error)}</span>` : x.ok_at ? `Synced ${ago(x.ok_at * 1000)} · ${x.recipes} recipes` : 'Syncing…'; } catch {}
    renderCloud._t = setTimeout(tickLine, 5000);
  };
  if (c.on) renderCloud._t = setTimeout(tickLine, 3000);
}

async function renderDevices() {
  const el = document.getElementById('devs'); if (!el) return;
  const devs = await api('devices').catch(() => []);
  el.innerHTML = devs.map(d => `<div class="opt"><div class="grow"><div class="h">${esc(d.name)}</div>
    <div class="d">Connected ${new Date(d.created * 1000).toLocaleDateString()} · last used ${new Date(d.last_seen * 1000).toLocaleDateString()}</div></div>
    <button class="btn ghost danger small-btn" data-rev="${esc(d.id)}">Remove</button></div>`).join('');
  el.querySelectorAll('[data-rev]').forEach(b => b.onclick = async () => { await api('devices/' + b.dataset.rev, { method: 'DELETE' }); renderDevices(); });
  return devs.length;
}

async function renderEngine() {
  try {
    const st = await api('status');
    const dot = ok => `<span class="dot ${ok ? '' : 'off'}"></span>`;
    const ol = document.getElementById('ol');
    if (ol) ol.innerHTML = st.ollama.running ? `${dot(1)}Ollama running · ${esc(st.ollama.models.slice(0, 3).join(', ') || 'no models yet')}` : `${dot(0)}Ollama not running`;
    document.getElementById('eng').innerHTML = `
      <div class="opt"><div class="grow">${dot(st.lan)}iPhone address <span class="muted">${esc(st.lan || 'off')}</span></div></div>
      <div class="opt"><div class="grow">${dot(st.yt_dlp)}Video engine <span class="muted">${esc(st.yt_dlp || 'missing')}</span></div><button class="btn ghost small-btn" id="upd">Update</button></div>
      <div class="opt"><div class="grow">${dot(st.deno)}YouTube helper</div></div>
      <div class="opt"><div class="grow">${dot(st.ffmpeg)}ffmpeg</div></div>
      <div class="opt"><div class="grow">${dot(st.whisper)}Speech-to-text</div></div>
      <div class="opt"><div class="grow">${dot(st.gemini_key)}Gemini key</div></div>
      <div class="opt"><div class="grow muted small">Mise ${esc(st.version)} · Python ${esc(st.python)}</div></div>`;
    document.getElementById('upd').onclick = async e => {
      e.target.disabled = true; e.target.textContent = 'Updating…';
      try { const r = await api('update-engine', { method: 'POST', body: {} }); toast(r.ok ? 'Updated — restarting' : 'Update failed', 3000); if (r.ok) setTimeout(() => location.reload(), 5000); }
      catch (err) { toast(err.message); e.target.disabled = false; e.target.textContent = 'Update'; }
    };
  } catch (e) { const el = document.getElementById('eng'); if (el) el.innerHTML = `<div class="opt"><div class="grow muted">${esc(e.message)}</div></div>`; }
}

async function showPairing() {
  let info;
  try { info = await api('pair/start', { method: 'POST', body: {} }); } catch (e) { return toast(e.message); }
  if (!info.address) return dialog({ title: 'iPhone access isn\'t available', body: 'Another app is using the network port. Quit it and reopen Mise.' });
  const before = (await api('devices').catch(() => [])).length;
  const code = info.code.slice(0, 3) + ' ' + info.code.slice(3);
  let live = true;
  const p = dialog({ title: 'Connect your iPhone', html: true, actions: [{ label: 'Done', value: true, primary: true }], body: `
    <ol class="pair-steps">
      <li>On the iPhone, join the <b>same Wi-Fi</b> as this Mac.</li>
      <li>Scan this with the Camera (or type <b class="addr">${esc(info.address)}</b> in Safari).</li>
      <li>In Safari tap <b>Share → Add to Home Screen</b>, then open <b>Mise</b> from the Home Screen.</li>
      <li>Type this code: <span class="bigcode">${esc(code)}</span></li>
    </ol>
    <img class="qr" src="api/pair/qr?t=${Date.now()}" alt="QR code">
    <p class="muted tiny">The code works once, for 5 minutes. The iPhone stays connected after that.</p>` });
  const poll = async () => {
    if (!live) return;
    const n = await renderDevices().catch(() => before);
    if (n > before) { live = false; document.querySelector('.sheet-wrap')?.remove(); toast('iPhone connected ✓', 3000); return; }
    setTimeout(poll, 2000);
  };
  setTimeout(poll, 2000);
  await p; live = false;
}

async function setupShortcut() {
  let key;
  try { key = (await api('shortcut-key', { method: 'POST', body: {} })).key; } catch (e) { return toast(e.message); }
  const url = location.origin + '/api/share';
  await copyText(key);
  dialog({ title: 'Share → Mise shortcut', html: true, actions: [{ label: 'Done', value: true, primary: true }], body: `
    <p>Your shortcut key is copied. In the <b>Shortcuts</b> app:</p>
    <ol class="pair-steps">
      <li>Tap <b>+</b>, then the name at the top → <b>Rename</b> to “Mise”.</li>
      <li>Tap <b>ⓘ</b> → turn on <b>Show in Share Sheet</b>. Set it to receive <b>URLs</b> and <b>Text</b>.</li>
      <li>Add the action <b>Get Contents of URL</b>. URL: <span class="code">${esc(url)}</span></li>
      <li>Tap <b>Show More</b>: Method <b>POST</b>. Headers: add <b>X-Mise-Key</b> → paste the key.</li>
      <li>Request Body <b>Form</b>: add field <b>input</b> → choose <b>Shortcut Input</b>.</li>
      <li>Add <b>Show Notification</b> with the <b>Contents of URL</b>.</li>
    </ol>
    <p class="muted small">Key (if you need to copy it again):</p><textarea class="notes keybox" readonly data-selectall>${esc(key)}</textarea>` });
}

/* ================================================================ boot */
(async function boot() {
  // Older versions registered a service worker; remove it so nothing stale is served.
  if (!CLOUD) try { (await navigator.serviceWorker?.getRegistrations?.() || []).forEach(r => r.unregister()); } catch {}
  const p = new URLSearchParams(location.search);
  const incoming = p.get('add') || p.get('url') || (p.get('text') || '').match(/https?:\/\/\S+/)?.[0] || p.get('text');
  if (incoming) {
    history.replaceState(null, '', location.pathname + '#/');
    await route();
    if (S.me?.paired) submit(incoming);
  } else route();
})();
