/* Tu carrera: atributos, acciones, economía, contratos, patrocinadores y eventos. */
(function (RC) {
  const { U, C, D, W } = RC;
  const P = {};
  const WEEKS = 52;

  // ---------- Cálculos básicos ----------
  P.sub = (S) => {
    const a = S.pl.attrs;
    return {
      mech: 0.6 * a.mecanicas + 0.4 * a.farmeo,
      macro: 0.6 * a.macro + 0.4 * a.vision,
      ment: 0.6 * a.mentalidad + 0.4 * a.comunicacion,
    };
  };
  P.ovr = (S) => W.ovr(P.sub(S));
  P.gearLevel = (S, id) => S.pl.gear[id] || 0;
  P.luck = (S) => U.sum(C.GEAR.map((g) => (g.luck || 0) * P.gearLevel(S, g.id))) + (S.pl.luckBonus || 0);
  P.hasStaff = (S, id) => !!S.pl.staff[id];
  P.staffTier = (S, id) => (S.pl.staff[id] === true ? 1 : S.pl.staff[id] || 0);
  P.staffEff = (S, id) => { const t = P.staffTier(S, id); return t ? C.STAFF.find((x) => x.id === id).eff[t - 1] : 0; };
  P.actionsPerTurn = (S) => Math.max(1, 4 + (P.hasStaff(S, 'coach') ? 1 : 0) + (S.pl.turnMod || 0));
  P.actionsLeft = (S) => P.actionsPerTurn(S) - S.pl.actionsUsed;
  P.nation = (S) => C.NATIONS.find((n) => n.id === S.pl.nation) || C.NATIONS[0];
  P.fame = (S) => C.FAME.slice().reverse().find((f) => S.pl.fans >= f.min);
  P.team = (S) => (S.pl.teamId ? S.world.teams[S.pl.teamId] : null);
  P.isForeign = (S, lg) => C.LEAGUE_ZONE[lg] !== P.nation(S).zone;
  P.leagueReq = (S, lg) => C.LEAGUES[lg].req + (P.isForeign(S, lg) ? C.FOREIGN_EXTRA[lg] || 0 : 0) - (P.hasStaff(S, 'agente') ? 1 : 0);
  P.gearMatch = (S) => U.sum(C.GEAR.map((g) => g.match * P.gearLevel(S, g.id))) * 0.2;
  P.meta = (S, champ) => (S.patch && S.patch.meta[champ]) || 0;
  P.mastery = (S, champ) => S.pl.mastery[champ] || 0;
  P.champFactor = (S, champ) => (champ ? (P.mastery(S, champ) - 50) / 15 + P.meta(S, champ) * 0.8 : -4);

  P.ageMult = (age) => (age <= 13 ? 1.4 : age <= 17 ? 1.3 : age <= 21 ? 1.1 : age <= 24 ? 1.0 : age <= 27 ? 0.8 : age <= 29 ? 0.6 : 0.4);

  P.matchEff = function (S, champ) {
    const pl = S.pl;
    let e = P.ovr(S) + P.gearMatch(S) + P.champFactor(S, champ) + (pl.morale - 50) / 25;
    if (pl.energy < 30) e -= (30 - pl.energy) / 10;
    return e;
  };

  P.draftChamp = function (S) {
    const pool = S.pl.pool.length ? S.pl.pool : D.champsForRole(S.pl.role).slice(0, 3);
    const scored = pool.map((c) => ({ c, s: P.mastery(S, c) / 12 + P.meta(S, c) * 0.8 + U.gauss() * 0.5 })).sort((a, b) => b.s - a.s);
    if (scored.length > 1 && U.chance(0.2)) return scored[1].c; // baneado o counter
    return scored[0].c;
  };

  // ---------- Rango de SoloQ ----------
  P.rankInfo = function (lp) {
    if (lp < 2800) {
      const t = C.TIERS[Math.floor(lp / 400)];
      const div = 4 - Math.floor((lp % 400) / 100);
      return { tier: t.id, name: `${t.name} ${['I', 'II', 'III', 'IV'][div - 1]}`, lp: lp % 100, exp: t.exp + (4 - div) * ((t.id === 'diamond' ? 5 : 6) / 4) };
    }
    const x = lp - 2800;
    const a = C.APEX.slice().reverse().find((ap) => x >= ap.from);
    return { tier: a.id, name: a.name, lp: x, exp: a.exp + Math.min(4, x / 400) };
  };

  // ---------- Creación ----------
  P.newGame = function (o) {
    const kid = o.mode === 'kid';
    const base = kid ? 38 : 68;
    const attrs = {};
    for (const a of C.ATTRS) attrs[a.id] = U.round1(base + U.rand(-2.5, 2.5));
    const st = C.STYLES.find((s) => s.id === o.style);
    if (st) attrs[st.attr] += 3;
    const mastery = {};
    o.champs.forEach((c, i) => (mastery[c] = kid ? 35 - i * 4 : 62 - i * 4));
    const year = kid ? 2018 : 2026;
    const S = {
      v: 1, id: U.uid(), mode: o.mode, amateur: kid, year, turn: 0, startYear: year,
      cal: RC.Season.buildCalendar(kid), over: false,
      pl: {
        name: o.name.trim(), nation: o.nation, role: o.role, style: o.style, age: kid ? 10 : 16,
        attrs, energy: 100, morale: 65, money: kid ? 50 : 1500, fans: kid ? 10 : 400, lp: kid ? 150 : 2450,
        pool: o.champs.slice(), mastery, gear: {}, staff: {}, teamId: null, contract: null,
        actionsUsed: 0, freeTurns: 0, streams: 0, sponsors: [], promoUsed: 0,
        stats: { career: blank(), seasons: {}, champs: {} }, titles: [], awards: [], history: [], peakOvr: 0,
        selfOffersTurn: -1, selfOffersCount: 0, earned: 0,
      },
      world: kid ? null : W.init(), comp: null, patch: null, news: [], offers: [], sponsorOffers: [], lastReport: null, startOffers: null,
    };
    S.pl.peakOvr = P.ovr(S);
    P.newPatch(S, true);
    if (!kid) {
      RC.Season.newComp(S);
      S.startOffers = P.academyOffers(S);
    } else {
      news(S, `${S.pl.name} empieza a jugar a League of Legends con 10 años. Objetivo: llegar a una academia.`, 'good');
    }
    return S;
  };

  function blank() { return { g: 0, w: 0, k: 0, d: 0, a: 0, cs: 0, r: 0, mvp: 0 }; }

  function news(S, text, kind = '') {
    S.news.unshift({ when: RC.Season.turnDate(S).text, text, kind });
    if (S.news.length > 60) S.news.length = 60;
  }
  P.news = news;

  // Ofertas de academia para empezar (modo 16 años) o al dar el salto (modo 10 años)
  P.academyOffers = function (S) {
    if (!S.world) S.world = W.init();
    const home = P.nation(S).home;
    const pool = W.leagueTeams(S, home).sort((a, b) => W.teamAvgOvr(S, a) - W.teamAvgOvr(S, b));
    const weak = pool.slice(0, Math.max(4, Math.ceil(pool.length * 0.6)));
    const acad = pool.filter((t) => C.ACADEMY[t.name] && !weak.includes(t));
    const picks = U.shuffle(weak.concat(acad.slice(0, 1))).slice(0, 3);
    const L = C.LEAGUES[home];
    return picks.map((t) => ({ teamId: t.id, salary: Math.round((L.salary * U.rand(0.35, 0.55)) / 500) * 500, years: 2 }));
  };

  // ---------- Química con los compañeros ----------
  P.chemWith = (S, pid) => { const v = (S.pl.chem || {})[pid]; return v == null ? 30 : v; };
  P.addChem = (S, pid, v) => { S.pl.chem = S.pl.chem || {}; S.pl.chem[pid] = U.clamp(P.chemWith(S, pid) + v, 0, 100); };
  P.mates = (S) => { const t = P.team(S); return t ? C.ROLES.map((r) => t.roster[r]).filter((id) => id && id !== 'USER') : []; };
  P.chemAvg = (S) => { const m = P.mates(S); return m.length ? U.avg(m.map((id) => P.chemWith(S, id))) : 50; };

  // ---------- Academias ----------
  P.parentOf = (S, tid) => { const t = S.world.teams[tid]; const n = t && C.ACADEMY[t.name]; return n ? S.world.teams[U.slug(n)] || null : null; };
  P.academyOf = (S, tid) => { const t = S.world.teams[tid]; if (!t) return null; const n = Object.keys(C.ACADEMY).find((k) => C.ACADEMY[k] === t.name); return n ? S.world.teams[U.slug(n)] || null : null; };
  P.isParentOfMine = (S, tid) => { const p = S.pl.teamId && P.parentOf(S, S.pl.teamId); return !!p && p.id === tid; };

  // El primer equipo vigila a los jugadores de su academia
  P.academyPromotion = function (S, chance) {
    const parent = S.pl.teamId && P.parentOf(S, S.pl.teamId);
    if (!parent || S.offers.some((o) => o.teamId === parent.id)) return;
    if (!P.wantsYou(S, parent).ok || !U.chance(chance + P.luck(S) / 100)) return;
    P.makeOffer(S, parent.id, { ttl: 5, promo: true });
    news(S, `¡${parent.name} quiere subirte al primer equipo!`, 'good');
    if (RC.EV) RC.EV.msg(S, { from: { name: parent.name, kind: 'club', teamId: parent.id }, title: 'Subida al primer equipo', text: `Has destacado en la academia y ${parent.name} quiere que des el salto. Tienes la oferta en Mercado.` });
  };

  // ---------- Equipo y contratos ----------
  P.joinTeam = function (S, tid, contract) {
    const old = P.team(S);
    const team = S.world.teams[tid];
    const role = S.pl.role;
    const displacedId = team.roster[role];
    const displaced = displacedId && displacedId !== 'USER' ? S.world.players[displacedId] : null;
    if (old && old.id !== tid) {
      old.roster[role] = null;
      if (displaced) { old.roster[role] = displaced.id; displaced.team = old.id; }
      else fillSlot(S, old);
    } else if (displaced) {
      displaced.team = null;
      // busca hueco en una liga inferior
      const lower = Object.values(S.world.teams).filter((t) => C.LEAGUES[t.league].tier > C.LEAGUES[team.league].tier && t.roster[role] !== 'USER');
      const dest = lower.length ? U.pick(lower) : null;
      if (dest && U.chance(0.6)) {
        const out = S.world.players[dest.roster[role]];
        if (out) out.team = null;
        dest.roster[role] = displaced.id;
        displaced.team = dest.id;
      }
    }
    team.roster[role] = 'USER';
    if (S.pl.teamId !== tid) {
      S.pl.clubSplits = 0;
      S.pl.clubRel = 55;
      S.pl.debutPending = true;
      S.pl.teamsPlayed = (S.pl.teamsPlayed || []).filter((n) => n !== team.name).concat([team.name]);
    }
    S.pl.teamId = tid;
    if (contract && !contract.buyout) contract.buyout = Math.round(contract.salary * 2);
    S.pl.contract = contract;
    S.pl.freeTurns = 0;
    if (displaced) news(S, `${displaced.name} deja su puesto en ${team.name} tras tu llegada.`);
  };

  function fillSlot(S, team) {
    const role = S.pl.role;
    const L = C.LEAGUES[team.league];
    const fa = Object.values(S.world.players).filter((p) => !p.team && !p.youthOf && p.role === role).sort((a, b) => W.ovr(b) - W.ovr(a))[0];
    const p = fa && W.ovr(fa) >= L.req - 6 ? fa : W.newRookie(S.world, role, team.league);
    p.team = team.id;
    team.roster[role] = p.id;
  }

  P.leaveTeam = function (S, reason) {
    const team = P.team(S);
    if (!team) return;
    fillSlot(S, team);
    news(S, reason || `Tu contrato con ${team.name} termina. Eres agente libre.`, 'bad');
    S.pl.history.push({ year: S.year, text: `Sale de ${team.name}.` });
    S.pl.teamId = null;
    S.pl.contract = null;
  };

  // Paso de amateur a profesional (modo 10 años)
  P.enterPro = function (S, offer) {
    const month = S.turn;
    S.amateur = false;
    if (!S.world) S.world = W.init();
    S.cal = RC.Season.buildCalendar(false);
    RC.Season.newComp(S);
    // Alcanza la fecha actual simulando el resto del mundo sin ti
    const target = U.clamp(Math.round((month / 12) * S.cal.length), 0, S.cal.length - 6);
    S.turn = 0;
    const saved = S.pl.teamId;
    S.pl.teamId = null;
    for (let i = 0; i < target; i++) {
      const t = S.cal[S.turn];
      RC.Season.playTurn(S);
      S.turn++;
    }
    S.pl.teamId = saved;
    RC.Season.prepareTurn(S);
    const t = S.cal[S.turn];
    const endYear = S.year + offer.years - (t.phase === 'off' ? 0 : 1);
    P.joinTeam(S, offer.teamId, { salary: offer.salary, endYear });
    P.markYearStart(S);
    S.offers = [];
    const team = P.team(S);
    news(S, `¡Firmas tu primer contrato profesional con ${team.name}! Con ${S.pl.age} años das el salto.`, 'good');
    S.pl.history.push({ year: S.year, text: `Primer contrato profesional: ${team.name} (${C.LEAGUES[team.league].name}) con ${S.pl.age} años.` });
  };

  P.startPro = function (S, offer) {
    P.joinTeam(S, offer.teamId, { salary: offer.salary, endYear: S.year + offer.years - 1, bonus: Math.max(500, Math.round(offer.salary * 0.04 / 500) * 500) });
    S.startOffers = null;
    P.markYearStart(S);
    const team = P.team(S);
    news(S, `Firmas con ${team.name} (${C.LEAGUES[team.league].name}). Empieza tu carrera profesional.`, 'good');
    S.pl.history.push({ year: S.year, text: `Empieza su carrera en ${team.name} con 16 años.` });
  };

  // ---------- Acciones ----------
  P.availableActions = function (S) {
    return C.ACTIONS.filter((a) => {
      if (a.kidOnly && !S.amateur) return false;
      if (a.needsTeam && !S.pl.teamId) return false;
      if (a.needsPromo && !P.pendingPromos(S)) return false;
      return true;
    });
  };

  P.pendingPromos = (S) => U.sum(S.pl.sponsors.map((s) => Math.max(0, s.promos - s.done)));

  P.energyCost = function (S, a) {
    if (a.energy < 0) return a.energy;
    return Math.round(a.energy * (1 - 0.06 * P.gearLevel(S, 'silla')));
  };

  P.trainGain = function (S, attr, mult = 1) {
    const pl = S.pl;
    const v = pl.attrs[attr];
    let g = 0.11 * P.ageMult(pl.age) * (S.amateur ? 2.4 : 1);
    let gear = 1 + 0.03 * P.gearLevel(S, 'pc');
    for (const it of C.GEAR) if (it.boost[attr]) gear += it.boost[attr] * P.gearLevel(S, it.id);
    g *= gear;
    g *= 1 + P.staffEff(S, 'coach') + (S.pl.sede ? 0.1 : 0) + (RC.INV ? RC.INV.trainBonus(S) : 0);
    if (attr === 'mentalidad') g *= 1 + P.staffEff(S, 'psico');
    if (attr === 'macro' || attr === 'vision') g *= 1 + P.staffEff(S, 'analista');
    const em = pl.energy >= 40 ? 1 : 0.5 + pl.energy / 80;
    g *= em * Math.max(0.03, Math.pow(Math.max(0, 100 - v) / 35, 1.3)) * U.rand(0.75, 1.25) * mult;
    pl.attrs[attr] = U.round1(Math.min(99, v + g));
    return g;
  };

  P.doAction = function (S, id, arg, mult = 1) {
    const pl = S.pl;
    if (S.over) return { ok: false, msg: 'La carrera ha terminado.' };
    if (P.actionsLeft(S) <= 0) return { ok: false, msg: 'No te quedan acciones esta semana.' };
    const a = C.ACTIONS.find((x) => x.id === id);
    if (!a) return { ok: false, msg: 'Acción desconocida.' };
    const cost = P.energyCost(S, a);
    if (cost > 0 && pl.energy < cost) return { ok: false, msg: 'Estás agotado. Descansa antes de entrenar.' };
    let msg = '';
    if (a.stat) {
      const g = P.trainGain(S, a.stat, mult);
      msg = `${C.ATTR_NAME[a.stat]} +${g.toFixed(2)}`;
      if (id === 'scrim') {
        const g2 = P.trainGain(S, 'macro', 0.4);
        msg += ` · Macro +${g2.toFixed(2)}`;
        P.mates(S).forEach((pid) => P.addChem(S, pid, U.rand(3, 6)));
        msg += ` · Química ${Math.round(P.chemAvg(S))}`;
      }
    } else if (id === 'champ') {
      const champ = arg && pl.pool.includes(arg) ? arg : pl.pool[0];
      if (!champ) return { ok: false, msg: 'Añade campeones a tu pool primero.' };
      const m = P.mastery(S, champ);
      let g = Math.max(0.6, 9 * (100 - m) / 60) * (1 + P.staffEff(S, 'champcoach')) * U.rand(0.8, 1.2) * (pl.energy >= 40 ? 1 : 0.6);
      pl.mastery[champ] = U.round1(Math.min(100, m + g));
      msg = `Maestría con ${D.champName(champ)} +${g.toFixed(1)}`;
    } else if (id === 'soloq') {
      msg = P.playSoloQ(S);
    } else if (id === 'stream') {
      const cm = 1 + P.staffEff(S, 'cm');
      // Los seguidores crecen en proporción a tu audiencia (frenando un poco en cifras enormes)
      const rate = 0.006 / (1 + pl.fans / 3000000);
      const fans = Math.round((15 + P.ovr(S) * 0.5 + pl.fans * rate) * U.rand(0.6, 1.4) * cm * (S.amateur ? 0.6 : 1) * (1 + P.luck(S) / 50));
      // El dinero es proporcional a la audiencia: con 10 M de seguidores, unos 20.000 € por stream
      const money = Math.round(((S.amateur ? 10 : 30) + pl.fans * 0.002 * (S.amateur ? 0.4 : 1)) * U.rand(0.8, 1.2) * (1 + P.staffEff(S, 'cm') * 0.3));
      pl.fans += fans;
      pl.money += money;
      pl.earned += money;
      pl.morale = Math.min(100, pl.morale + 3);
      pl.streams++;
      msg = `+${U.num(fans)} seguidores · +${U.money(money)}`;
      if (U.chance(0.06 + P.luck(S) / 200)) {
        const extra = Math.round(Math.min(pl.fans * U.rand(0.01, 0.03), 300000) + 200);
        pl.fans += extra;
        msg += ` · ¡Clip viral! +${U.num(extra)}`;
      }
    } else if (id === 'rest') {
      pl.energy = Math.min(100, pl.energy + 35);
      pl.morale = Math.min(100, pl.morale + 8);
      msg = 'Energía +35 · Moral +8';
    } else if (id === 'promo') {
      const sp = pl.sponsors.find((s) => s.done < s.promos);
      if (!sp) return { ok: false, msg: 'No tienes acciones publicitarias pendientes.' };
      sp.done++;
      const fans = Math.round(Math.sqrt(pl.fans) * 2 + 50);
      pl.fans += fans;
      msg = `Cumples con ${sp.name} · +${U.num(fans)} seguidores`;
    }
    if (cost > 0) pl.energy = Math.max(0, pl.energy - cost);
    pl.actionsUsed++;
    pl.peakOvr = Math.max(pl.peakOvr, P.ovr(S));
    return { ok: true, msg: a.name + ': ' + msg };
  };

  P.playSoloQ = function (S) {
    const pl = S.pl;
    const games = S.amateur ? 10 : 4;
    let w = 0;
    const before = pl.lp;
    for (let i = 0; i < games; i++) {
      const rk = P.rankInfo(pl.lp);
      const eff = P.ovr(S) + P.gearMatch(S) * 0.8 + (pl.morale - 50) / 30 + U.gauss() * 3 + P.luck(S) / 10;
      if (Math.random() < U.logistic((eff - rk.exp) / 4)) { w++; pl.lp += U.randInt(18, 24); }
      else pl.lp = Math.max(0, pl.lp - U.randInt(15, 21));
    }
    for (const a of C.ATTRS) P.trainGain(S, a.id, S.amateur ? 0.3 : 0.25);
    if (pl.pool.length) {
      const c = U.pick(pl.pool);
      pl.mastery[c] = U.round1(Math.min(100, P.mastery(S, c) + U.rand(1, 3)));
    }
    const fanGain = Math.round((pl.lp >= 2800 ? 25 : 4) * U.rand(0.5, 1.5));
    pl.fans += fanGain;
    const diff = pl.lp - before;
    return `${w}V ${games - w}D · ${diff >= 0 ? '+' : ''}${diff} LP · ${P.rankInfo(pl.lp).name}`;
  };

  // ---------- Pool de campeones ----------
  P.maxPool = 6;
  P.addChamp = function (S, c) {
    if (S.pl.pool.includes(c)) return;
    if (S.pl.pool.length >= P.maxPool) return { ok: false, msg: `Tu pool tiene un máximo de ${P.maxPool} campeones.` };
    S.pl.pool.push(c);
    if (!S.pl.mastery[c]) S.pl.mastery[c] = 10;
    return { ok: true };
  };
  P.removeChamp = function (S, c) { S.pl.pool = S.pl.pool.filter((x) => x !== c); };

  // ---------- Parches ----------
  P.newPatch = function (S, first) {
    const old = (S.patch && S.patch.meta) || {};
    const meta = {};
    const ids = Object.keys(D.champions);
    for (const id of ids) {
      const r = Math.random();
      const shock = r < 0.08 ? -2 : r < 0.25 ? -1 : r < 0.75 ? 0 : r < 0.92 ? 1 : 2;
      meta[id] = U.clamp(Math.round((old[id] || 0) * 0.45 + shock), -2, 2);
    }
    const n = S.patch ? S.patch.n + 1 : 1;
    const buffs = ids.filter((c) => meta[c] > (old[c] || 0)).sort((a, b) => meta[b] - meta[a]);
    const nerfs = ids.filter((c) => meta[c] < (old[c] || 0)).sort((a, b) => meta[a] - meta[b]);
    S.patch = { n, ver: `${S.year % 100}.${n}`, meta, buffs: buffs.slice(0, 10), nerfs: nerfs.slice(0, 10) };
    if (!first) {
      news(S, `Nuevo parche ${S.patch.ver}: cambios en el meta. Revisa tu pool de campeones.`);
      const hit = S.pl.pool.filter((c) => meta[c] <= -1 && (old[c] || 0) > meta[c]);
      if (hit.length) news(S, `El parche ${S.patch.ver} debilita a ${hit.map(D.champName).join(', ')}.`, 'bad');
    }
  };
  P.tierOf = (v) => ({ 2: 'S', 1: 'A', 0: 'B', '-1': 'C', '-2': 'D' }[v]);

  // ---------- Partidos ----------
  P.splitKey = (S, ctx) => `${S.year} ${ctx && ctx.intl ? ctx.comp : RC.Season.SPLIT_NAME[S.cal[S.turn].phase] || ''}`;

  P.recordSeries = function (S, res, ctx) {
    const pl = S.pl;
    const key = P.splitKey(S, ctx);
    const team = P.team(S);
    const ss = (pl.stats.seasons[key] = pl.stats.seasons[key] || Object.assign(blank(), { team: team ? team.name : '', league: ctx.comp }));
    const won = res.winner === pl.teamId;
    pl.debutPending = false;
    P.mates(S).forEach((pid) => P.addChem(S, pid, won ? 1.5 : res.games.length ? 0.5 : 0));
    pl.lossStreak = won ? 0 : (pl.lossStreak || 0) + 1;
    if (pl.lossStreak >= 3) P.mates(S).forEach((pid) => P.addChem(S, pid, -2));
    let bestMvp = null;
    for (const g of res.games) {
      for (const st of [ss, pl.stats.career]) {
        st.g++; st.w += g.win ? 1 : 0; st.k += g.k; st.d += g.d; st.a += g.a; st.cs += g.cs; st.r += g.rating;
      }
      pl.stats.champs[g.champ] = (pl.stats.champs[g.champ] || 0) + 1;
      const yc = ((pl.stats.yearChamps = pl.stats.yearChamps || {})[S.year] = pl.stats.yearChamps[S.year] || {});
      yc[g.champ] = (yc[g.champ] || 0) + 1;
      if (g.penta) ss.penta = (ss.penta || 0) + 1;
      if (g.penta) {
        pl.stats.career.penta = (pl.stats.career.penta || 0) + 1;
        const pf = Math.round(2000 + Math.sqrt(pl.fans) * 20);
        pl.fans += pf;
        news(S, `¡PENTAKILL con ${D.champName(g.champ)}! El clip arrasa en redes: +${U.num(pf)} seguidores.`, 'good');
      }
      pl.mastery[g.champ] = U.round1(Math.min(100, P.mastery(S, g.champ) + 0.8));
      // Jugar bien también mejora (menos que entrenar)
      const pg = (0.003 + Math.max(0, g.rating - 6.5) * 0.009) * P.ageMult(pl.age);
      for (const a of C.ATTRS) pl.attrs[a.id] = U.round1(Math.min(99, pl.attrs[a.id] + pg * Math.max(0.1, (100 - pl.attrs[a.id]) / 30)));
      pl.energy = Math.max(0, pl.energy - 5);
      if (!bestMvp || g.rating > bestMvp.rating) bestMvp = g;
      pl.recent = (pl.recent || []).concat([{ r: g.rating, w: g.win, c: g.champ }]).slice(-10);
    }
    const avgR = U.avg(res.games.map((g) => g.rating));
    res.mvp = won && avgR >= 8.0;
    if (res.mvp) { ss.mvp++; pl.stats.career.mvp++; }
    const tierFans = [0, 1200, 800, 400, 220, 120][C.LEAGUES[team ? team.league : 'LES']?.tier || 5];
    const intlMult = ctx.intl ? 3 : ctx.playoff ? 1.6 : 1;
    const fans = Math.round((won ? tierFans : tierFans * 0.25) * (avgR / 7) * intlMult * (res.mvp ? 2 : 1) * U.rand(0.8, 1.2));
    pl.fans += fans;
    res.fans = fans;
    let dm = won ? 4 : -5;
    if (!won && P.hasStaff(S, 'psico')) dm = [-2.5, -2, -1.5][P.staffTier(S, 'psico') - 1];
    if (res.mvp) dm += 4;
    pl.morale = U.clamp(pl.morale + dm, 0, 100);
  };

  // Sube todos los atributos (títulos y premios). Rinde menos cuanto más alto es el atributo.
  P.boostAll = function (S, amount) {
    let total = 0;
    for (const a of C.ATTRS) {
      const v = S.pl.attrs[a.id];
      const g = amount * Math.max(0.1, (100 - v) / 40);
      S.pl.attrs[a.id] = U.round1(Math.min(99, v + g));
      total += g;
    }
    S.pl.peakOvr = Math.max(S.pl.peakOvr, P.ovr(S));
    return total / C.ATTRS.length;
  };

  P.addTitle = function (S, name, fans, prize, boost = 0.5, meta = {}) {
    const b = P.boostAll(S, boost);
    const pl = S.pl;
    pl.titles.push({ year: S.year, name, comp: meta.comp, split: meta.split });
    pl.fans += fans;
    pl.money += prize;
    pl.earned += prize;
    pl.morale = Math.min(100, pl.morale + 15);
    news(S, `¡CAMPEONES! Ganas ${name}. +${U.money(prize)} en premios y +${b.toFixed(1)} a todos tus atributos.`, 'good');
    pl.history.push({ year: S.year, text: `Campeón: ${name}.` });
    // Prima por título del contrato
    const c = pl.contract;
    if (c && c.bonus && meta.comp && RC.TR) {
      const bonus = Math.round(c.bonus * RC.TR.bonusMult(meta.comp));
      pl.money += bonus;
      pl.earned += bonus;
      pl.bonusEarned = (pl.bonusEarned || 0) + bonus;
      news(S, `Prima por título de tu contrato: +${U.money(bonus)}.`, 'good');
    }
  };

  // Premio individual: se guarda, da seguidores (más cuantos más tengas) y sale en pantalla grande
  P.addAward = function (S, kind, name, meta = {}) {
    const pl = S.pl;
    const fans = RC.TR ? RC.TR.awardFans(S, kind, meta.tier || 1) : 10000;
    pl.awards.push({ year: S.year, name, kind, comp: meta.comp, fans });
    pl.fans += fans;
    pl.morale = Math.min(100, pl.morale + 8);
    let b = 0;
    if (meta.boost) b = P.boostAll(S, meta.boost);
    news(S, `${meta.text || `Premio: ${name}.`} +${U.num(fans)} seguidores${b ? ` y +${b.toFixed(1)} a todos tus atributos` : ''}.`, 'good');
    pl.history.push({ year: S.year, text: `Premio: ${name}.` });
  };

  P.onSplitEnd = function (S, phase, lg, place, LS) {
    const pl = S.pl;
    const L = C.LEAGUES[lg];
    const key = `${S.year} ${RC.Season.SPLIT_NAME[phase]}`;
    const st = pl.stats.seasons[key];
    const avg = st && st.g ? st.r / st.g : 0;
    const team = P.team(S);
    const splitName = `${L.name} ${RC.Season.SPLIT_NAME[phase].replace(' Split', '')} ${S.year}`;
    if (st) st.place = place;
    if (place === 1) P.addTitle(S, splitName, Math.round(25000 / L.tier), Math.round(L.salary * 0.15), 0.5, { comp: lg, split: RC.Season.SPLIT_NAME[phase].replace(' Split', '') });
    else if (place === 2) { pl.money += Math.round(L.salary * 0.05); news(S, `Subcampeones de la ${L.name}.`); }
    const awards0 = pl.awards.length;
    if (st && st.g >= 6) {
      // El MVP y el equipo ideal salen de las estadísticas reales del split
      if (LS && LS.mvp === 'USER') {
        P.addAward(S, 'mvp', `MVP de la ${splitName}`, { comp: lg, tier: L.tier, boost: 0.6, text: `Te nombran MVP de la ${splitName}.` });
      } else if (LS && LS.allPro && LS.allPro[pl.role] === 'USER') {
        P.addAward(S, 'allpro', `Equipo ideal de la ${splitName}`, { comp: lg, tier: L.tier, boost: 0.3, text: `Entras en el equipo ideal de la ${splitName}.` });
      }
    }
    // Resumen del split
    const mvpName = LS && LS.mvp ? (LS.mvp === 'USER' ? pl.name : (S.world.players[LS.mvp] || {}).name || '') : '';
    (S.pendingRecaps = S.pendingRecaps || []).push({
      type: 'split', year: S.year, split: RC.Season.SPLIT_NAME[phase].replace(' Split', ''), comp: lg, place, team: team ? team.name : '', teamId: team ? team.id : null,
      st: st ? { g: st.g, w: st.w, k: st.k, d: st.d, a: st.a, r: st.r, mvp: st.mvp, penta: st.penta || 0 } : null, mvpName, awards: pl.awards.slice(awards0).map((a) => a.name),
    });
    pl.history.push({ year: S.year, text: `${RC.Season.SPLIT_NAME[phase]}: ${place}º en la ${L.name} con ${team ? team.name : '—'}${st && st.g ? ` · nota media ${avg.toFixed(1)}` : ''}.` });
  };

  // Revisión de patrocinadores al terminar cada split (o cada 4 meses en la etapa amateur)
  P.checkSponsors = function (S) {
    const pl = S.pl;
    for (const sp of pl.sponsors.slice()) {
      if (sp.done < sp.promos) {
        pl.sponsors = pl.sponsors.filter((x) => x !== sp);
        pl.fans = Math.round(pl.fans * 0.96);
        pl.morale = Math.max(0, pl.morale - 8);
        news(S, `${sp.name} cancela tu patrocinio: no cumpliste con las acciones publicitarias.`, 'bad');
      } else {
        sp.done = 0;
        sp.splits--;
        // Si has crecido, la marca mejora el contrato
        const v = P.sponsorValue(S) * 0.9;
        if (sp.splits > 0 && v > sp.pay * 1.1) {
          news(S, `${sp.name} mejora tu patrocinio: de ${U.money(sp.pay)} a ${U.money(v)} por semana.`, 'good');
          sp.pay = Math.round(v / 10) * 10;
        }
        if (sp.splits <= 0) {
          pl.sponsors = pl.sponsors.filter((x) => x !== sp);
          news(S, `Termina tu contrato con ${sp.name}.`);
        }
      }
    }
    pl.streams = 0;
  };

  P.intlPlaceTxt = (place, stage) => (place === 1 ? 'Campeón' : place === 2 ? 'Finalista' : place <= 4 ? 'Top 4' : place <= 8 ? 'Top 8' : stage ? (/suiza/.test(stage) ? 'Fase suiza' : /Play-In/.test(stage) ? 'Play-In' : 'Fase de grupos') : 'Fase previa');
  // place: 1 campeón, 2 finalista, 3-4 top 4, 5-8 top 8, 9+ eliminado antes
  P.onIntlEnd = function (S, id, name, place, stage) {
    const pl = S.pl;
    const nm = `${name} ${S.year}`;
    const txt = place === 1 ? 'campeón' : place === 2 ? 'finalista' : place <= 4 ? 'top 4' : place <= 8 ? 'top 8' : `eliminado en ${stage || 'la fase previa'}`;
    const FANS = { worlds: 400000, msi: 150000, ewc: 200000, fs: 80000, emea: 30000 };
    const PRIZE = { worlds: 150000, msi: 60000, ewc: 250000, fs: 40000, emea: 8000 };
    const BOOST = { worlds: 1.2, msi: 0.8, ewc: 0.8, fs: 0.6, emea: 0.4 };
    if (place === 1) P.addTitle(S, nm, FANS[id] || 30000, PRIZE[id] || 8000, BOOST[id] || 0.4, { comp: id });
    else {
      const prize = Math.round((PRIZE[id] || 8000) * 0.4 / place);
      pl.money += prize;
      pl.earned += prize;
      news(S, `${name}: ${txt}. +${U.money(prize)} en premios.`, place <= 2 ? 'good' : '');
    }
    pl.history.push({ year: S.year, text: `${nm}: ${txt}.` });
    (pl.intlRes = pl.intlRes || []).push({ year: S.year, comp: id, place, txt });
    // Posición en la tabla de temporadas
    const stI = pl.stats.seasons[`${S.year} ${name}`];
    if (stI) { stI.place = place; stI.placeTxt = P.intlPlaceTxt(place, stage); }
    // MVP del torneo: lo elige la simulación entre los jugadores del campeón
    const ev = S.comp && S.comp[id];
    const isMvp = place === 1 && ev && ev.mvp === 'USER';
    if (isMvp && (id === 'msi' || id === 'fs')) P.addAward(S, id === 'msi' ? 'msimvp' : 'fsmvp', `MVP ${id === 'msi' ? 'del MSI' : 'de First Stand'} ${S.year}`, { comp: id, boost: id === 'msi' ? 0.7 : 0.5, text: `¡Eres el MVP ${id === 'msi' ? 'del MSI' : 'de First Stand'} ${S.year}!` });
    if (id === 'worlds' && place === 1) {
      pl.skinPending = S.year;
      if (RC.EV) RC.EV.msg(S, { skin: true, from: { name: 'Riot Games', kind: 'system' }, title: '¡Tienes skin de campeón del mundo!', text: `Como campeón de las Worlds ${S.year}, Riot hará una skin conmemorativa. Elige el campeón.` });
      if (isMvp) {
        P.addAward(S, 'wmvp', `MVP de las Worlds ${S.year}`, { comp: 'worlds', boost: 1, text: `¡Eres el MVP de las Worlds ${S.year}!` });
      }
    }
  };

  // ---------- Mercado ----------
  P.salaryFor = function (S, lg) {
    const L = C.LEAGUES[lg];
    const o = P.ovr(S);
    const fameB = 1 + Math.min(0.4, S.pl.fans / 1000000);
    return L.salary * (0.55 + U.clamp((o - L.req) / 12, 0, 1.2)) * fameB;
  };

  P.makeOffer = function (S, tid, opts = {}) {
    const team = S.world.teams[tid];
    const base = P.salaryFor(S, team.league);
    const offered = Math.round((base * U.rand(0.8, 0.95)) / 500) * 500;
    const max = base * U.rand(1.1, 1.35) * (1 + P.staffEff(S, 'agente'));
    const offer = {
      id: U.uid(), teamId: tid, salary: Math.max(500, offered), max, years: opts.years || U.randInt(1, 3),
      attempts: 3, expires: S.turn + (opts.ttl || 3), renewal: !!opts.renewal, academy: !!opts.academy, year: S.year,
      promo: !!opts.promo,
      bonus: S.amateur ? 0 : Math.max(500, Math.round((base * U.rand(0.03, 0.05)) / 500) * 500),
      buyout: !opts.renewal && !opts.promo && S.pl.contract && S.pl.contract.endYear > S.year && S.pl.teamId !== tid ? S.pl.contract.buyout || S.pl.contract.salary * 2 : 0,
    };
    S.offers.push(offer);
    return offer;
  };

  P.wantsYou = function (S, team) {
    const role = S.pl.role;
    const pid = team.roster[role];
    if (pid === 'USER') return { ok: false, why: 'Ya juegas aquí.' };
    const cur = S.world.players[pid];
    const o = P.ovr(S);
    const promo = P.isParentOfMine(S, team.id);
    const req = P.leagueReq(S, team.league) - (promo ? 3 : 0);
    if (o < req) return { ok: false, why: `Tu nivel (${o.toFixed(0)}) no llega al mínimo de la ${C.LEAGUES[team.league].name} (${req})${P.isForeign(S, team.league) && C.FOREIGN_EXTRA[team.league] ? ', con el extra por ser extranjero' : ''}.` };
    if (cur && W.ovr(cur) > o + (promo ? 2.5 : 1)) return { ok: false, why: `Su ${C.ROLE_ES[role]} titular, ${cur.name} (${W.ovr(cur).toFixed(0)}), es mejor que tú.` };
    return { ok: true };
  };

  P.genOffers = function (S, n) {
    if (!S.world || S.amateur) return;
    const cur = P.team(S);
    const curTier = cur ? C.LEAGUES[cur.league].tier : 9;
    const contractRunning = S.pl.contract && S.pl.contract.endYear > S.year;
    const cands = Object.values(S.world.teams).filter((t) => {
      if (cur && t.id === cur.id) return false;
      if (S.offers.some((o) => o.teamId === t.id)) return false;
      const L = C.LEAGUES[t.league];
      if (contractRunning && L.tier >= curTier) return false;
      return P.wantsYou(S, t).ok;
    });
    for (let i = 0; i < n && cands.length; i++) {
      const rumored = cands.find((x) => (S.pl.rumorTeams || []).includes(x.id));
      const t = rumored || U.weighted(cands, (x) => 1 / C.LEAGUES[x.league].tier ** 1.5);
      if (rumored) S.pl.rumorTeams = S.pl.rumorTeams.filter((x) => x !== rumored.id);
      cands.splice(cands.indexOf(t), 1);
      P.makeOffer(S, t.id);
      news(S, `Oferta recibida de ${t.name} (${C.LEAGUES[t.league].name}).`, 'good');
    }
  };

  P.offerSelf = function (S, tid) {
    if (S.pl.selfOffersTurn !== S.turn) { S.pl.selfOffersTurn = S.turn; S.pl.selfOffersCount = 0; }
    if (S.pl.selfOffersCount >= 2) return { ok: false, msg: 'Solo puedes ofrecerte a 2 equipos por semana.' };
    if (S.offers.some((o) => o.teamId === tid)) return { ok: false, msg: 'Ya tienes una oferta de este equipo.' };
    S.pl.selfOffersCount++;
    const team = S.world.teams[tid];
    const w = P.wantsYou(S, team);
    if (!w.ok) return { ok: false, msg: `${team.name} rechaza tu ofrecimiento. ${w.why}` };
    if (!U.chance((P.isParentOfMine(S, tid) ? 0.95 : 0.75) + P.luck(S) / 100)) return { ok: false, msg: `${team.name} prefiere esperar a otro jugador. Prueba más adelante.` };
    P.makeOffer(S, tid);
    return { ok: true, msg: `${team.name} está interesado y te envía una oferta.` };
  };

  // Tipos de contrato: más prima por títulos a cambio de menos sueldo, o todo fijo
  P.CONTRACT_MODES = {
    normal: { name: 'Equilibrado', sal: 1, bonus: 1, desc: 'Sueldo y prima por título normales.' },
    prima: { name: 'Más prima', sal: 0.88, bonus: 3, desc: 'Cobras menos fijo, pero cada título vale el triple.' },
    fijo: { name: 'Todo fijo', sal: 1.06, bonus: 0, desc: 'Algo más de sueldo y ninguna prima por títulos.' },
  };
  P.negotiate = function (S, offerId, amount, mode = 'normal') {
    const o = S.offers.find((x) => x.id === offerId);
    if (!o) return { ok: false, msg: 'La oferta ya no existe.' };
    const M = P.CONTRACT_MODES[mode] || P.CONTRACT_MODES.normal;
    if (amount <= o.max * M.sal) return P.acceptOffer(S, offerId, Math.round(amount), mode);
    o.attempts--;
    if (o.attempts <= 0) {
      S.offers = S.offers.filter((x) => x !== o);
      return { ok: false, gone: true, msg: `${S.world.teams[o.teamId].name} retira la oferta.` };
    }
    return { ok: false, msg: amount > o.max * 1.15 ? 'Muy por encima de lo que pueden pagar.' : 'Se acercan, pero no llegan a esa cifra.' };
  };

  P.acceptOffer = function (S, offerId, salary, mode = 'normal') {
    const o = S.offers.find((x) => x.id === offerId);
    if (!o) return { ok: false, msg: 'La oferta ya no existe.' };
    const team = S.world.teams[o.teamId];
    const M = P.CONTRACT_MODES[mode] || P.CONTRACT_MODES.normal;
    const sal = salary || Math.round((o.salary * M.sal) / 500) * 500;
    const bonus = Math.round(((o.bonus || 0) * M.bonus) / 100) * 100;
    if (S.amateur) {
      P.enterPro(S, Object.assign({}, o, { salary: sal }));
      return { ok: true, msg: `Firmado con ${team.name}.` };
    }
    const t = S.cal[S.turn];
    const endYear = S.year + o.years - (t && t.phase === 'off' ? 0 : 1);
    if (o.renewal) {
      S.pl.contract = { salary: sal, endYear, bonus };
      news(S, `Renuevas con ${team.name} hasta ${endYear} por ${U.money(sal)} al año.`, 'good');
    } else {
      const prev = P.team(S);
      P.joinTeam(S, o.teamId, { salary: sal, endYear, bonus });
      news(S, `¡Fichas por ${team.name} (${C.LEAGUES[team.league].name})! ${U.money(sal)} al año hasta ${endYear}.`, 'good');
      S.pl.history.push({ year: S.year, text: `Ficha por ${team.name} (${C.LEAGUES[team.league].name})${prev ? ` desde ${prev.name}` : ''}.` });
    }
    S.offers = S.offers.filter((x) => x.id !== offerId && !(x.renewal && !o.renewal));
    return { ok: true, msg: `Firmado con ${team.name}.` };
  };

  P.rejectOffer = function (S, offerId) { S.offers = S.offers.filter((x) => x.id !== offerId); };

  // ---------- Tienda y staff ----------
  P.buyGear = function (S, id) {
    const g = C.GEAR.find((x) => x.id === id);
    const lvl = P.gearLevel(S, id);
    if (lvl >= 5) return { ok: false, msg: 'Ya tienes el mejor modelo.' };
    const price = g.prices[lvl];
    if (S.pl.money < price) return { ok: false, msg: 'No tienes dinero suficiente.' };
    S.pl.money -= price;
    S.pl.gear[id] = lvl + 1;
    return { ok: true, msg: `Compras: ${g.levels[lvl]}.` };
  };

  // Coste por turno (semana; en la etapa amateur, mes) de un miembro del staff en un nivel
  P.staffCost = function (S, id, tier = P.staffTier(S, id) || 1) {
    const s = C.STAFF.find((x) => x.id === id);
    if (s.pct) return Math.max(100, Math.round(((S.pl.contract ? S.pl.contract.salary : 0) / WEEKS) * s.pct[tier - 1]));
    return Math.round(s.cost * C.STAFF_TIER_COST[tier - 1]) * (S.amateur ? 4 : 1);
  };

  P.setStaff = function (S, id, tier) {
    const s = C.STAFF.find((x) => x.id === id);
    if (!tier) {
      delete S.pl.staff[id];
      return { ok: true, msg: `${s.name}: contrato rescindido.` };
    }
    const cost = P.staffCost(S, id, tier);
    if (S.pl.money < cost) return { ok: false, msg: 'Necesitas al menos un pago en la cuenta para contratarlo.' };
    S.pl.staff[id] = tier;
    return { ok: true, msg: `${s.name} (${C.STAFF_TIERS[tier - 1]}) contratado.` };
  };
  P.toggleStaff = (S, id) => P.setStaff(S, id, P.hasStaff(S, id) ? 0 : 1);

  // ---------- Experiencias ----------
  P.periodKey = (S) => {
    if (S.amateur) return `${S.year}-${Math.floor(S.turn / 4)}`;
    const t = S.cal[S.turn];
    const grp = { pre: 'winter', winter: 'winter', spring: 'spring', msi: 'summer', summer: 'summer', worlds: 'off', off: 'off' }[t.phase];
    return `${S.year}-${grp}`;
  };
  P.expAvailable = function (S, id) {
    const e = C.EXPERIENCES.find((x) => x.id === id);
    if (e.once) return !S.pl.sede;
    return (S.pl.expUsed || {})[id] !== P.periodKey(S);
  };
  P.buyExperience = function (S, id) {
    const e = C.EXPERIENCES.find((x) => x.id === id);
    const pl = S.pl;
    if (!P.expAvailable(S, id)) return { ok: false, msg: e.once ? 'Ya la tienes.' : 'Ya la has hecho este split. Vuelve en el siguiente.' };
    if (pl.money < e.price) return { ok: false, msg: 'No tienes dinero suficiente.' };
    pl.money -= e.price;
    if (e.once) { pl.sede = true; return { ok: true, msg: `${e.name}: +10 % a todo tu entrenamiento.` }; }
    pl.expUsed = pl.expUsed || {};
    pl.expUsed[id] = P.periodKey(S);
    const parts = [];
    for (const [k, v] of Object.entries(e.gains || {})) {
      const ids = k === 'all' ? C.ATTRS.map((a) => a.id) : [k];
      let tot = 0;
      for (const a of ids) {
        const g = v * Math.max(0.1, (100 - pl.attrs[a]) / 30);
        pl.attrs[a] = U.round1(Math.min(99, pl.attrs[a] + g));
        tot += g;
      }
      parts.push(`${k === 'all' ? 'Todo' : C.ATTR_NAME[k]} +${(tot / ids.length).toFixed(1)}`);
    }
    if (e.mastery) for (const c of pl.pool) pl.mastery[c] = U.round1(Math.min(100, P.mastery(S, c) + e.mastery));
    if (e.morale) pl.morale = Math.min(100, pl.morale + e.morale);
    pl.peakOvr = Math.max(pl.peakOvr, P.ovr(S));
    return { ok: true, msg: `${e.name}: ${parts.join(' · ')}` };
  };

  // ---------- Presupuesto por turno ----------
  P.budget = function (S) {
    const pl = S.pl;
    const items = [];
    if (pl.contract) items.push({ label: 'Sueldo del equipo', amount: pl.contract.salary / WEEKS });
    if (S.amateur) {
      const castigo = (S.clock || 0) < (pl.noAllowanceUntil || 0);
      items.push({ label: castigo ? 'Paga de tus padres (castigado)' : 'Paga de tus padres', amount: castigo ? 0 : 60 + (pl.allowanceBonus || 0) });
    }
    const weeks = S.amateur ? 4 : 1;
    for (const sp of pl.sponsors) items.push({ label: 'Patrocinio · ' + sp.name, amount: sp.pay * weeks * (pl.streams >= 3 ? 1.1 : 1) });
    if (RC.INV && !S.amateur) {
      const rent = U.sum(RC.INV.ASSETS.filter((a) => RC.INV.owned(S, a.id)).map((a) => RC.INV.assetIncome(S, a)));
      if (rent) items.push({ label: 'Inmuebles y negocios (aprox.)', amount: rent });
    }
    for (const id of Object.keys(pl.staff)) {
      const st = C.STAFF.find((x) => x.id === id);
      items.push({ label: `${st.name} (${C.STAFF_TIERS[P.staffTier(S, id) - 1]})`, amount: -P.staffCost(S, id) });
    }
    const income = U.sum(items.filter((i) => i.amount > 0).map((i) => i.amount));
    const costs = -U.sum(items.filter((i) => i.amount < 0).map((i) => i.amount));
    return { unit: S.amateur ? 'mes' : 'semana', items, income, costs, net: income - costs };
  };

  // ---------- Patrocinadores ----------
  P.maxSponsors = (S) => 3 + P.staffTier(S, 'cm') + (S.pl.fans >= 1000000 ? 1 : 0) + (S.pl.fans >= 5000000 ? 1 : 0);
  // Valor semanal que una marca pagaría por ti: liga, nivel, fama y títulos
  P.sponsorValue = function (S) {
    const pl = S.pl;
    const team = P.team(S);
    const tier = team ? C.LEAGUES[team.league].tier : 6;
    const base = { 1: 2500, 2: 1500, 3: 700, 4: 350, 5: 150, 6: 40 }[tier];
    let v = base + pl.fans * 0.003 + Math.max(0, P.ovr(S) - 70) * 35;
    const worlds = pl.titles.filter((t) => t.name.startsWith('Worlds')).length;
    v *= 1 + Math.min(0.5, pl.titles.length * 0.04) + worlds * 0.1;
    if (S.amateur) v *= 0.3;
    return Math.min(150000, v);
  };
  P.sponsorLevel = (v) => (v < 300 ? 1 : v < 1500 ? 2 : v < 5000 ? 3 : 4);

  // Probabilidad de que lleguen marcas esta semana: crece mucho con la fama
  P.sponsorChance = function (S) {
    const pl = S.pl;
    let c = 0.06 + Math.min(0.5, pl.fans / 4000000) + P.staffTier(S, 'cm') * 0.05 + P.staffTier(S, 'agente') * 0.04;
    if (!pl.sponsors.length && pl.fans >= 100000) c = Math.max(c, 0.8);
    return Math.min(0.95, c);
  };
  P.genSponsorOffers = function (S, forced) {
    const pl = S.pl;
    if (pl.fans < 3000 || pl.sponsors.length >= P.maxSponsors(S) || S.sponsorOffers.length >= 3) return;
    if (!U.chance(forced ? Math.max(0.6, P.sponsorChance(S)) : P.sponsorChance(S))) return;
    const value = P.sponsorValue(S);
    const lvl = P.sponsorLevel(value);
    // Con mucha fama llegan varias marcas a la vez y compiten por ti
    const n = Math.min(3 - S.sponsorOffers.length, pl.fans >= 5000000 ? 3 : pl.fans >= 1000000 ? 2 : 1);
    for (let i = 0; i < n; i++) {
      const have = new Set(pl.sponsors.map((s) => s.name).concat(S.sponsorOffers.map((s) => s.name)));
      let free = C.SPONSOR_BRANDS.filter((b) => !have.has(b.name) && b.level === lvl);
      if (!free.length) free = C.SPONSOR_BRANDS.filter((b) => !have.has(b.name) && b.level <= lvl);
      if (!free.length) break;
      const b = U.pick(free);
      const pay = Math.round((value * U.rand(0.8, 1.1) * (1 + P.staffEff(S, 'agente'))) / 10) * 10;
      S.sponsorOffers.push({ id: U.uid(), name: b.name, kind: b.kind, level: b.level, pay, promos: b.level >= 3 ? 2 : 1, splits: U.randInt(2, 3), expires: S.turn + 4 });
      news(S, `${b.name} (${C.SPONSOR_LEVELS[b.level].toLowerCase()}) quiere patrocinarte por ${U.money(pay)} a la semana.`, 'good');
    }
    if (n > 1) news(S, `${n} marcas compiten por patrocinarte. Puedes pedirles que mejoren la oferta.`, 'good');
  };
  // Pedir que mejoren la oferta: con competencia es más fácil
  P.counterSponsor = function (S, id) {
    const o = S.sponsorOffers.find((x) => x.id === id);
    if (!o) return { ok: false, msg: 'La oferta ya no existe.' };
    if (o.countered) return { ok: false, msg: 'Ya les pediste que mejoraran.' };
    o.countered = true;
    const rivals = S.sponsorOffers.length - 1;
    if (U.chance(rivals > 0 ? 0.75 : 0.4)) {
      const up = U.rand(rivals > 0 ? 0.15 : 0.08, rivals > 0 ? 0.35 : 0.2);
      o.pay = Math.round((o.pay * (1 + up)) / 10) * 10;
      return { ok: true, msg: `${o.name} sube su oferta a ${U.money(o.pay)} por semana${rivals > 0 ? ' para no perderte ante la competencia' : ''}.` };
    }
    S.sponsorOffers = S.sponsorOffers.filter((x) => x !== o);
    return { ok: false, msg: `${o.name} no mejora la oferta y se retira.` };
  };
  P.acceptSponsor = function (S, id) {
    const o = S.sponsorOffers.find((x) => x.id === id);
    if (!o) return;
    if (S.pl.sponsors.length >= P.maxSponsors(S)) return { ok: false, msg: 'Ya tienes el máximo de patrocinadores.' };
    S.pl.sponsors.push({ name: o.name, kind: o.kind, level: o.level || 2, pay: o.pay, promos: o.promos, done: 0, splits: o.splits });
    S.sponsorOffers = S.sponsorOffers.filter((x) => x !== o);
    return { ok: true, msg: `Firmas con ${o.name}.` };
  };
  P.declineSponsor = function (S, id) { S.sponsorOffers = S.sponsorOffers.filter((x) => x.id !== id); };

  // ---------- Eventos aleatorios ----------
  const KID_EVENTS = [
    { w: 3, f: (S) => { S.pl.fans += 150 + U.randInt(0, 300); return 'Un streamer famoso te ve en SoloQ y te menciona en directo. Ganas seguidores.'; } },
    { w: 2, ok: (S) => P.gearLevel(S, 'raton') < 3, f: (S) => { S.pl.gear.raton = P.gearLevel(S, 'raton') + 1; return 'Tus padres te regalan un ratón nuevo por tu buen rendimiento en el cole.'; } },
    { w: 2, ok: (S) => P.gearLevel(S, 'pc') < 2, f: (S) => { S.pl.gear.pc = P.gearLevel(S, 'pc') + 1; return 'Por tu cumpleaños te mejoran el ordenador.'; } },
    { w: 3, f: (S) => { S.pl.money += 80; S.pl.fans += 60; S.pl.attrs.comunicacion = Math.min(99, S.pl.attrs.comunicacion + 1); return 'Ganas un torneo amateur online con tus amigos. +80 € y +1 Comunicación.'; } },
    { w: 2, f: (S) => { S.pl.energy = Math.max(0, S.pl.energy - 30); return 'Semana de exámenes: llegas cansado al ordenador (-30 energía).'; } },
    { w: 2, ok: (S) => S.pl.age >= 13, f: (S) => { S.pl.attrs.macro = Math.min(99, S.pl.attrs.macro + 1.5); S.pl.attrs.vision = Math.min(99, S.pl.attrs.vision + 1); return 'Haces dúo con un jugador profesional y te explica cómo piensa la partida. +1,5 Macro, +1 Visión.'; } },
    { w: 2, ok: (S) => S.turn >= 6 && S.turn <= 8, f: (S) => { for (const a of C.ATTRS) S.pl.attrs[a.id] = Math.min(99, S.pl.attrs[a.id] + 0.8); return 'Vacaciones de verano: horas y horas de práctica. +0,8 a todo.'; } },
    { w: 2, f: (S) => { S.pl.morale = Math.max(0, S.pl.morale - 15); return 'Una racha de derrotas te tiltea. -15 moral.'; } },
    { w: 1, f: (S) => { const n = 400 + Math.round(Math.min(S.pl.fans * 0.3, 5000)); S.pl.fans += n; return `Un clip tuyo se hace viral. +${U.num(n)} seguidores.`; } },
    { w: 2, ok: (S) => S.pl.age >= 13 && P.ovr(S) >= 58, f: (S) => { S.pl.attrs.mecanicas = Math.min(99, S.pl.attrs.mecanicas + 1.2); S.pl.luckBonus = (S.pl.luckBonus || 0) + 1; return 'Un ojeador de una academia se fija en tus partidas. +1,2 Mecánicas y +1 de suerte.'; } },
  ];
  const PRO_EVENTS = [
    { w: 3, f: (S) => { const n = Math.round(Math.min(S.pl.fans * 0.015, 30000) + 300); S.pl.fans += n; return `Una entrevista tuya da la vuelta a las redes. +${U.num(n)} seguidores.`; } },
    { w: 2, ok: (S) => S.pl.teamId, f: (S) => { for (const a of C.ATTRS) S.pl.attrs[a.id] = Math.min(99, S.pl.attrs[a.id] + 0.4); return 'El equipo organiza un bootcamp intensivo. +0,4 a todo.'; } },
    { w: 2, ok: (S) => S.pl.teamId, f: (S) => { S.pl.morale = Math.max(0, S.pl.morale - 10); return 'Discusión con un compañero en una scrim. -10 moral.'; } },
    { w: 1, ok: (S) => P.gearLevel(S, 'raton') < 5, f: (S) => { S.pl.gear.raton = P.gearLevel(S, 'raton') + 1; return 'Una marca de periféricos te regala su ratón de gama alta.'; } },
    { w: 2, f: (S) => { S.pl.morale = Math.min(100, S.pl.morale + 10); return 'Los fans te mandan mensajes de apoyo. +10 moral.'; } },
    { w: 1, f: (S) => { S.pl.energy = Math.max(0, S.pl.energy - 20); return 'Un viaje largo con jet lag te deja agotado (-20 energía).'; } },
  ];
  function randomEvent(S) {
    const list = (S.amateur ? KID_EVENTS : PRO_EVENTS).filter((e) => !e.ok || e.ok(S));
    const p = S.amateur ? 0.35 : 0.12;
    if (!U.chance(p + P.luck(S) / 200)) return null;
    const e = U.weighted(list, (x) => x.w);
    return e.f(S);
  }

  // ---------- Modo 10 años: ojeadores de academias ----------
  function kidScouting(S) {
    const pl = S.pl;
    if (S.offers.length || pl.age < 14) return;
    const o = P.ovr(S);
    const T = { 14: 64, 15: 61, 16: 58, 17: 54 }[pl.age];
    const rankReq = { 14: 2400, 15: 2200, 16: 2000, 17: 1600 }[pl.age];
    const forced = pl.age >= 18 || (pl.age === 17 && S.turn >= 10);
    if (!forced && (o < T || pl.lp < rankReq)) return;
    if (!forced && !U.chance(0.35 + P.luck(S) / 60 + (o - T) * 0.04)) return;
    if (!S.world) S.world = W.init();
    const offers = P.academyOffers(S).slice(0, forced ? 1 : U.randInt(1, 2));
    for (const of of offers) {
      S.offers.push({ id: U.uid(), teamId: of.teamId, salary: of.salary, max: of.salary * U.rand(1.1, 1.3), years: 2, attempts: 3, expires: S.turn + 3, academy: true, year: S.year });
      news(S, `¡${S.world.teams[of.teamId].name} quiere ficharte para su proyecto de cantera!`, 'good');
    }
  }

  // ---------- Avanzar semana ----------
  P.advance = function (S) {
    const pl = S.pl;
    const report = { user: null, headlines: [], events: [], label: RC.Season.turnLabel(S), date: RC.Season.turnDate(S).text };
    const t = S.cal[S.turn];
    // Partidos de todo el mundo
    if (!S.amateur) {
      const r = RC.Season.playTurn(S);
      report.user = r.user;
      report.headlines = r.headlines;
      report.events.push(...r.events);
      if (t.kind === 'po' && t.round === 2) {
        P.checkSponsors(S);
        if (pl.teamId) pl.clubSplits = (pl.clubSplits || 0) + 1;
        P.academyPromotion(S, 0.35);
        RC.EV.afterSplit(S, t.phase, report);
      }
    } else if (S.turn % 4 === 3) P.checkSponsors(S);
    // Economía
    const bud = P.budget(S);
    const f = S.amateur ? 1 : RC.Season.turnDays(S) / 7;
    const income = bud.income * f, costs = bud.costs * f;
    pl.money += income - costs;
    pl.earned += income;
    report.income = income; report.costs = costs;
    if (RC.INV) { const iv = RC.INV.weekly(S, f); report.income += iv.income; report.events.push(...iv.events); }
    if (pl.money < 0) {
      const fired = Object.keys(pl.staff);
      if (fired.length) {
        pl.staff = {};
        report.events.push('No puedes pagar a tu staff: todos se marchan.');
        news(S, 'Te quedas sin dinero y tu staff se marcha.', 'bad');
      }
      pl.money = Math.max(pl.money, -2000);
    }
    // Energía y moral
    pl.energy = Math.min(100, pl.energy + 25 + P.staffEff(S, 'nutri') + P.staffEff(S, 'fisico'));
    pl.morale = U.clamp(pl.morale + (60 - pl.morale) * 0.05, 0, 100);
    pl.actionsUsed = 0;
    pl.turnMod = pl.nextTurnMod || 0;
    pl.nextTurnMod = 0;
    delete pl.clutch;
    S.clock = (S.clock || 0) + 1;
    // Evento
    const ev = randomEvent(S);
    if (ev) { report.events.push(ev); news(S, ev); }
    // Caducan ofertas
    S.offers = S.offers.filter((o) => {
      if (o.expires > S.turn) return true;
      news(S, `Caduca la oferta de ${S.world ? S.world.teams[o.teamId].name : 'un equipo'}.`);
      return false;
    });
    S.sponsorOffers = S.sponsorOffers.filter((o) => o.expires > S.turn);

    // Siguiente turno
    S.turn++;
    if (S.amateur) {
      if (S.turn >= S.cal.length) {
        S.year++; S.turn = 0; pl.age++;
        S.offers.forEach((o) => (o.expires -= 12));
        S.sponsorOffers.forEach((o) => (o.expires -= 12));
        report.events.push(`Feliz año ${S.year}. Ahora tienes ${pl.age} años.`);
        news(S, `Empieza ${S.year}. Tienes ${pl.age} años.`);
      }
      kidScouting(S);
      if (S.turn % 3 === 0) P.genSponsorOffers(S);
    } else {
      proTurnStart(S, report);
      if (!S.over) report.events.push(...RC.Season.prepareTurn(S));
    }
    pl.peakOvr = Math.max(pl.peakOvr, P.ovr(S));
    if (!S.over) RC.EV.tick(S, report);
    // Punto de partida de la nueva semana para mostrar lo que mejoras
    pl.attrsTurn = Object.assign({}, pl.attrs);
    pl.ovrTurn = P.ovr(S);
    report.events.push(...P.checkAchievements(S));
    S.lastReport = report;
    return report;
  };

  function proTurnStart(S, report) {
    const pl = S.pl;
    if (S.turn >= S.cal.length) newYear(S, report);
    const t = S.cal[S.turn];
    // Sin equipo
    if (!pl.teamId) {
      pl.freeTurns++;
      if (pl.freeTurns % 3 === 1) P.genOffers(S, 1 + (P.hasStaff(S, 'agente') ? 1 : 0));
      if (pl.freeTurns >= S.cal.length) return endCareer(S, 'Llevas un año entero sin equipo. Ningún club apuesta por ti y te retiras.');
    }
    // Ventanas de mercado
    if (t.phase === 'off' && t.round === 0) P.academyPromotion(S, 0.75);
    if (t.phase === 'off' || (t.phase === 'pre' && t.round === 0) || (t.phase === 'msi' && t.round === 0)) {
      if (pl.teamId) P.genOffers(S, U.randInt(0, 1) + (P.hasStaff(S, 'agente') ? 1 : 0) + (t.phase === 'off' && t.round === 0 ? 1 : 0));
    }
    // Renovación
    if (t.phase === 'off' && t.round === 0 && pl.contract && pl.contract.endYear <= S.year) {
      const team = P.team(S);
      const req = C.LEAGUES[team.league].req;
      if (P.ovr(S) >= req - 3 && (pl.clubRel == null || pl.clubRel >= 20)) {
        P.makeOffer(S, team.id, { renewal: true, ttl: 4, years: U.randInt(1, 2) });
        news(S, `${team.name} te ofrece renovar.`, 'good');
      } else news(S, `${team.name} no cuenta contigo para la próxima temporada.`, 'bad');
    }
    // Último turno del año: fin de contratos
    if (t.phase === 'off' && t.round === 3 && pl.contract && pl.contract.endYear <= S.year) {
      // se resuelve al empezar el nuevo año si no renovó
    }
    P.genSponsorOffers(S, (t.kind === 'reg' && t.round === 0) || (t.phase === 'pre' && t.round === 0));
    if (t.phase === 'pre' && t.round === 0) report.events.push(`Empieza la temporada ${S.year}.`);
  }

  // Ranking mundial del año: nivel + resultados de la temporada
  P.yearRanking = function (S) {
    const y = S.year;
    const h = (RC.Season.hist(S).years[y]) || { leagues: {}, intl: {} };
    const bonusTeam = {};
    const addB = (name, v) => { if (name) bonusTeam[name] = (bonusTeam[name] || 0) + v; };
    const IB = { worlds: [4, 2], msi: [2.5, 1], ewc: [1.2, 0.5], fs: [1.2, 0.5], emea: [0.5, 0.2] };
    Object.entries(h.intl || {}).forEach(([id, x]) => { const b = IB[id] || [1, 0.4]; addB(x.champ, b[0]); addB(x.runner, b[1]); });
    Object.entries(h.leagues || {}).forEach(([lg, L]) => { const T = C.LEAGUES[lg] ? C.LEAGUES[lg].tier : 5; Object.values(L).forEach((x) => addB(x.champ, T <= 2 ? 1.5 : T === 3 ? 1 : 0.4)); });
    const list = Object.values(S.world.players).filter((p) => p.team && S.world.teams[p.team] && C.LEAGUES[S.world.teams[p.team].league].tier <= 4)
      .map((p) => ({ name: p.name, role: p.role, team: S.world.teams[p.team].name, score: W.ovr(p) + (bonusTeam[S.world.teams[p.team].name] || 0) }));
    if (!S.amateur && S.pl.teamId) {
      const pl = S.pl;
      const yr = Object.entries(pl.stats.seasons).filter(([k]) => k.startsWith(y + ' ')).map(([, v]) => v);
      const g = U.sum(yr.map((x) => x.g)), r = U.sum(yr.map((x) => x.r));
      let sc = P.ovr(S) + (g ? (r / g - 7) * 2 : -3);
      pl.titles.filter((t) => t.year === y).forEach((t) => { const c = RC.TR.titleComp(t); sc += IB[c] ? IB[c][0] : (C.LEAGUES[c] && C.LEAGUES[c].tier <= 2 ? 1.5 : 0.8); });
      sc += pl.awards.filter((a) => a.year === y && ['mvp', 'wmvp', 'msimvp', 'fsmvp'].includes(RC.TR.awardKind(a))).length;
      const t = P.team(S);
      list.push({ name: pl.name, role: pl.role, team: t ? t.name : '', score: sc, me: true });
    }
    // Que un mismo equipo no copie todo el top: el 3º, 4º y 5º de una plantilla pierden algo de nota
    list.sort((a, b) => b.score - a.score);
    const perTeam = {};
    list.forEach((x) => { const n = (perTeam[x.team] = (perTeam[x.team] || 0) + 1); if (n > 2 && !x.me) x.score -= (n - 2) * 1.6; });
    return list.sort((a, b) => b.score - a.score).slice(0, 20).map((x, i) => Object.assign(x, { pos: i + 1 }));
  };

  function yearEndAwards(S) {
    const pl = S.pl, y = S.year;
    if (S.amateur || !pl.teamId) return null;
    const yr = Object.entries(pl.stats.seasons).filter(([k]) => k.startsWith(y + ' ')).map(([, v]) => v);
    const g = U.sum(yr.map((x) => x.g)), r = U.sum(yr.map((x) => x.r));
    // Novato del año (una vez en la carrera)
    if (!pl.rookieYear && g >= 10) {
      pl.rookieYear = y;
      if (r / g >= 6.9 || pl.titles.some((t) => t.year === y)) P.addAward(S, 'rookie', `Novato del año ${y}`, { boost: 0.4, text: `Te eligen novato del año ${y}.` });
    }
    const rank = P.yearRanking(S);
    const me = rank.find((x) => x.me);
    if (me && me.pos === 1) P.addAward(S, 'poy', `Jugador del año ${y}`, { boost: 0.8, text: `¡Eres el mejor jugador del mundo de ${y}!` });
    else if (me) P.addAward(S, 'top20', `Top 20 del año ${y} (${me.pos}º)`, { text: `Entras en el top 20 mundial de ${y}: puesto ${me.pos}.` });
    return rank;
  }

  function yearRecap(S, rank) {
    const pl = S.pl, y = S.year;
    const yr = Object.entries(pl.stats.seasons).filter(([k]) => k.startsWith(y + ' '));
    const sum = (f) => U.sum(yr.map(([, v]) => v[f] || 0));
    const comps = yr.map(([k, v]) => {
      const nm = k.slice(String(y).length + 1);
      const sp = /Split$/.test(nm) ? nm.replace(' Split', '') : null;
      const ix = RC.TR.INTL.find((x) => x.name === nm);
      const intl = ix ? (pl.intlRes || []).find((x) => x.year === y && x.comp === ix.id) : null;
      const comp = sp ? (C.LEAGUES[v.league] ? v.league : (P.team(S) ? P.team(S).league : '')) : ix ? ix.id : '';
      const won = pl.titles.some((t) => t.year === y && RC.TR.titleComp(t) === comp && (!sp || RC.TR.titleSplit(t) === sp));
      return { name: sp ? `${C.LEAGUES[comp] ? C.LEAGUES[comp].name : ''} ${sp}` : nm, comp, place: intl ? intl.place : v.place || null, txt: intl ? intl.txt : v.place ? `${v.place}º` : '', won, g: v.g, w: v.w, team: v.team };
    });
    const st = { g: sum('g'), w: sum('w'), k: sum('k'), d: sum('d'), a: sum('a'), r: sum('r'), mvp: sum('mvp'), penta: sum('penta') };
    const ys = pl.yearStart && pl.yearStart.year === y ? pl.yearStart : {};
    const champs = Object.entries((pl.stats.yearChamps || {})[y] || {}).sort((a, b) => b[1] - a[1]).slice(0, 3);
    const titles = pl.titles.filter((t) => t.year === y).length;
    const awards = pl.awards.filter((a) => a.year === y).map((a) => a.name);
    let pts = titles * 2 + awards.length + (st.g ? (st.r / st.g - 6.8) * 3 : 0) + (st.g ? (st.w / st.g - 0.5) * 6 : 0);
    if (pl.titles.some((t) => t.year === y && RC.TR.titleComp(t) === 'worlds')) pts += 6;
    const grade = pts >= 12 ? 'S' : pts >= 7 ? 'A' : pts >= 3.5 ? 'B' : pts >= 1 ? 'C' : 'D';
    const me = rank ? rank.find((x) => x.me) : null;
    return { type: 'year', year: y, team: P.team(S) ? P.team(S).name : '', teamId: pl.teamId, comps, st, champs, titles, awards, grade,
      top: rank ? rank.slice(0, 5).map((x) => ({ name: x.name, team: x.team, role: x.role, pos: x.pos, me: !!x.me })) : [], myPos: me ? me.pos : null,
      evo: { ovr: [ys.ovr, P.ovr(S)], lp: [ys.lp, pl.lp], fans: [ys.fans, pl.fans], money: [ys.money, pl.money] } };
  }
  P.markYearStart = (S) => { const pl = S.pl; pl.yearStart = { year: S.year, ovr: P.ovr(S), lp: pl.lp, fans: pl.fans, money: pl.money }; };

  function newYear(S, report) {
    const pl = S.pl;
    if (!S.amateur && pl.teamId) {
      const rank = yearEndAwards(S);
      (S.pendingRecaps = S.pendingRecaps || []).push(yearRecap(S, rank));
      S.pendingRecaps = S.pendingRecaps.slice(-6);
    }
    // Contrato acabado sin renovar
    if (pl.contract && pl.contract.endYear <= S.year) P.leaveTeam(S);
    S.year++;
    S.turn = 0;
    pl.age++;
    // Declive por edad
    const ft = P.staffTier(S, 'fisico');
    const decl = (pl.age < 27 ? 0 : [0.3, 0.6, 1.0, 1.4, 1.8, 2.3][pl.age - 27] || 3) * (1 - (ft ? C.STAFF[1].dec[ft - 1] : 0));
    if (decl) {
      for (const a of C.ATTRS) {
        const k = a.group === 'mech' ? 1.3 : a.group === 'ment' ? 0.5 : 0.9;
        pl.attrs[a.id] = U.round1(Math.max(30, pl.attrs[a.id] - U.rand(0.3, 1) * decl * k));
      }
      report.events.push(`Con ${pl.age} años tus reflejos empiezan a bajar.`);
    }
    if (RC.INV) report.events.push(...RC.INV.yearEnd(S));
    const wn = W.yearEnd(S);
    wn.slice(0, 6).forEach((t) => report.headlines.push(t));
    S.comp = null;
    RC.Season.newComp(S);
    if (RC.INV) RC.INV.yearStart(S);
    // Las ofertas viejas caducan con el cambio de año
    S.offers = S.offers.filter((o) => !o.renewal);
    S.offers.forEach((o) => (o.expires -= S.cal.length));
    S.sponsorOffers.forEach((o) => (o.expires -= S.cal.length));
    news(S, `Empieza ${S.year}. Tienes ${pl.age} años.`);
    P.markYearStart(S);
    if (pl.age >= 36) endCareer(S, 'Con 36 años decides colgar el ratón.');
  }

  function endCareer(S, why) {
    S.over = true;
    S.overReason = why;
    if (RC.TR && !S.amateur) {
      const h = RC.TR.hofScore(S);
      S.hof = { score: h.score, need: h.need, in: h.score >= h.need };
      if (S.hof.in) P.addAward(S, 'hof', 'Salón de la fama', { text: 'Ingresas en el Salón de la fama del League of Legends.' });
    }
    news(S, why, 'bad');
    P.saveHallOfFame(S);
  }

  // ---------- Skins de campeón del mundo ----------
  P.chooseSkin = function (S, champ) {
    const pl = S.pl;
    if (!pl.skinPending) return { ok: false, msg: 'No tienes ninguna skin pendiente.' };
    pl.skins = (pl.skins || []).concat([{ year: pl.skinPending, champ }]);
    pl.mastery[champ] = Math.min(100, P.mastery(S, champ) + 5);
    const f = Math.round(50000 + pl.fans * 0.05);
    pl.fans += f;
    pl.history.push({ year: pl.skinPending, text: `Skin de campeón del mundo con ${RC.D.champName(champ)}.` });
    pl.skinPending = null;
    news(S, `Riot presenta tu skin de campeón del mundo: ${RC.D.champName(champ)}. +${U.num(f)} seguidores.`, 'good');
    return { ok: true, msg: `Skin de ${RC.D.champName(champ)} confirmada.` };
  };

  // Golden Road: en una misma temporada, los 3 splits de tu liga + MSI + Worlds (perfecto: también First Stand y EWC)
  P.goldenRoad = function (S, perfect) {
    const byYear = {};
    for (const t of S.pl.titles) (byYear[t.year] = byYear[t.year] || []).push(t.name);
    return Object.values(byYear).some((names) => {
      const intl = (pre) => names.some((n) => n.startsWith(pre));
      const league = names.filter((n) => !/^(Worlds|MSI|First Stand|Esports World Cup|EMEA Masters)/.test(n)).length;
      return league >= 3 && intl('MSI') && intl('Worlds') && (!perfect || (intl('First Stand') && intl('Esports World Cup')));
    });
  };

  // ---------- Logros ----------
  const ACH_TEST = {
    golden: (S) => P.goldenRoad(S, false),
    golden_perfect: (S) => P.goldenRoad(S, true),
    owner: (S) => !!S.club,
    owner_player: (S) => !!S.club && S.club.teamId === S.pl.teamId,
    investor: (S) => !!RC.INV && RC.INV.netWorth(S).total >= 10000000,
    skin: (S) => (S.pl.skins || []).length > 0,
    pro: (S) => !S.amateur && !!S.pl.teamId,
    prodigy: (S) => !S.amateur && !!S.pl.teamId && S.pl.age <= 15,
    win1: (S) => S.pl.stats.career.w > 0,
    g100: (S) => S.pl.stats.career.g >= 100,
    g500: (S) => S.pl.stats.career.g >= 500,
    penta: (S) => (S.pl.stats.career.penta || 0) > 0,
    mvp10: (S) => S.pl.stats.career.mvp >= 10,
    title: (S) => S.pl.titles.length > 0,
    titles10: (S) => S.pl.titles.length >= 10,
    splitmvp: (S) => S.pl.awards.some((a) => a.name.startsWith('MVP de la')),
    intl: (S) => Object.keys(S.pl.stats.seasons).some((k) => /MSI|Worlds/.test(k)),
    msi: (S) => S.pl.titles.some((t) => t.name.startsWith('MSI')),
    worlds: (S) => S.pl.titles.some((t) => t.name.startsWith('Worlds')),
    worlds3: (S) => S.pl.titles.filter((t) => t.name.startsWith('Worlds')).length >= 3,
    major: (S) => { const t = P.team(S); return !!t && ['LCK', 'LPL', 'LEC', 'LCS'].includes(t.league); },
    korea: (S) => { const t = P.team(S); return !!t && t.league === 'LCK'; },
    chall: (S) => S.pl.lp >= 3600,
    ovr80: (S) => P.ovr(S) >= 80,
    ovr90: (S) => P.ovr(S) >= 90,
    ovr95: (S) => P.ovr(S) >= 95,
    fans100k: (S) => S.pl.fans >= 100000,
    fans1m: (S) => S.pl.fans >= 1000000,
    rich: (S) => S.pl.money >= 1000000,
    setup: (S) => C.GEAR.every((g) => P.gearLevel(S, g.id) >= 5),
    elite: (S) => Object.keys(S.pl.staff).filter((id) => P.staffTier(S, id) === 3).length >= 3,
  };
  P.checkAchievements = function (S) {
    const pl = S.pl;
    pl.ach = pl.ach || {};
    const got = [];
    for (const a of C.ACHIEVEMENTS) {
      if (pl.ach[a.id] || !ACH_TEST[a.id] || !ACH_TEST[a.id](S)) continue;
      pl.ach[a.id] = S.year;
      pl.money += a.money;
      pl.fans += a.fans;
      const rw = [a.money ? U.money(a.money) : '', a.fans ? '+' + U.num(a.fans) + ' seguidores' : ''].filter(Boolean).join(' y ');
      const txt = `Logro desbloqueado: ${a.name}${rw ? ` (${rw})` : ''}.`;
      news(S, txt, 'good');
      got.push(txt);
    }
    return got;
  };

  P.canRetire = (S) => !S.amateur && S.pl.age >= 27 && !S.over;
  P.retire = function (S) {
    if (!P.canRetire(S)) return;
    if (S.pl.teamId) P.leaveTeam(S, `Anuncias tu retirada de ${P.team(S).name}.`);
    endCareer(S, `${S.pl.name} anuncia su retirada a los ${S.pl.age} años.`);
  };

  P.saveHallOfFame = function (S) {
    const pl = S.pl;
    const c = pl.stats.career;
    const entry = {
      id: S.id, name: pl.name, role: pl.role, nation: pl.nation, years: `${S.startYear}–${S.year}`, age: pl.age,
      peak: Math.round(pl.peakOvr), titles: pl.titles.length, worlds: pl.titles.filter((t) => t.name.startsWith('Worlds')).length,
      awards: pl.awards.length, games: c.g, winrate: c.g ? Math.round((c.w / c.g) * 100) : 0, earned: Math.round(pl.earned), fans: pl.fans,
      reason: S.overReason, teams: (pl.teamsPlayed || []).slice(-6),
    };
    try {
      const list = JSON.parse(localStorage.getItem('rc_hof') || '[]').filter((e) => e.id !== entry.id);
      list.push(entry);
      localStorage.setItem('rc_hof', JSON.stringify(list));
    } catch (e) { /* sin almacenamiento */ }
  };

  RC.P = P;
})(window.RC);
