/* The Hollow House: escape-room chapters. Find clues, open locks, get out before the lights die. */
(window.PLU_GAMES = window.PLU_GAMES || []).push({
  id: 'hollow', name: 'The Hollow House', icon: '🏚️', desc: 'Escape before the lights die. Scary.',
  start(box, api) {
    const root = document.createElement('div');
    root.style.cssText = 'position:absolute;inset:0;overflow-y:auto;color:#efe6f4;background:#050307;font-size:16px';
    box.appendChild(root);
    const AC = window.AudioContext || window.webkitAudioContext; let ac = null;
    function tone(f, d, type = 'sine', v = .05) { if (!api.opts.sound) return; try { ac = ac || new AC(); const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.value = v; o.connect(g).connect(ac.destination); o.start(); g.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + d); o.stop(ac.currentTime + d); } catch {} }
    function scream() { if (!api.opts.sound) return; try { ac = ac || new AC(); const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length); const s = ac.createBufferSource(), g = ac.createGain(); g.gain.value = .45; s.buffer = b; s.connect(g).connect(ac.destination); s.start(); tone(70, 1, 'sawtooth', .2); } catch {} }
    const LIMIT = 600;
    const fresh = () => ({ room: 'foyer', inv: [], flags: {}, t: 0, phase: 'title', msg: '' });
    let s = api.load() || fresh();
    if (s.phase === 'play') s.phase = 'resume';
    let tick = null, scareT = 0;

    const has = k => s.inv.includes(k), give = k => { if (!has(k)) s.inv.push(k); tone(880, .12, 'triangle'); };
    const ITEMS = { note: '📜 Torn note', match: '🔥 Match', key: '🗝️ Brass key', lantern: '🏮 Lantern', iron: '🔑 Iron key' };
    const ROOMS = {
      foyer: {
        name: 'The Foyer', bg: 'radial-gradient(circle at 50% 30%,#2b1d22,#060406 75%)',
        text: () => 'Dust hangs in the air. A grandfather clock stands frozen. A portrait of a woman watches the door. An old coat hangs by the stairs. The library door is shut.',
        things: [
          { id: 'clock', label: '🕰️ Grandfather clock', act: () => say('The hands are stopped at 3:15. Something scratched the glass: "the hour the house died."') },
          { id: 'coat', label: '🧥 Old coat', act: () => { if (!s.flags.coat) { s.flags.coat = 1; give('note'); give('match'); say('In the pockets: a single match, and a torn note in shaky handwriting: "She stopped the clock the night she died. Her secrets are locked in that hour."'); } else say('The pockets are empty now.'); } },
          { id: 'portrait', label: '🖼️ Portrait', act: () => { if (!s.flags.safeOpen) lockPrompt('Behind the portrait is a small safe with a 4-digit lock.', '0315', () => { s.flags.safeOpen = 1; give('key'); say('Click. Inside the safe: a brass key. Her eyes in the painting seem to have moved.'); maybeScare(.25); }); else say('The safe is empty. Her eyes are definitely looking at you now.'); } },
          { id: 'door', label: '🚪 Library door', act: () => { if (has('key') || s.flags.libOpen) { s.flags.libOpen = 1; go('library'); } else say('Locked. The keyhole is brass.'); } }
        ]
      },
      library: {
        name: 'The Library', bg: 'radial-gradient(circle at 50% 30%,#1d2219,#040503 75%)',
        text: () => `Shelves to the ceiling. A desk with a dead candle. A tall mirror${s.flags.candle ? ', with words now showing in the fog on the glass' : ''}. A rug lies crooked on the floor.`,
        things: [
          { id: 'candle', label: '🕯️ Candle', act: () => { if (s.flags.candle) return say('The candle burns low. The mirror still reads: READ ONLY THE RED.'); if (!has('match')) return say('You have nothing to light it with.'); s.flags.candle = 1; s.inv = s.inv.filter(x => x !== 'match'); say('You light the candle. Words appear in the fog on the mirror: READ ONLY THE RED.'); tone(200, .6, 'sine', .04); } },
          { id: 'shelf', label: '📚 Bookshelf', act: () => say(s.flags.candle ? 'Most spines are black. Four are red, left to right: "7 Lanterns", "2 Ashes", "9 Silences", "4 Teeth".' : 'Too dark to read the spines. You can only tell some are a different color.') },
          { id: 'desk', label: '🗄️ Desk', act: () => { if (!s.flags.lantern) { s.flags.lantern = 1; give('lantern'); say('A drawer holds an unlit lantern. You light it from the candle, or try to: it sputters, then holds.'); } else say('Empty drawers. Scratches on the inside, like nails.'); } },
          { id: 'rug', label: '🟫 Crooked rug', act: () => { if (!s.flags.hatch) lockPrompt('Under the rug: a hatch with a 4-digit lock.', '7294', () => { s.flags.hatch = 1; say('The hatch drops open. Cold air rises from below.'); maybeScare(.35); }); else go('basement'); } },
          { id: 'back', label: '⬅️ Back to the foyer', act: () => go('foyer') }
        ]
      },
      basement: {
        name: 'The Basement', bg: 'radial-gradient(circle at 50% 30%,#141620,#020203 70%)',
        enter: () => has('lantern') || (say('It is pitch black. You go back up. You need light.'), false),
        text: () => 'Your lantern shows stone walls, a chained door marked EXIT, and a shelf of old jars. Something in one jar is moving.',
        things: [
          { id: 'jar', label: '🫙 The moving jar', act: () => { if (s.flags.jar) return say('Just broken glass now.'); s.flags.jar = 1; scareNow(); give('iron'); say('You reach in. Something grabs your wrist. You pull free, holding an iron key.'); } },
          { id: 'exit', label: '⛓️ Chained exit', act: () => { if (has('iron')) win(); else say('A heavy iron padlock holds the chain.'); } },
          { id: 'up', label: '⬆️ Climb back up', act: () => go('library') }
        ]
      }
    };
    function go(r) { const R = ROOMS[r]; if (R.enter && !R.enter()) return render(); s.room = r; s.msg = ''; tone(120, .2, 'triangle', .05); save(); render(); }
    function say(m) { s.msg = m; save(); render(); }
    function save() { api.save(s.phase === 'play' || s.phase === 'resume' ? { ...s, phase: 'play' } : null); }
    function lockPrompt(text, code, ok) {
      s.msg = text; render();
      const f = root.querySelector('#msg');
      f.insertAdjacentHTML('beforeend', `<div style="display:flex;gap:8px;margin-top:10px"><input id="code" inputmode="numeric" maxlength="4" placeholder="____" style="width:110px;font-size:22px;letter-spacing:6px;text-align:center"><button class="pri" id="try">Try</button></div>`);
      const inp = root.querySelector('#code'); inp.focus();
      root.querySelector('#try').onclick = () => { if (inp.value === code) ok(); else { tone(90, .25, 'square', .06); s.msg = text + ' Wrong code.'; render(); lockPrompt(text + ' Wrong code.', code, ok); } };
    }
    function maybeScare(p) { if (Math.random() < p) setTimeout(scareNow, 700); }
    function scareNow() { if (!api.opts.scares) { tone(60, .6, 'sawtooth', .08); return; } scareT = 1; scream(); if (navigator.vibrate) navigator.vibrate([150, 40, 250]); render(); setTimeout(() => { scareT = 0; render(); }, 900); }
    function win() { s.phase = 'won'; clearInterval(tick); const sc = Math.max(1, LIMIT - Math.floor(s.t)); s.best = api.score(sc); s.final = sc; api.save(null); tone(523, .3); setTimeout(() => tone(784, .5), 300); render(); }
    function startTimer() { clearInterval(tick); tick = setInterval(() => { if (s.phase !== 'play') return; s.t++; if (s.t % 15 === 0) save(); if (s.t >= LIMIT) { s.phase = 'dark'; clearInterval(tick); api.save(null); scareNow(); } else updateLight(); }, 1000); }
    function updateLight() { const el = root.querySelector('#light'); if (el) { const left = LIMIT - s.t; el.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; el.style.color = left < 90 ? '#ff5c7a' : '#ffcf7a'; } const ov = root.querySelector('#dim'); if (ov) ov.style.opacity = Math.min(.75, s.t / LIMIT * .8 + (Math.random() < .05 ? .3 : 0)); }

    function render() {
      if (scareT) { root.innerHTML = `<div style="position:absolute;inset:0;background:#000;display:flex;align-items:center;justify-content:center;font-size:42vmin;animation:hs .12s infinite">💀</div><style>@keyframes hs{0%{transform:translate(4px,-3px) scale(1.05)}50%{transform:translate(-5px,4px) scale(1.12)}100%{transform:translate(3px,2px)}}</style>`; return; }
      if (s.phase === 'title' || s.phase === 'resume') {
        root.innerHTML = `<div style="padding:24px;text-align:center;margin-top:8vh"><div style="font-size:64px">🏚️</div><h2>THE HOLLOW HOUSE</h2><p style="color:#bfaecb">Chapter 1: The Woman in the Portrait</p>
        <p style="color:#9d8cab;font-size:14px">Search rooms, collect items, crack the locks.<br>The lights last 10 minutes. Then the dark comes.</p>
        ${s.phase === 'resume' ? `<p>Saved: ${ROOMS[s.room].name}, ${Math.floor((LIMIT - s.t) / 60)} min of light left.</p>` : ''}
        <button class="pri" id="go" style="padding:14px 28px">${s.phase === 'resume' ? 'Keep going' : 'Enter the house'}</button>
        <p style="color:#7d6d8b;font-size:12px;margin-top:16px">${api.opts.scares ? 'Jump scares ON (turn off in Me)' : 'Jump scares off'} · Chapter 2 coming soon</p></div>`;
        root.querySelector('#go').onclick = () => { if (s.phase === 'title') s = { ...fresh(), phase: 'play' }; else s.phase = 'play'; startTimer(); render(); };
        return;
      }
      if (s.phase === 'won' || s.phase === 'dark') {
        const w = s.phase === 'won';
        root.innerHTML = `<div style="padding:24px;text-align:center;margin-top:10vh"><div style="font-size:64px">${w ? '🌅' : '🌑'}</div><h2>${w ? 'You got out' : 'The lights died'}</h2>
        <p>${w ? `Escaped with ${Math.floor(s.final / 60)}:${String(s.final % 60).padStart(2, '0')} of light left. Best: ${s.best}` : 'Something found you in the dark.'}</p>
        <button class="pri" id="again" style="padding:14px 28px">${w ? 'Play again' : 'Try again'}</button></div>`;
        root.querySelector('#again').onclick = () => { s = { ...fresh(), phase: 'play' }; startTimer(); render(); };
        return;
      }
      const R = ROOMS[s.room];
      root.innerHTML = `<div style="position:relative;min-height:100%;background:${R.bg};padding:16px">
        <div id="dim" style="position:absolute;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity .4s"></div>
        <div style="position:relative;display:flex;justify-content:space-between;align-items:center"><h2 style="margin:4px 0">${R.name}</h2><span>🕯️ <b id="light"></b></span></div>
        <p style="position:relative;color:#d8cbe2">${R.text()}</p>
        <div style="position:relative;display:grid;grid-template-columns:1fr 1fr;gap:8px">${R.things.map(t => `<button data-t="${t.id}" style="text-align:left;padding:14px;background:rgba(40,28,48,.85)">${t.label}</button>`).join('')}</div>
        <div id="msg" class="card" style="position:relative;min-height:60px;background:rgba(20,14,26,.9)">${s.msg || '<span style="color:#8d7c9b">Tap something to look closer.</span>'}</div>
        <div style="position:relative;color:#bfaecb;font-size:14px">Inventory: ${s.inv.length ? s.inv.map(k => ITEMS[k]).join(' · ') : 'nothing'}</div></div>`;
      root.querySelectorAll('[data-t]').forEach(b => b.onclick = () => R.things.find(t => t.id === b.dataset.t).act());
      updateLight();
    }
    if (s.phase === 'play') startTimer();
    render();
    return {
      pause() { clearInterval(tick); save(); },
      destroy() { clearInterval(tick); try { ac && ac.close(); } catch {} }
    };
  }
});
