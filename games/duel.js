/* Grimoire Duel: boss battles where your attacks are LSAT-style questions. */
(window.PLU_GAMES = window.PLU_GAMES || []).push({
  id: 'duel', name: 'Grimoire Duel', icon: '📖', desc: 'Defeat bosses with LSAT answers.',
  start(box, api) {
    const BOSSES = [
      { name: 'The Assumption Wraith', types: ['Assumption'], face: '👻', hp: 3, color: '#7fb3ff', taunt: 'You cannot see what is unsaid…' },
      { name: 'The Balance Banshee', types: ['Strengthen', 'Weaken'], face: '🧛‍♀️', hp: 4, color: '#ff7eb6', taunt: 'Tip the scale, if you can.' },
      { name: 'The Flaw Fiend', types: ['Flaw'], face: '👹', hp: 4, color: '#ff8a4c', taunt: 'My logic is perfect. Prove otherwise.' },
      { name: 'The Reading Revenant', types: ['Reading'], face: '💀', hp: 4, color: '#9be8ff', taunt: 'Read every word. Miss nothing.' }
    ];
    const root = document.createElement('div');
    root.style.cssText = 'position:absolute;inset:0;overflow-y:auto;padding:14px;background:radial-gradient(circle at 50% 0,#2a1838,#07050b 70%);color:#f3eaf7';
    box.appendChild(root);
    const AC = window.AudioContext || window.webkitAudioContext; let ac = null;
    function tone(f, d, type = 'sine', v = .06) { if (!api.opts.sound) return; try { ac = ac || new AC(); const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.value = v; o.connect(g).connect(ac.destination); o.start(); g.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + d); o.stop(ac.currentTime + d); } catch {} }
    const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const bank = api.questions();
    let st = api.load() || { b: 0, bhp: BOSSES[0].hp, hearts: 3, score: 0, used: [], combo: 0, phase: 'intro' };
    if (st.hearts <= 0 || st.bhp <= 0) st.phase = 'intro', st.hearts = Math.max(1, st.hearts), st.bhp = Math.max(1, st.bhp);
    let q = null, picked = null, timer = null, tLeft = 80;
    function pickQ() {
      const B = BOSSES[st.b];
      let pool = bank.filter(x => B.types.includes(x.type) && !st.used.includes(x.id));
      if (!pool.length) { st.used = st.used.filter(id => !bank.find(x => x.id === id && B.types.includes(x.type))); pool = bank.filter(x => B.types.includes(x.type)); }
      q = pool[Math.floor(Math.random() * pool.length)]; st.used.push(q.id); picked = null; tLeft = 80;
      clearInterval(timer); timer = setInterval(() => { tLeft--; const el = root.querySelector('#dt'); if (el) { el.textContent = tLeft > 0 ? tLeft + 's' : 'TIME'; el.style.color = tLeft <= 15 ? '#ff5c7a' : ''; } if (tLeft <= 0) answer(-1); }, 1000);
    }
    function hearts() { return '❤️'.repeat(st.hearts) + '🖤'.repeat(Math.max(0, 3 - st.hearts)); }
    function render(fx) {
      const B = BOSSES[st.b];
      if (st.phase === 'intro') {
        root.innerHTML = `<div style="text-align:center;margin-top:8vh"><div style="font-size:80px">${B.face}</div><h2 style="color:${B.color};margin:6px 0">${B.name}</h2><p style="color:#a898b4;font-style:italic">"${B.taunt}"</p>
        <p>Boss ${st.b + 1} of ${BOSSES.length} · ${hearts()} · Score ${st.score}</p><p style="color:#a898b4;font-size:14px">Right answer = you strike (combos hit harder).<br>Wrong answer or time out = it strikes you.</p><button class="pri" id="go" style="padding:14px 28px;margin-top:10px">Fight</button></div>`;
        root.querySelector('#go').onclick = () => { st.phase = 'fight'; pickQ(); render(); };
        return;
      }
      if (st.phase === 'win' || st.phase === 'lose') {
        const win = st.phase === 'win';
        root.innerHTML = `<div style="text-align:center;margin-top:10vh"><div style="font-size:72px">${win ? '🏆' : '🪦'}</div><h2>${win ? 'You cleared the Grimoire' : 'You fell'}</h2><p>Score ${st.score} · Best ${st.best}</p>
        <p style="color:#a898b4">${win ? 'Every boss down. That is real LSAT work.' : 'Read the explanations. Each one is a point on test day.'}</p><button class="pri" id="again" style="padding:14px 28px">New duel</button></div>`;
        root.querySelector('#again').onclick = () => { st = { b: 0, bhp: BOSSES[0].hp, hearts: 3, score: 0, used: [], combo: 0, phase: 'intro' }; api.save(null); render(); };
        return;
      }
      const done = picked != null;
      root.innerHTML = `<div style="display:flex;align-items:center;gap:12px"><div style="font-size:48px;${fx === 'hit' ? 'animation:dshake .4s' : ''}">${B.face}</div>
        <div style="flex:1"><b style="color:${B.color}">${B.name}</b><div style="height:10px;background:#2a1d36;border-radius:9px;margin-top:4px;overflow:hidden"><div style="height:100%;width:${100 * st.bhp / B.hp}%;background:${B.color};transition:width .4s"></div></div></div></div>
        <div style="display:flex;justify-content:space-between;margin:10px 0;font-size:15px"><span>${hearts()}</span><span>Combo ×${st.combo + 1}</span><span id="dt">${done ? '' : tLeft + 's'}</span><span>${st.score}</span></div>
        <div style="${fx === 'hurt' ? 'animation:dflash .5s;' : ''}border-radius:14px">
        ${q.passage ? `<div class="card" style="white-space:pre-wrap;font-size:14px;max-height:34vh;overflow:auto">${esc(q.passage)}</div>` : ''}
        <div class="card"><div style="white-space:pre-wrap;font-size:15px">${esc(q.stim || '')}</div><p><b>${esc(q.q)}</b></p>
        ${q.ch.map((c, i) => `<button class="choice ${done ? (i === q.a ? 'right' : i === picked ? 'wrong' : '') : ''}" data-i="${i}" ${done ? 'disabled' : ''}>${'ABCDE'[i]}. ${esc(c)}</button>`).join('')}
        ${done ? `<p style="color:#e0d2ea;font-size:14px">${picked === -1 ? '⏱ Time ran out. ' : ''}${esc(q.why)}</p><button class="pri" id="nx" style="width:100%">${st.bhp <= 0 ? 'Finish it' : st.hearts <= 0 ? 'Continue' : 'Next attack'}</button>` : ''}</div></div>
        <style>@keyframes dshake{0%,100%{transform:none}25%{transform:translateX(-8px) rotate(-6deg)}75%{transform:translateX(8px) rotate(6deg)}}@keyframes dflash{0%{box-shadow:0 0 0 999px rgba(255,0,40,.35) inset}100%{box-shadow:none}}</style>`;
      root.querySelectorAll('[data-i]').forEach(b => b.onclick = () => answer(+b.dataset.i));
      const nx = root.querySelector('#nx'); if (nx) nx.onclick = next;
    }
    function answer(i) {
      if (picked != null) return;
      clearInterval(timer); picked = i;
      const right = i === q.a;
      api.record && api.record(q, right);
      if (right) { const dmg = st.combo >= 2 ? 2 : 1; st.bhp -= dmg; st.combo++; st.score += 10 * dmg + Math.max(0, tLeft); tone(660, .15); tone(990, .2, 'triangle'); render('hit'); }
      else { st.hearts--; st.combo = 0; tone(110, .4, 'sawtooth', .08); if (navigator.vibrate) navigator.vibrate(80); render('hurt'); }
      api.save(st);
    }
    function next() {
      if (st.hearts <= 0) { st.phase = 'lose'; st.best = api.score(st.score); api.save(null); return render(); }
      if (st.bhp <= 0) {
        st.score += 100; st.b++;
        if (st.b >= BOSSES.length) { st.phase = 'win'; st.best = api.score(st.score); api.save(null); return render(); }
        st.bhp = BOSSES[st.b].hp; st.hearts = Math.min(3, st.hearts + 1); st.combo = 0; st.phase = 'intro'; api.save(st); return render();
      }
      pickQ(); render(); api.save(st);
    }
    if (st.phase === 'fight') pickQ();
    render();
    return {
      pause() { clearInterval(timer); if (st.phase === 'fight' || st.phase === 'intro') api.save(st); },
      destroy() { clearInterval(timer); try { ac && ac.close(); } catch {} }
    };
  }
});
