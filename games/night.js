/* Night Shift: survive midnight to 6 AM in a haunted library. Watch the cameras, use the doors and lights, don't run out of power. */
(window.PLU_GAMES = window.PLU_GAMES || []).push({
  id: 'night', name: 'Night Shift', icon: '🕯️', desc: 'Survive until 6 AM. Scary.',
  start(box, api) {
    const cv = document.createElement('canvas'); box.appendChild(cv);
    const ctx = cv.getContext('2d');
    let W, H, dpr;
    function size() { dpr = Math.min(devicePixelRatio || 1, 2); W = box.clientWidth; H = box.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    size(); const ro = new ResizeObserver(size); ro.observe(box);
    const AC = window.AudioContext || window.webkitAudioContext; let ac = null;
    function snd(f, d, type = 'sine', v = .05, pan = 0) { if (!api.opts.sound) return; try { ac = ac || new AC(); const o = ac.createOscillator(), g = ac.createGain(), p = ac.createStereoPanner ? ac.createStereoPanner() : null; o.type = type; o.frequency.value = f; g.gain.value = v; if (p) { p.pan.value = pan; o.connect(g).connect(p).connect(ac.destination); } else o.connect(g).connect(ac.destination); o.start(); g.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + d); o.stop(ac.currentTime + d); } catch {} }
    function noise(d, v = .3) { if (!api.opts.sound) return; try { ac = ac || new AC(); const b = ac.createBuffer(1, ac.sampleRate * d, ac.sampleRate), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length); const s = ac.createBufferSource(), g = ac.createGain(); g.gain.value = v; s.buffer = b; s.connect(g).connect(ac.destination); s.start(); } catch {} }
    const step = pan => { snd(70, .25, 'triangle', .12, pan); setTimeout(() => snd(60, .25, 'triangle', .1, pan), 380); };

    const ROOMS = { reading: 'Reading Room', stacksA: 'West Stacks', stacksB: 'East Stacks', westHall: 'West Hall', eastHall: 'East Hall', roof: 'Attic' };
    const CAMS = ['reading', 'stacksA', 'stacksB', 'westHall', 'eastHall', 'roof'];
    const NEXT = { reading: ['stacksA', 'stacksB'], stacksA: ['westHall', 'reading'], stacksB: ['eastHall', 'reading'], westHall: ['doorL', 'stacksA'], eastHall: ['doorR', 'stacksB'] };
    const HOUR = 45, BASE = [0, 3, 5, 7, 9, 11];
    const fresh = night => ({ night, t: 0, power: 100, doorL: false, doorR: false, lightL: false, lightR: false, cam: false, sel: 0, A: { pos: 'reading', cd: 6 }, M: { pos: 'off', cd: 8 }, dark: 0, phase: 'title' });
    let s = api.load() || fresh(1);
    if (s.phase === 'play') s.phase = 'resume';
    let raf = 0, last = 0, paused = false, scare = 0, flick = 0, btns = [];

    const hour = () => Math.min(6, Math.floor(s.t / HOUR));
    const aggr = () => BASE[Math.min(5, s.night)] + hour() * 1.5;
    function moveA(dt) {
      const A = s.A; A.cd -= dt; if (A.cd > 0) return; A.cd = 4.5 + Math.random() * 2;
      const watched = s.cam && CAMS[s.sel] === A.pos;
      if (Math.random() * 20 >= aggr() * (watched ? 0.35 : 1)) return;
      if (A.pos === 'doorL' || A.pos === 'doorR') {
        const closed = A.pos === 'doorL' ? s.doorL : s.doorR;
        if (closed) { snd(140, .3, 'square', .07, A.pos === 'doorL' ? -1 : 1); A.pos = A.pos === 'doorL' ? 'stacksA' : 'stacksB'; }
        else die();
        return;
      }
      const opts = NEXT[A.pos]; const prev = A.pos;
      A.pos = opts[Math.random() < 0.7 ? 0 : 1];
      step(A.pos.includes('L') || A.pos.includes('west') || A.pos === 'stacksA' ? -0.7 : 0.7);
      if (s.cam && (CAMS[s.sel] === prev || CAMS[s.sel] === A.pos)) flick = 0.6;
    }
    function moveM(dt) {
      if (s.night < 2 && hour() < 3) return;
      if (s.night >= 2 && hour() < 1) return;
      const M = s.M; if (M.pos === 'off') M.pos = 'roof';
      M.cd -= dt; if (M.cd > 0) return; M.cd = 3.5 + Math.random() * 2;
      if (Math.random() * 20 >= aggr() - 2) return;
      if (M.pos === 'roof') { M.pos = 'eastHall'; snd(900, .4, 'sine', .03, .8); }
      else if (M.pos === 'eastHall') { M.pos = 'doorR'; snd(1200, .5, 'sine', .03, 1); }
      else if (M.pos === 'doorR') { if (s.doorR) { M.pos = 'roof'; snd(300, .2, 'square', .05, 1); } else die(); }
    }
    function die() { if (s.phase !== 'play') return; s.phase = 'dead'; scare = api.opts.scares ? 1.4 : 0; if (api.opts.scares) { noise(1.2, .5); snd(80, 1.2, 'sawtooth', .2); snd(53, 1.2, 'square', .15); if (navigator.vibrate) navigator.vibrate([200, 50, 300]); } api.save({ ...fresh(s.night), phase: 'title' }); }
    function update(dt) {
      s.t += dt;
      if (hour() >= 6) { s.phase = 'win'; snd(523, .3); setTimeout(() => snd(659, .3), 250); setTimeout(() => snd(784, .6), 500); const best = api.score(s.night); s.best = best; api.save({ ...fresh(Math.min(5, s.night + 1)), phase: 'title' }); return; }
      if (s.power > 0) {
        const use = 0.1 + (s.doorL ? .28 : 0) + (s.doorR ? .28 : 0) + (s.lightL || s.lightR ? .15 : 0) + (s.cam ? .12 : 0);
        s.power = Math.max(0, s.power - use * dt * (1 + s.night * 0.08));
        if (s.power <= 0) { s.doorL = s.doorR = s.lightL = s.lightR = s.cam = false; snd(50, 1.5, 'sawtooth', .1); }
        moveA(dt); moveM(dt);
      } else { s.dark += dt; if (s.dark > 7 + Math.random() * 4) { s.A.pos = 'doorL'; die(); } }
      if (flick > 0) flick -= dt;
    }
    function tap(x, y) {
      if (ac && ac.state === 'suspended') ac.resume();
      if (s.phase === 'title' || s.phase === 'resume') { if (s.phase === 'title') s = { ...fresh(s.night), phase: 'play' }; else s.phase = 'play'; last = 0; return; }
      if (s.phase === 'dead' && scare <= 0) { s = { ...fresh(s.night), phase: 'play' }; return; }
      if (s.phase === 'win') { s = { ...fresh(Math.min(5, s.night + 1)), phase: 'title' }; return; }
      if (s.phase !== 'play') return;
      for (const b of btns) if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { b.fn(); snd(400, .05, 'square', .03); return; }
    }
    const act = {
      doorL: () => { if (s.power > 0) { s.doorL = !s.doorL; snd(90, .25, 'square', .08, -1); } },
      doorR: () => { if (s.power > 0) { s.doorR = !s.doorR; snd(90, .25, 'square', .08, 1); } },
      lightL: () => { if (s.power > 0) { s.lightL = !s.lightL; s.lightR = false; } },
      lightR: () => { if (s.power > 0) { s.lightR = !s.lightR; s.lightL = false; } },
      cam: () => { if (s.power > 0) { s.cam = !s.cam; s.lightL = s.lightR = false; noise(.15, .08); } }
    };
    const onPt = e => { e.preventDefault(); const r = cv.getBoundingClientRect(), p = e.changedTouches ? e.changedTouches[0] : e; tap(p.clientX - r.left, p.clientY - r.top); };
    const key = e => { const k = e.key.toLowerCase(); if (s.phase !== 'play') { if (k === ' ' || k === 'enter') tap(-1, -1); return; } if (k === 'a') act.doorL(); if (k === 'd') act.doorR(); if (k === 'q') act.lightL(); if (k === 'e') act.lightR(); if (k === ' ') { e.preventDefault(); act.cam(); } if (s.cam && k >= '1' && k <= '6') s.sel = +k - 1; };
    cv.addEventListener('touchend', onPt, { passive: false }); cv.addEventListener('click', onPt); window.addEventListener('keydown', key);

    function figure(x, y, h, eyes = '#ffdd55') {
      ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(x, y - h * 0.82, h * 0.13, h * 0.16, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - h * 0.22, y); ctx.quadraticCurveTo(x - h * 0.26, y - h * 0.6, x, y - h * 0.7); ctx.quadraticCurveTo(x + h * 0.26, y - h * 0.6, x + h * 0.22, y); ctx.fill();
      ctx.fillStyle = eyes; ctx.shadowColor = eyes; ctx.shadowBlur = 10; ctx.beginPath(); ctx.arc(x - h * 0.05, y - h * 0.84, h * 0.02, 0, 7); ctx.arc(x + h * 0.05, y - h * 0.84, h * 0.02, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
    }
    function moth(x, y, r) { ctx.fillStyle = '#d8d0b8'; ctx.beginPath(); ctx.ellipse(x - r * .6, y, r * .7, r * .45, -.4, 0, 7); ctx.ellipse(x + r * .6, y, r * .7, r * .45, .4, 0, 7); ctx.fill(); ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(x, y, r * .15, r * .5, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#ff3355'; ctx.beginPath(); ctx.arc(x - r * .08, y - r * .35, r * .05, 0, 7); ctx.arc(x + r * .08, y - r * .35, r * .05, 0, 7); ctx.fill(); }
    function button(label, x, y, w, h, on, fn) { btns.push({ x, y, w, h, fn }); ctx.fillStyle = on ? '#8e4fb8' : 'rgba(40,29,52,.92)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, 12) : ctx.rect(x, y, w, h); ctx.fill(); ctx.fillStyle = '#f3eaf7'; ctx.font = '700 13px system-ui'; ctx.textAlign = 'center'; ctx.fillText(label, x + w / 2, y + h / 2 + 5); }
    function drawOffice() {
      ctx.fillStyle = '#0a0710'; ctx.fillRect(0, 0, W, H);
      const lamp = s.power > 0 ? 0.55 + Math.random() * 0.05 : 0.04;
      const g = ctx.createRadialGradient(W / 2, H * 0.35, 10, W / 2, H * 0.35, W * 0.7); g.addColorStop(0, `rgba(255,190,110,${lamp * 0.5})`); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#1c1420'; ctx.fillRect(W * 0.25, H * 0.12, W * 0.5, H * 0.45);
      ctx.fillStyle = '#2a1e2e'; for (let i = 0; i < 4; i++) ctx.fillRect(W * 0.25, H * 0.12 + i * H * 0.11 + H * 0.09, W * 0.5, 5);
      ctx.fillStyle = '#3a2a22'; ctx.fillRect(W * 0.18, H * 0.6, W * 0.64, H * 0.08);
      for (const side of ['L', 'R']) {
        const x = side === 'L' ? 0 : W * 0.8, w = W * 0.2, open = !s['door' + side], lit = s['light' + side];
        ctx.fillStyle = lit ? '#3a3020' : '#050307'; ctx.fillRect(x + w * 0.15, H * 0.15, w * 0.7, H * 0.55);
        if (lit && open) { if (s.A.pos === 'door' + side) figure(x + w / 2, H * 0.7, H * 0.5); if (side === 'R' && s.M.pos === 'doorR') moth(x + w / 2, H * 0.32, w * 0.35); }
        if (!open) { ctx.fillStyle = '#4a4552'; ctx.fillRect(x + w * 0.15, H * 0.15, w * 0.7, H * 0.55); ctx.strokeStyle = '#2c2833'; ctx.lineWidth = 3; for (let i = 1; i < 8; i++) { ctx.beginPath(); ctx.moveTo(x + w * 0.15, H * 0.15 + i * H * 0.069); ctx.lineTo(x + w * 0.85, H * 0.15 + i * H * 0.069); ctx.stroke(); } }
        ctx.strokeStyle = '#241a28'; ctx.lineWidth = 8; ctx.strokeRect(x + w * 0.15, H * 0.15, w * 0.7, H * 0.55);
      }
      if (s.power <= 0) { ctx.fillStyle = `rgba(0,0,0,${Math.min(.93, .7 + s.dark / 20)})`; ctx.fillRect(0, 0, W, H); if (s.dark > 4 && Math.sin(s.t * 6) > 0.2) { ctx.fillStyle = '#ffdd55'; ctx.beginPath(); ctx.arc(W * 0.1 - 5, H * 0.4, 3, 0, 7); ctx.arc(W * 0.1 + 5, H * 0.4, 3, 0, 7); ctx.fill(); } }
    }
    function drawCam() {
      const room = CAMS[s.sel];
      ctx.fillStyle = '#0d120f'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#1b241f'; ctx.fillRect(0, H * 0.62, W, H * 0.38);
      if (room.includes('stacks') || room === 'reading') { ctx.fillStyle = '#26332b'; for (let i = 0; i < 5; i++) { ctx.fillRect(W * 0.08 + i * W * 0.18, H * 0.18, W * 0.1, H * 0.46); for (let j = 0; j < 5; j++) { ctx.fillStyle = '#334438'; ctx.fillRect(W * 0.08 + i * W * 0.18, H * 0.2 + j * H * 0.09, W * 0.1, 3); ctx.fillStyle = '#26332b'; } } }
      if (room.includes('Hall')) { ctx.strokeStyle = '#2c3a31'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, H * 0.1); ctx.lineTo(W * 0.4, H * 0.35); ctx.lineTo(W * 0.6, H * 0.35); ctx.lineTo(W, H * 0.1); ctx.moveTo(0, H * 0.9); ctx.lineTo(W * 0.4, H * 0.62); ctx.lineTo(W * 0.6, H * 0.62); ctx.lineTo(W, H * 0.9); ctx.stroke(); }
      if (room === 'roof') { ctx.strokeStyle = '#2c3a31'; ctx.lineWidth = 3; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(i * W / 5, 0); ctx.lineTo(W / 2, H * 0.3); ctx.stroke(); } }
      if (flick <= 0) {
        if (s.A.pos === room) figure(W * (room.includes('west') || room === 'stacksA' ? 0.35 : 0.62), H * 0.66, H * (room.includes('Hall') ? 0.42 : 0.5), '#fff');
        if (s.M.pos === room) moth(W * 0.5, H * 0.3, 40);
      }
      ctx.fillStyle = 'rgba(200,255,220,.08)';
      for (let i = 0; i < 900; i++) ctx.fillRect(Math.random() * W, Math.random() * H, 2, 1);
      if (flick > 0) { ctx.fillStyle = `rgba(160,170,165,${.5 + Math.random() * .4})`; ctx.fillRect(0, 0, W, H); }
      ctx.fillStyle = 'rgba(0,0,0,.25)'; for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1);
      ctx.fillStyle = '#ff3355'; ctx.beginPath(); ctx.arc(22, 24, 6, 0, 7); ctx.fill(); ctx.fillStyle = '#d6ffe4'; ctx.font = '600 15px ui-monospace,monospace'; ctx.textAlign = 'left'; ctx.fillText('CAM ' + (s.sel + 1) + ' · ' + ROOMS[room], 36, 29);
      const bw = Math.min(110, (W - 30) / 3 - 6);
      CAMS.forEach((c, i) => { const col = i % 3, row = Math.floor(i / 3); const x = W - 3 * (bw + 6) - 6 + col * (bw + 6), y = H - 158 + row * 40; btns.push({ x, y, w: bw, h: 34, fn: () => { s.sel = i; flick = .25; noise(.1, .05); } }); ctx.fillStyle = s.sel === i ? '#2f6b48' : 'rgba(20,35,28,.9)'; ctx.fillRect(x, y, bw, 34); ctx.fillStyle = '#d6ffe4'; ctx.font = '12px system-ui'; ctx.textAlign = 'center'; ctx.fillText((i + 1) + ' ' + ROOMS[c], x + bw / 2, y + 21); });
    }
    function drawHUD() {
      ctx.textAlign = 'left'; ctx.fillStyle = '#f3eaf7'; ctx.font = '800 22px system-ui';
      const h = hour(); ctx.fillText(`${h === 0 ? 12 : h} AM`, 14, H - (s.cam ? 175 : 85) - 18);
      ctx.font = '13px system-ui'; ctx.fillStyle = '#a898b4'; ctx.fillText(`Night ${s.night}`, 14, H - (s.cam ? 175 : 85));
      ctx.textAlign = 'right'; ctx.fillStyle = s.power < 20 ? '#ff5c7a' : '#f3eaf7'; ctx.font = '700 16px system-ui'; ctx.fillText(`Power ${Math.ceil(s.power)}%`, W - 14, H - (s.cam ? 175 : 85) - 18);
      const use = 1 + (s.doorL ? 1 : 0) + (s.doorR ? 1 : 0) + (s.lightL || s.lightR ? 1 : 0) + (s.cam ? 1 : 0);
      for (let i = 0; i < 5; i++) { ctx.fillStyle = i < use ? (i > 2 ? '#ff5c7a' : '#5fd39a') : '#2a1d36'; ctx.fillRect(W - 14 - (5 - i) * 12, H - (s.cam ? 175 : 85) - 8, 9, 10); }
      const by = H - 62, bw = (W - 6 * 8) / 5;
      button('DOOR', 8, by, bw, 50, s.doorL, act.doorL);
      button('LIGHT', 16 + bw, by, bw, 50, s.lightL, act.lightL);
      button(s.cam ? 'BACK' : 'CAMERA', 24 + 2 * bw, by, bw, 50, s.cam, act.cam);
      button('LIGHT', 32 + 3 * bw, by, bw, 50, s.lightR, act.lightR);
      button('DOOR', 40 + 4 * bw, by, bw, 50, s.doorR, act.doorR);
    }
    function drawFace(k) {
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
      const z = 0.6 + (1.4 - k) * 0.9, cx = W / 2 + (Math.random() - .5) * 30, cy = H / 2 + (Math.random() - .5) * 30, r = Math.min(W, H) * 0.45 * z;
      ctx.fillStyle = '#0c0c0c'; ctx.beginPath(); ctx.ellipse(cx, cy, r * .8, r, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff6a0'; ctx.shadowColor = '#ffee55'; ctx.shadowBlur = 30; ctx.beginPath(); ctx.arc(cx - r * .3, cy - r * .2, r * .12, 0, 7); ctx.arc(cx + r * .3, cy - r * .2, r * .12, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
      ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(cx - r * .3, cy - r * .2, r * .04, 0, 7); ctx.arc(cx + r * .3, cy - r * .2, r * .04, 0, 7); ctx.fill();
      ctx.fillStyle = '#300'; ctx.beginPath(); ctx.ellipse(cx, cy + r * .35, r * .4, r * .3 * (1 + Math.random() * .3), 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#ddd'; for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(cx + i * r * .08 - r * .03, cy + r * .1); ctx.lineTo(cx + i * r * .08, cy + r * .28); ctx.lineTo(cx + i * r * .08 + r * .03, cy + r * .1); ctx.fill(); }
    }
    function drawScreens() {
      ctx.textAlign = 'center';
      const card = () => { ctx.fillStyle = 'rgba(0,0,0,.75)'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#f3eaf7'; };
      if (s.phase === 'title') { card(); ctx.font = '800 34px system-ui'; ctx.fillText('NIGHT SHIFT', W / 2, H * .3); ctx.font = (W < 500 ? '14px' : '16px') + ' system-ui'; ctx.fillStyle = '#c9b8d6';
        ['The library is closed. You are not alone.', 'Check the cameras.', 'Use the lights to see the doorways.', 'Close a door when something is there,', 'but doors drain power.', 'Watching it on camera slows it down.', 'Survive until 6 AM.'].forEach((l, i) => ctx.fillText(l, W / 2, H * .3 + 34 + i * 21));
        ctx.fillStyle = '#f3eaf7'; ctx.font = '700 20px system-ui'; ctx.fillText(`Tap to start Night ${s.night}`, W / 2, H * .3 + 200); ctx.font = '13px system-ui'; ctx.fillStyle = '#a898b4'; ctx.fillText('Keys: A/D doors · Q/E lights · Space camera · 1-6 rooms', W / 2, H * .3 + 226); ctx.fillText(api.opts.scares ? 'Jump scares ON (turn off in Me)' : 'Jump scares off', W / 2, H * .3 + 246); }
      if (s.phase === 'resume') { card(); ctx.font = '800 26px system-ui'; ctx.fillText(`Night ${s.night}, ${hour() || 12} AM, ${Math.ceil(s.power)}% power`, W / 2, H * .4); ctx.font = '700 20px system-ui'; ctx.fillText('Tap to continue your shift', W / 2, H * .4 + 40); }
      if (s.phase === 'dead' && scare <= 0) { card(); ctx.font = '800 32px system-ui'; ctx.fillStyle = '#ff5c7a'; ctx.fillText('IT FOUND YOU', W / 2, H * .38); ctx.fillStyle = '#f3eaf7'; ctx.font = '16px system-ui'; ctx.fillText(`Night ${s.night}, ${hour() || 12} AM`, W / 2, H * .38 + 32); ctx.font = '700 20px system-ui'; ctx.fillText('Tap to try the night again', W / 2, H * .38 + 80); }
      if (s.phase === 'win') { card(); ctx.font = '800 40px system-ui'; ctx.fillText('6 AM', W / 2, H * .36); ctx.font = '600 20px system-ui'; ctx.fillText(`You survived Night ${s.night}`, W / 2, H * .36 + 40); ctx.font = '16px system-ui'; ctx.fillStyle = '#a898b4'; ctx.fillText(s.night < 5 ? `Night ${s.night + 1} is harder.` : 'You beat the hardest night.', W / 2, H * .36 + 70); ctx.fillStyle = '#f3eaf7'; ctx.font = '700 18px system-ui'; ctx.fillText('Tap to continue', W / 2, H * .36 + 110); }
    }
    function loop(ts) {
      raf = requestAnimationFrame(loop);
      if (paused) return;
      const dt = last ? Math.min(.05, (ts - last) / 1000) : 0; last = ts;
      if (s.phase === 'play') update(dt);
      if (scare > 0) { scare -= dt; drawFace(scare); return; }
      btns = [];
      if (s.cam && s.phase === 'play') drawCam(); else drawOffice();
      if (s.phase === 'play') drawHUD();
      drawScreens();
    }
    raf = requestAnimationFrame(loop);
    return {
      pause() { paused = true; if (s.phase === 'play' || s.phase === 'resume') api.save({ ...s, phase: 'play' }); },
      destroy() { cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('keydown', key); try { ac && ac.close(); } catch {} }
    };
  }
});
