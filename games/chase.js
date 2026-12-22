/* Graveyard Chase: endless runner. Jump tombstones and graves, slide under bats, don't let the Shadow catch you. */
(window.PLU_GAMES = window.PLU_GAMES || []).push({
  id: 'chase', name: 'Graveyard Chase', icon: '🪦', desc: 'Run. Something is behind you.',
  start(box, api) {
    const cv = document.createElement('canvas'); box.appendChild(cv);
    const ctx = cv.getContext('2d');
    let W, H, G, dpr;
    function size() { dpr = Math.min(devicePixelRatio || 1, 2); W = box.clientWidth; H = box.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); G = H * 0.78; }
    size(); const ro = new ResizeObserver(size); ro.observe(box);
    const AC = window.AudioContext || window.webkitAudioContext; let ac = null;
    function beep(f, d, type = 'square', v = 0.05) { if (!api.opts.sound) return; try { ac = ac || new AC(); const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.value = v; o.connect(g).connect(ac.destination); o.start(); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + d); o.stop(ac.currentTime + d); } catch {} }

    let s, mode = 'title', last = 0, raf = 0, paused = false;
    function fresh() { return { dist: 0, souls: 0, shadow: 20, speed: 6, y: 0, vy: 0, slide: 0, inv: 0, obs: [], next: 60, t: 0 }; }
    const saved = api.load();
    s = saved && saved.s ? saved.s : fresh();
    if (saved && saved.s) mode = 'resume';

    function spawn() {
      const r = Math.random(), x = W + 40;
      if (s.dist > 150 && r < 0.25) s.obs.push({ k: 'bat', x, w: 34, h: 22, y: G - 62 });
      else if (s.dist > 80 && r < 0.42) s.obs.push({ k: 'grave', x, w: 70, h: 10, y: G });
      else if (r < 0.55) s.obs.push({ k: 'fence', x, w: 22, h: 54, y: G - 54 });
      else s.obs.push({ k: 'stone', x, w: 30, h: 38, y: G - 38 });
      if (Math.random() < 0.5) s.obs.push({ k: 'soul', x: x + 90 + Math.random() * 80, w: 16, h: 16, y: G - 70 - Math.random() * 60 });
      s.next = 45 + Math.random() * 55 - Math.min(25, s.dist / 120);
    }
    function jump() { if (mode !== 'run') return start(); if (s.y === 0) { s.vy = -15.5; s.slide = 0; beep(520, .12); } }
    function slide() { if (mode !== 'run') return; if (s.y === 0) { s.slide = 38; beep(200, .1, 'triangle'); } else s.vy += 6; }
    function start() { if (mode === 'over' || mode === 'title') s = fresh(); mode = 'run'; last = 0; }
    let ty = null;
    const down = e => { e.preventDefault(); ty = e.touches ? e.touches[0].clientY : e.clientY; };
    const up = e => { e.preventDefault(); const y = e.changedTouches ? e.changedTouches[0].clientY : e.clientY; if (ty != null && y - ty > 30) slide(); else jump(); ty = null; };
    const key = e => { if (['ArrowUp', ' ', 'w', 'W'].includes(e.key)) { e.preventDefault(); jump(); } if (['ArrowDown', 's', 'S'].includes(e.key)) { e.preventDefault(); slide(); } };
    cv.addEventListener('touchstart', down, { passive: false }); cv.addEventListener('touchend', up, { passive: false });
    cv.addEventListener('mousedown', down); cv.addEventListener('mouseup', up); window.addEventListener('keydown', key);

    function update(dt) {
      s.t += dt; s.speed = Math.min(16, 6 + s.dist / 260);
      const px = s.speed * dt * 60;
      s.dist += px / 10;
      s.vy += 0.8 * dt * 60; s.y = Math.min(0, s.y + s.vy * dt * 60); if (s.y === 0) s.vy = 0;
      if (s.slide > 0) s.slide -= dt * 60;
      if (s.inv > 0) s.inv -= dt;
      s.shadow = Math.max(0, s.shadow - dt * 2.2);
      s.next -= px / 6; if (s.next <= 0) spawn();
      const P = { x: W * 0.22, w: 22, h: s.slide > 0 ? 24 : 46 }; P.y = G - P.h + s.y;
      for (const o of s.obs) {
        o.x -= px;
        if (o.hit) continue;
        const ox = o.x, oy = o.k === 'grave' ? G - 4 : o.y, ow = o.w, oh = o.k === 'grave' ? 20 : o.h;
        const overlap = P.x + P.w > ox + 4 && P.x < ox + ow - 4 && P.y + P.h > oy + 3 && P.y < oy + oh;
        if (!overlap) continue;
        if (o.k === 'soul') { o.hit = 1; s.souls++; beep(880, .08, 'sine', .04); continue; }
        if (o.k === 'grave' && s.y < -2) continue;
        if (s.inv > 0) continue;
        o.hit = 1; s.inv = 1.1; s.shadow += 34; beep(90, .3, 'sawtooth', .08);
        if (navigator.vibrate) navigator.vibrate(60);
      }
      s.obs = s.obs.filter(o => o.x > -120 && !(o.k === 'soul' && o.hit));
      if (s.shadow >= 100) { mode = 'over'; const sc = score(); const best = api.score(sc); s.final = sc; s.best = best; api.save(null); beep(60, .8, 'sawtooth', .1); }
    }
    const score = () => Math.floor(s.dist) + s.souls * 10;

    function draw() {
      const t = s.t;
      let g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0b0714'); g.addColorStop(1, '#2a1838'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#f4e9c8'; ctx.beginPath(); ctx.arc(W * 0.8, H * 0.18, 34, 0, 7); ctx.fill();
      ctx.fillStyle = '#0b0714'; ctx.beginPath(); ctx.arc(W * 0.8 + 12, H * 0.18 - 6, 30, 0, 7); ctx.fill();
      for (let L = 0; L < 2; L++) {
        ctx.fillStyle = L ? '#1a1024' : '#241632'; const off = (s.dist * (L ? 3 : 1.4)) % W;
        ctx.beginPath(); ctx.moveTo(0, G);
        for (let x = -off; x < W + 200; x += 100) ctx.quadraticCurveTo(x + 50, G - (L ? 70 : 120) - Math.sin(x * 0.01 + L) * 30, x + 100, G);
        ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
      }
      ctx.strokeStyle = '#120a18'; ctx.lineWidth = 4;
      const toff = (s.dist * 5) % (W + 300);
      for (let i = 0; i < 3; i++) { const x = W + 100 - toff + i * 320; ctx.beginPath(); ctx.moveTo(x, G); ctx.lineTo(x, G - 110); ctx.moveTo(x, G - 70); ctx.lineTo(x - 30, G - 100); ctx.moveTo(x, G - 85); ctx.lineTo(x + 26, G - 115); ctx.stroke(); }
      ctx.fillStyle = '#140c1c'; ctx.fillRect(0, G, W, H - G);
      ctx.fillStyle = '#2f5a3a'; ctx.fillRect(0, G, W, 4);
      for (const o of s.obs) {
        if (o.hit && o.k !== 'soul') ctx.globalAlpha = 0.4;
        if (o.k === 'stone') { ctx.fillStyle = '#6d6a78'; ctx.beginPath(); ctx.moveTo(o.x, G); ctx.lineTo(o.x, o.y + 12); ctx.arc(o.x + o.w / 2, o.y + 12, o.w / 2, Math.PI, 0); ctx.lineTo(o.x + o.w, G); ctx.fill(); ctx.fillStyle = '#4b4856'; ctx.fillRect(o.x + o.w / 2 - 2, o.y + 10, 4, 16); ctx.fillRect(o.x + o.w / 2 - 7, o.y + 15, 14, 4); }
        if (o.k === 'fence') { ctx.fillStyle = '#3a3446'; for (let i = 0; i < 3; i++) { ctx.fillRect(o.x + i * 8, o.y, 4, o.h); ctx.beginPath(); ctx.moveTo(o.x + i * 8 - 2, o.y); ctx.lineTo(o.x + i * 8 + 2, o.y - 8); ctx.lineTo(o.x + i * 8 + 6, o.y); ctx.fill(); } ctx.fillRect(o.x - 2, o.y + 12, o.w + 2, 4); }
        if (o.k === 'grave') { ctx.fillStyle = '#050307'; ctx.fillRect(o.x, G, o.w, H - G); ctx.fillStyle = '#3b2a1e'; ctx.fillRect(o.x + o.w, G - 6, 18, 6); }
        if (o.k === 'bat') { ctx.fillStyle = '#0a0610'; const f = Math.sin(t * 20) * 8; ctx.beginPath(); ctx.ellipse(o.x + 17, o.y + 11, 7, 6, 0, 0, 7); ctx.moveTo(o.x + 12, o.y + 10); ctx.lineTo(o.x - 4, o.y + 2 + f); ctx.lineTo(o.x + 6, o.y + 14); ctx.moveTo(o.x + 22, o.y + 10); ctx.lineTo(o.x + 38, o.y + 2 + f); ctx.lineTo(o.x + 28, o.y + 14); ctx.fill(); ctx.fillStyle = '#ff2a4a'; ctx.fillRect(o.x + 13, o.y + 9, 2, 2); ctx.fillRect(o.x + 19, o.y + 9, 2, 2); }
        if (o.k === 'soul') { ctx.fillStyle = `rgba(160,230,255,${0.7 + Math.sin(t * 6) * 0.3})`; ctx.shadowColor = '#9be8ff'; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(o.x + 8, o.y + 8, 7, 0, 7); ctx.fill(); ctx.shadowBlur = 0; }
        ctx.globalAlpha = 1;
      }
      const px = W * 0.22, h = s.slide > 0 ? 24 : 46, py = G - h + s.y;
      if (!(s.inv > 0 && Math.floor(t * 12) % 2)) {
        ctx.fillStyle = '#e9d8f2';
        if (s.slide > 0) { ctx.beginPath(); ctx.ellipse(px + 14, py + 14, 18, 9, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(px + 30, py + 8, 7, 0, 7); ctx.fill(); }
        else {
          ctx.beginPath(); ctx.arc(px + 11, py + 7, 7, 0, 7); ctx.fill();
          ctx.fillRect(px + 6, py + 14, 10, 18);
          const k = s.y < 0 ? 0.6 : Math.sin(t * 18);
          ctx.strokeStyle = '#e9d8f2'; ctx.lineWidth = 4; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(px + 11, py + 31); ctx.lineTo(px + 11 + k * 9, py + 46); ctx.moveTo(px + 11, py + 31); ctx.lineTo(px + 11 - k * 9, py + 46); ctx.moveTo(px + 11, py + 18); ctx.lineTo(px + 11 - k * 9, py + 28); ctx.moveTo(px + 11, py + 18); ctx.lineTo(px + 11 + k * 9, py + 26); ctx.stroke();
          ctx.fillStyle = '#ff7eb6'; ctx.fillRect(px + 3, py + 12, 16, 4); ctx.beginPath(); ctx.moveTo(px + 3, py + 13); ctx.lineTo(px - 10 - Math.sin(t * 15) * 3, py + 16); ctx.lineTo(px + 3, py + 17); ctx.fill();
          ctx.fillStyle = '#2a1838'; ctx.beginPath(); ctx.arc(px + 11, py + 4, 8, Math.PI, 0); ctx.fill();
        }
      }
      const sx = -60 + (s.shadow / 100) * (px + 10);
      const sg = ctx.createRadialGradient(sx, G - 40, 5, sx, G - 40, 120); sg.addColorStop(0, 'rgba(0,0,0,.95)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(sx, G - 50, 40, 60 + Math.sin(t * 3) * 5, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#ff2040'; ctx.shadowColor = '#ff0030'; ctx.shadowBlur = 12; ctx.fillRect(sx + 8, G - 80, 7, 4); ctx.fillRect(sx + 22, G - 80, 7, 4); ctx.shadowBlur = 0;
      const fog = ctx.createLinearGradient(0, G - 30, 0, G + 10); fog.addColorStop(0, 'rgba(200,180,220,0)'); fog.addColorStop(1, 'rgba(200,180,220,.15)'); ctx.fillStyle = fog; ctx.fillRect(0, G - 30, W, 40);
      ctx.fillStyle = '#f3eaf7'; ctx.font = '600 18px system-ui'; ctx.textAlign = 'left';
      ctx.fillText(`${Math.floor(s.dist)} m`, 14, 28); ctx.fillStyle = '#9be8ff'; ctx.fillText(`◉ ${s.souls}`, 14, 52);
      ctx.fillStyle = '#3a2a48'; ctx.fillRect(W - 134, 16, 120, 10); ctx.fillStyle = s.shadow > 66 ? '#ff2a4a' : '#8e4fb8'; ctx.fillRect(W - 134, 16, 1.2 * Math.min(100, s.shadow), 10);
      ctx.fillStyle = '#a898b4'; ctx.font = '12px system-ui'; ctx.textAlign = 'right'; ctx.fillText('the Shadow', W - 14, 42);
      ctx.textAlign = 'center';
      if (mode !== 'run') { ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#f3eaf7'; }
      if (mode === 'title') { ctx.font = '800 32px system-ui'; ctx.fillText('GRAVEYARD CHASE', W / 2, H * 0.38); ctx.font = '16px system-ui'; ctx.fillText('Tap to jump · swipe down to slide', W / 2, H * 0.38 + 34); ctx.fillText('(keyboard: ↑ / ↓)', W / 2, H * 0.38 + 56); ctx.font = '700 20px system-ui'; ctx.fillText('Tap to run', W / 2, H * 0.38 + 100); }
      if (mode === 'resume') { ctx.font = '800 26px system-ui'; ctx.fillText('Saved run: ' + Math.floor(s.dist) + ' m', W / 2, H * 0.4); ctx.font = '700 20px system-ui'; ctx.fillText('Tap to keep running', W / 2, H * 0.4 + 40); }
      if (mode === 'over') { ctx.font = '800 30px system-ui'; ctx.fillStyle = '#ff5c7a'; ctx.fillText('IT CAUGHT YOU', W / 2, H * 0.35); ctx.fillStyle = '#f3eaf7'; ctx.font = '600 20px system-ui'; ctx.fillText(`Score ${s.final}   ·   Best ${s.best}`, W / 2, H * 0.35 + 40); ctx.font = '700 20px system-ui'; ctx.fillText('Tap to run again', W / 2, H * 0.35 + 90); }
    }
    function loop(ts) {
      raf = requestAnimationFrame(loop);
      if (paused) return;
      const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0; last = ts;
      if (mode === 'run') update(dt);
      draw();
    }
    raf = requestAnimationFrame(loop);
    return {
      pause() { paused = true; if (mode === 'run' || mode === 'resume') api.save({ s }); },
      resume() { paused = false; last = 0; },
      destroy() { cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('keydown', key); try { ac && ac.close(); } catch {} }
    };
  }
});
