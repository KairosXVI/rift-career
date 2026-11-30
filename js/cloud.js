/* Guardado en la nube (solo en la versión de claude.ai, con la sesión iniciada).
   Cada espacio se guarda comprimido en la zona privada del usuario: data/users/<id>/slotN (+ trozos). */
(function (RC) {
  const Cloud = { ok: false, db: null, uid: null, meta: {}, queue: {}, error: null };
  const CHUNK = 180000;

  async function toB64(bytes) {
    let bin = '';
    const step = 0x8000;
    for (let i = 0; i < bytes.length; i += step) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
    return btoa(bin);
  }
  async function pack(str) {
    if (typeof CompressionStream === 'undefined') return 'raw:' + str;
    const stream = new Blob([str]).stream().pipeThrough(new CompressionStream('gzip'));
    const buf = new Uint8Array(await new Response(stream).arrayBuffer());
    return 'gz:' + (await toB64(buf));
  }
  async function unpack(data) {
    if (data.startsWith('raw:')) return data.slice(4);
    const bin = atob(data.slice(3));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return await new Response(stream).text();
  }

  const base = () => 'data/users/' + Cloud.uid;
  const metaDoc = (n) => Cloud.db.doc(`${base()}/slot${n}`);
  const chunkDoc = (n, i) => Cloud.db.doc(`${base()}/slot${n}_c${i}`);

  Cloud.summary = function (S) {
    const pl = S.pl;
    const team = pl.teamId && S.world && S.world.teams[pl.teamId];
    const sub = { mech: 0.6 * pl.attrs.mecanicas + 0.4 * pl.attrs.farmeo, macro: 0.6 * pl.attrs.macro + 0.4 * pl.attrs.vision, ment: 0.6 * pl.attrs.mentalidad + 0.4 * pl.attrs.comunicacion };
    return { name: pl.name, nation: pl.nation, role: pl.role, age: pl.age, year: S.year, team: team ? team.name : '', league: team ? team.league : '',
      ovr: Math.round(RC.W.ovr(sub) * 10) / 10, titles: pl.titles.length, amateur: !!S.amateur, over: !!S.over };
  };

  Cloud.init = async function () {
    if (!window.claude || typeof window.claude.use !== 'function') return;
    try {
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      if (!db || !user) return;
      const uid = await user.id();
      if (!uid) return;
      Cloud.db = db;
      Cloud.uid = uid;
      Cloud.ok = true;
      await Cloud.refresh();
      RC.render();
    } catch (e) {
      Cloud.ok = false;
    }
  };

  Cloud.refresh = async function () {
    if (!Cloud.ok) return;
    for (const n of RC.SLOTS) {
      try {
        const snap = await metaDoc(n).get();
        Cloud.meta[n] = snap.exists ? snap.data() : null;
      } catch (e) { Cloud.meta[n] = Cloud.meta[n] || null; }
    }
  };

  // Las escrituras de un mismo espacio van en cola, una detrás de otra
  function enqueue(n, fn) {
    const prev = Cloud.queue[n] || Promise.resolve();
    const next = prev.catch(() => {}).then(fn);
    Cloud.queue[n] = next;
    return next;
  }

  Cloud.push = function (n, S) {
    if (!Cloud.ok || !S) return Promise.resolve(false);
    const json = JSON.stringify(S);
    const savedAt = S.savedAt || Date.now();
    const summary = Cloud.summary(S);
    return enqueue(n, async () => {
      try {
        const data = await pack(json);
        const parts = [];
        for (let i = 0; i < data.length; i += CHUNK) parts.push(data.slice(i, i + CHUNK));
        for (let i = 0; i < parts.length; i++) await chunkDoc(n, i).set({ d: parts[i] });
        const old = Cloud.meta[n];
        const meta = { v: 1, savedAt, chunks: parts.length, summary };
        await metaDoc(n).set(meta);
        if (old && old.chunks > parts.length) for (let i = parts.length; i < old.chunks; i++) await chunkDoc(n, i).delete().catch(() => {});
        Cloud.meta[n] = meta;
        Cloud.error = null;
        return true;
      } catch (e) {
        Cloud.error = (e && e.message) || 'error';
        return false;
      }
    });
  };

  Cloud.pull = async function (n) {
    if (!Cloud.ok) return null;
    const snap = await metaDoc(n).get();
    if (!snap.exists) return null;
    const meta = snap.data();
    let data = '';
    for (let i = 0; i < meta.chunks; i++) {
      const c = await chunkDoc(n, i).get();
      if (!c.exists) throw new Error('falta un trozo');
      data += c.data().d;
    }
    Cloud.meta[n] = meta;
    return JSON.parse(await unpack(data));
  };

  Cloud.remove = function (n) {
    if (!Cloud.ok) return Promise.resolve();
    return enqueue(n, async () => {
      const meta = Cloud.meta[n];
      try {
        for (let i = 0; i < ((meta && meta.chunks) || 0); i++) await chunkDoc(n, i).delete().catch(() => {});
        await metaDoc(n).delete();
      } catch (e) { /* nada */ }
      Cloud.meta[n] = null;
    });
  };

  RC.Cloud = Cloud;
})(window.RC);
