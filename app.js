/* Plu: planner, study coach and game library. Works offline; syncs through a private GitHub repo. */
(() => {
'use strict';
const REPO = 'F3irry/plu-data', FILE = 'data.json';
const COLS = ['tasks', 'goals', 'vault', 'done', 'breaks', 'quiz'];
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ls = {
  get(k, d) { try { const v = localStorage.getItem('plu.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('plu.' + k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem('plu.' + k); } catch {} }
};
const now = () => Date.now();
const pad = n => String(n).padStart(2, '0');
const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const uid = p => p + '-' + now().toString(36) + Math.random().toString(36).slice(2, 6);

/* ---------- data ---------- */
let data = ls.get('data', null) || { v: 1 };
for (const c of COLS) data[c] = data[c] || {};
data.scores = data.scores || {};
const save = () => { ls.set('data', data); scheduleSync(); };
const isDone = id => !!(data.done[id] && data.done[id].on);
const setDone = (id, on) => { data.done[id] = { on, u: now() }; save(); };
const touch = (col, id, obj) => { data[col][id] = { ...(data[col][id] || {}), ...obj, u: now() }; save(); };

function merge(a, b) {
  const out = { v: 1, scores: {} };
  for (const c of COLS) {
    out[c] = { ...(a[c] || {}) };
    for (const [id, x] of Object.entries(b[c] || {})) {
      const mine = out[c][id];
      if (!mine || (x.u || 0) > (mine.u || 0)) out[c][id] = x;
    }
  }
  const ids = new Set([...Object.keys(a.scores || {}), ...Object.keys(b.scores || {})]);
  for (const g of ids) {
    const x = (a.scores || {})[g] || {}, y = (b.scores || {})[g] || {};
    out.scores[g] = { best: Math.max(x.best || 0, y.best || 0), plays: Math.max(x.plays || 0, y.plays || 0), u: Math.max(x.u || 0, y.u || 0) };
  }
  return out;
}

/* ---------- sync (GitHub contents API, private repo) ---------- */
let syncTimer = null, syncing = false, sha = ls.get('sha', null);
const dot = $('#syncDot');
const setDot = (cls, title) => { dot.className = 'dot ' + cls; dot.title = title; };
function scheduleSync() { clearTimeout(syncTimer); syncTimer = setTimeout(sync, 2500); }
const b64e = s => btoa(unescape(encodeURIComponent(s)));
const b64d = s => decodeURIComponent(escape(atob(s.replace(/\n/g, ''))));
async function gh(method, body) {
  const tok = ls.get('token', '');
  return fetch(`https://api.github.com/repos/${REPO}/contents/${FILE}`, {
    method, cache: 'no-store',
    headers: { Authorization: 'Bearer ' + tok, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
    body: body ? JSON.stringify(body) : undefined
  });
}
async function sync(tries = 0) {
  if (!ls.get('token', '')) { setDot('', 'Sync not set up'); return; }
  if (!navigator.onLine) { setDot('', 'Offline: saved on this device'); return; }
  if (syncing) { scheduleSync(); return; }
  syncing = true; setDot('busy', 'Syncing…');
  try {
    const r = await gh('GET');
    let remote = { v: 1 };
    if (r.status === 200) { const j = await r.json(); sha = j.sha; remote = JSON.parse(b64d(j.content)); }
    else if (r.status !== 404) throw new Error('GitHub said ' + r.status);
    const merged = merge(data, remote);
    const changedRemote = JSON.stringify(merged) !== JSON.stringify(merge(remote, remote));
    data = merged; ls.set('data', data);
    if (changedRemote) {
      const p = await gh('PUT', { message: 'Plu sync ' + new Date().toISOString(), content: b64e(JSON.stringify(data)), sha: sha || undefined });
      if (p.status === 409 || p.status === 422) { syncing = false; if (tries < 2) return sync(tries + 1); throw new Error('conflict'); }
      if (!p.ok) throw new Error('GitHub said ' + p.status);
      sha = (await p.json()).content.sha;
    }
    ls.set('sha', sha); ls.set('lastSync', now());
    setDot('ok', 'Synced ' + new Date().toLocaleTimeString());
    render();
  } catch (e) { setDot('err', 'Sync problem: ' + e.message); }
  syncing = false;
}
window.addEventListener('online', () => sync());
document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
setInterval(() => sync(), 120000);

/* ---------- Plu ---------- */
const PLU_SVG = mood => `<svg viewBox="0 0 100 100"><defs><radialGradient id="pg" cx=".4" cy=".35"><stop offset="0" stop-color="#b57ad8"/><stop offset="1" stop-color="#6d3592"/></radialGradient></defs>
<path d="M18 52 Q2 38 6 22 Q16 34 26 34Z" fill="#4b2364"/><path d="M82 52 Q98 38 94 22 Q84 34 74 34Z" fill="#4b2364"/>
<ellipse cx="50" cy="60" rx="30" ry="28" fill="url(#pg)"/><path d="M28 42 L30 18 L44 36Z M72 42 L70 18 L56 36Z" fill="#7d43a3"/>
<path d="M58 30 q8 -9 14 -2 q-6 7 -14 2z M58 30 q-2 -11 -10 -9 q1 9 10 9z" fill="#ff7eb6"/><circle cx="58" cy="30" r="2.5" fill="#ffb3d3"/>
${mood === 'sleep' ? '<path d="M36 58 q5 4 10 0 M54 58 q5 4 10 0" stroke="#1a0f22" stroke-width="2.5" fill="none" stroke-linecap="round"/>'
  : `<ellipse cx="41" cy="57" rx="5" ry="${mood === 'happy' ? 3 : 6}" fill="#1a0f22"/><ellipse cx="59" cy="57" rx="5" ry="${mood === 'happy' ? 3 : 6}" fill="#1a0f22"/><circle cx="43" cy="55" r="1.6" fill="#fff"/><circle cx="61" cy="55" r="1.6" fill="#fff"/>`}
${mood === 'stern' ? '<path d="M35 49 L46 52 M65 49 L54 52" stroke="#1a0f22" stroke-width="2.5" stroke-linecap="round"/>' : ''}
<path d="M46 67 q4 ${mood === 'stern' ? -2 : 3} 8 0" stroke="#1a0f22" stroke-width="2" fill="none" stroke-linecap="round"/>
<path d="M47 66 l1.5 3 l1.5 -3z M51 66 l1.5 3 l1.5 -3z" fill="#fff"/></svg>`;
function say(msg, mood = 'calm') { $('#plu').innerHTML = PLU_SVG(mood); $('#bubble').textContent = msg; }

/* ---------- tasks helpers ---------- */
const taskTime = t => { if (!t.date) return null; const [y, m, d] = t.date.split('-').map(Number); const [hh, mm] = (t.time || '23:59').split(':').map(Number); return new Date(y, m - 1, d, hh, mm).getTime(); };
const liveTasks = () => Object.entries(data.tasks).filter(([, t]) => !t.del).map(([id, t]) => ({ id, ...t }));
function currentStudyBlock() {
  const n = now();
  return liveTasks().find(t => /^Study:/i.test(t.t || '') && !isDone(t.id) && taskTime(t) && n >= taskTime(t) && n < taskTime(t) + 100 * 60000);
}
function nextStudy() {
  const n = now();
  return liveTasks().filter(t => /^Study:/i.test(t.t || '') && !isDone(t.id) && taskTime(t) && taskTime(t) + 100 * 60000 > n).sort((a, b) => taskTime(a) - taskTime(b))[0];
}
function pluGreeting() {
  const h = new Date().getHours(), today = liveTasks().filter(t => t.date === dayKey());
  const left = today.filter(t => !isDone(t.id)).length, blk = currentStudyBlock();
  if (blk) return say(`Study time: "${blk.t.replace(/^Study:\s*/i, '')}". Phone face down. Games are locked until you're done.`, 'stern');
  if (h >= 0 && h < 5) return say("It's late, Sarah. Sleep is part of the plan too.", 'sleep');
  if (!today.length) return say('Nothing scheduled today. Pick one small win.', 'calm');
  if (!left) return say(`All ${today.length} done today. I'm proud of you.`, 'happy');
  return say(`${left} of ${today.length} left today. One at a time.`, 'calm');
}

/* ---------- views ---------- */
let viewName = ls.get('view', 'today');
const views = {};
function render() {
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.v === viewName));
  $('#view').innerHTML = views[viewName]();
  bindView();
  pluGreeting();
  renderBreakBar();
}
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => { viewName = b.dataset.v; ls.set('view', viewName); render(); });

function taskHTML(t) {
  return `<div class="task ${isDone(t.id) ? 'done' : ''}" data-id="${esc(t.id)}"><button class="chk" data-act="tog" aria-label="${isDone(t.id) ? 'Done' : 'Not done'}, ${esc(t.t)}"></button>
  <div style="flex:1" data-act="open"><div class="tt">${esc(t.t)}</div><div class="meta">${t.time ? esc(t.time) : ''}${t.date && t.date !== dayKey() ? ' · ' + esc(t.date) : ''}</div>${t.d ? `<div class="det">${esc(t.d)}</div>` : ''}</div></div>`;
}
views.today = () => {
  const tk = dayKey(), all = liveTasks();
  const today = all.filter(t => t.date === tk).sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
  const past = all.filter(t => t.date && t.date < tk && !isDone(t.id) && t.date >= dayKey(new Date(now() - 7 * 864e5)));
  const end = dayKey(new Date(now() + 7 * 864e5));
  const soon = all.filter(t => t.date > tk && t.date <= end).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
  return `<h2>${new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</h2>
  ${today.map(taskHTML).join('') || '<div class="card meta">Nothing today.</div>'}
  ${past.length ? `<h3>Missed this week</h3>${past.map(taskHTML).join('')}` : ''}
  <h3>Next 7 days</h3>${soon.map(taskHTML).join('') || '<div class="meta">Clear.</div>'}
  <h3>Add a task</h3><form class="card" data-f="add"><input name="t" placeholder="What?" required><div class="row" style="margin-top:8px"><input name="date" type="date" value="${tk}"><input name="time" type="time"></div><button class="pri" style="margin-top:8px;width:100%">Add</button></form>`;
};
views.goals = () => Object.entries(data.goals).filter(([, g]) => !g.del).sort((a, b) => (a[1].o || 9) - (b[1].o || 9)).map(([id, g]) => {
  const steps = g.steps || [], n = steps.filter(s => isDone(s.id)).length;
  return `<div class="card"><div class="tt">${esc(g.t)}</div>${g.why ? `<div class="meta">${esc(g.why)}</div>` : ''}
  <div class="prog" style="margin:10px 0"><i style="width:${steps.length ? (100 * n / steps.length) : 0}%"></i></div>
  <div class="steps">${steps.map(s => `<label><input type="checkbox" style="width:auto" data-step="${esc(s.id)}" ${isDone(s.id) ? 'checked' : ''}><span><b>${esc(s.t)}</b><br><span class="meta">${esc(s.d || '')}</span></span></label>`).join('')}</div></div>`;
}).join('') || '<div class="card meta">No goals yet.</div>';

/* ---------- study (offline quiz from the question bank) ---------- */
let quiz = null;
const TYPES = ['Assumption', 'Strengthen', 'Weaken', 'Flaw', 'Reading'];
function typeStats() {
  const s = {}; for (const t of TYPES) s[t] = { r: 0, n: 0 };
  for (const q of Object.values(data.quiz)) if (s[q.type]) { s[q.type].n++; if (q.right) s[q.type].r++; }
  return s;
}
views.study = () => {
  if (quiz) return quizHTML();
  const st = typeStats(), nx = nextStudy();
  return `<h2>Study</h2>${nx ? `<div class="card"><div class="meta">Next session</div><div class="tt">${esc(nx.t)}</div><div class="meta">${esc(nx.date)} ${esc(nx.time || '')}</div></div>` : ''}
  <div class="card"><div class="tt">Quiz me</div><div class="meta">Original LSAT-style questions, timed at 1:20 each. Practice only, not official.</div>
  <div class="grid" style="margin-top:10px">${['Weakest first', ...TYPES].map(t => `<button data-quiz="${t}">${t === 'Strengthen' ? 'Strengthen' : t}</button>`).join('')}</div></div>
  <h3>Your record (since you started)</h3><div class="card">${TYPES.map(t => `<div class="row" style="justify-content:space-between;padding:4px 0"><span>${t}</span><span class="meta">${st[t].n ? `${st[t].r}/${st[t].n} (${Math.round(100 * st[t].r / st[t].n)}%)` : '—'}</span></div>`).join('')}
  <div class="meta" style="margin-top:8px">Starting point (PrepTest 140): Assumption 1/8, Strengthen/Weaken 1/8, science passage 0/8.</div></div>`;
};
function startQuiz(kind) {
  const bank = window.PLU_Q || [];
  let pool;
  if (kind === 'Weakest first') {
    const st = typeStats();
    const order = TYPES.slice().sort((a, b) => ((st[a].n ? st[a].r / st[a].n : 0.1) - (st[b].n ? st[b].r / st[b].n : 0.1)));
    pool = bank.filter(q => q.type === order[0] || q.type === order[1]);
  } else pool = bank.filter(q => q.type === kind);
  const seen = new Set(Object.values(data.quiz).map(q => q.qid));
  pool = pool.slice().sort((a, b) => (seen.has(a.id) - seen.has(b.id)) || (Math.random() - .5)).slice(0, 6);
  quiz = { items: pool, i: 0, right: 0, picked: null, t0: now() };
}
function quizHTML() {
  const q = quiz.items[quiz.i];
  if (!q) {
    const r = quiz.right, n = quiz.items.length; quiz = null;
    setTimeout(() => say(r >= n * .7 ? `${r}/${n}. That's real progress.` : `${r}/${n}. Read the explanations, that's where the points are.`, r >= n * .7 ? 'happy' : 'calm'), 0);
    return `<h2>Done</h2><div class="card big" style="text-align:center">${r}/${n}</div><button class="pri" data-act="qback" style="width:100%">Back to Study</button>`;
  }
  const done = quiz.picked != null;
  return `<div class="row" style="justify-content:space-between;margin-top:10px"><span class="pill">${esc(q.type)} · ${quiz.i + 1}/${quiz.items.length}</span><span class="pill" id="qclock">1:20</span></div>
  ${q.passage ? `<div class="card" style="white-space:pre-wrap;font-size:15px">${esc(q.passage)}</div>` : ''}
  <div class="card"><div style="white-space:pre-wrap">${esc(q.stim || '')}</div><p><b>${esc(q.q)}</b></p>
  ${q.ch.map((c, i) => `<button class="choice ${done ? (i === q.a ? 'right' : i === quiz.picked ? 'wrong' : '') : ''}" data-pick="${i}" ${done ? 'disabled' : ''}>${'ABCDE'[i]}. ${esc(c)}</button>`).join('')}
  ${done ? `<p class="meta" style="color:#e8dcef">${esc(q.why)}</p><button class="pri" data-act="qnext" style="width:100%">Next</button>` : ''}</div>`;
}
let qclock = null;
function tickQuiz() {
  clearInterval(qclock);
  if (!quiz || quiz.picked != null) return;
  const start = now();
  qclock = setInterval(() => {
    const el = $('#qclock'); if (!el || !quiz) return clearInterval(qclock);
    const left = 80 - Math.floor((now() - start) / 1000);
    el.textContent = left >= 0 ? `${Math.floor(left / 60)}:${pad(left % 60)}` : `+${-left}s, guess and move on`;
    el.style.color = left < 0 ? 'var(--bad)' : '';
  }, 500);
}

/* ---------- games and breaks ---------- */
const GAMES = () => window.PLU_GAMES || [];
const breakState = () => ls.get('break', null);
function breakLeft() { const b = breakState(); return b ? b.start + b.len * 60000 - now() : 0; }
views.games = () => {
  const blk = currentStudyBlock(), b = breakState(), left = breakLeft();
  const mins = (data.breaks[dayKey()] || {}).min || 0;
  return `<h2>Games</h2>
  ${blk && !(b && left > 0) ? `<div class="card"><b>Locked: study block now.</b><div class="meta">"${esc(blk.t)}" until ${new Date(taskTime(blk) + 100 * 60000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.</div><button data-brk="5" style="margin-top:8px">I need a 5-minute break</button></div>`
    : b && left > 0 ? `<div class="card"><b>On a break.</b> <span class="meta">${Math.ceil(left / 60000)} min left. Pick a game.</span></div>`
    : `<div class="card"><b>Start a break first</b><div class="meta">Plu saves your game when time's up.</div><div class="row" style="margin-top:8px"><button data-brk="5">5 min</button><button data-brk="10">10 min</button><button data-brk="15">15 min</button></div></div>`}
  <div class="grid">${GAMES().map(g => `<button class="game ${blk && !(b && left > 0) ? 'locked' : ''}" data-game="${g.id}"><span class="ic">${g.icon}</span><b>${esc(g.name)}</b><small>${esc(g.desc)}</small><small>Best: ${(data.scores[g.id] || {}).best || 0}${ls.get('save.' + g.id, null) ? ' · saved run' : ''}</small></button>`).join('')}</div>
  <p class="meta">Game time today: ${mins} min.</p>`;
};
function startBreak(min) {
  ls.set('break', { start: now(), len: min, ext: 0 });
  say(`${min}-minute break. Enjoy it, then back to work.`, 'happy');
  render();
}
function logBreak() {
  const b = breakState(); if (!b) return;
  const min = Math.round(Math.min(now() - b.start, (b.len + 1) * 60000) / 60000);
  const k = dayKey(), cur = data.breaks[k] || { min: 0 };
  data.breaks[k] = { min: cur.min + min, u: now() }; save();
}
function renderBreakBar() {
  const bar = $('#breakbar'), left = breakLeft();
  if (!breakState() || left <= 0 || !$('#stage').hidden) { bar.hidden = true; return; }
  bar.hidden = false;
  bar.innerHTML = `<span>Break: ${Math.floor(left / 60000)}:${pad(Math.floor(left / 1000) % 60)} left</span><button data-act="endbrk" style="padding:6px 10px">End break</button>`;
  bar.querySelector('button').onclick = () => { logBreak(); ls.del('break'); render(); };
}
let active = null;
function openGame(id) {
  const g = GAMES().find(x => x.id === id); if (!g) return;
  if (breakLeft() <= 0) { overlay(`<div class="card"><b>Start a break first</b><p class="meta">How long?</p><div class="row" style="justify-content:center"><button data-ov="5">5 min</button><button data-ov="10">10 min</button><button data-ov="15">15 min</button></div><button class="ghost" data-ov="x" style="margin-top:8px">Cancel</button></div>`, v => { if (v !== 'x') { startBreak(+v); openGame(id); } }); return; }
  $('#stage').hidden = false; $('#stageTitle').textContent = g.name; $('#breakbar').hidden = true;
  const box = $('#gamebox'); box.innerHTML = '';
  const api = {
    load: () => ls.get('save.' + id, null),
    save: s => s == null ? ls.del('save.' + id) : ls.set('save.' + id, s),
    score: n => { const s = data.scores[id] || { best: 0, plays: 0 }; s.plays = (s.plays || 0) + 1; if (n > (s.best || 0)) s.best = n; s.u = now(); data.scores[id] = s; save(); return s.best; },
    best: () => (data.scores[id] || {}).best || 0,
    opts: { sound: ls.get('sound', true), scares: ls.get('scares', true) },
    questions: () => window.PLU_Q || [],
    record: (q, right) => touch('quiz', uid('q'), { qid: q.id, type: q.type, right, at: now(), src: id })
  };
  active = { g, inst: g.start(box, api) };
}
function closeGame(msg) {
  if (active) { try { active.inst.pause && active.inst.pause(); active.inst.destroy && active.inst.destroy(); } catch (e) { console.error(e); } active = null; }
  $('#stage').hidden = true; $('#gamebox').innerHTML = '';
  render(); if (msg) say(msg, 'calm');
}
$('#exitGame').onclick = () => closeGame('Saved. Your run is waiting for next break.');
setInterval(() => {
  const b = breakState(); if (!b) return;
  const left = breakLeft();
  $('#stageTimer').textContent = left > 0 ? `${Math.floor(left / 60000)}:${pad(Math.floor(left / 1000) % 60)}` : '';
  if (left <= 60000 && left > 59000) say('One minute left on your break.', 'calm');
  if (left <= 0) {
    logBreak(); ls.del('break');
    const wasPlaying = !!active; closeGame();
    const nx = nextStudy();
    overlay(`<div class="card">${PLU_SVG('stern').replace('<svg', '<svg width="90" height="90"')}<h2>Break's over</h2><p>${wasPlaying ? 'I saved your game exactly where you were. ' : ''}Back to it, Sarah.</p>${nx ? `<p class="meta">Next: ${esc(nx.t)}<br>${esc(nx.date)} ${esc(nx.time || '')}</p>` : ''}<button class="pri" data-ov="ok" style="width:100%">Back to work</button>${b.ext ? '' : '<button class="ghost" data-ov="ext" style="margin-top:6px">5 more minutes (once)</button>'}</div>`,
      v => { if (v === 'ext') { ls.set('break', { start: now(), len: 5, ext: 1 }); say('Five more. That is the last one.', 'stern'); render(); } else { viewName = nx ? 'today' : viewName; render(); } });
  } else if (viewName === 'games' || !$('#breakbar').hidden) renderBreakBar();
}, 1000);

/* ---------- settings ---------- */
views.settings = () => {
  const tok = ls.get('token', ''), last = ls.get('lastSync', 0);
  return `<h2>Me</h2>
  <div class="card"><div class="tt">Sync between phone and laptop</div>
  <div class="meta">${tok ? `Connected to your private repo. Last sync: ${last ? new Date(last).toLocaleString() : 'never'}.` : 'Not connected yet. Everything is saved on this device until you connect.'}</div>
  <details style="margin-top:8px"><summary>How to connect (2 minutes, once per device)</summary><ol class="meta" style="padding-left:18px">
  <li>On GitHub: Settings → Developer settings → Personal access tokens → <b>Fine-grained tokens</b> → Generate new token.</li>
  <li>Name it "Plu", pick an expiration, and under Repository access choose <b>Only select repositories → plu-data</b>.</li>
  <li>Permissions → Repository permissions → <b>Contents: Read and write</b>. Generate, copy it.</li>
  <li>Paste it below on each device. It stays on this device only. Never paste it in a chat.</li></ol></details>
  <form data-f="tok" class="row" style="margin-top:8px"><input name="tok" type="password" autocomplete="off" placeholder="${tok ? 'Token saved. Paste a new one to replace' : 'Paste token'}"><button class="pri">Save</button></form>
  <div class="row" style="margin-top:8px"><button data-act="syncnow">Sync now</button>${tok ? '<button class="ghost" data-act="untok">Disconnect</button>' : ''}</div></div>
  <div class="card"><div class="tt">Games</div>
  <label class="row" style="margin-top:8px"><input type="checkbox" style="width:auto" data-opt="sound" ${ls.get('sound', true) ? 'checked' : ''}> Sound</label>
  <label class="row" style="margin-top:8px"><input type="checkbox" style="width:auto" data-opt="scares" ${ls.get('scares', true) ? 'checked' : ''}> Jump scares (Night Shift, Hollow House)</label></div>
  <div class="card meta">Plu works offline. On iPhone: open in Safari → Share → Add to Home Screen.</div>`;
};

/* ---------- events ---------- */
function bindView() {
  const v = $('#view');
  v.querySelectorAll('.task').forEach(el => {
    el.querySelector('[data-act=tog]').onclick = () => { setDone(el.dataset.id, !isDone(el.dataset.id)); render(); };
    el.querySelector('[data-act=open]').onclick = () => el.classList.toggle('open');
  });
  v.querySelectorAll('[data-step]').forEach(cb => cb.onchange = () => { setDone(cb.dataset.step, cb.checked); render(); });
  const add = v.querySelector('[data-f=add]');
  if (add) add.onsubmit = e => { e.preventDefault(); const f = new FormData(add); touch('tasks', uid('t'), { t: f.get('t'), date: f.get('date'), time: f.get('time') || '' }); render(); };
  v.querySelectorAll('[data-quiz]').forEach(b => b.onclick = () => { startQuiz(b.dataset.quiz); render(); tickQuiz(); });
  v.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => {
    const q = quiz.items[quiz.i]; quiz.picked = +b.dataset.pick; const right = quiz.picked === q.a; if (right) quiz.right++;
    touch('quiz', uid('q'), { qid: q.id, type: q.type, right, at: now() }); clearInterval(qclock); render();
  });
  const qn = v.querySelector('[data-act=qnext]'); if (qn) qn.onclick = () => { quiz.i++; quiz.picked = null; render(); tickQuiz(); };
  const qb = v.querySelector('[data-act=qback]'); if (qb) qb.onclick = () => render();
  v.querySelectorAll('[data-brk]').forEach(b => b.onclick = () => startBreak(+b.dataset.brk));
  v.querySelectorAll('[data-game]').forEach(b => b.onclick = () => {
    if (currentStudyBlock() && breakLeft() <= 0) { say('Study block first. You can take 5 if you really need it.', 'stern'); return; }
    openGame(b.dataset.game);
  });
  const tf = v.querySelector('[data-f=tok]');
  if (tf) tf.onsubmit = e => { e.preventDefault(); const t = new FormData(tf).get('tok').trim(); if (t) { ls.set('token', t); ls.del('sha'); sync(); render(); } };
  const sn = v.querySelector('[data-act=syncnow]'); if (sn) sn.onclick = () => sync();
  const ut = v.querySelector('[data-act=untok]'); if (ut) ut.onclick = () => { ls.del('token'); render(); };
  v.querySelectorAll('[data-opt]').forEach(cb => cb.onchange = () => ls.set(cb.dataset.opt, cb.checked));
}
function overlay(html, cb) {
  const o = $('#overlay'); o.innerHTML = html; o.hidden = false;
  o.querySelectorAll('[data-ov]').forEach(b => b.onclick = () => { o.hidden = true; o.innerHTML = ''; cb && cb(b.dataset.ov); });
}
dot.onclick = () => sync();

/* ---------- boot ---------- */
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
render(); sync();
})();
