/* Minijuegos de habilidad (unos 10 segundos). Cada uno devuelve una puntuación de 0 a 1. */
(function (RC) {
  const { U } = RC;
  const MG = {};
  const W = 640, H = 360;
  const COL = { bg: '#0B1526', grid: 'rgba(255,255,255,0.04)', gold: '#C89B3C', goldL: '#F5D08A', blue: '#19D3F3', red: '#F0445E', green: '#3DDC84', text: '#F3ECDC', dim: '#7A8BA0' };

  MG.TYPES = {
    lasthit: { name: 'Último golpe', attr: 'farmeo', help: 'Haz clic en cada súbdito cuando su vida entre en la zona dorada. Si golpeas antes de tiempo, lo pierdes.' },
    aim: { name: 'Puntería', attr: 'mecanicas', help: 'Haz clic en los objetivos antes de que desaparezcan. Se mueven.' },
    dodge: { name: 'Esquivar skillshots', attr: 'mecanicas', help: 'Mueve a tu campeón con el ratón, el dedo o las flechas. Sal de las zonas rojas antes de que caiga la habilidad. Tienes 3 vidas.' },
    flash: { name: 'Reflejos de Flash', attr: 'mecanicas', help: 'El rival carga una habilidad. Pulsa Espacio o toca la pantalla justo cuando la lance. Si te adelantas, falla.' },
    peel: { name: 'Proteger al aliado', attr: 'comunicacion', help: 'Haz clic en los asesinos antes de que lleguen a tu aliado del centro. Solo puedes dejar pasar a 3.' },
    minimap: { name: 'Ojo al minimapa', attr: 'vision', help: 'El jungla rival (rojo) aparece un instante en el minimapa. Haz clic en él antes de que desaparezca. No toques a tus aliados (azul).' },
    smite: { name: 'Robo con Smite', attr: 'mecanicas', help: 'Pulsa Espacio o toca la pantalla cuando la vida del objetivo baje de la línea de Smite. Si tardas, el jungla rival te lo roba; si te adelantas, lo pierdes.' },
    combo: { name: 'Combo de habilidades', attr: 'mecanicas', help: 'Repite el combo que aparece con las teclas Q, W, E y R (o tocando los botones) antes de que se acabe el tiempo. Un fallo rompe el combo.' },
    kite: { name: 'Kiteo', attr: 'mecanicas', help: 'Haz clic en el rival para disparar cuando tu ataque esté listo (anillo dorado) y haz clic en el suelo o usa las flechas para alejarte. Que no te alcance.' },
    jungle: { name: 'Ruta de jungla', attr: 'macro', help: 'Haz clic en los campamentos en el orden que forme la ruta más corta desde tu base. Cuanto menos camino, mejor nota.' },
    freeze: { name: 'Congelar la oleada', attr: 'farmeo', help: 'Mantén pulsado (ratón, dedo o Espacio) para golpear la oleada y suéltalo para dejarla venir. Mantenla en la zona dorada, cerca de tu torre.' },
    teamfight: { name: 'Elegir objetivo', attr: 'macro', help: 'En cada pelea, haz clic en el rival al que debes atacar: prioriza a los que hacen más daño (tirador y medio), con poca vida y a tu alcance (dentro del círculo).' },
  };
  const BY_ROLE = {
    Top: ['lasthit', 'freeze', 'flash', 'dodge', 'combo', 'aim'], Jungle: ['smite', 'jungle', 'minimap', 'aim', 'dodge'], Mid: ['combo', 'dodge', 'aim', 'teamfight', 'flash', 'lasthit'],
    ADC: ['kite', 'lasthit', 'freeze', 'dodge', 'teamfight'], Support: ['peel', 'minimap', 'teamfight', 'flash', 'dodge'],
  };
  // Minijuego que encaja con cada acción de entrenamiento
  MG.FOR_ACTION = {
    train_mec: ['aim', 'combo', 'kite', 'dodge', 'flash', 'smite'], train_farm: ['lasthit', 'freeze'], vods: ['teamfight', 'jungle'],
    map: ['minimap', 'jungle'], mental: ['flash', 'smite'], scrim: ['peel', 'teamfight'], premade: ['peel', 'teamfight'],
  };

  MG.pick = function (S, pool) {
    const list = pool || BY_ROLE[S.pl.role] || Object.keys(MG.TYPES);
    const last = S.pl.lastMg || [];
    const opts = list.filter((t) => !last.includes(t));
    const t = U.weighted(opts.length ? opts : list, (x) => list.length - list.indexOf(x));
    S.pl.lastMg = last.concat([t]).slice(-2);
    return t;
  };
  // Para entrenar: prioriza los del rol del jugador
  MG.pickFor = function (S, actionId) {
    const pool = MG.FOR_ACTION[actionId];
    if (!pool) return null;
    const mine = BY_ROLE[S.pl.role] || [];
    const pref = pool.filter((t) => mine.includes(t));
    return MG.pick(S, pref.length >= 2 ? pref : pool);
  };

  // Dificultad: con el atributo alto el minijuego es un poco más fácil (0,85 a 1,2)
  MG.ease = (S, type) => U.clamp(1 + ((S.pl.attrs[MG.TYPES[type].attr] || 70) - 72) / 110, 0.85, 1.2);
  MG.simScore = (S) => U.clamp(0.35 + (RC.P.ovr(S) - 75) / 50 + U.rand(-0.15, 0.15), 0.1, 0.9);

  // ---- Efectos compartidos ----
  let PX = [], TX = [];
  const snd = (n) => { if (RC.FX) RC.FX.sfx(n); };
  const burst = (x, y, col, n = 14) => { for (let i = 0; i < n; i++) { const a = U.rand(0, Math.PI * 2), v = U.rand(60, 220); PX.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: U.rand(0.35, 0.7), age: 0, col, r: U.rand(1.5, 3.5) }); } };
  const pop = (x, y, txt, col) => TX.push({ x, y, txt, col: col || COL.goldL, age: 0 });
  const IMG = {};
  const img = (id) => {
    if (!id || !RC.D || !RC.D.champImg(id)) return null;
    if (!IMG[id]) { IMG[id] = new Image(); IMG[id].src = RC.D.champImg(id); }
    return IMG[id].complete && IMG[id].naturalWidth ? IMG[id] : null;
  };
  // Campeón propio y rivales (iconos reales)
  MG.me = null;
  const rivalPool = () => { const r = RC.D && RC.D.roleChamps; const all = r ? Object.values(r).flat().map((x) => x.id || x) : []; return all.length ? all : [null]; };
  const rndChamp = () => U.pick(rivalPool());
  const champByRole = (role) => { const r = RC.D && RC.D.roleChamps && RC.D.roleChamps[role]; if (!r || !r.length) return rndChamp(); const c = U.pick(r.slice(0, 25)); return c.id || c; };
  function sprite(ctx, id, x, y, r, ring, alpha = 1) {
    const im = img(id);
    ctx.save(); ctx.globalAlpha = alpha;
    if (im) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.closePath(); ctx.save(); ctx.clip(); ctx.drawImage(im, x - r, y - r, r * 2, r * 2); ctx.restore(); }
    else { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = ring || COL.blue; ctx.globalAlpha = alpha * 0.6; ctx.fill(); ctx.globalAlpha = alpha; }
    if (ring) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.strokeStyle = ring; ctx.lineWidth = 3; ctx.stroke(); }
    ctx.restore();
  }
  function minion(ctx, x, y, col, s = 1) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(0, 15, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(14, -2); ctx.lineTo(10, 14); ctx.lineTo(-10, 14); ctx.lineTo(-14, -2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(-5, -6, 10, 5);
    ctx.restore();
  }
  function stepFx(dt) {
    for (const p of PX) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92; }
    PX = PX.filter((p) => p.age < p.life);
    for (const t of TX) { t.age += dt; t.y -= 30 * dt; }
    TX = TX.filter((t) => t.age < 0.9);
  }
  function drawFx(ctx) {
    for (const p of PX) { ctx.globalAlpha = 1 - p.age / p.life; ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center'; ctx.font = '800 15px Inter, sans-serif';
    for (const t of TX) { ctx.globalAlpha = 1 - t.age / 0.9; ctx.fillStyle = '#000'; ctx.fillText(t.txt, t.x + 1, t.y + 1); ctx.fillStyle = t.col; ctx.fillText(t.txt, t.x, t.y); }
    ctx.globalAlpha = 1;
  }

  // Arranca un minijuego en un canvas. Devuelve una función para pararlo.
  MG.start = function (canvas, type, ease, onEnd) {
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const input = { x: W / 2, y: H / 2, clicks: [], keys: {}, press: 0, typed: [] };
    PX = []; TX = [];
    const pos = (e) => { const r = canvas.getBoundingClientRect(); const p = e.touches ? e.touches[0] : e; return { x: ((p.clientX - r.left) / r.width) * W, y: ((p.clientY - r.top) / r.height) * H }; };
    const onDown = (e) => { e.preventDefault(); const p = pos(e); input.x = p.x; input.y = p.y; input.clicks.push(p); input.press++; input.down = true; };
    const onMove = (e) => { if (e.touches || e.buttons || e.type === 'mousemove') { const p = pos(e); input.x = p.x; input.y = p.y; input.moved = true; } };
    const onUp = () => { input.down = false; };
    const onKey = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Spacebar'].includes(e.key)) e.preventDefault();
      if (['q', 'w', 'e', 'r', 'Q', 'W', 'E', 'R'].includes(e.key)) e.preventDefault();
      if (e.type === 'keydown') { if (!input.keys[e.key] && (e.key === ' ' || e.key === 'Spacebar')) input.press++; if (!e.repeat) input.typed.push(e.key.toLowerCase()); input.keys[e.key] = true; } else input.keys[e.key] = false;
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    const game = GAMES[type](ease);
    let last = performance.now(), t = 0, done = false, raf;
    const finish = (score) => {
      if (done) return;
      done = true;
      stop();
      onEnd(U.clamp(score, 0, 1));
    };
    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now; t += dt;
      const r = game.update(dt, t, input);
      input.clicks.length = 0;
      input.typed.length = 0;
      input.press = 0;
      stepFx(dt);
      draw(ctx, game, t);
      if (r != null) { finish(r); return; }
      raf = requestAnimationFrame(frame);
    }
    function stop() {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
    }
    raf = requestAnimationFrame(frame);
    return stop;
  };

  function draw(ctx, game, t) {
    const bg = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, W * 0.7);
    bg.addColorStop(0, '#13233A'); bg.addColorStop(1, '#070D18');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = COL.grid;
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    game.draw(ctx, t);
    drawFx(ctx);
    // Barra de tiempo
    if (game.dur) {
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(0, H - 4, W, 4);
      ctx.fillStyle = COL.gold;
      ctx.fillRect(0, H - 4, W * Math.min(1, t / game.dur), 4);
    }
    if (game.hud) {
      const txt = game.hud();
      ctx.font = '600 15px Inter, system-ui, sans-serif';
      ctx.fillStyle = 'rgba(5,8,15,0.6)';
      ctx.fillRect(6, 6, ctx.measureText(txt).width + 14, 24);
      ctx.fillStyle = COL.text;
      ctx.textAlign = 'left';
      ctx.fillText(txt, 13, 23);
    }
  }
  const circle = (ctx, x, y, r, fill, stroke) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); } };
  const hit = (c, x, y, r) => (c.x - x) ** 2 + (c.y - y) ** 2 <= r * r;

  const GAMES = {
    // ---- Último golpe ----
    lasthit(ease) {
      const total = 10, zone = 0.17 * ease;
      const mins = [];
      for (let i = 0; i < total; i++) mins.push({ x: 90 + (i % 5) * 115, y: i < 5 ? 130 : 250, start: 0.3 + i * 0.75 + U.rand(0, 0.3), speed: U.rand(0.28, 0.5) / ease, hp: 1, st: 'wait' });
      let got = 0;
      return {
        dur: 11,
        hud: () => `Súbditos asegurados: ${got}/${total}`,
        update(dt, t, inp) {
          for (const m of mins) {
            if (m.st === 'wait' && t >= m.start) m.st = 'live';
            if (m.st !== 'live') continue;
            m.hp -= m.speed * dt * (m.hp < 0.4 ? 1.6 : 1);
            if (m.hp <= 0) m.st = 'lost';
          }
          for (const c of inp.clicks) {
            const m = mins.find((x) => x.st === 'live' && Math.abs(c.x - x.x) < 34 && Math.abs(c.y - x.y) < 34);
            if (!m) continue;
            if (m.hp <= zone) { m.st = 'ok'; got++; snd('hit'); burst(m.x, m.y, COL.goldL); pop(m.x, m.y - 40, '+21 oro'); } else { m.st = 'lost'; snd('miss'); }
          }
          if (mins.every((m) => m.st === 'ok' || m.st === 'lost')) return got / total;
          if (t > 11) return got / total;
          return null;
        },
        draw(ctx) {
          for (const m of mins) {
            if (m.st === 'wait') continue;
            if (m.st === 'ok') continue;
            minion(ctx, m.x, m.y, m.st === 'lost' ? '#333B48' : '#B8344A', 1.1);
            ctx.fillStyle = 'rgba(0,0,0,0.5)';
            ctx.fillRect(m.x - 30, m.y - 32, 60, 9);
            ctx.fillStyle = 'rgba(200,155,60,0.35)';
            ctx.fillRect(m.x - 30, m.y - 32, 60 * zone, 9);
            if (m.st === 'live') { ctx.fillStyle = m.hp <= zone ? COL.goldL : COL.green; ctx.fillRect(m.x - 30, m.y - 32, 60 * Math.max(0, m.hp), 9); }
          }
        },
      };
    },
    // ---- Puntería ----
    aim(ease) {
      const total = 14, r = 20 * ease, life = 1.15 * ease;
      const tg = [];
      for (let i = 0; i < total; i++) tg.push({ t0: 0.4 + i * 0.72, x: U.rand(60, W - 60), y: U.rand(60, H - 60), vx: U.rand(-60, 60), vy: U.rand(-50, 50), st: 'wait' });
      let hits = 0;
      return {
        dur: 11.5,
        hud: () => `Aciertos: ${hits}/${total}`,
        update(dt, t, inp) {
          for (const o of tg) {
            if (o.st === 'wait' && t >= o.t0) o.st = 'live';
            if (o.st !== 'live') continue;
            o.x = U.clamp(o.x + o.vx * dt, r, W - r); o.y = U.clamp(o.y + o.vy * dt, r, H - r);
            if (t > o.t0 + life) o.st = 'miss';
          }
          for (const c of inp.clicks) { const o = tg.find((x) => x.st === 'live' && hit(x, c.x, c.y, r + 4)); if (o) { o.st = 'hit'; hits++; snd('hit'); burst(o.x, o.y, COL.red); } }
          if (t > 11.5 || tg.every((o) => o.st === 'hit' || o.st === 'miss')) return hits / total;
          return null;
        },
        draw(ctx, t) {
          for (const o of tg) {
            if (o.st !== 'live') continue;
            const k = 1 - (t - o.t0) / life;
            circle(ctx, o.x, o.y, r, 'rgba(240,68,94,0.25)', COL.red);
            circle(ctx, o.x, o.y, r * 0.45, COL.red);
            ctx.strokeStyle = COL.goldL; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(o.x, o.y, r + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); ctx.stroke();
          }
        },
      };
    },
    // ---- Esquivar ----
    dodge(ease) {
      const me = { x: W / 2, y: H / 2, r: 12 };
      const shots = [];
      let lives = 3, next = 0.5, flash = 0;
      const speed = 230 * ease;
      return {
        dur: 11,
        hud: () => `Vidas: ${'♥'.repeat(lives)}`,
        update(dt, t, inp) {
          let dx = 0, dy = 0;
          if (inp.keys.ArrowLeft) dx--; if (inp.keys.ArrowRight) dx++; if (inp.keys.ArrowUp) dy--; if (inp.keys.ArrowDown) dy++;
          if (dx || dy) { const n = Math.hypot(dx, dy); me.x += (dx / n) * speed * dt; me.y += (dy / n) * speed * dt; inp.moved = false; }
          else if (inp.moved || inp.down) { const vx = inp.x - me.x, vy = inp.y - me.y, d = Math.hypot(vx, vy); if (d > 2) { const s = Math.min(d, speed * dt); me.x += (vx / d) * s; me.y += (vy / d) * s; } }
          me.x = U.clamp(me.x, me.r, W - me.r); me.y = U.clamp(me.y, me.r + 30, H - me.r - 6);
          if (t >= next && t < 10) {
            const warn = 0.75 / Math.max(0.9, ease - 0.05);
            if (U.chance(0.55)) {
              const horiz = U.chance(0.5);
              const pos = horiz ? U.clamp(me.y + U.rand(-50, 50), 40, H - 20) : U.clamp(me.x + U.rand(-60, 60), 20, W - 20);
              shots.push({ kind: 'line', horiz, pos, w: 46, t0: t, warn });
            } else shots.push({ kind: 'circle', x: U.clamp(me.x + U.rand(-50, 50), 40, W - 40), y: U.clamp(me.y + U.rand(-40, 40), 60, H - 40), r: 62, t0: t, warn });
            next = t + U.rand(0.45, 0.8) / ease;
          }
          for (const s of shots) {
            if (!s.fired && t >= s.t0 + s.warn) {
              s.fired = t;
              const inside = s.kind === 'line' ? Math.abs((s.horiz ? me.y : me.x) - s.pos) < s.w / 2 + me.r * 0.6 : hit(s, me.x, me.y, s.r + me.r * 0.6);
              if (inside) { lives--; flash = t; snd('miss'); burst(me.x, me.y, COL.red, 18); }
            }
          }
          for (let i = shots.length - 1; i >= 0; i--) if (shots[i].fired && t > shots[i].fired + 0.25) shots.splice(i, 1);
          this.flash = flash;
          if (lives <= 0) return 0;
          if (t > 11) return lives / 3;
          return null;
        },
        draw(ctx, t) {
          for (const s of shots) {
            const fired = !!s.fired;
            ctx.fillStyle = fired ? 'rgba(240,68,94,0.75)' : `rgba(240,68,94,${0.12 + 0.25 * ((t - s.t0) / s.warn)})`;
            if (s.kind === 'line') { if (s.horiz) ctx.fillRect(0, s.pos - s.w / 2, W, s.w); else ctx.fillRect(s.pos - s.w / 2, 0, s.w, H); }
            else circle(ctx, s.x, s.y, s.r, ctx.fillStyle);
          }
          sprite(ctx, MG.me, me.x, me.y, me.r + 4, t - (this.flash || -9) < 0.3 ? COL.red : COL.blue);
        },
      };
    },
    // ---- Reflejos de Flash ----
    flash(ease) {
      const rounds = 5, limit = 0.42 * ease;
      let round = 0, state = 'charge', t0 = 0.6, fireAt = 0, score = 0, msg = '', msgT = 0;
      const newRound = (t) => { state = 'charge'; t0 = t + 0.5; fireAt = t0 + U.rand(0.8, 2.2); };
      newRound(0);
      return {
        hud: () => `Ronda ${Math.min(round + 1, rounds)}/${rounds}`,
        update(dt, t, inp) {
          const pressed = inp.press > 0 || inp.clicks.length > 0;
          if (state === 'charge') {
            if (pressed && t >= t0) { snd('miss'); msg = '¡Demasiado pronto!'; msgT = t; state = 'res'; this.rt = null; }
            else if (t >= fireAt) state = 'fire';
          } else if (state === 'fire') {
            const rt = t - fireAt;
            if (pressed) { const pts = rt <= limit ? 1 - (rt / limit) * 0.45 : 0; score += pts; snd(rt <= limit ? 'go' : 'miss'); if (rt <= limit) burst(W - 120, H / 2, COL.goldL, 20); msg = rt <= limit ? `Flash en ${Math.round(rt * 1000)} ms` : 'Tarde'; msgT = t; state = 'res'; }
            else if (rt > limit * 1.6) { snd('miss'); msg = 'Te ha alcanzado'; msgT = t; state = 'res'; }
          } else if (state === 'res' && t - msgT > 0.9) {
            round++;
            if (round >= rounds) return score / rounds;
            newRound(t);
          }
          this.st = state; this.t = t;
          return null;
        },
        draw(ctx, t) {
          const ex = 110, ey = H / 2, mx = W - 120;
          sprite(ctx, this.foe || (this.foe = rndChamp()), ex, ey, 24, COL.red);
          sprite(ctx, MG.me, mx, ey, 18, COL.blue);
          if (state === 'charge' && t >= t0) {
            const k = Math.min(1, (t - t0) / Math.max(0.1, fireAt - t0));
            ctx.strokeStyle = COL.red; ctx.lineWidth = 4;
            ctx.beginPath(); ctx.arc(ex, ey, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k * 0.92); ctx.stroke();
            ctx.fillStyle = 'rgba(240,68,94,0.12)'; ctx.fillRect(ex, ey - 14, mx - ex, 28);
          }
          if (state === 'fire') {
            const x = ex + (t - fireAt) * 900;
            ctx.fillStyle = COL.red; ctx.fillRect(ex, ey - 6, Math.min(x, mx) - ex, 12);
            ctx.fillStyle = COL.goldL; ctx.font = '800 26px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('¡AHORA!', W / 2, 80);
          }
          if (state === 'res') { ctx.fillStyle = COL.text; ctx.font = '700 22px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(msg, W / 2, 80); }
          ctx.fillStyle = COL.dim; ctx.font = '500 13px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('Espacio o toque en la pantalla', W / 2, H - 20);
        },
      };
    },
    // ---- Proteger al aliado ----
    peel(ease) {
      const ally = { x: W / 2, y: H / 2 };
      const total = 13, sp = 95 / ease;
      const as = [];
      for (let i = 0; i < total; i++) {
        const a = U.rand(0, Math.PI * 2);
        as.push({ t0: 0.4 + i * 0.75, x: ally.x + Math.cos(a) * 340, y: ally.y + Math.sin(a) * 230, st: 'wait', v: sp * U.rand(0.85, 1.25) });
      }
      let leaked = 0, stopped = 0;
      return {
        dur: 13,
        hud: () => `Frenados: ${stopped} · Se han colado: ${leaked}/3`,
        update(dt, t, inp) {
          for (const o of as) {
            if (o.st === 'wait' && t >= o.t0) o.st = 'live';
            if (o.st !== 'live') continue;
            const dx = ally.x - o.x, dy = ally.y - o.y, d = Math.hypot(dx, dy);
            if (d < 24) { o.st = 'in'; leaked++; snd('miss'); burst(ally.x, ally.y, COL.red); continue; }
            o.x += (dx / d) * o.v * dt; o.y += (dy / d) * o.v * dt;
          }
          for (const c of inp.clicks) { const o = as.find((x) => x.st === 'live' && hit(x, c.x, c.y, 24 * ease)); if (o) { o.st = 'cc'; stopped++; snd('hit'); burst(o.x, o.y, COL.blue); pop(o.x, o.y - 20, 'Stun', COL.blue); } }
          if (leaked >= 4) return 0;
          if (as.every((o) => o.st === 'cc' || o.st === 'in')) return U.clamp(1 - leaked / 4, 0, 1);
          return null;
        },
        draw(ctx) {
          circle(ctx, ally.x, ally.y, 70, 'rgba(25,211,243,0.06)');
          sprite(ctx, this.ally || (this.ally = champByRole('ADC')), ally.x, ally.y, 20, COL.blue);
          for (const o of as) {
            if (o.st === 'live') { sprite(ctx, o.c || (o.c = rndChamp()), o.x, o.y, 15, COL.red); }
            if (o.st === 'cc') { sprite(ctx, o.c, o.x, o.y, 15, '#5F7187', 0.35); }
          }
        },
      };
    },
    // ---- Ojo al minimapa ----
    minimap(ease) {
      const box = { x: W / 2 - 150, y: 30, s: 300 };
      const rounds = 9, show = 0.75 * ease;
      const ev = [];
      for (let i = 0; i < rounds; i++) {
        const t0 = 0.6 + i * 1.15 + U.rand(0, 0.3);
        const red = { x: box.x + U.rand(20, box.s - 20), y: box.y + U.rand(20, box.s - 20) };
        const blues = Array.from({ length: 3 }, () => ({ x: box.x + U.rand(15, box.s - 15), y: box.y + U.rand(15, box.s - 15) }));
        ev.push({ t0, red, blues, st: 'wait' });
      }
      let hits = 0, mistakes = 0;
      return {
        dur: 11.8,
        hud: () => `Avisos: ${hits}/${rounds} · Errores: ${mistakes}`,
        update(dt, t, inp) {
          for (const e of ev) {
            if (e.st === 'wait' && t >= e.t0) e.st = 'live';
            if (e.st === 'live' && t > e.t0 + show) e.st = 'miss';
          }
          for (const c of inp.clicks) {
            const live = ev.find((e) => e.st === 'live');
            if (live && hit(live.red, c.x, c.y, 18 * ease)) { live.st = 'hit'; hits++; snd('hit'); burst(live.red.x, live.red.y, COL.red); pop(live.red.x, live.red.y - 16, '¡Visto!'); continue; }
            const blue = ev.some((e) => e.st !== 'wait' && e.blues.some((b) => hit(b, c.x, c.y, 12)));
            if (blue) { mistakes++; snd('miss'); }
          }
          if (t > 11.8 || ev.every((e) => e.st === 'hit' || e.st === 'miss')) return U.clamp((hits - mistakes * 0.5) / rounds, 0, 1);
          return null;
        },
        draw(ctx, t) {
          ctx.fillStyle = '#10261B'; ctx.fillRect(box.x, box.y, box.s, box.s);
          ctx.strokeStyle = COL.gold; ctx.lineWidth = 2; ctx.strokeRect(box.x, box.y, box.s, box.s);
          ctx.strokeStyle = 'rgba(25,211,243,0.35)'; ctx.lineWidth = 6;
          ctx.beginPath(); ctx.moveTo(box.x, box.y + box.s); ctx.lineTo(box.x + box.s, box.y); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 10;
          ctx.beginPath(); ctx.moveTo(box.x + 14, box.y + box.s - 14); ctx.lineTo(box.x + 14, box.y + 14); ctx.lineTo(box.x + box.s - 14, box.y + 14); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(box.x + 14, box.y + box.s - 14); ctx.lineTo(box.x + box.s - 14, box.y + box.s - 14); ctx.lineTo(box.x + box.s - 14, box.y + 14); ctx.stroke();
          const cur = ev.filter((e) => e.st !== 'wait' && t < e.t0 + 1.1).pop();
          if (cur) cur.blues.forEach((b) => circle(ctx, b.x, b.y, 8, COL.blue));
          const live = ev.find((e) => e.st === 'live');
          if (live) circle(ctx, live.red.x, live.red.y, 9, COL.red, '#fff');
        },
      };
    },

    // ---- Robo con Smite ----
    smite(ease) {
      const OBJ = [
        { n: 'Dragón infernal', col: '#F0703C' }, { n: 'Heraldo', col: '#B57BFF' }, { n: 'Dragón de océano', col: '#3CA8F0' },
        { n: 'Barón Nashor', col: '#9B5CFF' }, { n: 'Dragón ancestral', col: '#F5D08A' },
      ];
      const rounds = OBJ.length, sm = 0.16;
      let round = 0, hp = 1, state = 'fight', tEnd = 0, score = 0, msg = '', rate = 0, enemyAt = null;
      const start = () => { hp = 1; state = 'fight'; rate = U.rand(0.42, 0.6); enemyAt = null; };
      start();
      return {
        hud: () => `Objetivo ${Math.min(round + 1, rounds)}/${rounds} · Robados: ${Math.round(score * 10) / 10}`,
        update(dt, t, inp) {
          const pressed = inp.press > 0 || inp.clicks.length > 0;
          if (state === 'fight') {
            // Ráfagas de daño irregulares: a veces cae de golpe
            const burstDmg = U.chance(dt * 1.6) ? U.rand(0.03, 0.08) : 0;
            hp -= rate * dt * (hp < 0.3 ? 0.5 : 1) + (hp > 0.3 ? burstDmg : 0);
            if (hp <= sm && enemyAt == null) enemyAt = t + U.rand(0.22, 0.42) * ease;
            if (pressed) {
              if (hp <= sm) { const q = 1 - (hp / sm) * 0.25; score += q; msg = '¡Robado!'; snd('go'); burst(W / 2, 150, OBJ[round].col, 30); pop(W / 2, 110, '¡SMITE!'); }
              else { msg = 'Demasiado pronto: Smite fallido'; snd('miss'); }
              state = 'res'; tEnd = t;
            } else if (enemyAt != null && t >= enemyAt) { msg = 'El jungla rival te lo roba'; snd('miss'); state = 'res'; tEnd = t; }
            else if (hp <= 0) { msg = 'Lo matan sin ti'; state = 'res'; tEnd = t; }
          } else if (t - tEnd > 1) {
            round++;
            if (round >= rounds) return score / rounds;
            start();
          }
          return null;
        },
        draw(ctx, t) {
          const o = OBJ[Math.min(round, rounds - 1)];
          const pulse = 1 + Math.sin(t * 6) * 0.03;
          ctx.save(); ctx.translate(W / 2, 150); ctx.scale(pulse, pulse);
          const gr = ctx.createRadialGradient(0, 0, 5, 0, 0, 80); gr.addColorStop(0, o.col); gr.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, 80, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = o.col; ctx.beginPath(); ctx.moveTo(0, -46); ctx.lineTo(40, -10); ctx.lineTo(26, 38); ctx.lineTo(-26, 38); ctx.lineTo(-40, -10); ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-16, -8, 10, 6); ctx.fillRect(6, -8, 10, 6);
          ctx.restore();
          ctx.fillStyle = COL.text; ctx.font = '700 16px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(o.n, W / 2, 230);
          const bx = 120, bw = W - 240, by = 250;
          ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(bx, by, bw, 22);
          ctx.fillStyle = hp <= sm ? COL.goldL : '#C0394F'; ctx.fillRect(bx, by, bw * Math.max(0, hp), 22);
          ctx.fillStyle = COL.blue; ctx.fillRect(bx + bw * sm - 1, by - 8, 3, 38);
          ctx.fillStyle = COL.blue; ctx.font = '700 11px Inter, sans-serif'; ctx.fillText('SMITE', bx + bw * sm, by + 44);
          sprite(ctx, MG.me, 70, 300, 22, COL.blue);
          sprite(ctx, this.foe || (this.foe = champByRole('Jungle')), W - 70, 300, 22, COL.red);
          if (state === 'res') { ctx.fillStyle = msg.startsWith('¡') ? COL.goldL : COL.red; ctx.font = '800 22px Inter, sans-serif'; ctx.fillText(msg, W / 2, 60); }
          ctx.fillStyle = COL.dim; ctx.font = '500 13px Inter, sans-serif'; ctx.fillText('Espacio o toque en la pantalla', W / 2, H - 14);
        },
      };
    },
    // ---- Combo de habilidades ----
    combo(ease) {
      const KEYS = ['q', 'w', 'e', 'r'], KC = { q: '#19D3F3', w: '#3DDC84', e: '#F5D08A', r: '#F0445E' };
      const rounds = 6;
      let round = 0, seq = [], idx = 0, t0 = 0, lim = 0, state = 'play', tRes = 0, score = 0, msg = '';
      const btn = (i) => ({ x: W / 2 - 165 + i * 110, y: 270, w: 90, h: 60 });
      const start = (t) => {
        const len = 3 + Math.min(3, Math.floor(round / 2));
        seq = Array.from({ length: len }, () => U.pick(KEYS));
        if (seq.length > 3 && !seq.includes('r')) seq[seq.length - 1] = 'r';
        idx = 0; t0 = t; lim = (0.9 + len * 0.45) * ease; state = 'play';
      };
      start(0.3);
      return {
        hud: () => `Combo ${Math.min(round + 1, rounds)}/${rounds}`,
        update(dt, t, inp) {
          if (state === 'play') {
            const ins = inp.typed.filter((k) => KEYS.includes(k));
            for (const c of inp.clicks) KEYS.forEach((k, i) => { const b = btn(i); if (c.x >= b.x && c.x <= b.x + b.w && c.y >= b.y && c.y <= b.y + b.h) ins.push(k); });
            for (const k of ins) {
              if (state !== 'play') break;
              if (k === seq[idx]) { idx++; snd('hit'); const b = btn(KEYS.indexOf(k)); burst(b.x + b.w / 2, b.y, KC[k], 8); }
              else { state = 'res'; msg = 'Combo roto'; snd('miss'); tRes = t; }
              if (idx >= seq.length) { const left = 1 - (t - t0) / lim; score += 0.7 + 0.3 * Math.max(0, left); state = 'res'; msg = '¡Combo completo!'; snd('go'); burst(W / 2, 140, COL.goldL, 26); tRes = t; }
            }
            if (state === 'play' && t - t0 > lim) { state = 'res'; msg = 'Demasiado lento'; snd('miss'); tRes = t; }
          } else if (t - tRes > 0.8) {
            round++;
            if (round >= rounds) return score / rounds;
            start(t);
          }
          this.t = t;
          return null;
        },
        draw(ctx, t) {
          const n = seq.length, gap = 74, x0 = W / 2 - ((n - 1) * gap) / 2;
          seq.forEach((k, i) => {
            const x = x0 + i * gap, y = 120, done = i < idx;
            ctx.fillStyle = done ? 'rgba(200,155,60,0.25)' : 'rgba(5,8,15,0.7)';
            ctx.strokeStyle = done ? COL.gold : i === idx && state === 'play' ? KC[k] : 'rgba(255,255,255,0.2)';
            ctx.lineWidth = i === idx && state === 'play' ? 3 : 2;
            ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - 28, y - 28, 56, 56, 8) : ctx.rect(x - 28, y - 28, 56, 56); ctx.fill(); ctx.stroke();
            ctx.fillStyle = done ? COL.gold : KC[k]; ctx.font = '800 26px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(k.toUpperCase(), x, y + 9);
          });
          if (state === 'play') {
            const k = 1 - (t - t0) / lim;
            ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(W / 2 - 150, 175, 300, 6);
            ctx.fillStyle = k > 0.35 ? COL.blue : COL.red; ctx.fillRect(W / 2 - 150, 175, 300 * Math.max(0, k), 6);
          } else { ctx.fillStyle = msg.startsWith('¡') ? COL.goldL : COL.red; ctx.font = '800 22px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(msg, W / 2, 60); }
          KEYS.forEach((k, i) => {
            const b = btn(i);
            ctx.fillStyle = 'rgba(5,8,15,0.75)'; ctx.fillRect(b.x, b.y, b.w, b.h);
            ctx.strokeStyle = KC[k]; ctx.lineWidth = 2; ctx.strokeRect(b.x, b.y, b.w, b.h);
            ctx.fillStyle = KC[k]; ctx.font = '800 22px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(k.toUpperCase(), b.x + b.w / 2, b.y + 38);
          });
        },
      };
    },
    // ---- Kiteo ----
    kite(ease) {
      const me = { x: 140, y: H / 2, r: 16, hp: 3, tx: null, ty: null };
      const range = 190, cd = 0.85 / ease, sp = 150 * ease;
      let foe = null, killed = 0, dealt = 0, ready = 0, rooted = 0, shots = [], spawned = 0, flashT = -9;
      const total = 3, hits = 5;
      const spawn = () => { spawned++; foe = { x: W - 60, y: U.rand(80, H - 80), r: 18, hp: hits, v: U.rand(92, 108) / ease + spawned * 6, c: rndChamp() }; };
      spawn();
      return {
        dur: 13,
        hud: () => `Derribados: ${killed}/${total} · Vida: ${'♥'.repeat(Math.max(0, me.hp))}`,
        update(dt, t, inp) {
          ready = Math.max(0, ready - dt); rooted = Math.max(0, rooted - dt);
          for (const c of inp.clicks) {
            if (foe && hit(foe, c.x, c.y, foe.r + 12)) {
              const d = Math.hypot(foe.x - me.x, foe.y - me.y);
              if (ready <= 0 && d <= range) { ready = cd; rooted = 0.14; shots.push({ x: me.x, y: me.y, f: foe }); snd('hit'); }
              else if (d > range) { me.tx = foe.x; me.ty = foe.y; }
            } else { me.tx = c.x; me.ty = c.y; }
          }
          let dx = 0, dy = 0;
          if (inp.keys.ArrowLeft) dx--; if (inp.keys.ArrowRight) dx++; if (inp.keys.ArrowUp) dy--; if (inp.keys.ArrowDown) dy++;
          if (!rooted) {
            if (dx || dy) { const n = Math.hypot(dx, dy); me.x += (dx / n) * sp * dt; me.y += (dy / n) * sp * dt; me.tx = null; }
            else if (me.tx != null) { const vx = me.tx - me.x, vy = me.ty - me.y, d = Math.hypot(vx, vy); if (d < 3) me.tx = null; else { const s = Math.min(d, sp * dt); me.x += (vx / d) * s; me.y += (vy / d) * s; } }
          }
          me.x = U.clamp(me.x, 20, W - 20); me.y = U.clamp(me.y, 40, H - 20);
          for (const s of shots) {
            const d = Math.hypot(s.f.x - s.x, s.f.y - s.y);
            if (d < 12) { s.done = true; if (s.f === foe) { foe.hp--; dealt++; burst(foe.x, foe.y, COL.goldL, 8); if (foe.hp <= 0) { killed++; snd('go'); burst(foe.x, foe.y, COL.red, 26); pop(foe.x, foe.y - 24, '¡Derribado!'); foe = null; } } }
            else { s.x += ((s.f.x - s.x) / d) * 700 * dt; s.y += ((s.f.y - s.y) / d) * 700 * dt; }
          }
          shots = shots.filter((s) => !s.done);
          if (!foe && spawned < total) spawn();
          if (foe) {
            const vx = me.x - foe.x, vy = me.y - foe.y, d = Math.hypot(vx, vy);
            if (d < me.r + foe.r) { me.hp--; flashT = t; snd('miss'); burst(me.x, me.y, COL.red, 16); foe.x -= (vx / d) * 120; foe.y -= (vy / d) * 120; foe.stun = 0.6; }
            if (foe.stun > 0) foe.stun -= dt; else { foe.x += (vx / d) * foe.v * dt; foe.y += (vy / d) * foe.v * dt; }
          }
          const sc = (killed * hits + (foe ? hits - foe.hp : 0)) / (total * hits) * 0.75 + (me.hp / 3) * 0.25;
          if (me.hp <= 0) return sc * 0.5;
          if (killed >= total) return sc + (13 - t) / 60;
          if (t > 13) return sc;
          return null;
        },
        draw(ctx, t) {
          ctx.strokeStyle = 'rgba(25,211,243,0.18)'; ctx.lineWidth = 1; ctx.setLineDash([6, 6]);
          ctx.beginPath(); ctx.arc(me.x, me.y, range, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
          if (me.tx != null) { ctx.strokeStyle = COL.green; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(me.tx, me.ty, 7, 0, Math.PI * 2); ctx.stroke(); }
          if (foe) {
            sprite(ctx, foe.c, foe.x, foe.y, foe.r, COL.red);
            ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(foe.x - 22, foe.y - 32, 44, 6);
            ctx.fillStyle = COL.red; ctx.fillRect(foe.x - 22, foe.y - 32, 44 * foe.hp / hits, 6);
          }
          for (const s of shots) circle(ctx, s.x, s.y, 4, COL.goldL);
          sprite(ctx, MG.me, me.x, me.y, me.r, t - flashT < 0.3 ? COL.red : COL.blue);
          ctx.strokeStyle = ready <= 0 ? COL.goldL : 'rgba(245,208,138,0.25)'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(me.x, me.y, me.r + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - ready / cd)); ctx.stroke();
        },
      };
    },
    // ---- Ruta de jungla ----
    jungle(ease) {
      const rounds = 3, perRound = 6.5 * ease, base = { x: 70, y: H - 60 };
      const NAMES = ['Azul', 'Lobos', 'Gromp', 'Rojo', 'Picos', 'Krugs'];
      let round = 0, camps = [], path = [], t0 = 0, state = 'play', tRes = 0, score = 0, msg = '';
      const len = (seq) => { let p = base, L = 0; for (const c of seq) { L += Math.hypot(c.x - p.x, c.y - p.y); p = c; } return L; };
      const perms = (arr) => arr.length <= 1 ? [arr] : arr.flatMap((x, i) => perms(arr.slice(0, i).concat(arr.slice(i + 1))).map((r) => [x].concat(r)));
      let best = 1;
      const start = (t) => {
        camps = [];
        const n = 5;
        while (camps.length < n) {
          const c = { x: U.rand(150, W - 50), y: U.rand(50, H - 40) };
          if (camps.every((o) => Math.hypot(o.x - c.x, o.y - c.y) > 85)) camps.push(Object.assign(c, { n: NAMES[camps.length] }));
        }
        best = Math.min(...perms(camps).map(len));
        path = []; t0 = t; state = 'play';
      };
      start(0.3);
      return {
        hud: () => `Ruta ${Math.min(round + 1, rounds)}/${rounds} · Campamentos ${path.length}/${camps.length}`,
        update(dt, t, inp) {
          if (state === 'play') {
            for (const c of inp.clicks) {
              const k = camps.find((o) => !path.includes(o) && hit(o, c.x, c.y, 28));
              if (k) { path.push(k); snd('hit'); burst(k.x, k.y, COL.green, 10); }
            }
            if (path.length === camps.length) {
              const q = U.clamp(best / len(path), 0, 1);
              const sc = Math.pow(q, 3);
              score += sc; msg = q > 0.995 ? '¡Ruta perfecta!' : `${Math.round(q * 100)} % de eficiencia`; snd(q > 0.95 ? 'go' : 'beep'); state = 'res'; tRes = t;
            } else if (t - t0 > perRound) {
              score += path.length ? Math.pow(U.clamp(best / (len(path) + (camps.length - path.length) * 150), 0, 1), 3) * 0.5 : 0;
              msg = 'Se te acabó el tiempo'; snd('miss'); state = 'res'; tRes = t;
            }
          } else if (t - tRes > 1.4) {
            round++;
            if (round >= rounds) return score / rounds;
            start(t);
          }
          return null;
        },
        draw(ctx, t) {
          ctx.fillStyle = 'rgba(16,38,27,0.55)'; ctx.fillRect(0, 0, W, H);
          circle(ctx, base.x, base.y, 22, 'rgba(25,211,243,0.25)', COL.blue);
          ctx.fillStyle = COL.blue; ctx.font = '700 11px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('BASE', base.x, base.y + 4);
          ctx.strokeStyle = COL.goldL; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(base.x, base.y);
          path.forEach((c) => ctx.lineTo(c.x, c.y)); ctx.stroke();
          camps.forEach((c) => {
            const i = path.indexOf(c);
            circle(ctx, c.x, c.y, 22, i >= 0 ? 'rgba(200,155,60,0.35)' : 'rgba(61,220,132,0.15)', i >= 0 ? COL.gold : COL.green);
            ctx.fillStyle = COL.text; ctx.font = '700 12px Inter, sans-serif'; ctx.textAlign = 'center';
            ctx.fillText(i >= 0 ? String(i + 1) : '', c.x, c.y + 5);
            ctx.fillStyle = COL.dim; ctx.font = '500 11px Inter, sans-serif'; ctx.fillText(c.n, c.x, c.y + 36);
          });
          if (state === 'play') {
            const k = 1 - (t - t0) / perRound;
            ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(W - 170, 14, 150, 6);
            ctx.fillStyle = k > 0.3 ? COL.green : COL.red; ctx.fillRect(W - 170, 14, 150 * Math.max(0, k), 6);
          } else { ctx.fillStyle = COL.goldL; ctx.font = '800 22px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(msg, W / 2, 34); }
        },
      };
    },
    // ---- Congelar la oleada ----
    freeze(ease) {
      const zone = [0.24, 0.24 + 0.15 * ease], dur = 11;
      let p = 0.5, inZone = 0, total = 0, force = 0, nextF = 0, crashed = 0, wasIn = false;
      return {
        dur,
        hud: () => `Oleada controlada: ${total ? Math.round((inZone / total) * 100) : 0} %`,
        update(dt, t, inp) {
          const hold = inp.down || inp.keys[' '] || inp.keys.Spacebar;
          if (t > nextF) { force = U.rand(-0.06, 0.06); nextF = t + U.rand(0.8, 1.6); }
          p += (hold ? 0.17 : -0.12) * dt + force * dt;
          p = U.clamp(p, 0, 1);
          if (p <= 0.02 && t - crashed > 1) { crashed = t; snd('miss'); burst(60, 190, COL.red, 14); pop(90, 160, 'Choca con tu torre', COL.red); }
          if (t > 0.6) { total += dt; const iz = p >= zone[0] && p <= zone[1]; if (iz) inZone += dt; if (iz && !wasIn) snd('beep'); wasIn = iz; }
          if (t > dur) return U.clamp((inZone / total) * 1.15, 0, 1);
          this.hold = hold;
          return null;
        },
        draw(ctx, t) {
          const lx = 50, lw = W - 100, ly = 190;
          ctx.fillStyle = '#1C2A3A'; ctx.fillRect(lx, ly - 40, lw, 80);
          ctx.fillStyle = 'rgba(200,155,60,0.22)'; ctx.fillRect(lx + lw * zone[0], ly - 40, lw * (zone[1] - zone[0]), 80);
          ctx.strokeStyle = COL.gold; ctx.lineWidth = 1; ctx.strokeRect(lx + lw * zone[0], ly - 40, lw * (zone[1] - zone[0]), 80);
          // Torres
          ctx.fillStyle = COL.blue; ctx.fillRect(lx - 30, ly - 30, 22, 60);
          ctx.fillStyle = COL.red; ctx.fillRect(lx + lw + 8, ly - 30, 22, 60);
          const x = lx + lw * p;
          for (let i = 0; i < 3; i++) minion(ctx, x - 22 - i * 16, ly - 10 + (i % 2) * 22, '#2E7FBF', 0.7);
          for (let i = 0; i < 4; i++) minion(ctx, x + 22 + i * 16, ly - 10 + (i % 2) * 22, '#B8344A', 0.7);
          ctx.strokeStyle = COL.goldL; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, ly - 48); ctx.lineTo(x, ly + 48); ctx.stroke();
          sprite(ctx, MG.me, lx + lw * zone[0] - 30, ly + 78, 18, COL.blue);
          ctx.fillStyle = COL.dim; ctx.font = '500 12px Inter, sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('Tu torre', lx - 19, ly + 50); ctx.fillText('Torre rival', lx + lw + 19, ly + 50);
          ctx.fillStyle = this.hold ? COL.goldL : COL.text; ctx.font = '700 14px Inter, sans-serif';
          ctx.fillText(this.hold ? 'Golpeando la oleada…' : 'Dejando venir la oleada', W / 2, 90);
          ctx.fillStyle = COL.dim; ctx.font = '500 13px Inter, sans-serif'; ctx.fillText('Mantén pulsado para golpear · suelta para congelar', W / 2, H - 16);
        },
      };
    },
    // ---- Elegir objetivo en una pelea ----
    teamfight(ease) {
      const ROLES = [['Top', 0.45, 'Luchador'], ['Jungle', 0.6, 'Jungla'], ['Mid', 0.9, 'Medio'], ['ADC', 1, 'Tirador'], ['Support', 0.35, 'Apoyo']];
      const me = { x: 110, y: H / 2 }, range = 250 * Math.min(1.1, ease);
      const rounds = 5, per = 3 * ease;
      let round = 0, foes = [], t0 = 0, state = 'play', tRes = 0, score = 0, msg = '', best = null, chosen = null;
      const val = (f) => f.w * (1.45 - f.hp) * (f.inR ? 1 : 0.08) * (f.shield ? 0.45 : 1);
      const start = (t) => {
        foes = ROLES.map(([role, w, lab], i) => {
          const x = U.rand(250, W - 130), y = 50 + i * 62 + U.rand(-10, 10);
          return { role, w, lab, x, y, hp: U.pick([1, 0.85, 0.6, 0.4, 0.25, 0.15]), shield: U.chance(0.18), c: champByRole(role) };
        });
        foes.forEach((f) => { f.inR = Math.hypot(f.x - me.x, f.y - me.y) <= range; });
        if (!foes.some((f) => f.inR)) { const f = U.pick(foes); f.x = me.x + range * 0.5; f.inR = Math.hypot(f.x - me.x, f.y - me.y) <= range; }
        best = foes.reduce((a, b) => (val(b) > val(a) ? b : a));
        t0 = t; state = 'play'; chosen = null;
      };
      start(0.3);
      return {
        hud: () => `Pelea ${Math.min(round + 1, rounds)}/${rounds}`,
        update(dt, t, inp) {
          if (state === 'play') {
            for (const c of inp.clicks) {
              const f = foes.find((o) => hit(o, c.x, c.y, 26));
              if (!f) continue;
              chosen = f;
              const q = val(f) / val(best);
              const sc = q >= 0.99 ? 1 : U.clamp(q, 0, 1) * 0.6;
              score += sc * (1 - Math.min(0.25, (t - t0) / per * 0.25));
              msg = q >= 0.99 ? '¡Objetivo correcto!' : f.inR ? 'Había un objetivo mejor' : 'Está fuera de tu alcance';
              snd(q >= 0.99 ? 'go' : 'miss'); if (q >= 0.99) burst(f.x, f.y, COL.goldL, 22);
              state = 'res'; tRes = t; break;
            }
            if (state === 'play' && t - t0 > per) { msg = 'Has dudado demasiado'; snd('miss'); state = 'res'; tRes = t; }
          } else if (t - tRes > 1.3) {
            round++;
            if (round >= rounds) return score / rounds;
            start(t);
          }
          return null;
        },
        draw(ctx, t) {
          ctx.strokeStyle = 'rgba(25,211,243,0.35)'; ctx.fillStyle = 'rgba(25,211,243,0.05)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(me.x, me.y, range, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          sprite(ctx, MG.me, me.x, me.y, 22, COL.blue);
          for (const f of foes) {
            const show = state === 'res' && f === best;
            sprite(ctx, f.c, f.x, f.y, 20, show ? COL.goldL : f === chosen ? COL.text : COL.red, f.inR ? 1 : 0.55);
            if (f.shield) { ctx.strokeStyle = '#E6F2FF'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(f.x, f.y, 25, 0, Math.PI * 2); ctx.stroke(); }
            ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(f.x - 22, f.y - 32, 44, 6);
            ctx.fillStyle = f.hp < 0.35 ? COL.goldL : COL.red; ctx.fillRect(f.x - 22, f.y - 32, 44 * f.hp, 6);
            ctx.fillStyle = COL.text; ctx.font = '600 11px Inter, sans-serif'; ctx.textAlign = 'left';
            ctx.fillText(`${f.lab}${f.shield ? ' · escudo' : ''}`, f.x + 28, f.y + 4);
          }
          if (state === 'play') {
            const k = 1 - (t - t0) / per;
            ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(20, H - 20, 180, 6);
            ctx.fillStyle = k > 0.3 ? COL.blue : COL.red; ctx.fillRect(20, H - 20, 180 * Math.max(0, k), 6);
          } else { ctx.fillStyle = msg.startsWith('¡') ? COL.goldL : COL.red; ctx.font = '800 20px Inter, sans-serif'; ctx.textAlign = 'left'; ctx.fillText(msg, 20, H - 30); }
        },
      };
    },
  };

  RC.MG = MG;
})(window.RC);
