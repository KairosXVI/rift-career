/* Simulación de partidas. Todo automático: draft, partida y estadísticas. */
(function (RC) {
  const { U, C, W } = RC;
  const Sim = {};

  const BASE = {
    Top: { k: 2.6, d: 2.6, a: 4.5, cs: 8.0 },
    Jungle: { k: 3.0, d: 2.8, a: 7.0, cs: 5.6 },
    Mid: { k: 3.6, d: 2.4, a: 5.5, cs: 8.6 },
    ADC: { k: 4.5, d: 2.2, a: 5.0, cs: 9.6 },
    Support: { k: 0.8, d: 3.0, a: 10.0, cs: 1.2 },
  };

  function lineFor(S, team, role) {
    const pid = team.roster[role];
    if (pid === 'USER') return { user: true };
    return { p: S.world.players[pid] };
  }

  // Juega un mapa. Devuelve true si gana A, y la línea de estadísticas del usuario si participa.
  Sim.playGame = function (S, A, B, clutchP) {
    const userIn = A.roster[S.pl.role] === 'USER' ? 'A' : B.roster[S.pl.role] === 'USER' ? 'B' : null;
    let perf = 0, userEff = 0, champ = null, oppP = null;
    if (userIn) {
      const opp = userIn === 'A' ? B : A;
      oppP = S.world.players[opp.roster[S.pl.role]];
      champ = RC.P.draftChamp(S);
      userEff = RC.P.matchEff(S, champ);
      const oppEff = oppP ? W.npcEff(S, oppP) : 75;
      perf = U.clamp((userEff - oppEff) / 5, -1.8, 1.8) + U.gauss() * 0.95 + RC.P.luck(S) / 40;
    }
    const eff = (T, side) => {
      const vals = C.ROLES.map((r) => {
        const l = lineFor(S, T, r);
        if (l.user) return userEff + perf * 1.2;
        return l.p ? W.npcEff(S, l.p) : 70;
      });
      let e = U.avg(vals);
      if (userIn === side && S.pl.style === 'shotcaller') e += 0.4;
      if (userIn === side && S.pl.capitan) e += 0.3;
      // Química: la de la IA según el tiempo juntos; en tu equipo cuenta también la tuya con cada compañero
      const tc = W.teamChem(S, T);
      const chem = userIn === side ? (tc + RC.P.chemAvg(S)) / 2 : tc;
      e += ((chem - 50) / 50) * (userIn === side ? 1.5 : 1);
      if (RC.INV) e += RC.INV.teamBonus(S, T.id);
      return e;
    };
    const diff = eff(A, 'A') - eff(B, 'B') + U.gauss() * 1.3;
    let pA = U.logistic(diff / 3.2);
    // Jugada clave (minijuego): fija la probabilidad de ganar este mapa
    if (userIn && clutchP != null) pA = userIn === 'A' ? clutchP : 1 - clutchP;
    const aWins = Math.random() < pA;
    let line = null;
    if (userIn) {
      const win = (userIn === 'A') === aWins;
      line = Sim.userLine(S, perf, win, champ, oppP);
      line.board = Sim.board(S, A, B, aWins, champ, line);
      const oppLine = line.board[userIn === 'A' ? 'B' : 'A'].find((x) => x.role === S.pl.role);
      if (oppLine) line.oppChamp = oppLine.champ;
    }
    return { aWins, line, board: line ? line.board : Sim.quickBoard(S, A, B, aWins) };
  };

  // Marcador completo de los 10 jugadores (solo para las partidas del usuario)
  Sim.board = function (S, A, B, aWins, userChamp, userLine) {
    const used = new Set([userChamp]);
    const side = (T, win) => C.ROLES.map((r) => {
      const pid = T.roster[r];
      if (pid === 'USER') return { pid: 'USER', role: r, name: S.pl.name, champ: userChamp, k: userLine.k, d: userLine.d, a: userLine.a, cs: userLine.cs, rating: userLine.rating, user: true };
      const p = S.world.players[pid];
      const pool = (p ? p.pool : []).filter((c) => !used.has(c));
      const opts = pool.length ? pool : RC.D.champsForRole(r).filter((c) => !used.has(c));
      const champ = opts.slice().sort((x, y) => (S.patch.meta[y] || 0) - (S.patch.meta[x] || 0) + U.gauss() * 0.8)[0];
      used.add(champ);
      const st = statLine(r, U.gauss() * 0.9, win, null);
      return Object.assign({ pid, role: r, name: p ? p.name : '?', champ }, st);
    });
    const board = { A: side(A, aWins), B: side(B, !aWins) };
    // Que cuadren: las muertes de un equipo suman los asesinatos del rival y nadie asiste más de lo que mata su equipo
    const fix = (mine, enemy) => {
      const ek = U.sum(enemy.map((r) => r.k));
      const sd = U.sum(mine.map((r) => r.d)) || 1;
      mine.forEach((r) => (r.d = Math.round((r.d * ek) / sd)));
      const diff = ek - U.sum(mine.map((r) => r.d));
      const top = mine.slice().sort((x, y) => y.d - x.d)[0];
      top.d = Math.max(0, top.d + diff);
      const tk = U.sum(mine.map((r) => r.k));
      mine.forEach((r) => (r.a = Math.min(r.a, Math.max(0, tk - r.k))));
    };
    fix(board.A, board.B);
    fix(board.B, board.A);
    const me = board.A.concat(board.B).find((r) => r.user);
    if (me) { userLine.d = me.d; userLine.a = me.a; }
    return board;
  };

  // Estadísticas rápidas de los 10 jugadores en partidas sin el usuario (para los rankings del split)
  Sim.quickBoard = function (S, A, B, aWins) {
    const side = (T, O, win) => C.ROLES.map((r) => {
      const p = S.world.players[T.roster[r]], o = S.world.players[O.roster[r]];
      const perf = U.clamp(((p ? W.npcEff(S, p) : 70) - (o ? W.npcEff(S, o) : 70)) / 5, -1.5, 1.5) + U.gauss() * 0.8;
      return Object.assign({ pid: T.roster[r], role: r }, statLine(r, perf, win, null));
    });
    const board = { A: side(A, B, aWins), B: side(B, A, !aWins) };
    fixBoard(board);
    return board;
  };
  function fixBoard(board) {
    const fix = (mine, enemy) => {
      const ek = U.sum(enemy.map((r) => r.k));
      const sd = U.sum(mine.map((r) => r.d)) || 1;
      mine.forEach((r) => (r.d = Math.round((r.d * ek) / sd)));
      const diff = ek - U.sum(mine.map((r) => r.d));
      const top = mine.slice().sort((x, y) => y.d - x.d)[0];
      top.d = Math.max(0, top.d + diff);
      const tk = U.sum(mine.map((r) => r.k));
      mine.forEach((r) => (r.a = Math.min(r.a, Math.max(0, tk - r.k))));
    };
    fix(board.A, board.B);
    fix(board.B, board.A);
  }

  function statLine(role, perf, win, style) {
    const b = BASE[role];
    const wk = win ? 1.35 : 0.65, wd = win ? 0.7 : 1.3;
    let km = b.k * wk * (1 + 0.25 * perf), dm = b.d * wd * Math.max(0.3, 1 - 0.2 * perf), am = b.a * wk * (1 + 0.12 * perf);
    if (style === 'agresivo') { km *= 1.15; dm *= 1.15; }
    const k = around(km), d = around(dm), a = around(am);
    const cs = U.round1(Math.max(role === 'Support' ? 0.6 : 3.5, b.cs + perf * 0.4 + U.gauss() * 0.35 + (win ? 0.3 : -0.3)));
    const kda = (k + a) / Math.max(1, d);
    const rating = U.clamp(U.round1(6.4 + perf * 0.85 + (win ? 0.5 : -0.5) + U.clamp((kda - 3) * 0.15, -0.6, 0.8)), 2.5, 10);
    return { k, d, a, cs, rating };
  }

  function around(mean) {
    return Math.max(0, Math.round(mean + U.gauss() * Math.sqrt(Math.max(0.3, mean)) * 0.8));
  }

  Sim.userLine = function (S, perf, win, champ, oppP) {
    const b = BASE[S.pl.role];
    const wk = win ? 1.35 : 0.65, wd = win ? 0.7 : 1.3;
    let km = b.k * wk * (1 + 0.25 * perf), dm = b.d * wd * Math.max(0.3, 1 - 0.2 * perf), am = b.a * wk * (1 + 0.12 * perf);
    if (S.pl.style === 'agresivo') { km *= 1.15; dm *= 1.15; }
    const k = around(km), d = around(dm), a = around(am);
    let cs = b.cs + perf * 0.4 + (S.pl.attrs.farmeo - 75) * 0.03 + U.gauss() * 0.35 + (win ? 0.3 : -0.3);
    if (S.pl.style === 'farmeador') cs += 0.4;
    cs = Math.max(S.pl.role === 'Support' ? 0.6 : 3.5, cs);
    const kda = (k + a) / Math.max(1, d);
    let rating = 6.4 + perf * 0.85 + (win ? 0.5 : -0.5) + U.clamp((kda - 3) * 0.15, -0.6, 0.8);
    rating = U.clamp(U.round1(rating), 2.5, 10);
    const penta = k >= 6 && U.chance(0.004 + (k - 6) * 0.007 + Math.max(0, perf) * 0.003);
    if (penta) rating = Math.min(10, U.round1(rating + 0.5));
    return { win, k, d, a, cs: U.round1(cs), rating, champ, penta, opp: oppP ? oppP.name : '?', oppChamp: null };
  };

  // Serie al mejor de bo. Devuelve el resultado completo.
  Sim.playSeries = function (S, aId, bId, bo) {
    const A = S.world.teams[aId], B = S.world.teams[bId];
    const need = Math.ceil(bo / 2);
    let sa = 0, sb = 0;
    const games = [], boards = [];
    const userIn = A.roster[S.pl.role] === 'USER' || B.roster[S.pl.role] === 'USER';
    if (userIn) { const st = RC.EV && RC.EV.status(S); S.pl.capitan = !!st && st.id === 'capitan'; }
    let clutch = null;
    while (sa < need && sb < need) {
      // El minijuego decide el mapa en el que alguien puede cerrar la serie
      let cp = null;
      if (userIn && S.pl.clutch && !clutch && (sa === need - 1 || sb === need - 1)) {
        cp = 0.25 + 0.6 * S.pl.clutch.score;
        clutch = { score: S.pl.clutch.score, reason: S.pl.clutch.reason, game: games.length };
      }
      const g = Sim.playGame(S, A, B, cp);
      if (g.aWins) sa++; else sb++;
      if (g.line) { if (cp != null) { g.line.clutch = true; clutch.won = g.line.win; } games.push(g.line); }
      g.board.aWins = g.aWins;
      boards.push(g.board);
    }
    if (clutch) delete S.pl.clutch;
    return { a: aId, b: bId, sa, sb, winner: sa > sb ? aId : bId, loser: sa > sb ? bId : aId, bo, games, clutch, boards };
  };

  RC.Sim = Sim;
})(window.RC);
