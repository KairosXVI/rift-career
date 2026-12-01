/* Trofeos y premios: catálogo, emblemas (SVG), clasificación de títulos, leyendas reales y Salón de la fama. */
(function (RC) {
  const { C, U } = RC;
  const TR = {};

  // ---------- Catálogo ----------
  TR.INTL = [
    { id: 'worlds', name: 'Worlds', full: 'Campeonato del Mundo', col: '#D9E3EE', shape: 'cup', mult: 6 },
    { id: 'msi', name: 'MSI', full: 'Mid-Season Invitational', col: '#F5D08A', shape: 'spire', mult: 3 },
    { id: 'ewc', name: 'Esports World Cup', full: 'Torneo de verano de los mejores equipos', col: '#3DDC84', shape: 'globe', mult: 2 },
    { id: 'fs', name: 'First Stand', full: 'Torneo internacional de principio de año', col: '#F0703C', shape: 'banner', mult: 2 },
    { id: 'emea', name: 'EMEA Masters', full: 'Torneo de las ligas regionales de Europa', col: '#B57BFF', shape: 'star', mult: 1 },
  ];
  TR.LCOL = {
    LCK: '#3D7BFF', LPL: '#E5484D', LEC: '#13C2B5', LCS: '#4F86F7', LCP: '#F28C28', CBLOL: '#2DBE60', LCKC: '#7D95FF', LDL: '#F06A6F',
    VCS: '#E0B341', PCS: '#9C6ADE', NACL: '#6C8DC9', LES: '#E2523C', LFL: '#3C66E2', PL: '#B34CE0', NLC: '#3CB2E2', TCL: '#C7362E', LLA: '#E2A93C',
  };
  TR.AWARDS = [
    { id: 'wmvp', name: 'MVP de las Worlds', icon: 'star', col: '#D9E3EE', desc: 'Mejor jugador de las Worlds que ganas.' },
    { id: 'poy', name: 'Jugador del año', icon: 'crown', col: '#F5D08A', desc: 'Número 1 del ranking mundial de fin de año.' },
    { id: 'msimvp', name: 'MVP del MSI', icon: 'star', col: '#F5D08A', desc: 'Mejor jugador del MSI que ganas.' },
    { id: 'fsmvp', name: 'MVP de First Stand', icon: 'star', col: '#F0703C', desc: 'Mejor jugador del First Stand que ganas.' },
    { id: 'mvp', name: 'MVP de liga', icon: 'star', col: '#19D3F3', desc: 'Mejor jugador de un split de tu liga.' },
    { id: 'allpro', name: 'Equipo ideal', icon: 'laurel', col: '#3DDC84', desc: 'Mejor de tu rol en un split.' },
    { id: 'top20', name: 'Top 20 del año', icon: 'top', col: '#C89B3C', desc: 'Entre los 20 mejores jugadores del mundo al acabar el año.' },
    { id: 'rookie', name: 'Novato del año', icon: 'sprout', col: '#8BE28B', desc: 'Gran primera temporada como profesional.' },
    { id: 'hof', name: 'Salón de la fama', icon: 'pillar', col: '#F5D08A', desc: 'Al retirarte, si tu carrera es legendaria.' },
  ];
  TR.award = (id) => TR.AWARDS.find((a) => a.id === id);
  TR.intl = (id) => TR.INTL.find((x) => x.id === id);
  TR.compName = (id) => (TR.intl(id) ? TR.intl(id).name : C.LEAGUES[id] ? C.LEAGUES[id].name : id);
  TR.compFull = (id) => (TR.intl(id) ? TR.intl(id).full : C.LEAGUES[id] ? C.LEAGUES[id].full : id);

  // ---------- Clasificar títulos y premios (también los de partidas antiguas) ----------
  const INTL_PRE = [['Worlds', 'worlds'], ['MSI', 'msi'], ['Esports World Cup', 'ewc'], ['First Stand', 'fs'], ['EMEA Masters', 'emea']];
  const LG_BY_NAME = () => Object.keys(C.LEAGUES).map((id) => [C.LEAGUES[id].name, id]).sort((a, b) => b[0].length - a[0].length);
  TR.titleComp = function (t) {
    if (t.comp) return t.comp;
    for (const [p, id] of INTL_PRE) if (t.name.startsWith(p + ' ')) return id;
    for (const [n, id] of LG_BY_NAME()) if (t.name.startsWith(n + ' ')) return id;
    return 'other';
  };
  TR.titleSplit = (t) => t.split || ((t.name.match(/ (Winter|Spring|Summer) /) || [])[1] || '');
  TR.awardKind = function (a) {
    if (a.kind) return a.kind;
    if (a.name.startsWith('MVP de las Worlds')) return 'wmvp';
    if (a.name.startsWith('MVP de la ')) return 'mvp';
    if (a.name.startsWith('Equipo ideal')) return 'allpro';
    return 'other';
  };
  TR.isIntl = (comp) => !!TR.intl(comp);

  // Seguidores por premio: un mínimo y un % de los que ya tienes
  // [mínimo, % de tus seguidores, tope de la parte proporcional]
  const AWARD_FANS = {
    allpro: [6000, 0.012, 40000], mvp: [30000, 0.04, 150000], msimvp: [80000, 0.06, 400000], fsmvp: [50000, 0.05, 250000], wmvp: [250000, 0.12, 1200000],
    rookie: [40000, 0.06, 120000], top20: [20000, 0.02, 60000], poy: [200000, 0.1, 800000], hof: [500000, 0.1, 2000000],
  };
  TR.awardFans = function (S, kind, tier = 1) {
    const [b, pct, cap] = AWARD_FANS[kind] || [10000, 0.02, 100000];
    const t = kind === 'mvp' || kind === 'allpro' ? 1 / Math.max(1, tier) ** 0.6 : 1;
    return Math.round((b + Math.min(cap, S.pl.fans * pct)) * t / 100) * 100;
  };

  // Prima por título: múltiplo de la prima base del contrato
  TR.bonusMult = (comp) => (TR.intl(comp) ? TR.intl(comp).mult : 1);

  // ---------- Emblemas SVG ----------
  let uid = 0;
  const metal = (id, col) => `<linearGradient id="${id}" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".28" stop-color="${col}"/><stop offset=".75" stop-color="${shade(col, -0.35)}"/><stop offset="1" stop-color="${shade(col, -0.6)}"/></linearGradient>`;
  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    const f = (c) => Math.round(Math.max(0, Math.min(255, k < 0 ? c * (1 + k) : c + (255 - c) * k)));
    return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => f(c).toString(16).padStart(2, '0')).join('');
  }
  const base = (g, label) => `<path d="M30 78h40l6 14H24z" fill="url(#${g})"/><rect x="27" y="84" width="46" height="9" rx="1.5" fill="#0B1320" opacity=".85"/>
    <text x="50" y="91" text-anchor="middle" font-family="Russo One, Inter, sans-serif" font-size="${label.length > 7 ? 5.2 : 6.4}" fill="#F5D08A" letter-spacing=".4">${label}</text>`;
  const SHAPES = {
    cup: (g, col) => `<path d="M24 14h52c0 30-11 44-26 48C35 58 24 44 24 14z" fill="url(#${g})"/>
      <ellipse cx="50" cy="14" rx="26" ry="4.5" fill="${shade(col, 0.4)}" stroke="${shade(col, -0.3)}" stroke-width="1"/>
      <path d="M25 20C10 20 11 42 30 46M75 20c15 0 14 22-5 26" stroke="url(#${g})" stroke-width="4" fill="none"/>
      <path d="M46 61h8v10h-8z" fill="url(#${g})"/><path d="M38 71h24l4 7H34z" fill="url(#${g})"/>
      <path d="M50 26l6 8-6 9-6-9z" fill="#19D3F3"/><path d="M50 26l6 8-6 3z" fill="#B9F5FF" opacity=".7"/>`,
    spire: (g, col) => `<path d="M50 4l13 46-6 22H43l-6-22z" fill="url(#${g})"/>
      <path d="M50 4l13 46-13 6z" fill="#fff" opacity=".18"/><circle cx="50" cy="40" r="8" fill="#0B1320" stroke="${shade(col, 0.3)}" stroke-width="2"/>
      <circle cx="50" cy="40" r="4.5" fill="#19D3F3"/><path d="M36 72h28l4 6H32z" fill="url(#${g})"/>`,
    globe: (g, col) => `<circle cx="50" cy="38" r="25" fill="url(#${g})"/>
      <g stroke="${shade(col, -0.55)}" stroke-width="1.6" fill="none" opacity=".7"><ellipse cx="50" cy="38" rx="11" ry="25"/><path d="M25 38h50M29 25h42M29 51h42M50 13v50"/></g>
      <path d="M30 60c6 8 14 11 20 11s14-3 20-11" stroke="url(#${g})" stroke-width="4" fill="none"/><path d="M44 66h12v8H44z" fill="url(#${g})"/><path d="M36 72h28l4 6H32z" fill="url(#${g})"/>`,
    banner: (g, col) => `<path d="M33 6v68" stroke="url(#${g})" stroke-width="4"/><circle cx="33" cy="6" r="4" fill="url(#${g})"/>
      <path d="M35 10h36l-8 13 8 13H35z" fill="${col}"/><path d="M35 10h36l-8 13H35z" fill="#fff" opacity=".16"/>
      <path d="M41 17l3 4 4-6 4 6 3-4" stroke="#0B1320" stroke-width="2" fill="none"/><path d="M26 72h34l4 6H22z" fill="url(#${g})"/>`,
    star: (g, col) => `<path d="M50 6l9.5 19.5L81 28l-15.5 15L69 64 50 54 31 64l3.5-21L19 28l21.5-2.5z" fill="url(#${g})"/>
      <path d="M50 6l9.5 19.5L81 28 50 36z" fill="#fff" opacity=".18"/><circle cx="50" cy="35" r="7" fill="#0B1320" opacity=".55"/>
      <path d="M46 62h8v10h-8z" fill="url(#${g})"/><path d="M36 72h28l4 6H32z" fill="url(#${g})"/>`,
  };
  function shield(g, col, label, tier) {
    const fs = label.length > 5 ? 11 : label.length > 3 ? 14 : 17;
    const crown = tier <= 2 ? `<path d="M37 9l5 6 8-9 8 9 5-6-2 11H39z" fill="#F5D08A" stroke="#8A6424" stroke-width=".8"/>` : '';
    const laurel = (s) => `<g fill="none" stroke="${shade(col, 0.2)}" stroke-width="2.2" stroke-linecap="round" transform="${s}"><path d="M20 40c-4 14 2 30 18 40"/><path d="M19 48l-6-3M20 57l-7-1M24 66l-6 1M30 74l-5 3"/></g>`;
    return `<path d="M50 14l32 9v26c0 22-15 36-32 44-17-8-32-22-32-44V23z" fill="#0E1828" stroke="url(#${g})" stroke-width="4"/>
      <path d="M50 20l26 7v22c0 18-12 30-26 37z" fill="${col}" opacity=".18"/>
      ${laurel('')}${laurel('translate(100 0) scale(-1 1)')}
      <text x="50" y="${57 + fs * 0.35}" text-anchor="middle" font-family="Russo One, Inter, sans-serif" font-size="${fs}" fill="${shade(col, 0.45)}">${label}</text>
      <path d="M36 72h28" stroke="${col}" stroke-width="2" opacity=".7"/>${crown}`;
  }
  const ICON = {
    star: (c) => `<path d="M50 44l5 10 11 1.5-8 7.5 2 11-10-5.5-10 5.5 2-11-8-7.5L45 54z" fill="${c}"/>`,
    crown: (c) => `<path d="M34 72l-3-20 10 8 9-13 9 13 10-8-3 20z" fill="${c}"/><rect x="34" y="73" width="32" height="4" fill="${c}"/>`,
    laurel: (c) => `<g fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round"><path d="M40 50c-5 8-3 18 7 24M60 50c5 8 3 18-7 24"/><path d="M39 56l-4-1M39 63l-4 1M42 69l-3 2M61 56l4-1M61 63l4 1M58 69l3 2"/></g><circle cx="50" cy="58" r="4" fill="${c}"/>`,
    top: (c) => `<text x="50" y="68" text-anchor="middle" font-family="Russo One, Inter, sans-serif" font-size="17" fill="${c}">20</text>`,
    sprout: (c) => `<path d="M50 76V58" stroke="${c}" stroke-width="3"/><path d="M50 60c-12 0-15-9-15-13 9 0 15 4 15 13zM50 57c0-10 6-14 15-14 0 5-4 14-15 14z" fill="${c}"/>`,
    pillar: (c) => `<path d="M36 48h28l-3 4H39zM40 53h4v18h-4zM48 53h4v18h-4zM56 53h4v18h-4zM36 72h28v4H36z" fill="${c}"/><path d="M50 40l14 7H36z" fill="${c}"/>`,
  };
  function medal(g, col, icon) {
    return `<path d="M30 4h14l10 30H40zM70 4H56L46 34h14z" fill="${col}"/><path d="M30 4h14l10 30H40z" fill="#000" opacity=".22"/>
      <circle cx="50" cy="60" r="30" fill="url(#${g})"/><circle cx="50" cy="60" r="23" fill="#0E1828" opacity=".88"/>
      <circle cx="50" cy="60" r="23" fill="none" stroke="${shade(col, 0.3)}" stroke-width="1.2" opacity=".7"/>${(ICON[icon] || ICON.star)(shade(col, 0.35))}`;
  }
  // key: id de competición (worlds, msi, LCK…) o 'award:<id>'
  TR.emblem = function (key, size = 72, locked = false) {
    const g = 'tg' + ++uid;
    let col, inner;
    if (key.startsWith('award:')) {
      const a = TR.award(key.slice(6)) || TR.AWARDS[0];
      col = a.col; inner = medal(g, col, a.icon);
    } else if (TR.intl(key)) {
      const x = TR.intl(key);
      col = x.col; inner = SHAPES[x.shape](g, col) + base(g, x.id === 'ewc' ? 'EWC' : x.id === 'emea' ? 'EMEA' : x.id === 'fs' ? 'FIRST STAND' : x.name.toUpperCase());
    } else {
      const L = C.LEAGUES[key];
      col = TR.LCOL[key] || '#C89B3C'; inner = shield(g, col, L ? L.name.replace('Prime League', 'PRIME') : key, L ? L.tier : 5);
    }
    return `<span class="emb${locked ? ' locked' : ''}" style="--s:${size}px"><svg viewBox="0 0 100 100" aria-hidden="true"><defs>${metal(g, col)}</defs>${inner}</svg></span>`;
  };

  // ---------- Vitrina: agrupar ----------
  TR.cabinet = function (S) {
    const pl = S.pl;
    const byComp = {};
    for (const t of pl.titles) { const c = TR.titleComp(t); (byComp[c] = byComp[c] || []).push(t); }
    const byAward = {};
    for (const a of pl.awards) { const k = TR.awardKind(a); (byAward[k] = byAward[k] || []).push(a); }
    return { byComp, byAward };
  };

  // ---------- Leyendas reales (Worlds y MSI hasta 2025) ----------
  const WR = {
    2013: ['Impact', 'Bengi', 'Faker', 'Piglet', 'PoohManDu'], 2014: ['Looper', 'DanDy', 'PawN', 'imp', 'Mata'], 2015: ['MaRin', 'Bengi', 'Faker', 'Bang', 'Wolf'],
    2016: ['Duke', 'Bengi', 'Faker', 'Bang', 'Wolf'], 2017: ['CuVee', 'Ambition', 'Crown', 'Ruler', 'CoreJJ'], 2018: ['TheShy', 'Ning', 'Rookie', 'JackeyLove', 'Baolan'],
    2019: ['GimGoon', 'Tian', 'Doinb', 'Lwx', 'Crisp'], 2020: ['Nuguri', 'Canyon', 'ShowMaker', 'Ghost', 'BeryL'], 2021: ['Flandre', 'Jiejie', 'Scout', 'Viper', 'Meiko'],
    2022: ['Kingen', 'Pyosik', 'Zeka', 'Deft', 'BeryL'], 2023: ['Zeus', 'Oner', 'Faker', 'Gumayusi', 'Keria'], 2024: ['Zeus', 'Oner', 'Faker', 'Gumayusi', 'Keria'],
    2025: ['Doran', 'Oner', 'Faker', 'Gumayusi', 'Keria'],
  };
  const MR = {
    2015: ['Koro1', 'Clearlove', 'PawN', 'Deft', 'Meiko'], 2016: ['Duke', 'Blank', 'Faker', 'Bang', 'Wolf'], 2017: ['Huni', 'Peanut', 'Faker', 'Bang', 'Wolf'],
    2018: ['Letme', 'Karsa', 'Xiaohu', 'Uzi', 'Ming'], 2019: ['Wunder', 'Jankos', 'Caps', 'Perkz', 'Mikyx'], 2021: ['Xiaohu', 'Wei', 'Cryin', 'GALA', 'Ming'],
    2022: ['Breathe', 'Wei', 'Xiaohu', 'GALA', 'Ming'], 2023: ['369', 'Kanavi', 'Knight', 'Ruler', 'Missing'], 2024: ['Kiin', 'Canyon', 'Chovy', 'Peyz', 'Lehends'],
    2025: ['Kiin', 'Canyon', 'Chovy', 'Ruler', 'Duro'],
  };
  const ROLES5 = ['Top', 'Jungle', 'Mid', 'ADC', 'Support'];
  TR.realLegends = function () {
    const m = {};
    const add = (rec, key) => Object.entries(rec).forEach(([y, names]) => names.forEach((n, i) => { const x = (m[n] = m[n] || { name: n, role: ROLES5[i], worlds: 0, msi: 0, years: [] }); x[key]++; }));
    add(WR, 'worlds'); add(MR, 'msi');
    return Object.values(m);
  };
  // Leyendas: historia real + lo que han ganado en tu partida (activos y retirados)
  TR.legendsTable = function (S) {
    const pl = S.pl;
    const real = TR.realLegends();
    const byName = {};
    Object.values(S.world.players).forEach((p) => { byName[p.name.toLowerCase()] = { p, active: true }; });
    (S.world.legends || []).forEach((l) => { if (!byName[l.name.toLowerCase()]) byName[l.name.toLowerCase()] = { l, active: false }; });
    const rows = real.map((r) => {
      const x = byName[r.name.toLowerCase()];
      const gw = x ? (x.p ? x.p.worldsT || 0 : x.l.worlds || 0) : 0;
      const gm = x ? (x.p ? x.p.msiT || 0 : x.l.msi || 0) : 0;
      const gt = x ? (x.p ? x.p.titles || 0 : x.l.titles || 0) : 0;
      return { name: r.name, role: r.role, worlds: r.worlds + gw, msi: r.msi + gm, game: gt, active: !!(x && x.active), inGame: !!x };
    });
    // Leyendas nacidas en tu partida (retirados con Worlds)
    (S.world.legends || []).forEach((l) => { if (!rows.some((r) => r.name.toLowerCase() === l.name.toLowerCase()) && l.worlds >= 1) rows.push({ name: l.name, role: l.role, worlds: l.worlds, msi: l.msi || 0, game: l.titles, active: false, inGame: true }); });
    const meW = pl.titles.filter((t) => TR.titleComp(t) === 'worlds').length;
    const meM = pl.titles.filter((t) => TR.titleComp(t) === 'msi').length;
    const me = { name: pl.name, role: pl.role, worlds: meW, msi: meM, game: pl.titles.length, me: true, active: !S.over };
    const all = rows.concat([me]).sort((a, b) => b.worlds - a.worlds || b.msi - a.msi || b.game - a.game);
    return { all, me, pos: all.indexOf(me) + 1, beaten: rows.filter((r) => r.worlds < me.worlds || (r.worlds === me.worlds && r.msi < me.msi)).length, total: rows.length };
  };

  // ---------- Salón de la fama ----------
  TR.hofScore = function (S) {
    const pl = S.pl;
    let s = 0;
    const parts = [];
    const cnt = (f) => pl.titles.filter(f).length;
    const w = cnt((t) => TR.titleComp(t) === 'worlds'); s += w * 12; if (w) parts.push(`${w} Worlds`);
    const m = cnt((t) => TR.titleComp(t) === 'msi'); s += m * 6; if (m) parts.push(`${m} MSI`);
    const o = cnt((t) => ['ewc', 'fs'].includes(TR.titleComp(t))); s += o * 3;
    pl.titles.forEach((t) => { const L = C.LEAGUES[TR.titleComp(t)]; if (L) s += L.tier <= 2 ? 3 : L.tier === 3 ? 2 : 1; });
    pl.awards.forEach((a) => { const k = TR.awardKind(a); s += { wmvp: 8, poy: 8, msimvp: 4, fsmvp: 3, mvp: 2, allpro: 1, top20: 1, rookie: 1 }[k] || 0; });
    s += Math.max(0, pl.peakOvr - 85) * 1.5;
    return { score: Math.round(s), need: 75, parts };
  };

  RC.TR = TR;
})(window.RC);
