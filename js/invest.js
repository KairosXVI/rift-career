/* Patrimonio para el final de carrera: inmuebles, negocios, fondos de inversión y comprar un club. */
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

  const inv = (S) => (S.pl.inv = S.pl.inv || { assets: {}, funds: {} });
  INV.owned = (S, id) => inv(S).assets[id];
  INV.trainBonus = (S) => U.sum(INV.ASSETS.filter((a) => a.train && INV.owned(S, a.id)).map((a) => a.train));

  INV.assetIncome = function (S, a) {
    const o = INV.owned(S, a.id);
    if (!o) return 0;
    let v = a.income;
    if (a.fans) v *= 1 + Math.min(2, S.pl.fans / 1000000);
    return v;
  };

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

  // ---------- Club propio ----------
  const TIER_PRICE = { 1: 45000000, 2: 22000000, 3: 8000000, 4: 3000000, 5: 1500000 };
  INV.teamPrice = function (S, t) {
    const L = C.LEAGUES[t.league];
    const elo = RC.Season.elo(S, t);
    return Math.round((TIER_PRICE[L.tier] * (0.75 + U.clamp((elo - 1100) / 1000, 0, 0.8))) / 50000) * 50000;
  };
  INV.club = (S) => S.club || null;
  INV.buyClub = function (S, tid) {
    if (S.club) return { ok: false, msg: 'Ya tienes un club. Véndelo antes de comprar otro.' };
    const t = S.world.teams[tid];
    const price = INV.teamPrice(S, t);
    if (S.pl.money < price) return { ok: false, msg: `Necesitas ${U.money(price)}.` };
    S.pl.money -= price;
    S.club = { teamId: tid, budget: Math.round(price * 0.05), facility: 0, coach: 0, bought: price, since: S.year, profit: 0 };
    P.news(S, `¡Compras ${t.name} por ${U.money(price)}! Ahora eres el dueño del club.`, 'good');
    S.pl.history.push({ year: S.year, text: `Compra el club ${t.name}.` });
    return { ok: true, msg: `Eres el nuevo dueño de ${t.name}.` };
  };
  INV.sellClub = function (S) {
    const c = S.club;
    if (!c) return { ok: false, msg: 'No tienes club.' };
    const t = S.world.teams[c.teamId];
    const v = INV.teamPrice(S, t) + Math.round(c.budget) + (c.facility * 400000 + c.coach * 250000) * 0.6;
    S.pl.money += v;
    S.pl.history.push({ year: S.year, text: `Vende el club ${t.name}.` });
    S.club = null;
    return { ok: true, msg: `Vendes ${t.name} por ${U.money(v)} (incluye su caja).` };
  };
  INV.FACILITY = ['Sin mejorar', 'Sala de entrenamiento', 'Centro de alto rendimiento', 'Campus con analistas', 'Instalaciones de élite', 'Las mejores del mundo'];
  INV.COACH = ['Básico', 'Profesional', 'Reconocido', 'De campeones'];
  INV.facilityCost = (c) => 400000 * (c.facility + 1);
  INV.coachCost = (c) => 250000 * (c.coach + 1);
  // Extra de rendimiento del equipo en los partidos
  INV.teamBonus = (S, tid) => (S.club && S.club.teamId === tid ? S.club.facility * 0.25 + S.club.coach * 0.35 : 0);

  INV.clubWeekly = function (S) {
    const c = S.club;
    if (!c) return { income: 0, costs: 0 };
    const t = S.world.teams[c.teamId];
    const L = C.LEAGUES[t.league];
    const price = INV.teamPrice(S, t);
    const income = (price * 0.0035) * (0.7 + U.clamp((RC.Season.elo(S, t) - 1100) / 800, 0, 1));
    const costs = (L.salary * 5) / 52 + c.facility * 1200 + c.coach * 1500;
    return { income, costs };
  };
  INV.clubUpgrade = function (S, what) {
    const c = S.club;
    if (!c) return { ok: false, msg: 'No tienes club.' };
    const max = what === 'facility' ? 5 : 3;
    if (c[what] >= max) return { ok: false, msg: 'Ya está al máximo.' };
    const cost = what === 'facility' ? INV.facilityCost(c) : INV.coachCost(c);
    if (c.budget < cost) return { ok: false, msg: `La caja del club necesita ${U.money(cost)}. Puedes meter dinero tuyo.` };
    c.budget -= cost;
    c[what]++;
    return { ok: true, msg: what === 'facility' ? `Nuevas instalaciones: ${INV.FACILITY[c.facility]}.` : `Nuevo cuerpo técnico: ${INV.COACH[c.coach]}.` };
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
    const t = S.world.teams[S.club.teamId];
    const cur = t.roster[role] === 'USER' ? null : S.world.players[t.roster[role]];
    const curO = cur ? W.ovr(cur) : 60;
    const L = C.LEAGUES[t.league];
    return Object.values(S.world.players).filter((p) => p.role === role && p.team !== t.id && W.ovr(p) > curO + 1 && W.ovr(p) <= L.req + 12)
      .sort((a, b) => W.ovr(b) - W.ovr(a)).slice(0, 40).sort(() => Math.random() - 0.5).slice(0, 6).sort((a, b) => W.ovr(b) - W.ovr(a));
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
    const prob = U.clamp(0.45 + diff * 0.05 + tierDiff * 0.15 + c.facility * 0.05 + c.coach * 0.04, 0.05, 0.95);
    if (!U.chance(prob)) return { ok: false, msg: `${p.name} prefiere quedarse en ${his ? his.name : 'su situación'}. No se paga nada.` };
    c.budget -= fee;
    const r = RC.EV.signPlayer(S, pid, 2, c.teamId);
    return r.ok ? { ok: true, msg: `${p.name} ficha por ${t.name} por ${U.money(fee)}.` } : r;
  };

  // ---------- Cada semana ----------
  INV.weekly = function (S, f) {
    const I = inv(S);
    let income = 0;
    for (const a of INV.ASSETS) {
      const o = I.assets[a.id];
      if (!o) continue;
      let v = INV.assetIncome(S, a);
      if (a.vol) v *= U.clamp(1 + U.gauss() * a.vol, 0, 2.5);
      income += v * f;
      o.value *= 1 + (0.03 / 52) * f + U.gauss() * 0.004;
      if (a.fans) S.pl.fans += Math.round(5 * f);
    }
    const events = [];
    for (const fd of INV.FUNDS) {
      const x = I.funds[fd.id];
      if (!x) continue;
      const w = f / 52;
      x.value *= Math.exp(fd.mu * w + fd.sigma * Math.sqrt(w) * U.gauss());
      if (fd.crash && U.chance(fd.crash * f)) { x.value *= U.rand(0.35, 0.6); events.push(`¡Caída fuerte en ${fd.name}! Tu inversión se desploma.`); }
    }
    S.pl.money += income;
    S.pl.earned += income;
    // Club
    if (S.club) {
      const w = INV.clubWeekly(S);
      const net = (w.income - w.costs) * f;
      S.club.budget += net;
      S.club.profit += net;
      if (S.club.budget < -500000) events.push('La caja de tu club está en números rojos. Mete dinero o véndelo.');
    }
    return { income, events };
  };

  INV.netWorth = function (S) {
    const I = inv(S);
    const assets = U.sum(Object.values(I.assets).map((o) => o.value));
    const funds = U.sum(Object.values(I.funds).map((o) => o.value));
    const club = S.club ? INV.teamPrice(S, S.world.teams[S.club.teamId]) + S.club.budget : 0;
    return { cash: S.pl.money, assets, funds, club, total: S.pl.money + assets + funds + club };
  };

  // El club propio desarrolla mejor a sus jugadores (fin de año)
  INV.yearEnd = function (S) {
    if (!S.club) return;
    const t = S.world.teams[S.club.teamId];
    for (const r of C.ROLES) {
      const p = S.world.players[t.roster[r]];
      if (!p) continue;
      const g = S.club.facility * 0.35 + S.club.coach * 0.2;
      p.mech = Math.min(99, p.mech + g); p.macro = Math.min(99, p.macro + g); p.ment = Math.min(99, p.ment + g);
    }
  };

  RC.INV = INV;
})(window.RC);
