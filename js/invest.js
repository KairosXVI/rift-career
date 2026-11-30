/* Patrimonio para el final de carrera: inmuebles, negocios, fondos, propuestas de inversión
   y comprar y gestionar un club (contratos, cantera, entrenador, ventas y objetivos). */
(function (RC) {
  const { U, C, W, P } = RC;
  const INV = {};

  // Inmuebles y negocios: precio de compra e ingreso semanal (los negocios varían cada semana)
  INV.ASSETS = [
    { id: 'piso', kind: 'inmueble', name: 'Piso en el centro', price: 180000, income: 650, desc: 'Lo alquilas. Ingreso estable.' },
    { id: 'local', kind: 'inmueble', name: 'Local comercial', price: 450000, income: 1700, desc: 'Alquilado a una tienda.' },
    { id: 'ghouse', kind: 'inmueble', name: 'Gaming house propia', price: 900000, income: 1800, train: 0.05, desc: 'La alquilas a equipos y entrenas en ella: +5 % a todo tu entrenamiento.' },
    { id: 'oficinas', kind: 'inmueble', name: 'Edificio de oficinas', price: 2500000, income: 9500, desc: 'Varias empresas de alquiler.' },
    { id: 'torre', kind: 'inmueble', name: 'Torre de oficinas en Seúl', price: 8000000, income: 31000, desc: 'La inversión inmobiliaria más grande.' },
    { id: 'cafe', kind: 'negocio', name: 'Cibercafé gaming', price: 250000, income: 900, vol: 0.4, desc: 'Ingresos que varían cada semana.' },
    { id: 'escuela', kind: 'negocio', name: 'Escuela de LoL', price: 600000, income: 1900, vol: 0.3, fans: true, desc: 'Gana más cuanto más famoso eres. Te da algo de seguidores.' },
    { id: 'marca', kind: 'negocio', name: 'Tu propia marca de periféricos', price: 1200000, income: 3000, vol: 0.45, fans: true, desc: 'Se vende mejor cuanto más famoso eres.' },
  ];
  INV.FUNDS = [
    { id: 'indice', name: 'Fondo indexado', mu: 0.07, sigma: 0.12, desc: 'Riesgo bajo. Suele crecer un 7 % al año.' },
    { id: 'startups', name: 'Startups de esports', mu: 0.14, sigma: 0.35, crash: 0.004, desc: 'Riesgo alto. Puede multiplicarse o hundirse.' },
    { id: 'cripto', name: 'Criptomonedas', mu: 0.18, sigma: 0.7, crash: 0.006, desc: 'Riesgo muy alto. Montaña rusa.' },
  ];
  INV.MARKET = {
    normal: { name: 'Mercado estable', mu: 0, sigma: 1, biz: 1, house: 0 },
    boom: { name: 'Mercado en auge', mu: 0.25, sigma: 1, biz: 1.15, house: 0.0015 },
    crisis: { name: 'Crisis económica', mu: -0.35, sigma: 1.35, biz: 0.8, house: -0.002 },
  };

  const inv = (S) => { S.pl.inv = S.pl.inv || { assets: {}, funds: {} }; S.pl.inv.ventures = S.pl.inv.ventures || []; return S.pl.inv; };
  INV.market = (S) => (S.market = S.market || { state: 'normal', left: 0 });
  INV.owned = (S, id) => inv(S).assets[id];
  INV.trainBonus = (S) => U.sum(INV.ASSETS.filter((a) => a.train && INV.owned(S, a.id)).map((a) => a.train));
  INV.assetIncome = function (S, a) {
    if (!INV.owned(S, a.id)) return 0;
    let v = a.income;
    if (a.fans) v *= 1 + Math.min(2, S.pl.fans / 1000000);
    if (a.kind === 'negocio') v *= INV.MARKET[INV.market(S).state].biz;
    return v;
  };
  // Mantenimiento de los inmuebles: 1 % de su valor al año
  INV.upkeep = (S) => U.sum(INV.ASSETS.filter((a) => a.kind === 'inmueble' && INV.owned(S, a.id)).map((a) => (INV.owned(S, a.id).value * 0.01) / 52));

  INV.buy = function (S, id) {
    const a = INV.ASSETS.find((x) => x.id === id);
    if (INV.owned(S, id)) return { ok: false, msg: 'Ya lo tienes.' };
    if (S.pl.money < a.price) return { ok: false, msg: 'No tienes dinero suficiente.' };
    S.pl.money -= a.price;
    inv(S).assets[id] = { value: a.price, since: S.year };
    return { ok: true, msg: `Compras: ${a.name}.` };
  };
  INV.sell = function (S, id) {
    const o = INV.owned(S, id);
    if (!o) return { ok: false, msg: 'No lo tienes.' };
    const v = Math.round(o.value * 0.95);
    S.pl.money += v;
    delete inv(S).assets[id];
    return { ok: true, msg: `Vendido por ${U.money(v)}.` };
  };
  INV.deposit = function (S, id, amount) {
    amount = Math.round(amount);
    if (amount <= 0 || S.pl.money < amount) return { ok: false, msg: 'No tienes ese dinero disponible.' };
    S.pl.money -= amount;
    const f = (inv(S).funds[id] = inv(S).funds[id] || { value: 0, invested: 0 });
    f.value += amount; f.invested += amount;
    return { ok: true, msg: `Inviertes ${U.money(amount)}.` };
  };
  INV.withdraw = function (S, id) {
    const f = inv(S).funds[id];
    if (!f || f.value <= 0) return { ok: false, msg: 'No tienes nada invertido ahí.' };
    const v = Math.round(f.value);
    S.pl.money += v;
    delete inv(S).funds[id];
    return { ok: true, msg: `Recuperas ${U.money(v)} (${v >= f.invested ? 'ganas' : 'pierdes'} ${U.money(Math.abs(v - f.invested))}).` };
  };

  // ---------- Propuestas de inversión (llegan como decisión a Mensajes) ----------
  const VENTURES = [
    { name: 'un restaurante de moda', who: 'Un amigo de la infancia' }, { name: 'una app de entrenamiento para LoL', who: 'Dos programadores' },
    { name: 'una organización de esports de Valorant', who: 'Un empresario' }, { name: 'una marca de bebidas energéticas', who: 'Una startup' },
    { name: 'una agencia de representación de jugadores', who: 'Un excompañero' }, { name: 'una plataforma de streaming', who: 'Un inversor tecnológico' },
  ];
  INV.ventureOutcome = () => U.weighted([0, 0.4, 1.1, 1.8, 3.5], (m) => ({ 0: 22, 0.4: 22, 1.1: 26, 1.8: 20, 3.5: 10 })[m]);
  INV.startVenture = function (S, d, part) {
    const amt = Math.round(d.amount * part);
    if (S.pl.money < amt) return 'No tienes dinero suficiente para entrar.';
    S.pl.money -= amt;
    inv(S).ventures.push({ name: d.name, amount: amt, at: (S.clock || 0) + U.randInt(15, 40), mult: INV.ventureOutcome() });
    return `Inviertes ${U.money(amt)} en ${d.name}. Sabrás cómo sale en unos meses.`;
  };

  // ---------- Club propio ----------
  const TIER_PRICE = { 1: 45000000, 2: 22000000, 3: 8000000, 4: 3000000, 5: 1500000 };
  INV.teamPrice = function (S, t) {
    const L = C.LEAGUES[t.league];
    const elo = RC.Season.elo(S, t);
    return Math.round((TIER_PRICE[L.tier] * (0.75 + U.clamp((elo - 1100) / 1000, 0, 0.8))) / 50000) * 50000;
  };
  INV.club = (S) => S.club || null;
  INV.clubTeam = (S) => (S.club ? S.world.teams[S.club.teamId] : null);
  INV.FACILITY = ['Sin mejorar', 'Sala de entrenamiento', 'Centro de alto rendimiento', 'Campus con analistas', 'Instalaciones de élite', 'Las mejores del mundo'];
  INV.facilityCost = (c) => 400000 * (c.facility + 1);

  // Sueldo que pide un jugador según su liga y su media
  INV.wage = (S, p, league) => { const L = C.LEAGUES[league]; return Math.round((L.salary * U.clamp(0.6 + (W.ovr(p) - L.req) / 15, 0.4, 2.2)) / 1000) * 1000; };
  // Se asegura de que cada jugador de la plantilla tenga contrato con tu club
  INV.ensureContracts = function (S) {
    const c = S.club, t = INV.clubTeam(S);
    if (!c || !t) return;
    c.contracts = c.contracts || {};
    for (const r of C.ROLES) {
      const pid = t.roster[r];
      if (!pid || pid === 'USER' || c.contracts[pid]) continue;
      const p = S.world.players[pid];
      if (p) c.contracts[pid] = { salary: INV.wage(S, p, t.league), end: S.year + U.randInt(0, 2) };
    }
    for (const pid of Object.keys(c.contracts)) if (!C.ROLES.some((r) => t.roster[r] === pid)) delete c.contracts[pid];
  };

  // Entrenadores: valoración de 1 a 5, sueldo semanal
  const COACH_NAMES = ['kkOma', 'Reapered', 'Mata', 'Yamato', 'GrabbZ', 'Dylan Falco', 'Homme', 'Tom', 'Ssong', 'Daeny', 'Mithy', 'Hidan', 'Bengi', 'Zefa', 'Edgar', 'Kim', 'Fearless', 'Nightshare', 'Poppy', 'Sanchez'];
  INV.coachCands = function (S) {
    const c = S.club;
    if (!c.coachCands || c.coachCandsYear !== S.year) {
      c.coachCands = U.shuffle(COACH_NAMES).slice(0, 3).map((name) => { const rating = U.randInt(1, 5); return { name, rating, salary: rating * 1800 + U.randInt(0, 800) }; });
      c.coachCandsYear = S.year;
    }
    return c.coachCands;
  };
  INV.hireCoach = function (S, i) {
    const c = S.club;
    const k = INV.coachCands(S)[i];
    if (!k) return { ok: false, msg: 'No disponible.' };
    const fee = k.salary * 4;
    if (c.budget < fee) return { ok: false, msg: `La caja del club necesita ${U.money(fee)} para la firma.` };
    c.budget -= fee;
    c.coachObj = k;
    c.coachCands = c.coachCands.filter((x) => x !== k);
    return { ok: true, msg: `${k.name} es el nuevo entrenador (${k.rating} de 5).` };
  };
  INV.coachRating = (c) => (c.coachObj ? c.coachObj.rating : c.coach ? c.coach + 1 : 0);
  // Extra de rendimiento del equipo en los partidos
  INV.teamBonus = (S, tid) => (S.club && S.club.teamId === tid ? S.club.facility * 0.25 + INV.coachRating(S.club) * 0.25 : 0);

  // Cantera: 3 jóvenes por temporada; mejores cuanto mejores son las instalaciones
  INV.youth = function (S) {
    const c = S.club, t = INV.clubTeam(S);
    c.youth = (c.youth || []).filter((pid) => S.world.players[pid] && !S.world.players[pid].team && S.world.players[pid].age <= 19);
    if (c.youthYear !== S.year) {
      c.youthYear = S.year;
      const L = C.LEAGUES[t.league];
      while (c.youth.length < 3) {
        const role = U.pick(C.ROLES);
        const p = W.newRookie(S.world, role, t.league);
        p.age = U.randInt(16, 17);
        const base = L.req - 11 + c.facility * 1.6 + U.rand(-2, 3);
        p.mech = U.round1(base + U.rand(-2, 3)); p.macro = U.round1(base + U.rand(-3, 1)); p.ment = U.round1(base + U.rand(-2, 2));
        p.talent = U.round1(U.rand(1.15, 1.6) + c.facility * 0.05);
        p.youthOf = t.id;
        c.youth.push(p.id);
      }
    }
    return c.youth.map((pid) => S.world.players[pid]);
  };
  INV.promote = function (S, pid) {
    const c = S.club, t = INV.clubTeam(S);
    const p = S.world.players[pid];
    if (!p || !(c.youth || []).includes(pid)) return { ok: false, msg: 'No disponible.' };
    if (t.roster[p.role] === 'USER') return { ok: false, msg: 'Ese puesto es el tuyo.' };
    const out = S.world.players[t.roster[p.role]];
    if (out) { out.team = null; if (c.contracts) delete c.contracts[out.id]; }
    t.roster[p.role] = p.id; p.team = t.id; delete p.youthOf;
    c.youth = c.youth.filter((x) => x !== pid);
    c.contracts = c.contracts || {};
    c.contracts[pid] = { salary: Math.round(C.LEAGUES[t.league].salary * 0.35 / 1000) * 1000, end: S.year + 2 };
    P.news(S, `${t.name} sube a ${p.name} desde la cantera${out ? ` y ${out.name} sale del equipo` : ''}.`, 'good');
    return { ok: true, msg: `${p.name} debuta en el primer equipo.` };
  };

  INV.buyClub = function (S, tid) {
    if (S.club) return { ok: false, msg: 'Ya tienes un club. Véndelo antes de comprar otro.' };
    const t = S.world.teams[tid];
    const price = INV.teamPrice(S, t);
    if (S.pl.money < price) return { ok: false, msg: `Necesitas ${U.money(price)}.` };
    S.pl.money -= price;
    S.club = { teamId: tid, budget: Math.round(price * 0.05), facility: 0, coachObj: { name: 'Entrenador del club', rating: 2, salary: 3000 }, bought: price, since: S.year, profit: 0, contracts: {} };
    INV.ensureContracts(S);
    INV.setGoal(S);
    INV.youth(S);
    P.news(S, `¡Compras ${t.name} por ${U.money(price)}! Ahora eres el dueño del club.`, 'good');
    S.pl.history.push({ year: S.year, text: `Compra el club ${t.name}.` });
    return { ok: true, msg: `Eres el nuevo dueño de ${t.name}.` };
  };
  INV.sellClub = function (S) {
    const c = S.club;
    if (!c) return { ok: false, msg: 'No tienes club.' };
    const t = S.world.teams[c.teamId];
    const v = Math.round(INV.teamPrice(S, t) + c.budget + c.facility * 400000 * 0.6);
    S.pl.money += v;
    (c.youth || []).forEach((pid) => { const p = S.world.players[pid]; if (p) delete p.youthOf; });
    S.pl.history.push({ year: S.year, text: `Vende el club ${t.name}.` });
    S.club = null;
    return { ok: true, msg: `Vendes ${t.name} por ${U.money(v)} (incluye su caja).` };
  };
  INV.clubUpgrade = function (S) {
    const c = S.club;
    if (!c) return { ok: false, msg: 'No tienes club.' };
    if (c.facility >= 5) return { ok: false, msg: 'Ya está al máximo.' };
    const cost = INV.facilityCost(c);
    if (c.budget < cost) return { ok: false, msg: `La caja del club necesita ${U.money(cost)}. Puedes meter dinero tuyo.` };
    c.budget -= cost;
    c.facility++;
    return { ok: true, msg: `Nuevas instalaciones: ${INV.FACILITY[c.facility]}.` };
  };
  INV.clubMove = function (S, amount) {
    const c = S.club;
    if (!c) return { ok: false, msg: 'No tienes club.' };
    amount = Math.round(amount);
    if (amount > 0 && S.pl.money < amount) return { ok: false, msg: 'No tienes ese dinero.' };
    if (amount < 0 && c.budget < -amount) return { ok: false, msg: 'La caja del club no tiene tanto.' };
    S.pl.money -= amount; c.budget += amount;
    return { ok: true, msg: amount > 0 ? `Metes ${U.money(amount)} en el club.` : `Sacas ${U.money(-amount)} del club.` };
  };

  // Traspaso: depende de la media, la edad y la liga donde juega ahora
  INV.transferFee = (S, p) => {
    const t = p.team ? S.world.teams[p.team] : null;
    const tier = t ? C.LEAGUES[t.league].tier : 6;
    const mult = { 1: 1, 2: 0.7, 3: 0.45, 4: 0.3, 5: 0.2, 6: 0.1 }[tier];
    return Math.max(30000, Math.round(((Math.max(0, W.ovr(p) - 65)) ** 2 * 4000 * mult * (p.age <= 21 ? 1.3 : p.age >= 28 ? 0.7 : 1)) / 10000) * 10000);
  };
  INV.clubCandidates = function (S, role) {
    const t = INV.clubTeam(S);
    const cur = t.roster[role] === 'USER' ? null : S.world.players[t.roster[role]];
    const curO = cur ? W.ovr(cur) : 60;
    const L = C.LEAGUES[t.league];
    return U.shuffle(Object.values(S.world.players).filter((p) => p.role === role && p.team !== t.id && !p.youthOf && W.ovr(p) > curO + 1 && W.ovr(p) <= L.req + 12)
      .sort((a, b) => W.ovr(b) - W.ovr(a)).slice(0, 40)).slice(0, 6).sort((a, b) => W.ovr(b) - W.ovr(a));
  };
  INV.clubSign = function (S, pid) {
    const c = S.club;
    const p = S.world.players[pid];
    if (!c || !p) return { ok: false, msg: 'No disponible.' };
    const t = S.world.teams[c.teamId];
    if (t.roster[p.role] === 'USER') return { ok: false, msg: 'Ese puesto es el tuyo.' };
    const fee = INV.transferFee(S, p);
    if (c.budget < fee) return { ok: false, msg: `La caja del club necesita ${U.money(fee)} para el traspaso.` };
    const his = p.team ? S.world.teams[p.team] : null;
    const diff = W.teamAvgOvr(S, t) - (his ? W.teamAvgOvr(S, his) : 70);
    const tierDiff = his ? C.LEAGUES[his.league].tier - C.LEAGUES[t.league].tier : 2;
    const prob = U.clamp(0.45 + diff * 0.05 + tierDiff * 0.15 + c.facility * 0.05 + INV.coachRating(c) * 0.03, 0.05, 0.95);
    if (!U.chance(prob)) return { ok: false, msg: `${p.name} prefiere quedarse en ${his ? his.name : 'su situación'}. No se paga nada.` };
    c.budget -= fee;
    const r = RC.EV.signPlayer(S, pid, 2, c.teamId);
    if (r.ok) { INV.ensureContracts(S); c.contracts[pid] = { salary: INV.wage(S, p, t.league), end: S.year + 2 }; }
    return r.ok ? { ok: true, msg: `${p.name} ficha por ${t.name} por ${U.money(fee)}.` } : r;
  };

  // Vender a un jugador de tu club: busca un comprador que lo quiera
  INV.buyerFor = function (S, p) {
    const t = INV.clubTeam(S);
    const tier = C.LEAGUES[t.league].tier;
    const opts = Object.values(S.world.teams).filter((x) => x.id !== t.id && C.LEAGUES[x.league].tier <= tier && x.roster[p.role] !== 'USER' && (!S.world.players[x.roster[p.role]] || W.ovr(S.world.players[x.roster[p.role]]) < W.ovr(p) - 0.5));
    return opts.length ? U.pick(opts) : null;
  };
  INV.sellTo = function (S, pid, buyerId, price) {
    const c = S.club, t = INV.clubTeam(S);
    const p = S.world.players[pid], buyer = S.world.teams[buyerId];
    if (!c || !p || p.team !== t.id || !buyer) return { ok: false, msg: 'La venta ya no es posible.' };
    const theirs = S.world.players[buyer.roster[p.role]];
    if (theirs) theirs.team = null;
    buyer.roster[p.role] = p.id; p.team = buyer.id;
    t.roster[p.role] = null;
    delete c.contracts[pid];
    // Hueco: el mejor joven de la cantera de ese rol o un agente libre
    const y = (c.youth || []).map((id) => S.world.players[id]).filter((x) => x && x.role === p.role).sort((a, b) => W.ovr(b) - W.ovr(a))[0];
    if (y) INV.promote(S, y.id);
    else {
      const fa = Object.values(S.world.players).filter((x) => !x.team && !x.youthOf && x.role === p.role).sort((a, b) => W.ovr(b) - W.ovr(a))[0];
      const n = fa || W.newRookie(S.world, p.role, t.league);
      n.team = t.id; t.roster[p.role] = n.id;
      INV.ensureContracts(S);
    }
    c.budget += price;
    P.news(S, `${t.name} vende a ${p.name} a ${buyer.name} por ${U.money(price)}.`, 'good');
    return { ok: true, msg: `Vendido a ${buyer.name} por ${U.money(price)}.` };
  };
  INV.sellPlayer = function (S, pid) {
    const p = S.world.players[pid];
    const buyer = p && INV.buyerFor(S, p);
    if (!buyer) return { ok: false, msg: 'Ningún equipo quiere pagar por él ahora mismo.' };
    return INV.sellTo(S, pid, buyer.id, Math.round(INV.transferFee(S, p) * U.rand(0.65, 0.9) / 10000) * 10000);
  };
  INV.renew = function (S, pid) {
    const c = S.club, t = INV.clubTeam(S);
    const p = S.world.players[pid];
    const k = c && c.contracts[pid];
    if (!k || !p) return { ok: false, msg: 'No disponible.' };
    const ask = Math.round(INV.wage(S, p, t.league) * U.rand(1.0, 1.15) / 1000) * 1000;
    k.salary = ask; k.end = Math.max(k.end, S.year) + 2;
    return { ok: true, msg: `${p.name} renueva hasta ${k.end} por ${U.money(ask)} al año.` };
  };

  // Objetivo de la temporada según la fuerza del club
  const GOALS = {
    worlds_win: { text: 'Ganar los Worlds', reward: 3000000 },
    worlds_play: { text: 'Clasificarse para los Worlds', reward: 1200000 },
    win_split: { text: 'Ganar al menos un split de la liga', reward: 600000 },
    playoffs_all: { text: 'Jugar los playoffs en los 3 splits', reward: 300000 },
    playoffs_one: { text: 'Jugar los playoffs en al menos un split', reward: 120000 },
  };
  INV.setGoal = function (S) {
    const c = S.club, t = INV.clubTeam(S);
    const rank = RC.Season.worldRank(S, t.id);
    const L = C.LEAGUES[t.league];
    const n = W.leagueTeams(S, t.league).length;
    const pos = W.leagueTeams(S, t.league).sort((a, b) => RC.Season.elo(S, b) - RC.Season.elo(S, a)).findIndex((x) => x.id === t.id) + 1;
    let id = 'playoffs_one';
    if (L.major && rank <= 4) id = 'worlds_win';
    else if (L.major && rank <= 20) id = 'worlds_play';
    else if (pos <= 2) id = 'win_split';
    else if (pos <= Math.ceil(n / 2)) id = 'playoffs_all';
    const scale = { 1: 1, 2: 0.8, 3: 0.4, 4: 0.2, 5: 0.15 }[L.tier];
    c.goal = { id, year: S.year, text: GOALS[id].text, reward: Math.round(GOALS[id].reward * scale / 10000) * 10000 };
  };
  INV.goalDone = function (S, g, t) {
    const y = (RC.Season.hist(S).years[g.year]) || { leagues: {}, intl: {} };
    const done = S.comp && S.comp.year === g.year ? S.comp.done : {};
    const po = (ph) => done[ph] && done[ph][t.league] && done[ph][t.league].place[t.id] <= 6;
    switch (g.id) {
      case 'worlds_win': return !!(y.intl.worlds && y.intl.worlds.champ === t.name);
      case 'worlds_play': { const wd = S.comp && S.comp.year === g.year && S.comp.worlds; return !!(wd && wd.direct && (wd.direct.includes(t.id) || (wd.playin && [wd.playin.a, wd.playin.b].includes(t.id)))); }
      case 'win_split': return Object.values(y.leagues[t.league] || {}).some((x) => x.champ === t.name);
      case 'playoffs_all': return ['winter', 'spring', 'summer'].every(po);
      default: return ['winter', 'spring', 'summer'].some(po);
    }
  };

  INV.clubWeekly = function (S) {
    const c = S.club;
    if (!c) return { income: 0, costs: 0, wages: 0 };
    const t = S.world.teams[c.teamId];
    INV.ensureContracts(S);
    const price = INV.teamPrice(S, t);
    const income = (price * 0.0026) * (0.7 + U.clamp((RC.Season.elo(S, t) - 1100) / 800, 0, 1)) * (c.boardMult || 1);
    const wages = U.sum(Object.values(c.contracts).map((k) => k.salary)) / 52;
    const costs = wages + c.facility * 1200 + (c.coachObj ? c.coachObj.salary : 0);
    const sponsors = U.sum((c.sponsors || []).map((x) => x.pay));
    return { income: income + sponsors, base: income, sponsors, costs, wages };
  };

  // ---------- Patrocinadores del club ----------
  const CLUB_BRANDS = ['Mercedes-Lumen', 'Vertex Bank', 'Kairo Sillas', 'Orbis PC', 'Pulse Mobile', 'Helix Energy', 'Zenith Electronics', 'Aurora Airlines', 'Titan Watches', 'Nexwave Periféricos', 'Fizzy Cola', 'Astra Motors', 'NovaBank', 'TurboFood', 'Lumen Wear'];
  INV.clubSponsorSlots = (c) => 2 + Math.floor(c.facility / 2);
  // Lo que pagaría una marca por semana: depende de la liga, el ranking mundial y los títulos recientes
  INV.clubSponsorValue = function (S) {
    const t = INV.clubTeam(S);
    const L = C.LEAGUES[t.league];
    const base = { 1: 30000, 2: 18000, 3: 8000, 4: 3500, 5: 1500 }[L.tier];
    const elo = U.clamp((RC.Season.elo(S, t) - 1100) / 700, 0, 1.2);
    const h = RC.Season.hist(S).years;
    const recent = Object.keys(h).filter((y) => +y >= S.year - 1).reduce((n, y) => n + Object.values(h[y].intl).filter((x) => x.champ === t.name).length + Object.values(h[y].leagues[t.league] || {}).filter((x) => x.champ === t.name).length, 0);
    return base * (0.6 + elo) * (1 + Math.min(0.6, recent * 0.15)) * (c => 1 + (c.boardMult ? c.boardMult - 1 : 0))(S.club);
  };
  INV.clubSponsorOffer = function (S, manual) {
    const c = S.club;
    if (!c || !RC.EV) return false;
    c.sponsors = c.sponsors || [];
    if (c.sponsors.length >= INV.clubSponsorSlots(c) || RC.EV.pending(S).some((m) => m.ev === 'club_sponsor')) return false;
    const brand = U.pick(CLUB_BRANDS.filter((b) => !c.sponsors.some((x) => x.name === b)));
    const pay = Math.round((INV.clubSponsorValue(S) * U.rand(manual ? 0.75 : 0.85, manual ? 1.05 : 1.2)) / 100) * 100;
    const years = U.randInt(1, 3);
    const t = INV.clubTeam(S);
    RC.EV.msg(S, { ev: 'club_sponsor', expires: (S.clock || 0) + 3, def: 0, from: { name: brand, kind: 'brand' }, title: `${brand} quiere patrocinar a ${t.short}`, text: `Ofrecen ${U.money(pay)} por semana a ${t.name} durante ${years} temporada${years > 1 ? 's' : ''}. El dinero va a la caja del club.`, data: { name: brand, pay, years },
      options: [{ label: `Aceptar ${U.money(pay)}/semana`, hint: 'Seguro' }, { label: 'Negociar un 25 % más', hint: 'Arriesgado' }, { label: 'Rechazar', hint: 'Seguro' }] });
    return true;
  };
  INV.clubSponsorSign = function (S, d, mult) {
    const c = S.club;
    if (!c) return 'Ya no tienes club.';
    c.sponsors = c.sponsors || [];
    if (c.sponsors.length >= INV.clubSponsorSlots(c)) return 'No te quedan huecos de patrocinio en el club.';
    const pay = Math.round(d.pay * mult);
    c.sponsors.push({ name: d.name, pay, until: S.year + d.years - 1 });
    return `${d.name} patrocina a tu club: ${U.money(pay)} por semana hasta ${S.year + d.years - 1}.`;
  };
  // Buscar patrocinador a mano: una vez por split
  INV.clubSponsorSearch = function (S) {
    const c = S.club;
    const key = P.periodKey(S);
    if (c.sponsorSearch === key) return { ok: false, msg: 'Ya buscaste patrocinador este split. Inténtalo en el siguiente.' };
    if ((c.sponsors || []).length >= INV.clubSponsorSlots(c)) return { ok: false, msg: 'No te quedan huecos de patrocinio. Mejora las instalaciones para tener más.' };
    c.sponsorSearch = key;
    if (!U.chance(0.75)) return { ok: false, msg: 'Ninguna marca se interesa ahora mismo. Mejora resultados o ranking.' };
    INV.clubSponsorOffer(S, true);
    return { ok: true, msg: 'Una marca está interesada. Tienes la oferta en Mensajes.' };
  };

  // ---------- Cada semana ----------
  INV.weekly = function (S, f) {
    const I = inv(S);
    const events = [];
    // Situación del mercado
    const mk = INV.market(S);
    if (mk.state === 'normal') {
      const r = Math.random();
      if (r < 0.012 * f) { mk.state = 'crisis'; mk.left = U.randInt(8, 20); events.push('Crisis económica: los fondos caen y los negocios venden menos.'); }
      else if (r < 0.027 * f) { mk.state = 'boom'; mk.left = U.randInt(8, 20); events.push('El mercado está en auge: buen momento para los fondos y los negocios.'); }
    } else if (--mk.left <= 0) { events.push(mk.state === 'crisis' ? 'La crisis termina: el mercado se estabiliza.' : 'El auge se enfría: el mercado vuelve a la normalidad.'); mk.state = 'normal'; }
    const M = INV.MARKET[mk.state];
    const owns = Object.keys(I.assets).length || Object.keys(I.funds).length;
    if (!owns) events.length = 0;
    let income = 0;
    for (const a of INV.ASSETS) {
      const o = I.assets[a.id];
      if (!o) continue;
      let v = INV.assetIncome(S, a);
      if (a.vol) v *= U.clamp(1 + U.gauss() * a.vol, 0, 2.5);
      income += v * f;
      o.value *= 1 + (0.03 / 52 + M.house) * f + U.gauss() * 0.004;
      if (a.fans) S.pl.fans += Math.round(5 * f);
      if (a.kind === 'inmueble' && U.chance(0.008 * f)) { const cost = Math.round(o.value * U.rand(0.02, 0.06)); S.pl.money -= cost; events.push(`Reparación urgente en ${a.name}: −${U.money(cost)}.`); }
    }
    income -= INV.upkeep(S) * f;
    for (const fd of INV.FUNDS) {
      const x = I.funds[fd.id];
      if (!x) continue;
      const w = f / 52;
      x.value *= Math.exp((fd.mu + M.mu) * w + fd.sigma * M.sigma * Math.sqrt(w) * U.gauss());
      if (fd.crash && U.chance(fd.crash * f * (mk.state === 'crisis' ? 2 : 1))) { x.value *= U.rand(0.35, 0.6); events.push(`¡Caída fuerte en ${fd.name}! Tu inversión se desploma.`); }
    }
    // Propuestas de inversión que se resuelven
    for (const v of I.ventures.slice()) {
      if ((S.clock || 0) < v.at) continue;
      const back = Math.round(v.amount * v.mult);
      S.pl.money += back;
      I.ventures = I.ventures.filter((x) => x !== v);
      const txt = v.mult === 0 ? `${v.name} cierra. Pierdes los ${U.money(v.amount)} invertidos.` : v.mult < 1 ? `${v.name} va mal. Recuperas ${U.money(back)} de ${U.money(v.amount)}.` : `¡${v.name} sale bien! Recibes ${U.money(back)} por tus ${U.money(v.amount)}.`;
      events.push(txt);
      P.news(S, txt, v.mult >= 1 ? 'good' : 'bad');
    }
    // Nueva propuesta
    if (!S.amateur && S.pl.money >= 300000 && RC.EV && !RC.EV.pending(S).some((m) => m.ev === 'venture') && U.chance(0.03 * f)) {
      const v = U.pick(VENTURES);
      const amount = Math.round((Math.min(S.pl.money * 0.3, 2000000) * U.rand(0.4, 1)) / 10000) * 10000;
      RC.EV.msg(S, { ev: 'venture', expires: (S.clock || 0) + 3, def: 2, from: { name: v.who, kind: 'brand' }, title: `Propuesta: invertir en ${v.name}`, text: `Te proponen entrar con ${U.money(amount)}. Puede salir muy bien o perderse todo.`, data: { name: v.name, amount },
        options: [{ label: `Invertir ${U.money(amount)}`, hint: 'Arriesgado' }, { label: `Entrar con la mitad (${U.money(amount / 2)})`, hint: 'Equilibrado' }, { label: 'Rechazar', hint: 'Seguro' }] });
      events.push('Te han propuesto una inversión. Míralo en Mensajes.');
    }
    S.pl.money += income;
    if (income > 0) S.pl.earned += income;
    // Club
    if (S.club) {
      const c = S.club;
      const w = INV.clubWeekly(S);
      const net = (w.income - w.costs) * f;
      c.budget += net;
      c.profit += net;
      if (c.budget < -500000 && !c.warned) { c.warned = true; events.push('La caja de tu club está en números rojos. Mete dinero o véndelo.'); }
      if (c.budget >= 0) c.warned = false;
      // Patrocinadores que se ofrecen solos
      if (U.chance(0.025 * f)) INV.clubSponsorOffer(S, false);
      // Ofertas por tus jugadores
      const t = INV.clubTeam(S);
      if (RC.EV && !RC.EV.pending(S).some((m) => m.ev === 'club_offer') && U.chance(0.035 * f)) {
        const mine = C.ROLES.map((r) => S.world.players[t.roster[r]]).filter(Boolean).sort((a, b) => W.ovr(b) - W.ovr(a));
        const p = mine[U.randInt(0, Math.min(2, mine.length - 1))];
        const buyer = p && INV.buyerFor(S, p);
        if (buyer) {
          const price = Math.round(INV.transferFee(S, p) * U.rand(0.9, 1.4) / 10000) * 10000;
          RC.EV.msg(S, { ev: 'club_offer', expires: (S.clock || 0) + 3, def: 2, from: { name: buyer.name, kind: 'club', teamId: buyer.id }, title: `${buyer.short} quiere fichar a ${p.name}`, text: `${buyer.name} ofrece ${U.money(price)} por ${p.name} (${C.ROLE_ES[p.role]}, media ${W.ovr(p).toFixed(0)}).`, data: { pid: p.id, buyer: buyer.id, price },
            options: [{ label: `Aceptar ${U.money(price)}`, hint: 'Venta' }, { label: 'Pedir un 30 % más', hint: 'Arriesgado' }, { label: 'Rechazar', hint: 'Seguro' }] });
          events.push(`${buyer.name} quiere comprar a ${p.name}. Míralo en Mensajes.`);
        }
      }
    }
    return { income, events };
  };

  INV.netWorth = function (S) {
    const I = inv(S);
    const assets = U.sum(Object.values(I.assets).map((o) => o.value));
    const funds = U.sum(Object.values(I.funds).map((o) => o.value)) + U.sum(I.ventures.map((v) => v.amount));
    const club = S.club ? INV.teamPrice(S, INV.clubTeam(S)) + S.club.budget : 0;
    return { cash: S.pl.money, assets, funds, club, total: S.pl.money + assets + funds + club };
  };

  // Fin de año del club: desarrollo de jugadores, objetivo y contratos que acaban
  INV.yearEnd = function (S) {
    const c = S.club;
    if (!c) return [];
    const t = INV.clubTeam(S);
    const out = [];
    for (const r of C.ROLES) {
      const p = S.world.players[t.roster[r]];
      if (!p) continue;
      const g = c.facility * 0.35 + INV.coachRating(c) * 0.15;
      p.mech = Math.min(99, p.mech + g); p.macro = Math.min(99, p.macro + g); p.ment = Math.min(99, p.ment + g);
    }
    if (c.goal) {
      const ok = INV.goalDone(S, c.goal, t);
      if (ok) { c.budget += c.goal.reward; c.boardMult = Math.min(1.2, (c.boardMult || 1) + 0.05); out.push(`Objetivo del club cumplido (${c.goal.text}): +${U.money(c.goal.reward)} y más ingresos.`); }
      else { c.budget -= Math.round(c.goal.reward * 0.5); c.boardMult = Math.max(0.8, (c.boardMult || 1) - 0.05); out.push(`Objetivo del club no cumplido (${c.goal.text}): los patrocinadores del club pagan menos.`); }
      c.goalLog = (c.goalLog || []).concat([{ year: c.goal.year, text: c.goal.text, ok }]).slice(-10);
    }
    INV.ensureContracts(S);
    // Patrocinios del club que terminan
    c.sponsors = (c.sponsors || []).filter((x) => { if (x.until >= S.year) return true; out.push(`Termina el patrocinio de ${x.name} con tu club.`); return false; });
    for (const [pid, k] of Object.entries(c.contracts)) {
      if (k.end >= S.year) continue;
      const p = S.world.players[pid];
      const role = p ? p.role : null;
      if (p) { p.team = null; out.push(`${p.name} termina contrato y deja ${t.name}.`); }
      delete c.contracts[pid];
      if (role) {
        t.roster[role] = null;
        const y = (c.youth || []).map((id) => S.world.players[id]).filter((x) => x && x.role === role).sort((a, b) => W.ovr(b) - W.ovr(a))[0];
        if (y) INV.promote(S, y.id);
        else { const n = W.newRookie(S.world, role, t.league); n.team = t.id; t.roster[role] = n.id; }
      }
    }
    return out;
  };
  // Al empezar el año: nuevo objetivo, nueva cantera y contratos al día
  INV.yearStart = function (S) {
    if (!S.club) return;
    INV.setGoal(S);
    INV.youth(S);
    INV.ensureContracts(S);
  };

  RC.INV = INV;
})(window.RC);
