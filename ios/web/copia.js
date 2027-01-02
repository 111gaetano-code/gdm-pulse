// GDM Pulse, cópia de segurança. Decide o que copiar, quais cópias guardar e como trazer de volta.
// Regras: uma cópia só passa a valer quando todos os pacotes estão gravados e conferidos; restaurar só junta, nunca apaga o que é mais novo.
(function (root) {
'use strict';
const KV = ['cfg', 'diary', 'snaps', 'fixes', 'press', 'calc', 'marcas', 'ativ', 'relogio', 'cochilos', 'acordou', 'fusos', 'reserva'], EXT = '.gdmcopia', DIA = 864e5;
const two = n => String(n).padStart(2, '0'), mes = t => new Date(t * 1000).toISOString().slice(0, 7);

/* o que existe no app, separado em pacotes: horas por dia, o resto por mês */
function pacotes(L) {
  const m = new Map(), poe = (n, s, [k, sz, ms]) => { const x = m.get(n) || m.set(n, []).get(n); x.push([s + '/' + k, sz, ms]); };
  for (const x of L.hours || []) if (/^\d+$/.test(x[0]) && x[1] >= 20) poe('h-' + Math.floor(x[0] / 24), 'hours', x);
  for (const x of L.days || []) if (x[1]) poe('d-' + x[0].slice(0, 7), 'days', x);
  for (const x of L.sessions || []) if (x[1]) poe('s-' + mes(+x[0]), 'sessions', x);
  for (const x of L.ecg || []) if (x[1]) poe('e-' + mes(+x[0]), 'ecg', x);
  for (const x of L.gps || []) if (x[1]) poe('g-' + mes(+x[0]), 'gps', x);
  for (const x of L.kv || []) if (x[1] && KV.includes(x[0])) poe('k', 'kv', x);
  return new Map([...m].map(([n, l]) => { l.sort((a, b) => a[0] < b[0] ? -1 : 1); return [n, { itens: l.map(x => x[0]), sig: [l.length, l.reduce((a, x) => a + x[1], 0), Math.max(...l.map(x => x[2])), l.reduce((a, x) => (a + x[2]) % 1e12, 0)].join('.') }]; }));
}
/* índice pequeno, para comparar uma cópia com o app sem abrir pacote nenhum */
function resumo(L) {
  const horas = {}; let nh = 0; for (const [k, sz] of L.hours || []) if (/^\d+$/.test(k) && sz >= 20) { const d = Math.floor(k / 24); horas[d] = (horas[d] || 0) | 1 << k % 24; nh++; }
  const ch = s => (L[s] || []).filter(x => x[1]).map(x => x[0]).sort(); return { horas, nh, dias: ch('days'), ses: ch('sessions'), ecg: ch('ecg'), gps: ch('gps') };
}
const bits = n => { let c = 0; for (; n; n &= n - 1) c++; return c; };
function falta(copia, app) { let horas = 0; for (const d in copia.horas) horas += bits(copia.horas[d] & ~(app.horas[d] || 0)); const f = k => { const t = new Set(app[k]); return (copia[k] || []).filter(x => !t.has(x)).length; }; return { horas, dias: f('dias'), ses: f('ses'), ecg: f('ecg'), gps: f('gps') }; }

/* fica: a última de cada um dos 7 dias mais novos, a maior de todas e a última de cada instalação antiga do app */
function manter(l, inst) {
  const o = [...l].sort((a, b) => b.m.t - a.m.t), fica = new Set(), dias = new Set(), outras = new Set();
  for (const c of o) { if (c.m.inst !== inst) { if (!outras.has(c.m.inst)) { outras.add(c.m.inst); fica.add(c.f); } continue; } const d = new Date(c.m.t).toDateString(); if (dias.size < 7 && !dias.has(d)) { dias.add(d); fica.add(c.f); } }
  const maior = o.reduce((a, c) => !a || c.m.nh > a.m.nh ? c : a, null); if (maior) fica.add(maior.f); return fica;
}

root.GDMCopia = function (H, P, X) {
  const { get, put, iso, nap, log, emit, msg, un64, b64, avisa } = X; let ids = 0, rodando = null; const espera = new Map();
  const cop = (op, a = {}) => new Promise((ok, no) => { const id = ++ids; espera.set(id, [ok, no]); H.cop(id, op, JSON.stringify(a)); });
  const volta = (id, r, e) => { const f = espera.get(id); if (!f) return; espera.delete(id); e ? f[1](new Error(e)) : f[0](r == null ? null : JSON.parse(r)); };
  const est = { aqui: {}, fora: null, ...(get('kv', 'copia') || {}) }; if (!est.inst) est.inst = Math.random().toString(36).slice(2, 8).padEnd(6, '0');
  const mostra = (faz = null) => { est.faz = faz; emit({ k: 'copia', c: est }); }, grava = () => { const { faz, ...e } = est; put('kv', 'copia', e); mostra(est.faz); }; est.faz = null;

  async function abreLugar(d) {
    const D = await cop('dest', { d }), copias = [], erros = [];
    for (const [f] of D.copias.sort((a, b) => a[0] < b[0] ? 1 : -1)) { try { const m = JSON.parse((await cop('le', { d, f })).t); if (m.app !== 'gdm-pulse' || !Array.isArray(m.partes)) throw new Error('estragada'); if (m.v > 2) { erros.push('nova'); continue; } copias.push({ f, m }); } catch (e) { erros.push(msg(e)); log(`cópia ${f}: ${msg(e)}`); } }
    return { D, copias: copias.sort((a, b) => b.m.t - a.m.t), erros };
  }

  async function copia(d, t, fique) {
    const L = await cop('lista'), R = resumo(L); if (!R.nh && !R.dias.length && !R.ses.length && !R.ecg.length) return null;
    const { D, copias, erros } = await abreLugar(d), tem = new Map(D.partes), antes = new Map(), partes = []; let novos = 0;
    for (const c of copias) for (const p of c.m.partes) if (c.m.inst === est.inst && !antes.has(p.n + '|' + p.sig)) antes.set(p.n + '|' + p.sig, p);
    for (const [n, x] of pacotes(L)) { const a = antes.get(n + '|' + x.sig), sz = a && tem.get(a.f); if (a && (sz === a.tam || sz === -1)) { partes.push(a); continue; } const r = await cop('guarda', { d, nome: n, itens: x.itens }); if (r.q < x.itens.length) throw new Error('um arquivo sumiu no meio da cópia'); partes.push({ n, f: r.f, sha: r.sha, tam: r.tam, bruto: r.bruto, sig: x.sig }); novos++; }
    const q = new Date(t), m = { app: 'gdm-pulse', v: 2, t, inst: est.inst, calc: get('kv', 'calc'), ...R, partes }, f = `copia-${iso(q)}-${two(q.getHours())}${two(q.getMinutes())}${two(q.getSeconds())}-${est.inst}${EXT}`;
    await cop('grava', { d, f, t: JSON.stringify(m) }); // só aqui a cópia passa a existir
    const tam = partes.reduce((a, p) => a + p.tam, 0); log(`cópia em ${d}: ${novos} pacotes novos de ${partes.length}, ${Math.round(tam / 1024)} KB`);
    try { await faxina(d, copias.concat({ f, m }), erros, fique); } catch (e) { log('faxina: ' + msg(e)); }
    return { t, horas: R.nh, dias: R.dias.length, ses: R.ses.length, tam, nome: D.nome, onde: D.onde };
  }
  // Tira cópias velhas e pacotes que nenhuma cópia usa. Se alguma cópia não pôde ser lida, não tira pacote nenhum.
  async function faxina(d, todas, erros, fique) { // fique: a que está sendo restaurada agora
    const fica = manter(todas, est.inst); if (fique) fica.add(fique); const some = todas.filter(c => !fica.has(c.f)).map(c => c.f); if (some.length) await cop('apaga', { d, l: some });
    if (erros.some(e => e !== 'estragada') || (erros.length && fica.size < 2)) return;
    const usa = new Set(todas.filter(c => fica.has(c.f)).flatMap(c => c.m.partes.map(p => p.f))), sobra = (await cop('dest', { d })).partes.map(x => x[0]).filter(f => /\.gdm$/.test(f) && !usa.has(f)); if (sobra.length) await cop('apaga', { d, l: sobra });
  }

  function roda(ds) {
    if (rodando) return rodando; const t = Date.now(); H.busy(true);
    return rodando = (async () => { try { for (const d of ds) { mostra({ op: 'copiar', d }); try { const r = await copia(d, t); if (r) est[d] = { ...est[d], ...r, err: null, tent: t }; } catch (e) { const m = msg(e); log(`cópia em ${d} falhou: ${m}`); est[d] = { ...est[d], err: m, tent: t }; if (d === 'fora' && X.avisos() && t - Math.max(est.fora.t || 0, est.fora.desde || 0) > 3 * DIA && !(t - est.fora.avisei < 7 * DIA)) { est.fora.avisei = t; avisa('copia', 'A cópia fora do app parou', 'Faz mais de 3 dias que não consigo gravar na pasta que você escolheu.', 0); } } try { grava(); } catch (e) { log('cópia: ' + msg(e)); /* iPhone sem espaço: anota na próxima */ } } } finally { rodando = null; mostra(); H.busy(false); } return est; })();
  }
  // Uma por dia em cada lugar, de manhã, quando a noite já chegou. Se falhar, tenta de novo depois de meia hora.
  function vez(d) { const e = est[d], n = Date.now(); if (!e || (e.tent && n - e.tent < 18e5 && e.err)) return false; return !e.t || (iso(new Date(e.t)) !== iso(new Date(n)) && (new Date(n).getHours() >= 5 || n - e.t > 1.2 * DIA)); }
  const auto = () => { if (rodando) return rodando; const ds = ['aqui', 'fora'].filter(vez); return ds.length ? roda(ds) : Promise.resolve(null); };

  /* as cópias que existem, juntando a de dentro e a de fora feitas no mesmo momento */
  async function lista() {
    const app = resumo(await cop('lista')), o = new Map(), erros = {};
    for (const d of est.fora ? ['aqui', 'fora'] : ['aqui']) { try { const r = await abreLugar(d); for (const c of r.copias) { const k = c.m.inst + c.m.t, x = o.get(k); if (x) { x.em.push(d); continue; } o.set(k, { d, f: c.f, em: [d], t: c.m.t, eu: c.m.inst === est.inst, horas: c.m.nh, dias: c.m.dias.length, ses: c.m.ses.length, ecg: c.m.ecg.length, tam: c.m.partes.reduce((a, p) => a + p.tam, 0), falta: falta(c.m, app) }); } if (r.erros.length) erros[d] = r.erros.length; } catch (e) { erros[d] = msg(e); } }
    return { copias: [...o.values()].sort((a, b) => b.t - a.t), erros, vazio: !app.nh && !app.dias.length };
  }

  async function restaura(d, f) {
    while (rodando) await rodando; H.busy(true); let fim; rodando = new Promise(r => { fim = r; });
    try {
      mostra({ op: 'restaurar', p: 0 }); const m = JSON.parse((await cop('le', { d, f })).t); if (m.app !== 'gdm-pulse' || !Array.isArray(m.partes)) throw new Error('estragada'); if (m.v > 2) throw new Error('nova');
      const L = await cop('lista'), R = resumo(L), igual = pacotes(L), l = m.partes.filter(p => !(m.inst === est.inst && (igual.get(p.n) || {}).sig === p.sig)), precisa = l.reduce((a, p) => a + p.bruto, 0);
      if (L.livre && L.livre < precisa * 1.3 + 5e7) throw new Error('sem-espaco');
      if (R.nh || R.dias.length || R.ses.length) est.aqui = { ...est.aqui, ...await copia('aqui', Date.now(), d === 'aqui' ? f : null), err: null }; // o que está no app agora também fica guardado
      // Primeiro tudo separado e conferido. Se um pacote estiver ruim, para aqui e nada no app mudou.
      await cop('limpa'); let i = 0; for (const p of l) { await cop('abre', { d, f: p.f, sha: p.sha }); mostra({ op: 'restaurar', p: ++i / l.length * .9 }); }
      put('kv', 'restaurando', { t: m.t, calc: m.calc, tinha: X.keys('days') }); return await aplica();
    } catch (e) { log('restaurar: ' + msg(e)); if (!get('kv', 'restaurando')) await cop('limpa').catch(() => { }); throw e; } finally { rodando = null; fim(); H.busy(false); mostra(); }
  }
  // Pode parar no meio e recomeçar: cada passo só acrescenta.
  async function aplica(denovo) {
    const m = get('kv', 'restaurando'), tinha = new Set(m.tinha), S = await cop('palco'), J = await cop('junta'), mexeu = new Set(denovo ? m.tinha : []),  n = { horas: J.novos.length, dias: 0, ses: 0, ecg: 0, gps: 0 };
    const pega = async k => JSON.parse((await cop('pega', { k })).t), datas = h => { const d = P.diaEm(h * 3600); return [d, P.daysAgo(d, -1)]; };
    if (S.kv.includes('fusos')) { const l = P.juntaFusos(get('kv', 'fusos') || [], await pega('kv/fusos')); put('kv', 'fusos', l); P.fusos(l); } // primeiro os fusos: é por eles que cada hora acha o seu dia
    for (const k of J.dif) { const c = P.unpack(un64((await cop('pega', { k: 'hours/' + k, b: 1 })).b)), a = P.unpack(un64(H.loadB64('hours', k))), r = P.merge(c, a); if (r.length > new Set(a.map(x => x.ts)).size) { if (!H.saveB64('hours', k, b64(P.pack(r)))) throw new Error('o iPhone não gravou os registros'); datas(+k).forEach(x => mexeu.add(x)); n.horas++; } await nap(0); }
    for (const k of J.novos) for (const x of datas(+k)) if (tinha.has(x)) mexeu.add(x);
    for (const k of S.days) { const c = await pega('days/' + k), a = get('days', k); if (!a || (a.src === 'whoop' && c.src !== 'whoop')) { put('days', k, c); n.dias++; } }
    for (const k of S.sessions) { const c = await pega('sessions/' + k), a = get('sessions', k); if (!a || (c.data || []).length > (a.data || []).length) { put('sessions', k, c); n.ses++; } }
    for (const k of S.ecg) if (!get('ecg', k)) { put('ecg', k, await pega('ecg/' + k)); n.ecg++; }
    for (const k of S.gps || []) { const c = await pega('gps/' + k), a = get('gps', k); if (!a || (a.t || []).length < (c.t || []).length) { put('gps', k, c); n.gps++; } }
    for (const k of S.kv) { const c = await pega('kv/' + k), a = get('kv', k); if (k === 'cfg') { const o = { ...c }; for (const [i, v] of Object.entries(a || {})) if (!(v === null || (Array.isArray(v) && !v.length) || (i === 'max' && v === 190) || (i === 'need' && v === 480)) || c[i] === undefined) o[i] = v; put('kv', k, o); } else if (k === 'diary' || k === 'fixes' || k === 'acordou') put('kv', k, { ...c, ...(a || {}) }); else if (k === 'snaps' || k === 'press') { const t = new Set((a || []).map(x => x.t)); put('kv', k, (a || []).concat(c.filter(x => !t.has(x.t)))); } else if (k === 'ativ') put('kv', k, { ...(a || c), l: P.uneAtiv((a && a.l) || [], c.l) }); else if (k === 'relogio') { const t = new Set(((a && a.l) || []).map(x => x.id)); put('kv', k, { ...(a || { ate: 0 }), l: ((a && a.l) || []).concat((c.l || []).filter(x => !t.has(x.id))).sort((x, y) => x.t0 - y.t0) }); } else if (k === 'cochilos') { const t = new Set((a || []).map(x => x.t0)); put('kv', k, (a || []).concat(c.filter(x => x && x.t0 && !t.has(x.t0))).sort((x, y) => x.t0 - y.t0)); } else if (k === 'reserva') put('kv', k, { ...c, ...(a || {}) }); else if (k === 'marcas') { const t = new Set((a || []).map(x => x.id)); put('kv', k, (a || []).concat(c.filter(x => !t.has(x.id)))); } }
    H.save('kv', 'restaurando', ''); await cop('limpa'); log('restaurou ' + JSON.stringify(n)); await X.depois([...mexeu], m.calc !== get('kv', 'calc')); emit({ k: 'restaurou' }); return n;
  }

  /* pasta fora do app */
  async function pasta() { while (rodando) await rodando; const D = await cop('dest', { d: 'fora' }); est.fora = { nome: D.nome, onde: D.onde, desde: Date.now() }; grava(); return lista(); }
  async function semPasta() { while (rodando) await rodando; await cop('solta'); est.fora = null; grava(); return est; }
  async function retoma() { if (!get('kv', 'restaurando')) return cop('limpa').catch(() => { }); log('terminando uma restauração que parou no meio'); let fim; rodando = new Promise(r => { fim = r; }); try { await aplica(true); } finally { rodando = null; fim(); } }

  return { cop, volta, auto, retoma, est, ops: { copEstado: () => est, copiar: async () => { while (rodando) await rodando; return roda(est.fora ? ['aqui', 'fora'] : ['aqui']); }, copLista: lista, copRestaura: restaura, copPasta: pasta, copSemPasta: semPasta } };
};
root.GDMCopia.partes = { pacotes, resumo, falta, manter };
})(typeof window !== 'undefined' ? window : globalThis);
