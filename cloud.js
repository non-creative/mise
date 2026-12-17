'use strict';
/* Mise anywhere — the web app's data layer when it runs from https://nikhilkunnath.online/mise/.
   The same app is served by the Mac (Mac window and http://mise.local); there this file does nothing.

   Data lives in Supabase (tables mise_*), filled by Mise on the Mac while it's open (server/cloud.py):
   the library and photos are read from there and cached on the phone, so it opens with the Mac off and
   even without internet. Notes, ticks, servings and favourites are saved straight to Supabase (queued when
   offline). New links, text and photos go to an inbox the Mac works through — live progress when it's on,
   “waiting for your Mac” when it's off. The Gemini key never leaves the Mac. */

/* Updates: check for a new version whenever the app comes to the front; when one takes over, reload once. */
function watchUpdates(reg) {
  const had = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !reloaded) { reloaded = true; location.reload(); } });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
}

const CLOUD = (() => {
  const forced = (() => { try { return localStorage.getItem('mise.forceCloud') === '1'; } catch { return false; } })();
  if (location.protocol !== 'https:' && !forced) return null;

  const LS = 'mise.cloud.';
  const get = (k, d) => { try { const v = localStorage.getItem(LS + k); return v === null ? d : JSON.parse(v); } catch { return d; } };
  const set = (k, v) => { try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch {} };

  function parseCode(code) {
    code = String(code || '').trim();
    const m = code.match(/[#&?]join=([A-Za-z0-9_-]+)/); if (m) code = m[1];
    let d;
    try { d = JSON.parse(atob(code.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((code.length + 3) % 4))); } catch { return null; }
    if (!d || !/^https:\/\/[a-z0-9]{10,40}\.supabase\.co$/.test(d.u || '') || String(d.a || '').length < 20 || !/^[A-Za-z0-9_-]{32,128}$/.test(d.k || '')) return null;
    return { u: d.u, a: d.a, k: d.k };
  }
  let cfg = get('cfg', null);

  /* ---------- tiny offline store (Cache API, falls back to memory) */
  const MEM = new Map();
  const KV = {
    async get(k) {
      if (MEM.has(k)) return MEM.get(k);
      try { const c = await caches.open('mise-data'); const r = await c.match('/__mise/' + k); if (r) { const v = await r.json(); MEM.set(k, v); return v; } } catch {}
      return undefined;
    },
    async set(k, v) {
      MEM.set(k, v);
      try { const c = await caches.open('mise-data'); await c.put('/__mise/' + k, new Response(JSON.stringify(v), { headers: { 'Content-Type': 'application/json' } })); } catch {}
    },
    async del(k) { MEM.delete(k); try { const c = await caches.open('mise-data'); await c.delete('/__mise/' + k); } catch {} },
    async clear() { MEM.clear(); try { await caches.delete('mise-data'); await caches.delete('mise-thumbs'); } catch {} },
  };

  /* ---------- Supabase */
  const OFFLINE = 'You\'re offline — this needs internet.';
  async function db(method, path, body, prefer = 'return=minimal', timeout = 15000) {
    if (!cfg) throw new Error('Not connected');
    const h = { apikey: cfg.a, Authorization: 'Bearer ' + cfg.a, 'x-mise-key': cfg.k };
    if (body !== undefined) h['Content-Type'] = 'application/json';
    if (prefer) h.Prefer = prefer;
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), timeout);
    let r;
    try { r = await fetch(cfg.u + '/rest/v1/' + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body), signal: ctl.signal, cache: 'no-store' }); }
    catch { throw Object.assign(new Error(OFFLINE), { offline: true }); }
    finally { clearTimeout(t); }
    const txt = await r.text();
    if (!r.ok) {
      if (r.status === 404 || /PGRST205|does not exist/.test(txt)) throw new Error('Mise anywhere isn\'t set up in Supabase yet. On the Mac: Settings → Mise anywhere.');
      if (r.status === 401 || r.status === 403) throw new Error('Supabase refused the request. Connect again from the Mac.');
      throw new Error('Supabase error ' + r.status);
    }
    return txt ? JSON.parse(txt) : null;
  }
  const q = s => encodeURIComponent(s);

  /* ---------- Mac status */
  let macSeen = get('macSeen', 0), stateAt = 0, state = get('state', null);
  async function loadState(force) {
    if (!force && Date.now() - stateAt < 15000 && state) return state;
    try {
      const rows = await db('GET', 'mise_state?select=mac_seen,settings,mand_code,version', undefined, null);
      stateAt = Date.now();
      if (rows && rows[0]) { state = rows[0]; macSeen = Date.parse(rows[0].mac_seen) || 0; set('state', state); set('macSeen', macSeen); }
    } catch {}
    return state;
  }
  const macOn = () => Date.now() - macSeen < 75000;

  /* ---------- user edits (queued while offline) */
  let outbox = get('outbox', {});              // rid -> user object
  async function flush() {
    for (const [rid, u] of Object.entries(outbox)) {
      try { await db('POST', 'rpc/mise_set_user', { rid, u }); delete outbox[rid]; set('outbox', outbox); }
      catch (e) { if (e.offline) return; delete outbox[rid]; set('outbox', outbox); }
    }
  }
  addEventListener('online', flush);

  /* ---------- library */
  async function recipes() {
    try {
      const rows = await db('GET', 'mise_recipes?select=id,summary,updated_at&deleted=is.false&limit=2000', undefined, null);
      const list = rows.map(r => ({ ...r.summary, id: r.id, _u: r.updated_at }));
      for (const r of list) if (outbox[r.id]) r.fav = !!outbox[r.id].fav;
      list.sort((a, b) => (b.created || 0) - (a.created || 0));
      await KV.set('list', list);
      flush();
      return list;
    } catch (e) {
      const c = await KV.get('list');
      if (c) return c;
      throw e;
    }
  }
  async function recipe(id) {
    let r;
    try {
      const rows = await db('GET', `mise_recipes?select=data&deleted=is.false&id=eq.${q(id)}`, undefined, null);
      if (!rows.length) { await KV.del('r/' + id); throw Object.assign(new Error('not found'), { missing: true }); }
      r = rows[0].data;
      await KV.set('r/' + id, r);
    } catch (e) {
      if (e.missing) throw new Error('not found');
      r = await KV.get('r/' + id);
      if (!r) throw e;
    }
    if (outbox[id]) r.user = { ...(r.user || {}), ...outbox[id] };
    return r;
  }
  async function patch(id, body) {
    const r = await recipe(id);
    const user = { notes: '', checked: [], servings: null, fav: false, ...(r.user || {}) };
    if (typeof body.notes === 'string') user.notes = body.notes.slice(0, 20000);
    if (Array.isArray(body.checked)) user.checked = body.checked.filter(i => Number.isInteger(i) && i >= 0 && i < 1000).slice(0, 1000);
    if ('servings' in body) user.servings = typeof body.servings === 'number' && body.servings > 0 && body.servings <= 200 ? body.servings : null;
    if ('fav' in body) user.fav = !!body.fav;
    if ('checks_ok' in body) user.checks_ok = !!body.checks_ok;
    user._at = Date.now() / 1000;
    r.user = user;
    await KV.set('r/' + id, r);
    const list = await KV.get('list'); if (list) { const s = list.find(x => x.id === id); if (s) { s.fav = user.fav; await KV.set('list', list); } }
    outbox[id] = user; set('outbox', outbox);
    flush();
    return { ok: true };
  }

  /* ---------- inbox (made by the Mac) */
  async function addToInbox(kind, payload) {
    const rows = await db('POST', 'mise_inbox', { sync_key: cfg.k, kind, payload }, 'return=representation');
    loadState(true);
    return jobView(rows[0]);
  }
  function jobView(row) {
    const j = row.job || {}, label = row.input || row.name || (row.request ? 'Change: ' + row.request : '') || (row.kind === 'redo' ? 'Making it again' : 'Recipe');
    const st = { waiting: 'queued', working: 'running', done: 'done', error: 'error' }[row.status] || 'queued';
    let steps = j.steps || [];
    if (row.status === 'waiting' || (row.status === 'working' && !steps.length)) {
      steps = macOn() ? [{ label: 'Starting on your Mac', state: 'active', detail: '' }]
        : [{ label: 'Waiting for your Mac', state: 'active', detail: 'It\'s made as soon as Mise is open there' }];
    }
    return { id: row.id, input: label, status: st, steps, progress: j.progress || null, preview: j.preview || null,
      recipe_id: row.recipe_id, error: row.error, existing: !!j.existing, cloud: true, waiting: row.status === 'waiting' && !macOn() };
  }
  async function jobs() {
    await loadState();
    const since = new Date(Date.now() - 3600e3).toISOString();
    const rows = await db('GET', 'mise_inbox?select=id,kind,status,job,recipe_id,error,created_at,input:payload->>input,name:payload->>name,request:payload->>request'
      + `&or=(status.in.(waiting,working),created_at.gt.${q(since)})&order=created_at.desc&limit=30`, undefined, null);
    return rows.map(jobView);
  }

  async function photo(file, note) {
    if (!/^image\//.test(file.type)) throw new Error('Add videos on your Mac — or share the video\'s link here.');
    let blob = file;
    try {
      const bmp = await createImageBitmap(file);
      const s = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      blob = await new Promise(res => c.toBlob(res, 'image/jpeg', 0.85));
    } catch {}
    if (blob.size > 4.5e6) throw new Error('That photo is too big.');
    const b64 = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1]); fr.onerror = rej; fr.readAsDataURL(blob); });
    return addToInbox('photo', { name: file.name || 'Photo', mime: blob.type || 'image/jpeg', b64, note: note || '' });
  }

  /* ---------- Send to Mand (straight from the phone, Mac not needed) */
  const mkey = (n, u) => String(n || '').toLowerCase().replace(/\s+/g, ' ').trim().replace(/(es|s)$/, '') + '|' + String(u || '').toLowerCase().trim();
  function mandItems(recs, pantry) {
    const m = new Map();
    for (const r of recs) {
      const sv = r.user?.servings, scale = sv ? (r.servings ? sv / r.servings : sv) : 1;
      for (const s of r.shopping || []) {
        if (s.pantry && !pantry) continue;
        const qty = s.qty != null ? s.qty * scale : null, k = mkey(s.name, s.unit), e = m.get(k);
        if (!e) m.set(k, { name: s.name, name_nl: s.name_nl || null, qty, unit: s.unit || '', aisle: s.aisle || 'Other', estimated: !!s.estimated, recipe: (r.title || '').slice(0, 120) });
        else {
          e.qty = e.qty != null && qty != null ? e.qty + qty : (qty == null ? e.qty : qty);
          e.estimated = e.estimated || !!s.estimated;
          if (r.title && !e.recipe.includes(r.title)) e.recipe = (e.recipe + ' · ' + r.title).slice(0, 200);
        }
      }
    }
    return [...m.values()].map(i => ({ ...i, qty: i.qty == null ? null : Math.round(i.qty * 1000) / 1000 }));
  }
  function compact(r) {
    const out = {};
    for (const k of ['title', 'original_title', 'summary', 'cuisine', 'servings', 'yield_note', 'prep_min', 'cook_min', 'total_min', 'equipment', 'ingredient_groups', 'steps', 'tips', 'source_notes']) out[k] = r[k] ?? null;
    const src = r.source || {}; out.source = {};
    for (const k of ['url', 'site', 'uploader', 'youtube']) if (src[k] != null) out.source[k] = src[k];
    out.user_servings = r.user?.servings ?? null;
    return out;
  }
  async function toMand(ids, pantry) {
    const st = await loadState(true);
    const m = parseCode(st?.mand_code);
    if (!m) throw new Error('Connect Mand on the Mac first: Mise → Settings → Shopping list app.');
    const recs = await Promise.all(ids.slice(0, 30).map(recipe));
    const items = mandItems(recs, pantry);
    const mdb = async (method, path, body, prefer = 'return=minimal') => {
      const h = { apikey: m.a, Authorization: 'Bearer ' + m.a, 'x-list-key': m.k, 'Content-Type': 'application/json', Prefer: prefer };
      let r; try { r = await fetch(m.u + '/rest/v1/' + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }); } catch { throw new Error(OFFLINE); }
      if (!r.ok) throw new Error(r.status === 404 ? 'Mand isn\'t set up in Supabase.' : 'Mand refused the list (' + r.status + ').');
      const t = await r.text(); return t ? JSON.parse(t) : null;
    };
    const existing = await mdb('GET', 'mand_items?select=*&limit=1000') || [];
    const by = new Map(existing.map(e => [mkey(e.name, e.unit), e]));
    let added = 0, updated = 0; const fresh = [];
    for (const it of items) {
      const e = by.get(mkey(it.name, it.unit));
      if (e) {
        const p = {};
        if (e.qty != null && it.qty != null) p.qty = Math.round((+e.qty + +it.qty) * 1000) / 1000;
        if (it.recipe && !(e.recipe || '').includes(it.recipe)) p.recipe = ((e.recipe || '') + ' · ' + it.recipe).replace(/^ · /, '').slice(0, 200);
        if (e.missing) p.missing = false;
        if (Object.keys(p).length) await mdb('PATCH', 'mand_items?id=eq.' + q(e.id), p);
        updated++;
      } else fresh.push({ ...it, list_key: m.k });
    }
    if (fresh.length) { await mdb('POST', 'mand_items', fresh); added = fresh.length; }
    let saved = true;
    try {
      await mdb('POST', 'mand_recipes?on_conflict=list_key,mise_id', recs.map(r => ({ list_key: m.k, mise_id: r.id, title: (r.title || 'Recipe').slice(0, 200), data: compact(r), updated_at: new Date().toISOString() })),
        'resolution=merge-duplicates,return=minimal');
    } catch { saved = false; }
    return { added, updated, recipes: saved };
  }

  /* ---------- the same API the Mac engine offers */
  async function api(path, opts = {}) {
    const method = opts.method || 'GET', body = opts.body || {};
    let m;
    if (path === 'whoami') return { paired: !!cfg, local: false, cloud: true };
    if (!cfg) throw new Error('This device isn\'t connected.');
    if (path === 'settings') {
      if (method !== 'GET') throw new Error('Change settings in Mise on the Mac.');
      const st = await loadState();
      return { units: 'metric', dutch_names: false, ...(st?.settings || {}), mand_connected: !!st?.mand_code, cloud: true };
    }
    if (path === 'recipes') return recipes();
    if (path === 'jobs') return jobs();
    if (path === 'extract') {
      const input = String(body.input || '').trim();
      if (!input) throw new Error('Paste a link or some recipe text.');
      return addToInbox('extract', { input: input.slice(0, 100000), force: !!body.force });
    }
    if ((m = path.match(/^recipes\/([\w-]+)$/))) {
      if (method === 'GET') return recipe(m[1]);
      if (method === 'PATCH') return patch(m[1], body);
      if (method === 'DELETE') { await db('PATCH', `mise_recipes?id=eq.${q(m[1])}`, { deleted: true }); return { ok: true }; }
    }
    if ((m = path.match(/^recipes\/([\w-]+)\/restore$/))) { await db('PATCH', `mise_recipes?id=eq.${q(m[1])}`, { deleted: false }); return { ok: true }; }
    if ((m = path.match(/^recipes\/([\w-]+)\/redo$/))) {
      const r = await recipe(m[1]);
      if (r.source?.kind === 'variant') throw new Error('Your own versions can\'t be re-made from the source — change the original instead.');
      return addToInbox('redo', { id: m[1] });
    }
    if ((m = path.match(/^recipes\/([\w-]+)\/variant$/))) {
      const req = String(body.request || '').trim().slice(0, 500);
      if (req.length < 3) throw new Error('Say how to change it, e.g. “make it vegetarian”.');
      return addToInbox('variant', { id: m[1], request: req });
    }
    if (path === 'mand/send') return toMand((body.recipe_ids || []).filter(i => typeof i === 'string'), !!body.include_pantry);
    if (path === 'unpair') { await disconnect(); return { ok: true }; }
    throw new Error('That\'s only on the Mac.');
  }

  async function disconnect() { cfg = null; ['cfg', 'state', 'macSeen', 'outbox'].forEach(k => { try { localStorage.removeItem(LS + k); } catch {} }); await KV.clear(); }

  /* ---------- photos: fetched once per version, kept on the phone */
  const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
  const urls = new Map(), waiting = new Map();
  let active = 0; const queue = [];
  function pump() {
    while (active < 4 && queue.length) {
      const [id, v] = queue.shift(); active++;
      loadThumb(id, v).finally(() => { active--; pump(); });
    }
  }
  async function loadThumb(id, v) {
    const key = `/__mise/thumb/${id}/${v}`;
    let blob;
    try { const c = await caches.open('mise-thumbs'); const r = await c.match(key); if (r) blob = await r.blob(); } catch {}
    if (!blob) {
      try {
        const rows = await db('GET', `mise_thumbs?select=img&id=eq.${q(id)}`, undefined, null);
        if (rows[0]?.img) {
          const bin = atob(rows[0].img), u8 = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
          blob = new Blob([u8], { type: u8[0] === 0x89 ? 'image/png' : 'image/jpeg' });
          try { const c = await caches.open('mise-thumbs'); await c.put(key, new Response(blob)); } catch {}
        }
      } catch {}
    }
    const url = blob ? URL.createObjectURL(blob) : null;
    urls.set(id + '/' + v, url);
    document.querySelectorAll(`img[data-tid="${CSS.escape(id)}"]`).forEach(img => {
      if (img.dataset.tv !== String(v)) return;
      if (url) img.src = url; else img.dispatchEvent(new Event('error'));
    });
  }
  function thumbSrc(id, v) {
    const k = id + '/' + v;
    if (urls.has(k)) return urls.get(k) || BLANK;
    if (!waiting.has(k)) { waiting.set(k, 1); queue.push([id, v]); setTimeout(pump, 0); }
    return BLANK;
  }

  function join(code) {
    const c = parseCode(code);
    if (!c) return false;
    cfg = c; set('cfg', c);
    return true;
  }

  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(watchUpdates).catch(() => {});

  return { api, join, parseCode, disconnect, thumbSrc, macOn, loadState, photo, get paired() { return !!cfg; }, pollMs: () => (macOn() ? 1500 : 15000) };
})();
