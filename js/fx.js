/* Efectos: sonido sintetizado, contadores animados, confeti, colores de equipo e iconos (rol, rango, acciones). */
(function (RC) {
  const { U } = RC;
  const FX = {};

  // ---------- Sonido (Web Audio, sin archivos) ----------
  let ctx = null;
  FX.soundOn = () => { try { return localStorage.getItem('rc_sound') !== 'off'; } catch (e) { return true; } };
  FX.toggleSound = () => { const on = !FX.soundOn(); try { localStorage.setItem('rc_sound', on ? 'on' : 'off'); } catch (e) { /* nada */ } return on; };
  function ac() {
    if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ctx = new A(); }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type = 'sine', vol = 0.12, when = 0, slide = 0) {
    const a = ac();
    if (!a) return;
    const t = a.currentTime + when;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  const SFX = {
    click: () => tone(660, 0.06, 'triangle', 0.05),
    train: () => { tone(520, 0.08, 'triangle', 0.07); tone(780, 0.1, 'triangle', 0.06, 0.06); },
    coin: () => { tone(988, 0.07, 'square', 0.04); tone(1319, 0.12, 'square', 0.04, 0.07); },
    advance: () => tone(220, 0.25, 'sawtooth', 0.04, 0, 220),
    win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, 'triangle', 0.08, i * 0.09)),
    loss: () => [392, 330, 262].forEach((f, i) => tone(f, 0.22, 'sine', 0.07, i * 0.12)),
    title: () => [523, 659, 784, 1046, 784, 1046, 1319].forEach((f, i) => tone(f, 0.22, 'triangle', 0.09, i * 0.11)),
    hit: () => tone(880, 0.07, 'square', 0.05, 0, 300),
    miss: () => tone(160, 0.12, 'sawtooth', 0.05, 0, -60),
    beep: () => tone(740, 0.1, 'sine', 0.07),
    go: () => tone(1046, 0.18, 'sine', 0.08),
    level: () => [659, 880, 1175].forEach((f, i) => tone(f, 0.15, 'triangle', 0.08, i * 0.08)),
  };
  FX.sfx = (name) => { if (!FX.soundOn()) return; try { (SFX[name] || SFX.click)(); } catch (e) { /* sin audio */ } };

  // ---------- Contadores animados ----------
  const reduce = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  FX.countUp = function (el, from, to, fmt, ms = 700) {
    if (!el || reduce() || from === to || !isFinite(from)) { if (el) el.textContent = fmt(to); return; }
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      const e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(from + (to - from) * e);
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  // ---------- Confeti ----------
  FX.confetti = function (host) {
    if (reduce() || !host) return;
    const cv = document.createElement('canvas');
    cv.className = 'confetti';
    host.appendChild(cv);
    const r = host.getBoundingClientRect();
    cv.width = r.width; cv.height = r.height;
    const c = cv.getContext('2d');
    const cols = ['#F5D08A', '#C89B3C', '#19D3F3', '#F3ECDC', '#F0445E'];
    const parts = Array.from({ length: 140 }, () => ({ x: Math.random() * cv.width, y: -20 - Math.random() * cv.height * 0.5, vx: U.rand(-1.5, 1.5), vy: U.rand(2, 5), s: U.rand(4, 9), a: U.rand(0, 6), va: U.rand(-0.2, 0.2), col: U.pick(cols) }));
    let t = 0;
    const step = () => {
      c.clearRect(0, 0, cv.width, cv.height);
      for (const p of parts) {
        p.x += p.vx; p.y += p.vy; p.a += p.va; p.vy += 0.03;
        c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.fillStyle = p.col; c.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); c.restore();
      }
      if (t++ < 260) requestAnimationFrame(step); else cv.remove();
    };
    requestAnimationFrame(step);
  };

  // ---------- Color principal de cada logo ----------
  FX.teamColors = {};
  FX.computeTeamColors = function () {
    const D = RC.D;
    const cv = document.createElement('canvas');
    cv.width = cv.height = 24;
    const c = cv.getContext('2d', { willReadFrequently: true });
    const jobs = Object.values(D.teams).filter((t) => t.logo && D.logo(t.logo)).map((t) => new Promise((res) => {
      const img = new Image();
      img.onload = () => {
        try {
          c.clearRect(0, 0, 24, 24); c.drawImage(img, 0, 0, 24, 24);
          const d = c.getImageData(0, 0, 24, 24).data;
          let best = null, bestScore = -1;
          const buckets = {};
          for (let i = 0; i < d.length; i += 4) {
            if (d[i + 3] < 128) continue;
            const r = d[i], g = d[i + 1], b = d[i + 2];
            const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
            const sat = mx ? (mx - mn) / mx : 0;
            if (mx < 50 || (sat < 0.25 && mx > 200)) continue;
            const key = `${r >> 5},${g >> 5},${b >> 5}`;
            const bk = (buckets[key] = buckets[key] || { n: 0, r: 0, g: 0, b: 0, sat: 0 });
            bk.n++; bk.r += r; bk.g += g; bk.b += b; bk.sat += sat;
          }
          for (const bk of Object.values(buckets)) { const sc = bk.n * (0.4 + bk.sat / bk.n); if (sc > bestScore) { bestScore = sc; best = bk; } }
          if (best) FX.teamColors[t.name] = `rgb(${Math.round(best.r / best.n)},${Math.round(best.g / best.n)},${Math.round(best.b / best.n)})`;
        } catch (e) { /* nada */ }
        res();
      };
      img.onerror = () => res();
      img.src = D.logo(t.logo);
    }));
    return Promise.all(jobs);
  };
  FX.teamColor = (team) => (team && (FX.teamColors[team.name] || team.color)) || '#C89B3C';

  // ---------- Iconos ----------
  const svg = (inner, vb = '0 0 24 24', cls = 'ic') => `<svg class="${cls}" viewBox="${vb}" aria-hidden="true">${inner}</svg>`;
  FX.roleIcon = function (role, size = 18) {
    const p = {
      Top: '<path d="M3 3h13l-4 4H7v5l-4 4z" fill="currentColor"/><path d="M21 21H8l4-4h5v-5l4-4z" fill="currentColor" opacity=".35"/>',
      Jungle: '<path d="M12 2c2 4 6 5 6 10a6 6 0 0 1-12 0c0-5 4-6 6-10zm0 8c-1 2-3 3-3 5a3 3 0 0 0 6 0c0-2-2-3-3-5z" fill="currentColor"/>',
      Mid: '<path d="M3 21 21 3" stroke="currentColor" stroke-width="3"/><path d="M3 3h8L3 11zM21 21h-8l8-8z" fill="currentColor" opacity=".35"/>',
      ADC: '<path d="M21 21H8l4-4h5v-5l4-4z" fill="currentColor"/><path d="M3 3h13l-4 4H7v5l-4 4z" fill="currentColor" opacity=".35"/>',
      Support: '<path d="M12 3 9 7h6zM4 8h16l-3 4h-3l-2 9-2-9H7z" fill="currentColor"/>',
    }[role] || '';
    return `<span class="role-ic" style="--s:${size}px" title="${RC.C.ROLE_ES[role] || role}">${svg(p)}</span>`;
  };
  const TIER_COL = { iron: '#6B6B73', bronze: '#A0683C', silver: '#9FB0C3', gold: '#E2B74B', plat: '#3FB7A6', emerald: '#2FC06B', diamond: '#5A8CF0', master: '#B45AF0', gm: '#F0445E', chall: '#F5D08A' };
  FX.rankEmblem = function (tier, size = 34) {
    const col = TIER_COL[tier] || '#9FB0C3';
    const gems = { master: 1, gm: 2, chall: 3 }[tier] || 0;
    return `<span class="rank-em" style="--s:${size}px" title="${tier}">${svg(`<defs><linearGradient id="rg-${tier}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".45" stop-color="${col}"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></linearGradient></defs>
      <path d="M20 3 33 10v14L20 37 7 24V10z" fill="url(#rg-${tier})" stroke="${col}" stroke-width="1.5"/><path d="M20 9 28 13.5v9L20 30l-8-7.5v-9z" fill="#0A111C" opacity=".55"/>
      <path d="M20 12 25 15v6l-5 5-5-5v-6z" fill="${col}"/>${gems ? Array.from({ length: gems }, (_, i) => `<circle cx="${20 + (i - (gems - 1) / 2) * 6}" cy="5.5" r="2.2" fill="#fff"/>`).join('') : ''}`, '0 0 40 40')}</span>`;
  };
  const AI = {
    train_mec: '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/><path d="M12 1v5M12 18v5M1 12h5M18 12h5" stroke="currentColor" stroke-width="2"/>',
    train_farm: '<path d="M6 20 18 4" stroke="currentColor" stroke-width="2.5"/><path d="M15 3h6v6z" fill="currentColor"/><circle cx="7" cy="17" r="3.5" fill="currentColor" opacity=".4"/>',
    vods: '<rect x="2" y="4" width="20" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 8v6l5-3z" fill="currentColor"/><path d="M7 21h10" stroke="currentColor" stroke-width="2"/>',
    map: '<path d="M3 6 9 3l6 3 6-3v15l-6 3-6-3-6 3z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 3v15M15 6v15" stroke="currentColor" stroke-width="1.5" opacity=".6"/>',
    mental: '<path d="M12 21c-5-3-8-6-8-10a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 4-3 7-8 10z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 12h2l1-2 2 4 1-2h2" stroke="currentColor" stroke-width="1.6" fill="none"/>',
    scrim: '<circle cx="8" cy="8" r="3" fill="currentColor"/><circle cx="16" cy="8" r="3" fill="currentColor" opacity=".6"/><path d="M2 20c0-4 3-6 6-6s6 2 6 6M12 20c0-4 2-6 4-6 3 0 6 2 6 6" stroke="currentColor" stroke-width="2" fill="none"/>',
    premade: '<circle cx="8" cy="8" r="3" fill="currentColor"/><circle cx="16" cy="8" r="3" fill="currentColor" opacity=".6"/><path d="M2 20c0-4 3-6 6-6s6 2 6 6M12 20c0-4 2-6 4-6 3 0 6 2 6 6" stroke="currentColor" stroke-width="2" fill="none"/>',
    champ: '<path d="M12 2 4 6v6c0 5 4 8 8 10 4-2 8-5 8-10V6z" fill="none" stroke="currentColor" stroke-width="2"/><path d="m9 12 2 2 4-4" stroke="currentColor" stroke-width="2" fill="none"/>',
    soloq: '<path d="M12 2 20 7v10l-8 5-8-5V7z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7v10M8 10l4-3 4 3" stroke="currentColor" stroke-width="2" fill="none"/>',
    stream: '<rect x="2" y="5" width="15" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="m17 9 5-3v10l-5-3z" fill="currentColor"/><circle cx="6" cy="9" r="1.5" fill="#F0445E"/>',
    rest: '<path d="M20 15A8 8 0 1 1 10 4a6 6 0 0 0 10 11z" fill="currentColor"/>',
    promo: '<path d="M3 10v4l13 5V5zM16 8a4 4 0 0 1 0 8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M6 14v5h3v-4" stroke="currentColor" stroke-width="2" fill="none"/>',
  };
  FX.actionIcon = (id) => (AI[id] ? `<span class="act-ic">${svg(AI[id])}</span>` : '');
  FX.trophy = (size = 120) => `<span class="trophy" style="--s:${size}px">${svg('<defs><linearGradient id="trg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF3C9"/><stop offset=".4" stop-color="#F5D08A"/><stop offset="1" stop-color="#8A6424"/></linearGradient></defs><path d="M14 6h36v8c0 12-7 20-18 22-11-2-18-10-18-22z" fill="url(#trg)"/><path d="M14 10H6c0 9 5 14 12 15M50 10h8c0 9-5 14-12 15" stroke="#C89B3C" stroke-width="3" fill="none"/><path d="M28 36h8v8h-8z" fill="#C89B3C"/><path d="M20 44h24l3 10H17z" fill="url(#trg)"/><path d="M27 16l5-4 5 4-5 10z" fill="#19D3F3" opacity=".8"/>', '0 0 64 64')}</span>`;

  // Ilustración (splash) de un campeón: archivo local reducido
  // Las ilustraciones se guardan ya decodificadas para que no parpadeen al redibujar
  const SPL = {};
  FX.splash = (id) => {
    if (!id) return '';
    const src = `assets/splash/${id}.webp`;
    if (!SPL[id] && typeof Image !== 'undefined') { SPL[id] = new Image(); SPL[id].src = src; if (SPL[id].decode) SPL[id].decode().catch(() => {}); }
    return src;
  };
  FX.mainChamp = (S) => { const top = Object.entries(S.pl.stats.champs).sort((a, b) => b[1] - a[1])[0]; return top ? top[0] : S.pl.pool[0]; };

  RC.FX = FX;
})(window.RC);
