/* Carta de carrera: imagen vertical (1080x1350) con la trayectoria del jugador. */
(function (RC) {
  const { U, C, D, P } = RC;
  const W = 1080, H = 1350;
  const GOLD = '#C89B3C', GOLDL = '#F5D08A', BLUE = '#19D3F3', TEXT = '#F3ECDC', DIM = '#9FB0C3';

  const loadImg = (src) => new Promise((res) => { if (!src) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });

  function fit(ctx, text, max, font, size) {
    let s = size;
    ctx.font = `${font.replace('{s}', s)}`;
    while (ctx.measureText(text).width > max && s > 20) { s -= 2; ctx.font = font.replace('{s}', s); }
  }

  RC.Card = {
    async render(S) {
      const pl = S.pl, c = pl.stats.career;
      const cv = document.createElement('canvas');
      cv.width = W; cv.height = H;
      const ctx = cv.getContext('2d');
      try { await document.fonts.ready; } catch (e) { /* nada */ }
      // Fondo
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, '#0D1830'); g.addColorStop(0.55, '#070C18'); g.addColorStop(1, '#141006');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      const rg = ctx.createRadialGradient(W * 0.8, 160, 20, W * 0.8, 160, 600);
      rg.addColorStop(0, 'rgba(200,155,60,0.28)'); rg.addColorStop(1, 'rgba(200,155,60,0)');
      ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
      // Marco
      ctx.strokeStyle = GOLD; ctx.lineWidth = 4; ctx.strokeRect(30, 30, W - 60, H - 60);
      ctx.strokeStyle = 'rgba(200,155,60,0.35)'; ctx.lineWidth = 1; ctx.strokeRect(44, 44, W - 88, H - 88);
      // Cabecera
      ctx.textAlign = 'left';
      ctx.fillStyle = GOLDL; ctx.font = '900 34px Cinzel, Georgia, serif'; ctx.fillText('RIFT', 80, 112);
      ctx.fillStyle = BLUE; ctx.fillText('CAREER', 80 + ctx.measureText('RIFT ').width, 112);
      ctx.fillStyle = DIM; ctx.font = '600 24px Inter, sans-serif'; ctx.textAlign = 'right';
      ctx.fillText(S.over ? 'CARRERA COMPLETA' : 'CARRERA EN CURSO', W - 80, 110);
      // Campeón más jugado
      const top = Object.entries(pl.stats.champs).sort((a, b) => b[1] - a[1])[0];
      const champId = top ? top[0] : pl.pool[0];
      const ci = await loadImg(champId ? D.champImg(champId) : null);
      if (ci) {
        ctx.save(); ctx.beginPath(); ctx.arc(W - 220, 330, 140, 0, Math.PI * 2); ctx.clip();
        ctx.drawImage(ci, W - 360, 190, 280, 280); ctx.restore();
        ctx.strokeStyle = GOLD; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(W - 220, 330, 140, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = DIM; ctx.font = '600 22px Inter, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(`${D.champName(champId)}${top ? ' · ' + top[1] + ' partidas' : ''}`, W - 220, 505);
        if ((pl.skins || []).length) { ctx.fillStyle = GOLDL; ctx.font = '700 20px Inter, sans-serif'; ctx.fillText('Skin de campeón: ' + pl.skins.map((k) => D.champName(k.champ) + ' ' + k.year).join(', '), W - 220, 535); }
      }
      // Media máxima y nombre
      ctx.textAlign = 'left';
      ctx.fillStyle = GOLDL; ctx.font = '400 150px "Russo One", Inter, sans-serif'; ctx.fillText(String(Math.round(pl.peakOvr)), 80, 330);
      ctx.fillStyle = DIM; ctx.font = '700 24px Inter, sans-serif'; ctx.fillText('MEDIA MÁXIMA', 86, 368);
      fit(ctx, pl.name, 600, '900 {s}px Cinzel, Georgia, serif', 84);
      ctx.fillStyle = TEXT; ctx.fillText(pl.name, 80, 470);
      const nat = C.NATIONS.find((n) => n.id === pl.nation);
      ctx.fillStyle = DIM; ctx.font = '500 30px Inter, sans-serif';
      ctx.fillText(`${nat ? nat.flag + ' ' + nat.name : ''} · ${C.ROLE_ES[pl.role]} · ${S.startYear}–${S.year}`, 80, 520);
      // Equipos
      ctx.fillStyle = GOLD; ctx.font = '700 22px Inter, sans-serif'; ctx.fillText('EQUIPOS', 80, 600);
      const teams = (pl.teamsPlayed || []).slice(-8);
      let x = 80;
      for (const name of teams) {
        const t = D.teams[name];
        const img = await loadImg(t && t.logo ? D.logo(t.logo) : null);
        if (img) ctx.drawImage(img, x, 620, 84, 84);
        else { ctx.fillStyle = U.hashColor(name); ctx.beginPath(); ctx.arc(x + 42, 662, 40, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = '700 22px Inter'; ctx.textAlign = 'center'; ctx.fillText((t ? t.short : name).slice(0, 4), x + 42, 670); ctx.textAlign = 'left'; }
        x += 108;
      }
      if (!teams.length) { ctx.fillStyle = DIM; ctx.font = '500 26px Inter'; ctx.fillText('Etapa amateur', 80, 670); }
      // Títulos
      const count = (pre) => pl.titles.filter((t) => t.name.startsWith(pre)).length;
      const worlds = count('Worlds'), msi = count('MSI'), ewc = count('Esports World Cup'), fs = count('First Stand');
      const league = pl.titles.length - worlds - msi - ewc - fs;
      const boxes = [['Worlds', worlds], ['MSI', msi], ['EWC', ewc], ['First Stand', fs], ['Ligas y otros', league], ['Premios', pl.awards.length]];
      ctx.fillStyle = GOLD; ctx.font = '700 22px Inter, sans-serif'; ctx.fillText('PALMARÉS', 80, 770);
      boxes.forEach(([lbl, n], i) => {
        const bx = 80 + (i % 3) * 315, by = 790 + Math.floor(i / 3) * 150;
        ctx.fillStyle = n && i < 2 ? 'rgba(200,155,60,0.22)' : 'rgba(255,255,255,0.05)';
        ctx.fillRect(bx, by, 295, 130);
        ctx.strokeStyle = n && i < 2 ? GOLD : 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2; ctx.strokeRect(bx, by, 295, 130);
        ctx.fillStyle = n ? GOLDL : DIM; ctx.font = '400 64px "Russo One", Inter, sans-serif'; ctx.fillText(String(n), bx + 22, by + 78);
        ctx.fillStyle = DIM; ctx.font = '700 22px Inter, sans-serif'; ctx.fillText(lbl.toUpperCase(), bx + 22, by + 112);
      });
      // Estadísticas
      const kda = c.d ? ((c.k + c.a) / c.d).toFixed(2) : '—';
      const stats = [['Partidas', c.g], ['% victorias', c.g ? Math.round((c.w / c.g) * 100) + '%' : '—'], ['KDA', kda], ['Nota media', c.g ? (c.r / c.g).toFixed(2) : '—'], ['MVP', c.mvp], ['Pentakills', c.penta || 0]];
      ctx.fillStyle = GOLD; ctx.font = '700 22px Inter, sans-serif'; ctx.fillText('ESTADÍSTICAS', 80, 1110);
      stats.forEach(([lbl, v], i) => {
        const bx = 80 + i * 155;
        ctx.fillStyle = TEXT; ctx.font = '400 42px "Russo One", Inter, sans-serif'; ctx.fillText(String(v), bx, 1170);
        ctx.fillStyle = DIM; ctx.font = '600 18px Inter, sans-serif'; ctx.fillText(lbl.toUpperCase(), bx, 1200);
      });
      ctx.fillStyle = 'rgba(159,176,195,0.6)'; ctx.font = '500 20px Inter, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`${U.num(pl.fans)} seguidores · ${U.money(pl.earned)} ganados · ${Object.keys(pl.ach || {}).length} logros`, W / 2, 1270);
      return cv;
    },
  };
})(window.RC);
