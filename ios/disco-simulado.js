// Arquivos de mentira para testar a cópia de segurança sem iPhone. Faz os mesmos pedidos do Copia.swift, na memória. Não vai no app.
(function (root) {
'use strict';
root.GDMDisco = function (H, P, volta) {
  const X = { aqui: new Map(), fora: null, palco: new Map(), livre: 5e10, falha: null, nome: 'iCloud Drive', gravou: [] }, visto = new Map(); let rel = 1;
  const sha = t => { const b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i) & 255; return (P.crc32(b, 0, b.length) >>> 0).toString(16).padStart(8, '0').repeat(8); };
  const lugar = d => { const m = X[d]; if (!m) throw new Error(X.sumiu ? 'pasta-sumiu' : 'sem-pasta'); return m; }, val = k => { const [s, n] = k.split('/'); return s === 'hours' ? H.loadB64(s, n) : H.load(s, n); };
  const poe = (m, f, t) => { if (X.falha && X.falha(f)) throw new Error('sem espaço no disco'); m.set(f, t); X.gravou.push(f); };
  const le = (d, f) => { const t = lugar(d).get(f); if (t == null) throw new Error('arquivo não existe'); return t; };
  const ops = {
    lista: () => { const o = { livre: X.livre }; for (const s of ['hours', 'days', 'sessions', 'ecg', 'gps', 'kv']) o[s] = JSON.parse(H.keys(s)).map(k => { const v = val(s + '/' + k) || '', a = visto.get(s + '/' + k); if (!a || a[0] !== v) visto.set(s + '/' + k, [v, rel++]); return [k, s === 'hours' ? atob(v).length : v.length, visto.get(s + '/' + k)[1]]; }); return o; },
    dest: ({ d }) => { const l = [...lugar(d)].map(([f, t]) => [f, t.length]); return { nome: X.nome, onde: d === 'aqui' ? 'app' : 'icloud', copias: l.filter(x => x[0].endsWith('.gdmcopia')), partes: l.filter(x => x[0].endsWith('.gdm')) }; },
    guarda: ({ d, nome, itens }) => { const o = {}; let q = 0; for (const k of itens) { const v = val(k); if (v == null) continue; o[k] = v; q++; } const t = JSON.stringify(o).replace(/[^\x00-\x7f]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')), h = sha(t), f = `${nome}-${h.slice(0, 16)}.gdm`; if (lugar(d).get(f) !== t) poe(lugar(d), f, t); return { f, sha: h, tam: t.length, bruto: t.length, q }; },
    grava: ({ d, f, t }) => { poe(lugar(d), f, sha(t) + '\n' + t); return {}; }, le: ({ d, f }) => { const t = le(d, f), i = t.indexOf('\n'); if (i !== 64 || t.slice(0, 64) !== sha(t.slice(65))) throw new Error('estragada'); return { t: t.slice(65) }; },
    apaga: ({ d, l }) => { for (const f of l) lugar(d).delete(f); return {}; }, abre: ({ d, f, sha: h }) => { const t = le(d, f); if (sha(t) !== h) throw new Error('estragada'); const o = JSON.parse(t); for (const k in o) X.palco.set(k, o[k]); return { q: Object.keys(o).length }; },
    junta: () => { const novos = [], dif = []; for (const [k, v] of [...X.palco]) { if (!k.startsWith('hours/')) continue; const n = k.slice(6), a = val(k); if (a == null) { H.saveB64('hours', n, v); X.palco.delete(k); novos.push(n); } else if (a !== v) dif.push(n); } return { novos, dif }; },
    palco: () => { const o = { hours: [], days: [], sessions: [], ecg: [], gps: [], kv: [] }; for (const k of X.palco.keys()) { const [s, n] = k.split('/'); o[s].push(n); } return o; }, pega: ({ k, b }) => b ? { b: X.palco.get(k) } : { t: X.palco.get(k) }, limpa: () => { X.palco.clear(); return {}; }, solta: () => { X.fora = null; return {}; } };
  H.cop = (id, op, j) => root.setTimeout(() => { let r = null, e = null; try { r = JSON.stringify(ops[op](JSON.parse(j))); } catch (x) { e = x.message; } volta()(id, r, e); }, 0);
  return X;
};
})(typeof window !== 'undefined' ? window : globalThis);
