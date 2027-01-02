// GDM Pulse, núcleo: protocolo da pulseira 5.0, registros e análise. Sem dependências.
(function (root) {
'use strict';
const SVC = 'fd4b0001-cce1-4033-93ce-002d5875f58a';
const CH = n => 'fd4b000' + n + '-cce1-4033-93ce-002d5875f58a';

/* ---------- quadros ---------- */
function crc16(b, n) { let c = 0xFFFF; for (let i = 0; i < n; i++) { c ^= b[i]; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xA001 : c >>> 1; } return c; }
const T32 = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xEDB88320 : c >>> 1; t[i] = c >>> 0; } return t; })();
function crc32(b, a, z) { let c = 0xFFFFFFFF; for (let i = a; i < z; i++) c = T32[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function command(seq, cmd, body) {
  const inner = [35, seq & 255, cmd, ...body]; while (inner.length % 4) inner.push(0);
  const f = new Uint8Array(inner.length + 12), v = new DataView(f.buffer);
  f[0] = 0xAA; f[1] = 1; v.setUint16(2, inner.length + 4, true); f[4] = 0; f[5] = 1;
  v.setUint16(6, crc16(f, 6), true); f.set(inner, 8); v.setUint32(8 + inner.length, crc32(f, 8, 8 + inner.length), true);
  return f;
}
// Junta os pedaços que chegam por Bluetooth e só entrega quadro íntegro.
class Assembler {
  constructor() { this.buf = new Uint8Array(0); this.bad = 0; }
  push(chunk) {
    const j = new Uint8Array(this.buf.length + chunk.length); j.set(this.buf); j.set(chunk, this.buf.length);
    const out = []; let i = 0;
    while (i < j.length) {
      if (j[i] !== 0xAA) { i++; continue; }
      if (j.length - i < 8) break;
      const h = j.subarray(i, i + 8), size = (h[2] | h[3] << 8) + 8;
      if (h[1] !== 1 || size < 16 || size > 4096 || crc16(h, 6) !== (h[6] | h[7] << 8)) { this.bad++; i++; continue; }
      if (j.length - i < size) break;
      const f = j.slice(i, i + size), v = new DataView(f.buffer);
      if (v.getUint32(size - 4, true) === crc32(f, 8, size - 4)) { out.push(f); i += size; } else { this.bad++; i++; }
    }
    this.buf = j.slice(i); return out;
  }
}
const ms = t => Math.floor((t * 1000 + 512) / 1024);
function parse(f) {
  const v = new DataView(f.buffer, f.byteOffset, f.length), type = f[8], end = f.length - 4;
  if (type === 36) return { kind: 'resp', cmd: f[10], origin: f[11], result: f[12], body: f.slice(13, end) };
  if (type === 40 && f.length >= 22) {
    const rr = []; for (let i = 0; i < f[17] && 20 + 2 * i <= end; i++) { const t = v.getUint16(18 + 2 * i, true); if (t) rr.push(ms(t)); }
    return { kind: 'live', ts: v.getUint32(10, true), hr: f[16], rr };
  }
  if (type === 47 && f[9] === 18 && f.length === 124) {
    const rr = []; for (let i = 0; i < Math.min(f[23], 4); i++) { const t = v.getUint16(24 + 2 * i, true); if (t) rr.push(ms(t)); }
    const mot = v.getFloat32(41, true), temp = v.getUint16(73, true) / 100;
    return { kind: 'rec', ts: v.getUint32(15, true), hr: f[22], rr, mot: mot >= 0 && mot <= 8 ? mot : null,
      g: [45, 49, 53].map(o => v.getFloat32(o, true)), steps: v.getUint16(57, true), act: f[63] <= 2 ? f[63] : 3,
      temp: temp >= 5 && temp <= 45 ? temp : null, aux: [69, 71].map(o => v.getUint16(o, true) / 10).filter(x => x >= 5 && x <= 60), state: (f[81] >> 4) & 3 };
  }
  if (type === 43 && f[9] === 17 && f.length === 240) { // ECG filtrado da MG, ao vivo, 100 amostras por segundo
    const n = v.getUint16(32, true); if (n > 100) return { kind: 'unknown', type }; const x = []; for (let i = 0; i < n; i++) x.push(v.getInt16(34 + 2 * i, true));
    return { kind: 'ecg', ts: v.getUint32(15, true), q: f[21], contact: !!(f[22] & 8), result: f[23], state: f[24], prog: f[25], why: f[26], avg: f[27], hr: f[28], x };
  }
  if (type === 47) return { kind: 'other', layout: f[9], ts: f.length > 19 ? v.getUint32(15, true) : 0 };
  if (type === 48) { const o = { kind: 'event', id: v.getUint16(10, true), ts: v.getUint32(12, true) }; if (o.id === 109) o.pack = pack151(f.subarray(20, end)); return o; }
  if (type === 49 || type === 56) return { kind: 'meta', meta: f[10], token: f[10] === 2 && f.length >= 33 ? f.slice(21, 29) : null };
  return { kind: 'unknown', type };
}
// carregador deslizante: 1 byte presente, 6 de endereço, 16 de série, carga em décimos de %
function pack151(b) { if (b.length < 1) return null; if (b[0] !== 1) return { on: false }; if (b.length < 25) return null; const c = (b[23] | b[24] << 8) / 10; return c >= 0 && c <= 100 ? { on: true, soc: c } : null; }
function hello(body) {
  if (body.length < 107) return null;
  const v = new DataView(body.buffer, body.byteOffset, body.length), o = { rev: body[0], battery: v.getUint32(1, true) / 10, fw: [body[91], body[92], body[93], v.getUint32(94, true)].join('.') };
  if (body[0] === 3) { o.lock = body[103] & 0x80 ? 'indefinido' : body[103] & 0x40 ? 'travada' : 'livre'; if (body.length >= 111) o.left = v.getUint32(107, true); }
  return o;
}
function heartRate(dv) { // característica pública 0x2A37
  const fl = dv.getUint8(0); let i = 1, hr; if (fl & 1) { hr = dv.getUint16(1, true); i = 3; } else { hr = dv.getUint8(1); i = 2; }
  if (fl & 8) i += 2; const rr = []; if (fl & 16) for (; i + 1 < dv.byteLength; i += 2) rr.push(ms(dv.getUint16(i, true)));
  return { hr, rr };
}

/* ---------- registros compactos: 20 bytes por segundo ---------- */
const SZ = 20;
function pack(recs) {
  const b = new Uint8Array(recs.length * SZ), v = new DataView(b.buffer);
  recs.forEach((r, k) => { const o = k * SZ; v.setUint32(o, r.ts, true); b[o + 4] = r.hr; b[o + 5] = (r.state & 3) | (r.act & 3) << 2;
    b[o + 6] = r.mot == null ? 255 : Math.min(254, Math.round(r.mot * 200)); b[o + 7] = Math.min(4, r.rr.length);
    for (let i = 0; i < 4 && i < r.rr.length; i++) v.setUint16(o + 8 + 2 * i, r.rr[i], true);
    v.setUint16(o + 16, r.temp == null ? 0 : Math.round(r.temp * 100), true); v.setUint16(o + 18, r.steps & 0xFFFF, true); });
  return b;
}
function unpack(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.length), out = [];
  for (let o = 0; o + SZ <= b.length; o += SZ) { const rr = []; for (let i = 0; i < b[o + 7]; i++) rr.push(v.getUint16(o + 8 + 2 * i, true)); const t = v.getUint16(o + 16, true);
    out.push({ ts: v.getUint32(o, true), hr: b[o + 4], state: b[o + 5] & 3, act: b[o + 5] >> 2 & 3, mot: b[o + 6] === 255 ? null : b[o + 6] / 200, rr, temp: t ? t / 100 : null, steps: v.getUint16(o + 18, true) }); }
  return out;
}
function merge(a, b) { const m = new Map(); for (const r of a) m.set(r.ts, r); for (const r of b) m.set(r.ts, r); return [...m.values()].sort((x, y) => x.ts - y.ts); }

/* ---------- análise ---------- */
const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
const sd = a => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
const quant = (a, q) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), p = (s.length - 1) * q, i = Math.floor(p); return s[i] + (s[Math.min(i + 1, s.length - 1)] - s[i]) * (p - i); };
const median = a => quant(a, .5);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/* ---------- fuso: que horas eram onde ele estava ----------
   Os registros são em hora universal. Para dizer "dormiu às 23h" é preciso saber em que fuso ele estava naquele momento, e não em qual o iPhone está agora.
   FUSOS é a lista de mudanças, da mais antiga para a mais nova: [segundo em que o app viu, nome do fuso, minutos à frente da hora universal]. Quem grava é o motor, em kv/fusos.
   O último é o de agora, e nele vale a conta do próprio iPhone. O que é de antes do primeiro fica no primeiro: é o fuso do aparelho quando isto passou a existir, que é como essas noites já eram lidas.
   Cada noite também leva o dela: fz = [nome, minutos no começo, minutos no fim]. Noite antiga fica sem, e nada é reescrito. */
let FUSOS = []; const FMT = new Map(), FDIA = new Map(), aqui = t => -new Date(t * 1000).getTimezoneOffset(), nomeAqui = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { return ''; } };
function leFuso(nome, t) { let f = FMT.get(nome); if (!f) FMT.set(nome, f = new Intl.DateTimeFormat('en-US', { timeZone: nome, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })); const p = {}; t = Math.floor(t / 60) * 60; for (const x of f.formatToParts(new Date(t * 1000))) p[x.type] = +x.value; return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute) / 1000 - t) / 60); }
function noFuso(f, t) { // minutos à frente da hora universal no fuso f, no momento t, com o horário de verão de lá
  if (!f) return aqui(t); if (!f[1]) return f[2]; try { const d = Math.floor(t / 86400), k = f[1] + d; let e = FDIA.get(k); if (e === undefined) { const a = leFuso(f[1], d * 86400), b = leFuso(f[1], d * 86400 + 86400); FDIA.set(k, e = a === b ? a : null); } return e ?? leFuso(f[1], t); } catch { return f[2]; }
}
const fusoEm = t => { let i = FUSOS.length - 1; while (i > 0 && FUSOS[i][0] > t) i--; return FUSOS[i] || null; }, desvio = t => { const f = fusoEm(t); return !f || f === FUSOS[FUSOS.length - 1] ? aqui(t) : noFuso(f, t); };
const volta = (x, n) => (x % n + n) % n, curto = m => volta(m + 720, 1440) - 720; // curto: diferença entre dois horários pelo lado mais perto
const diaEm = t => new Date((Math.floor(t) + desvio(t) * 60) * 1000).toISOString().slice(0, 10), minDia = t => volta(Math.floor(t / 60) + desvio(t), 1440); // o dia e o minuto do dia, no relógio de onde ele estava
// O momento em que o relógio dele marcou aquela hora daquele dia. Para trás, o relógio passa duas vezes pela mesma hora: vale a última. Para a frente, ele pula horas: vale o instante do pulo. Assim os dias ficam um depois do outro, sem buraco.
function naHora(date, min) {
  const [y, m, d] = date.split('-').map(Number), ja = Math.round(new Date(y, m - 1, d, Math.floor(min / 60), min % 60).getTime() / 1000); let i = FUSOS.length - 1; if (i < 1 || ja >= FUSOS[i][0]) return ja;
  const u = Date.UTC(y, m - 1, d) / 1000 + min * 60; for (let z = FUSOS[i][0]; i-- > 0; z = FUSOS[i][0]) { const f = FUSOS[i], a = noFuso(f, u - 129600), b = noFuso(f, u + 129600), ta = u - a * 60, tb = u - b * 60, t = a === b || noFuso(f, ta) === a || noFuso(f, tb) !== b ? ta : tb; if (!i || t >= f[0]) return Math.min(t, z); }
}
const fusos = l => { if (l) FUSOS = l.filter(x => Array.isArray(x) && isFinite(x[0]) && isFinite(x[2])).sort((a, b) => a[0] - b[0]); return FUSOS.map(x => [...x]); };
// Anota o fuso do iPhone se ele for outro. Devolve se mudou. Nome que não combina com o relógio não serve: fica só o número.
function fusoVe(t, nome = nomeAqui(), d = aqui(t)) {
  t = Math.floor(t); if (nome) { let n = null; try { n = leFuso(nome, t); } catch { } if (n !== d) nome = ''; } const u = FUSOS[FUSOS.length - 1]; if (u && (nome ? u[1] === nome : noFuso(u, t) === d)) return false;
  if (u && t <= u[0]) FUSOS = juntaFusos(FUSOS.slice(0, -1), [[u[0], nome, d]]); else FUSOS = FUSOS.concat([[t, nome, d]]); return true;
}
const juntaFusos = (a, b) => a.concat(b).filter(x => Array.isArray(x)).sort((x, y) => x[0] - y[0]).filter((x, i, l) => !i || x[1] !== l[i - 1][1] || x[2] !== l[i - 1][2]);
const carimbo = o => { if (o && o.start && FUSOS.length && o.end >= FUSOS[0][0]) o.fz = [(fusoEm(o.start) || [])[1] || '', desvio(o.start), desvio(o.end)]; return o; };
const fusoN = (d, k = 'start') => d.fz ? d.fz[k === 'end' ? 2 : 1] : desvio(d[k]), horaN = (d, k) => volta(Math.floor(d[k] / 60) + fusoN(d, k), 1440), meioN = d => volta(Math.floor((d.start + d.end) / 120) + fusoN(d, 'end'), 1440); // o relógio local daquela noite: dormiu, acordou e o meio do sono

function rmssd(rr, minPairs = 20) {
  let s = 0, n = 0; for (let i = 1; i < rr.length; i++) { const a = rr[i - 1], b = rr[i]; if (a < 300 || a > 2000 || b < 300 || b > 2000 || Math.abs(b - a) > .2 * a) continue; s += (b - a) ** 2; n++; }
  return n >= minPairs ? Math.sqrt(s / n) : null;
}
function breaths(rr) { // respiração pela oscilação do intervalo entre batimentos
  const x = rr.filter(r => r >= 300 && r <= 2000); if (x.length < 150) return null;
  const t = [0]; for (let i = 1; i < x.length; i++) t.push(t[i - 1] + x[i] / 1000);
  const fs = 4, N = Math.floor(t[t.length - 1] * fs); if (N < 400) return null; const y = new Float64Array(N); let k = 0;
  for (let i = 0; i < N; i++) { const s = i / fs; while (k < t.length - 2 && t[k + 1] < s) k++; const w = (s - t[k]) / (t[k + 1] - t[k] || 1); y[i] = x[k] + (x[k + 1] - x[k]) * clamp(w, 0, 1); }
  const W = 16; let run = 0; const z = new Float64Array(N); for (let i = 0; i < N; i++) { run += y[i]; if (i >= W) run -= y[i - W]; const c = i - W / 2; if (c >= 0 && i >= W - 1) z[c] = y[c] - run / W; }
  let best = 0, bf = 0, sum = 0, n = 0;
  for (let f = .13; f <= .42; f += .005) { let re = 0, im = 0; for (let i = 0; i < N; i++) { const a = 2 * Math.PI * f * i / fs, h = .5 - .5 * Math.cos(2 * Math.PI * i / (N - 1)); re += z[i] * h * Math.cos(a); im += z[i] * h * Math.sin(a); } const p = re * re + im * im; sum += p; n++; if (p > best) { best = p; bf = f; } }
  return best / (sum / n) > 3 ? bf * 60 : null;
}
function minutes(recs) {
  const m = new Map(); for (const r of recs) { const k = Math.floor(r.ts / 60); let e = m.get(k); if (!e) m.set(k, e = { t: k * 60, h: [], m: [], s: 0, c: [], n: 0 }); e.n++; if (r.hr >= 25 && r.hr <= 230) e.h.push(r.hr); if (r.mot != null) e.m.push(r.mot); if (r.state === 2) e.s++; if (r.temp != null) e.c.push(r.temp); }
  return [...m.values()].sort((a, b) => a.t - b.t).map(e => ({ t: e.t, hr: mean(e.h), mot: mean(e.m) ?? 0, slp: e.s / e.n > .5, temp: mean(e.c) }));
}
/* O que vale como sono. Ficar parado com o batimento calmo não prova nada: quem vê filme, joga sentado ou está deitado acordado fica igual. Por isso cada minuto parado precisa de uma prova:
   - a pulseira marcou sono nele ou em volta: pelo menos 30% dos minutos na meia hora antes e na meia hora depois. O estado dela demora a entrar e falha em alguns minutos, e isso não corta a noite;
   - ou ela marcou pouco a noite toda, marcou algo ali (8% ou mais) e o batimento está no nível do sono dele.
   Se ela nunca marcou sono neste aparelho (o.sabe falso) e também não marcou nesta noite, vale só o batimento, contra o repouso das noites dele (o.rhr). Sem nenhuma prova não há noite: o trecho parado volta em "quieto", para a tela poder explicar. */
const MARCA = 60, marcado = e => e.slp && e.mot < .09, marcaDe = mins => mins.filter(e => e.hr && marcado(e)).length;
function prova(w, a, o) {
  const mk = w.map((e, i) => a[i] && e.slp), nm = mk.filter(Boolean).length, N = w.length, calmo = w.map((_, i) => mean(w.slice(Math.max(0, i - 5), i + 6).map(e => e.hr))), rhr = o.rhr || null; if (nm < MARCA && !o.sabe) return { ok: w.map((_, i) => a[i] && rhr != null && calmo[i] <= rhr + 12), teto: rhr == null ? 0 : rhr + 9 };
  const nivel = nm >= 20 ? median(w.filter((_, i) => mk[i]).map(e => e.hr)) * 1.12 : rhr != null ? rhr + 9 : 0, ralo = nm < a.filter(Boolean).length / 2, S = [0]; for (const x of mk) S.push(S.at(-1) + x); let p = 0, q = 0;
  const ok = w.map((e, i) => { while (q < N && w[q].t <= e.t + 1800) q++; while (w[p].t < e.t - 1800) p++; const antes = S[i + 1] - S[p], depois = S[q] - S[i], f = mk[i] ? Math.max(antes, depois) / 31 : (S[q] - S[p]) / 61; return a[i] && (f >= .3 || (ralo && f >= .08 && calmo[i] <= nivel)); }); return { ok, mk }; // minuto marcado na ponta da noite só tem vizinhos de um lado
}
function procuraSono(mins, fix, o = {}) { // fix: horário corrigido à mão, em segundos. Devolve { s: a noite ou null, q: trecho parado sem prova de sono }
  const w = mins.filter(e => e.hr); if (w.length < (fix ? 20 : 90)) return {};
  const lim = quant(w.map(e => e.hr), .1) * 1.25, quiet = (i) => { let s = 0, h = 0, n = 0; for (let k = Math.max(0, i - 2); k <= Math.min(w.length - 1, i + 2); k++) { s += w[k].mot; h += w[k].hr; n++; } return { mot: s / n, hr: h / n }; };
  const a = w.map((e, i) => { const q = quiet(i); return (q.mot < .045 && q.hr < lim) || (e.slp && q.mot < .09); });
  const base = median(w.filter((_, i) => a[i]).map(e => e.mot)) || 0, mexe = Math.max(.05, base * 6); // despertar curto: o minuto teve movimento forte, ou o batimento saltou com algum movimento
  const local = i => median(w.slice(Math.max(0, i - 10), i + 11).map(e => e.hr)), solto = w.map((e, i) => a[i] && !(e.mot >= mexe * 1.6 || (e.mot >= mexe * .5 && e.hr >= local(i) + 10)));
  if (fix) { const f = w.map((e, i) => ({ t: e.t, on: solto[i], hr: e.hr })).filter(e => e.t >= fix[0] && e.t < fix[1]); return { s: f.length < 20 ? null : { start: fix[0], end: fix[1], asleep: f.filter(e => e.on).length, flags: f } }; }
  const P1 = prova(w, a, o), blocos = []; let cur = null;
  w.forEach((e, i) => { if (!a[i]) return; if (cur && e.t - cur.end <= 30 * 60) cur.end = e.t + 60; else blocos.push(cur = { start: e.t, end: e.t + 60, quieto: 0, L: [] }); cur.quieto++; if (P1.ok[i]) { const g = cur.L.at(-1); if (g && e.t - g.z <= 30 * 60) { g.z = e.t + 60; g.n++; } else cur.L.push({ a: e.t, z: e.t + 60, n: 1 }); } });
  // cada bloco é tempo parado; L são os pedaços dele com prova de sono. Um cochilo curto longe do resto, na ponta, não puxa o começo nem o fim da noite
  const curto = (g, v) => v - 60 > 30 * 60 && g.n < Math.min(60, v / 60); let best = null, q = null;
  for (const b of blocos) { const L = b.L; while (L.length > 1 && curto(L[0], L[1].a - L[0].z)) L.shift(); while (L.length > 1 && curto(L.at(-1), L.at(-1).a - L.at(-2).z)) L.pop(); b.asleep = L.reduce((s, g) => s + g.n, 0); if (b.asleep >= 90 && (!best || b.asleep > best.asleep)) best = b; if (b.quieto >= 90 && b.asleep < 90 && (!q || b.quieto > q.min)) q = { de: b.start, ate: b.end, min: b.quieto }; }
  if (best && P1.teto != null && median(w.filter((e, i) => P1.ok[i] && e.t >= best.start && e.t < best.end).map(e => e.hr)) > P1.teto) { q = { de: best.start, ate: best.end, min: best.quieto }; best = null; } if (!best) return { s: null, q };
  // pegou no sono no primeiro minuto com prova e acordou no último; antes disso, deitado e parado, conta até 30 minutos como tempo para dormir
  const n = best.start, mk = P1.mk, dentro = w.map((e, i) => i).filter(i => P1.ok[i] && (!mk || mk[i]) && w[i].t >= best.L[0].a && w[i].t < best.L.at(-1).z); best.start = w[dentro[0]].t; best.end = w[dentro.at(-1)].t + 60; best.lat = Math.min(30, Math.round((best.start - n) / 60)); delete best.L; delete best.quieto;
  best.flags = w.map((e, i) => ({ t: e.t, on: solto[i] && P1.ok[i], hr: e.hr })).filter(e => e.t >= best.start && e.t < best.end); best.asleep = best.flags.filter(e => e.on).length;
  let k = w.findIndex(e => e.t >= n), t = n; while (--k >= 0 && t - w[k].t <= 120 && best.lat < 30 && quiet(k).mot < .03 && w[k].hr < lim * 1.35) { t = w[k].t; best.lat++; } return { s: best, q }; // deitado e parado antes de dormir
}
const findSleep = (mins, fix, o) => procuraSono(mins, fix, o).s || null;
const dormindo = (mins, t) => mins.filter(e => e.t >= t - 900 && e.t < t && marcado(e)).length >= 8; // ainda dormia nos 15 minutos antes de t
// Quando a noite acabou. A nota só sai com ela inteira, e precisa ser a mesma não importa a hora em que ele abre o app: por isso a noite é fechada no primeiro momento em que os registros
// mostram 20 minutos acordado (a partir das 4h, `cedo`) e daí em diante só vale o que veio até ali. Só reabre se ele dormiu de novo na sequência, ou se dormiu depois, e mais do que antes.
// nula: o fechamento guardado não tem mais sono nenhum. quieto: ficou parado muito tempo, sem prova de sono.
function noite(mins, cedo, antes, o) { // antes: o fechamento já guardado, em segundos
  if (!mins.length) return { ab: 1, ate: 0 }; const ate = mins[mins.length - 1].t + 60, ve = T => findSleep(mins.filter(e => e.t < T), null, o), tudo = procuraSono(mins, null, o), Z = tudo.s, mais = s => { if (!Z) return false; if (Z.start >= s.end) return Z.asleep >= 180 && Z.asleep > s.asleep * 1.25; if (Z.start > s.start + 1800 || Z.end < s.end + 1800) return false; const x = Z.flags.filter(f => f.on && f.t >= s.end); return x.length >= 20 && median(x.map(f => f.hr)) <= median(s.flags.filter(f => f.on).map(f => f.hr)) + 6; }; let voltou = 0, nula = 0;
  if (antes) { const s = ve(antes); if (s && !mais(s)) return { f: antes, ate, s }; if (s) voltou = 1; else { nula = 1; antes = 0; } } if (!Z) return { ab: 1, ate, nula, quieto: tudo.q };
  let T = Math.max(cedo, Z.start + 5400, antes ? antes + 300 : 0); while (T <= ate) { const s = ve(T); if (!s) T += 1800; else if (T - s.end < 1200) T = Math.max(T + 300, s.end + 1200); else if (mais(s)) T += 1200; else return { f: T, ate, s, voltou, nula }; } return { ab: 1, ate, s: Z, voltou, nula };
}
// Fases estimadas: quem decide é o balanço do batimento em volta do próprio ritmo da noite, mais a hora da noite. Não foi validado com exame.
function stages(flags, recs) {
  const n = flags.length, half = new Map(), rr = new Map(); for (const r of recs) { const k = Math.floor(r.ts / 30), m = Math.floor(r.ts / 60); if (r.hr > 25) { const e = half.get(k) || [0, 0]; e[0] += r.hr; e[1]++; half.set(k, e); } if (r.rr.length) (rr.get(m) || rr.set(m, []).get(m)).push(...r.rr); }
  const hr = flags.map(f => f.hr), v = [], d = [], q = [];
  for (let i = 0; i < n; i++) { const m = Math.floor(flags[i].t / 60), h = [], b = []; for (let k = m - 2; k <= m + 2; k++) { for (const j of [2 * k, 2 * k + 1]) { const e = half.get(j); if (e) h.push(e[0] / e[1]); } const x = rr.get(k); if (x) b.push(...x); }
    v.push(Math.log(sd(h) + .2)); d.push(mean(hr.slice(Math.max(0, i - 2), i + 3)) - median(hr.slice(Math.max(0, i - 45), i + 46))); q.push(rmssd(b, 60)); }
  const on = flags.map((f, i) => f.on ? i : -1).filter(i => i >= 0), z = a => { const x = on.map(i => a[i]).filter(y => y != null), m = median(x), s = 1.48 * median(x.map(y => Math.abs(y - m))) || 1; return a.map(y => y == null ? 0 : clamp((y - m) / s, -2.5, 2.5)); };
  if (on.length < 60) return null; const V = z(v), D = z(d), Q = z(q.map(x => x == null ? null : Math.log(x))), t0 = flags[on[0]].t, span = flags[n - 1].t - t0 || 1, best = [], from = [];
  for (let i = 0; i < n; i++) { const f = clamp((flags[i].t - t0) / span, 0, 1), min = (flags[i].t - t0) / 60, e = flags[i].on ? [-9, .35, .9 * V[i] + .8 * D[i] + (min < 60 ? -4 : 1.3 * f - .9), -.9 * V[i] - .5 * D[i] + .3 * Q[i] + .2 - 2.4 * f + (min < 8 ? -3 : 0)] : [9, -9, -9, -9];
    best[i] = []; from[i] = []; for (let s = 0; s < 4; s++) { let b = -1e9, w = 0; for (let p = 0; p < 4; p++) { const c = (i ? best[i - 1][p] : 0) - (p === s ? 0 : p === 0 || s === 0 ? .5 : 5); if (c > b) { b = c; w = p; } } best[i][s] = b + e[s]; from[i][s] = w; } }
  const out = Array(n); let s = best[n - 1].indexOf(Math.max(...best[n - 1])); for (let i = n - 1; i >= 0; i--) { out[i] = s; s = from[i][s]; } return out; // 0 acordado, 1 leve, 2 REM, 3 profundo
}
function naps(mins, night) { // só conta se a própria pulseira também marcou sono
  const out = []; let c = null; const end = () => { if (c) { const m = Math.round((c.e - c.t) / 60); if (m >= 20 && m <= 200 && c.s / c.n >= .7) out.push({ t: c.t, min: m }); } c = null; };
  for (const e of mins) { if (night && e.t > night[0] - 3600 && e.t < night[1] + 3600) { end(); continue; } if (e.hr && e.mot < .05 && e.slp) { if (c && e.t - c.e > 300) end(); if (!c) c = { t: e.t, n: 0, s: 0 }; c.e = e.t + 60; c.n++; c.s++; } else if (c) { c.n++; if (e.t - c.e > 300) end(); } } end(); return out;
}
function drop(data) { // maior queda do batimento em 1 minuto depois de um pico; data: [segundo, bpm]
  if (data.length < 90) return null; const m = new Map(data.map(x => [x[0], x[1]])), top = Math.max(...data.map(x => x[1])); let b = null; const g = t => m.get(t) ?? m.get(t - 1) ?? m.get(t + 1);
  for (const [t, h] of data) { if (h < top - 8) continue; const x = g(t + 60); if (x != null && (b == null || h - x > b)) b = h - x; } return b != null && b > 0 ? Math.round(b) : null;
}
const daysAgo = (date, n) => { const [y, m, d] = date.split('-').map(Number), x = new Date(y, m - 1, d - n); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
function training(days, date, tag) { // carga dos últimos 7 dias contra a média de 28, e alvo de hoje
  const pick = (a, z) => days.filter(d => d.date >= daysAgo(date, a) && d.date <= daysAgo(date, z) && d.load != null).map(d => d.load), w = pick(7, 1), l = pick(28, 1); if (w.length < 4 || l.length < 10) return { n: l.length };
  const a = mean(w), c = Math.max(8, mean(l)), x = a / c, f = { forcar: [1.05, 1.4], manter: [.75, 1.05], leve: [.25, .55] }[tag], soft = x > 1.4 ? .8 : 1; // já subiu demais: alvo menor
  return { n: l.length, week: Math.round(a), month: Math.round(c), ratio: x, tag: x < .75 ? 'abaixo' : x <= 1.25 ? 'medida' : x <= 1.5 ? 'subindo' : 'acima', goal: f ? f.map(k => Math.round(clamp(c * k * soft, 5, 95))) : null };
}
function signals(r) { // quantos sinais da noite saíram do seu normal para o lado ruim
  const bad = { hrv: z => z <= -1.5, rhr: z => z >= 1.5, resp: z => z >= 1.5, temp: z => z >= 1.5 }, k = Object.keys(bad).filter(x => r.z[x] != null); return { n: k.length, out: k.filter(x => bad[x](r.z[x])) };
}
/* Sinais que saem juntos. Um sinal sozinho muda por acaso; HRV baixa, repouso alto e pele mais quente na mesma noite quase nunca.
   Só fala com duas semanas de noites da própria pulseira nos últimos 45 dias (as noites trazidas da WHOOP usam outra conta) e com a noite inteira: noite cortada sobe o repouso e baixa a HRV sozinha.
   tres: os três da ideia dele. seq: quantas noites seguidas, contando esta. n: noites que já servem de base. */
const JUNTAS = 14, TRES = ['hrv', 'rhr', 'temp'], baseDe = (days, date, k) => days.filter(d => d.date < date && d.date >= daysAgo(date, 45) && d.src !== 'whoop' && d[k] != null).length, noitesBase = (days, date) => Math.min(...TRES.map(k => baseDe(days, date, k)));
function juntos(day, days, cfg, seguidas = 1) {
  const n = noitesBase(days, day.date), o = { n, falta: Math.max(0, JUNTAS - n), out: [], tres: false, seq: 0 }; if (day.asleep == null || day.asleep < 180 || day.parc || day.mao || day.ab) return o;
  o.out = signals(readiness(day, days, cfg)).out.filter(k => baseDe(days, day.date, k) >= JUNTAS); o.tres = TRES.every(k => o.out.includes(k)); if (!o.tres) return o; o.seq = 1; if (!seguidas) return o;
  for (let i = 1; i < 14; i++) { const v = days.find(d => d.date === daysAgo(day.date, i)); if (!v || !juntos(v, days, cfg, 0).tres) break; o.seq++; } return o;
}
const NSINAL = { hrv: 'HRV baixa', rhr: 'batimento de repouso alto', resp: 'respiração acelerada', temp: 'pele mais quente' };
const falaSinais = out => { const L = out.map(k => NSINAL[k]); return { t: ['', '', 'Dois', 'Três', 'Quatro'][L.length] + ' sinais fora do seu normal', s: (L.slice(0, -1).join(', ') + ' e ' + L.at(-1)).replace(/^./, c => c.toUpperCase()) }; };
function tension(day, days) { // 0 a 3 por hora: batimento parado contra o seu batimento parado de costume
  if (!day.quiet || !day.quiet.length) return null; const past = days.filter(d => d.date < day.date && d.date >= daysAgo(day.date, 28) && d.quiet && d.quiet.length).map(d => median(d.quiet.map(x => x[1]))), own = past.length >= 5, ref = own ? median(past) : (day.rhr || 55) + 14;
  return { own, ref: Math.round(ref), h: day.quiet.map(([t, h, n]) => [t, Math.round(clamp((h - ref + 7) / 10, 0, 3) * 10) / 10, n]) };
}
function effects(days, diary, tags) { // o hábito de um dia contra a noite seguinte
  const by = new Map(days.map(d => [d.date, d])), out = []; for (const tag of tags) for (const k of ['hrv', 'rhr', 'asleep']) { const g = [[], []]; for (const d in diary) { const x = by.get(daysAgo(d, -1)); if (x && x[k] != null) g[diary[d][tag] ? 1 : 0].push(x[k]); }
    if (g[0].length < 5 || g[1].length < 5) continue; const a = mean(g[1]), b = mean(g[0]), se = Math.sqrt(sd(g[1]) ** 2 / g[1].length + sd(g[0]) ** 2 / g[0].length) || 1e-6; out.push({ tag, k, with: a, without: b, n: [g[1].length, g[0].length], t: (a - b) / se, sure: Math.abs((a - b) / se) >= 2.9 }); }
  return out.sort((x, y) => Math.abs(y.t) - Math.abs(x.t));
}
function acordar(days, resp) { // como ele disse que acordou contra a noite. Resposta mudada depois de ver a nota (dv) não entra
  const g = { mal: [], normal: [], bem: [] }; for (const d of days) { const r = resp[d.date]; if (r && !r.dv && d.asleep != null) g[r.v <= 2 ? 'mal' : r.v >= 4 ? 'bem' : 'normal'].push(d); }
  const val = (l, k) => l.filter(d => d[k] != null).map(d => d[k]), res = l => ({ n: l.length, nota: val(l, 'nota').length ? mean(val(l, 'nota')) : null, asleep: l.length ? mean(val(l, 'asleep')) : null }), rows = [];
  for (const k of ['nota', 'asleep', 'hrv', 'rhr']) { const a = val(g.bem, k), b = val(g.mal, k); if (a.length < 5 || b.length < 5) continue; const x = mean(a), y = mean(b), se = Math.sqrt(sd(a) ** 2 / a.length + sd(b) ** 2 / b.length) || 1e-6; rows.push({ k, com: x, sem: y, t: (x - y) / se, sure: Math.abs((x - y) / se) >= 2.9 }); }
  return { n: g.mal.length + g.normal.length + g.bem.length, mal: res(g.mal), normal: res(g.normal), bem: res(g.bem), rows: rows.sort((x, y) => Math.abs(y.t) - Math.abs(x.t)) };
}
/* ---------- duas semanas, uma contra a outra ----------
   Média sobe e desce sozinha de uma semana para outra. Só chamo de mudança clara (claro) a que passa de CLARO vezes o que as suas noites já variam, pelas últimas 6 semanas: em noites inventadas sem nada de
   diferente, isso erra poucas semanas por ano. PISO é o tanto que faz diferença na prática; abaixo dele, "quase igual". */
const CLARO = 2.7, PISO = { asleep: 15, nota: 4, hrv: 2, rhr: 1.5, load: 6, hor: 15 };
function difere(a, b, varia) { if (!a.length || !b.length) return { d: null }; const d = mean(a) - mean(b), s = varia.length >= 10 ? sd(varia) : 0; return { d, claro: s > 0 && Math.abs(d) / (s * Math.sqrt(1 / a.length + 1 / b.length)) >= CLARO }; }
function week(days, date) { const v = (a, z, k) => days.filter(d => d.date >= daysAgo(date, a) && d.date <= daysAgo(date, z) && d[k] != null).map(d => d[k]), m = l => l.length >= 3 ? mean(l) : null; return ['hrv', 'rhr', 'asleep', 'load'].map(k => { const a = v(6, 0, k), b = v(13, 7, k), x = m(a), y = m(b), d = x != null && y != null ? x - y : null; return { k, now: x, before: y, igual: d != null && Math.abs(d) < PISO[k], claro: d != null && k !== 'load' && Math.abs(d) >= PISO[k] && !!difere(a, b, v(41, 0, k)).claro }; }); }
const segunda = date => { const [y, m, d] = date.split('-').map(Number); return daysAgo(date, (new Date(y, m - 1, d).getDay() + 6) % 7); };
const volta24 = a => { const c = Math.atan2(mean(a.map(x => Math.sin(x / 720 * Math.PI))), mean(a.map(x => Math.cos(x / 720 * Math.PI)))) * 720 / Math.PI, mid = (c + 1440) % 1440, dif = a.map(x => ((x - c + 2160) % 1440 + 1440) % 1440 - 720); return { mid, dif, sd: Math.sqrt(mean(dif.map(d => d * d))) }; }; // média e variação de horários, sem se perder na meia-noite
/* Resumo da semana, de segunda a domingo, contra a anterior, e uma lição só.
   Entram noites inteiras: cortada (parc) ou com a nota pedida antes da hora (mao) fica fora, e as trazidas da WHOOP não se misturam com as da pulseira, porque usam outra conta.
   x.hoje e x.h: o dia e a hora de agora. A carga de hoje só entra a partir das 18h. x.fora: dias em que um treino foi gravado só pelo Apple Watch, que a carga da pulseira não vê. */
const MINSEM = 4, KSEM = ['asleep', 'nota', 'hrv', 'rhr', 'hor', 'load'];
function semanas(days, cfg, seg, x) {
  const by = new Map(days.map(d => [d.date, d])), S = i => [...Array(7)].map((_, j) => by.get(daysAgo(seg, 7 * i - j)) || null), noite = d => d && d.asleep != null && !d.parc && !d.mao && !d.ab && d.date <= x.hoje, A = S(0), propria = A.some(d => noite(d) && d.src !== 'whoop'), vale = d => noite(d) && (d.src !== 'whoop') === propria;
  const carga = d => d && d.load != null && d.date <= x.hoje && (d.date < x.hoje || x.h >= 18) && !(d.cover != null && d.cover < 60) && !(x.fora && x.fora.has(d.date));
  const val = (d, k) => k === 'load' ? carga(d) ? d.load : null : !vale(d) ? null : k === 'nota' ? d.nota ?? (sleepScore(d, days, cfg) || {}).score ?? null : k === 'hor' ? d.start ? horaN(d, 'start') : null : d[k] ?? null;
  return { A, B: S(1), val, vale, by };
}
function resumo(days, diary, cfg, seg, x) { // x.leve: sem a nota do sono, que custa caro e a escolha da lição não usa
  { const a = daysAgo(seg, 70), z = daysAgo(seg, -6); days = days.filter(d => d.date >= a && d.date <= z); }
  const { A, B, val, vale } = semanas(days, cfg, seg, x), fim = daysAgo(seg, -6), n = A.filter(vale).length, m = B.filter(vale).length, r = { seg, fim, aberta: x.hoje < fim || (x.hoje === fim && x.h < 18), n, m, falta: Math.max(0, MINSEM - n), L: {}, dia: {}, era: {} }, ult = days.filter(d => d.date <= fim && d.date > daysAgo(fim, 42));
  for (const k of KSEM) { if (x.leve && k === 'nota') continue; const a = r.dia[k] = A.map(d => val(d, k)), b = r.era[k] = B.map(d => val(d, k)), p = a.filter(v => v != null), q = b.filter(v => v != null), ok = p.length >= MINSEM, ok2 = q.length >= MINSEM, media = l => k === 'hor' ? volta24(l).sd : mean(l), now = ok ? media(p) : null, before = ok2 ? media(q) : null, d = now != null && before != null ? now - before : null;
    r.L[k] = { k, now, before, d, n: [p.length, q.length], igual: d != null && Math.abs(d) < PISO[k], claro: d != null && k !== 'load' && k !== 'hor' && Math.abs(d) >= PISO[k] && !!difere(p, q, ult.map(o => val(o, k)).filter(v => v != null)).claro }; }
  const viaja = (d, i) => (diary[daysAgo(seg, 1 - i)] || {}).viagem, dorm = A.filter(d => vale(d) && d.start); r.fuso = dorm.some(d => Math.abs(curto(fusoN(d) - fusoN(dorm[0]))) >= 60); r.viagem = r.fuso || A.some(viaja); if (dorm.length >= MINSEM) { const t = dorm.map(d => horaN(d, 'start')), v = volta24(t), i = v.dif.indexOf(Math.min(...v.dif)), j = v.dif.indexOf(Math.max(...v.dif)); r.deitou = [dorm[i].start, dorm[j].start, Math.round(v.dif[j] - v.dif[i])]; }
  r.melhor = x.leve ? null : A.filter(vale).map(d => [d, val(d, 'nota')]).filter(o => o[1] != null).sort((a, b) => b[1] - a[1])[0] || null; return r;
}
// O que esta semana permite dizer, do mais importante para o menos. Nada aqui diz o motivo: a pulseira não sabe.
function licoes(r, cfg) {
  if (r.falta) return []; const L = r.L, need = cfg.need || 480, C = [], pior = [L.hrv.claro && L.hrv.d < 0 && 'hrv', L.rhr.claro && L.rhr.d > 0 && 'rhr'].filter(Boolean), melhor = [L.hrv.claro && L.hrv.d > 0 && 'hrv', L.rhr.claro && L.rhr.d < 0 && 'rhr'].filter(Boolean);
  if (pior.length && !melhor.length) C.push({ k: 'pior', q: pior, ver: pior[0] }); if (L.load.d >= 10 && L.load.now >= L.load.before * 1.5) C.push({ k: 'carga', ver: 'load' }); if (L.asleep.now != null && need - L.asleep.now >= 20) C.push({ k: 'sono', falta: Math.round(need - L.asleep.now), ver: 'asleep' });
  if (!r.viagem && r.deitou && r.deitou[2] >= 120 && L.hor.now >= 45) C.push({ k: 'horario', ver: 'hor' }); if (L.asleep.d >= 30) C.push({ k: 'dormiu', ver: 'asleep' }); if (melhor.length && !pior.length) C.push({ k: 'melhor', q: melhor, ver: melhor[0] }); return C.length ? C : [{ k: 'igual', ver: 'nota' }];
}
// Uma lição só. Se a de cima já foi a da semana anterior e há outra, vai a outra: dormir pouco toda semana não pode esconder o resto.
function licao(days, diary, cfg, r, x, volta = 8) {
  const C = licoes(r, cfg); if (!C.length) return null; if (!volta || C[0].k === 'pior') return C[0]; const s = daysAgo(r.seg, 7), a = days.some(d => d.date < r.seg && d.date >= s) ? licao(days, diary, cfg, resumo(days, diary, cfg, s, { ...x, leve: 1 }), x, volta - 1) : null; if (!a) return C[0]; const o = C.find(c => c.k !== a.k); return o || { ...C[0], denovo: 1 };
}
const DSEM = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'], tempo = m => { m = Math.round(m); return m < 60 ? m + ' min' : Math.floor(m / 60) + 'h' + String(m % 60).padStart(2, '0'); }, relo = t => { const m = minDia(t); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
function falaLicao(l, r, cfg) { // t: a lição numa frase. s: os números dela e o que fazer
  const L = r.L, i = Math.round, c = k => ({ hrv: ['HRV', 'ms', 'caiu', 'subiu'], rhr: ['repouso', 'bpm', 'caiu', 'subiu'] })[k], u = k => `${i(Math.abs(L[k].d))} ${c(k)[1]}`, anda = k => c(k)[L[k].d < 0 ? 2 : 3], conta = q => q.map(k => k === 'hrv' ? `HRV média de ${i(L.hrv.now)} ms, contra ${i(L.hrv.before)}` : `${q.length > 1 ? 'r' : 'R'}epouso de ${i(L.rhr.now)} bpm, contra ${i(L.rhr.before)}`).join(', e ');
  const dois = q => q.length > 1 ? `Sua HRV ${anda('hrv')} e o repouso ${anda('rhr')}` : q[0] === 'hrv' ? `Sua HRV ${anda('hrv')} ${u('hrv')}` : `Seu repouso ${anda('rhr')} ${u('rhr')}`, dn = l.denovo ? ', de novo' : '';
  if (l.k === 'pior') return { t: dois(l.q), s: `${conta(l.q)}: mais do que as suas noites costumam variar. Eu vejo que mudou, não o motivo. Comece a próxima semana com treino leve e veja se volta.` };
  if (l.k === 'melhor') return { t: dois(l.q), s: `${conta(l.q)}: mais do que as suas noites costumam variar. Vale manter a rotina desta semana.` };
  if (l.k === 'carga') return { t: `Sua carga subiu ${i((L.load.now / L.load.before - 1) * 100)}%`, s: `Foram ${i(L.load.now)} por dia, contra ${i(L.load.before)} na anterior. Ponha um dia leve antes do próximo treino forte.` };
  if (l.k === 'sono') { const d = L.asleep.d; return { t: `Faltaram ${tempo(l.falta)} de sono por noite${dn}`, s: `Você dormiu ${tempo(L.asleep.now)} em média, para ${tempo(cfg.need || 480)} de necessidade${d != null && !L.asleep.igual ? `, ${tempo(Math.abs(d))} a ${d < 0 ? 'menos' : 'mais'} que na anterior` : ''}. Na próxima semana, ${l.falta > 52 ? 'comece por deitar' : 'deite'} ${clamp(i(l.falta / 15) * 15, 15, 45)} min mais cedo.` }; }
  if (l.k === 'horario') return { t: `Seu horário de dormir variou ${tempo(r.deitou[2])}${dn}`, s: `Você pegou no sono entre ${relo(r.deitou[0])} e ${relo(r.deitou[1])}. Escolha uma hora de acordar e repita, também no fim de semana.` };
  if (l.k === 'dormiu') return { t: `Você dormiu ${tempo(L.asleep.d)} a mais por noite`, s: `Foram ${tempo(L.asleep.now)} em média, contra ${tempo(L.asleep.before)} na anterior. Mantenha esta hora de deitar.` };
  const b = r.melhor && r.melhor[0], [y, m, d] = b ? b.date.split('-').map(Number) : [], w = b ? new Date(y, m - 1, d).getDay() : 0, noite = b ? `Sua melhor noite foi a de ${DSEM[(w + 6) % 7]} para ${DSEM[w]}, com nota ${r.melhor[1]}${b.start ? `, das ${relo(b.start)} às ${relo(b.end)}` : ''}.` : '';
  return r.m >= MINSEM ? { t: 'Semana parecida com a anterior', s: `Nada mudou o bastante para virar lição. ${noite}`.trim() } : { t: 'Semana registrada', s: `Na próxima eu já comparo. ${noite}`.trim() };
}
function efforts(w, rhr, max) { // esforço: 10 min ou mais acima de 40% da reserva
  const out = []; let c = null; const end = () => { if (c && c.n >= 10) out.push({ t: c.t, min: Math.round((c.e - c.t) / 60), avg: Math.round(mean(c.h)), max: Math.round(Math.max(...c.h)), load: load(c.m, rhr, max) }); c = null; };
  for (const e of w) { if ((e.hr - rhr) / (max - rhr) >= .4) { if (c && e.t - c.e > 240) end(); if (!c) c = { t: e.t, n: 0, h: [], m: [] }; c.e = e.t + 60; c.n++; c.h.push(e.hr); c.m.push(e); } else if (c && e.t - c.e > 240) end(); } end(); return out;
}
function autonomy(log) { // dias restantes pela queda desde a última carga; precisa de 12 h de leitura
  const a = [...log].sort((x, y) => x[0] - y[0]); let i = a.length - 1; while (i > 0 && a[i - 1][1] >= a[i][1]) i--; const f = a[i], l = a[a.length - 1]; if (!f || l[0] - f[0] < 43200 || f[1] - l[1] < 2) return null; return l[1] / ((f[1] - l[1]) / ((l[0] - f[0]) / 86400)); }
function coach(days, cfg, today) { // sono da semana, regularidade e hora de deitar
  const from = new Date(today + 'T12:00'); from.setDate(from.getDate() - 6); const lim = from.getFullYear() + '-' + String(from.getMonth() + 1).padStart(2, '0') + '-' + String(from.getDate()).padStart(2, '0');
  const w = days.filter(d => d.date >= lim && d.date <= today && d.asleep != null), need = cfg.need || 480; if (w.length < 3) return null;
  const debt = Math.max(0, w.reduce((s, d) => s + need - d.asleep, 0)), t = w.filter(d => d.start);
  const wake = cfg.wake ?? (t.length >= 3 ? volta24(t.map(d => horaN(d, 'end'))).mid : null), nx = sleepNeed(daysAgo(today, -1), days, cfg), extra = nx.total - need, awake = t.length ? mean(t.map(d => d.awake)) : 15;
  return { nx, n: w.length, debt: Math.round(debt), want: Math.round(need + extra), wake, bed: wake == null ? null : Math.round((wake - need - extra - awake + 2880) % 1440), sd: t.length >= 3 ? Math.round(Math.min(volta24(t.map(meioN)).sd, volta24(t.map(d => (d.start + d.end) / 120 % 1440)).sd)) : null };
}
function load(mins, rhr, max) { let T = 0; for (const e of mins) { if (!e.hr) continue; const x = clamp((e.hr - rhr) / (max - rhr), 0, 1); if (x >= .3) T += x * .64 * Math.exp(1.92 * x); } return Math.round(100 * (1 - Math.exp(-T / 140))); }
function stepCount(recs) { let s = 0, p = null; for (const r of recs) { if (p != null) { const d = (r.steps - p) & 0xFFFF; if (d > 0 && d < 500) s += d; } p = r.steps; } return s; }
// night: registros de 18h da véspera às 15h; day: registros de 0h a 24h.
// so: o que se sabe do sono dele, { sabe, rhr }, para findSleep.
function summarize(date, night, day, cfg, fix, so) {
  const sl = findSleep(minutes(night), fix, so), o = { date, src: 'pulseira' }; 
  if (sl) {
    const inS = night.filter(r => r.ts >= sl.start && r.ts < sl.end), hv = [], br = []; 
    for (let t = sl.start; t < sl.end; t += 300) { const rr = []; for (const r of inS) if (r.ts >= t && r.ts < t + 300) rr.push(...r.rr); const h = rmssd(rr, 100); if (h) hv.push(h); if (((t - sl.start) / 300) % 3 === 0) { const b = breaths(rr); if (b) br.push(b); } }
    const hr = sl.flags.map(f => f.hr), roll = hr.map((_, i) => mean(hr.slice(i, i + 10))).slice(0, Math.max(1, hr.length - 9));
    Object.assign(o, { start: sl.start, end: sl.end, lat: sl.lat || 0, bed: Math.round((sl.end - sl.start) / 60), asleep: sl.asleep, awake: Math.round((sl.end - sl.start) / 60) - sl.asleep,
      rhr: Math.round(Math.min(...roll)), hrv: hv.length >= 6 ? Math.round(median(hv)) : null, resp: br.length >= 4 ? Math.round(median(br) * 10) / 10 : null,
      temp: (x => x == null ? null : Math.round(x * 100) / 100)(median(inS.map(r => r.temp).filter(x => x != null))), curve: sl.flags.map(f => [f.t, Math.round(f.hr), f.on ? 1 : 0]) });
    if (fix) o.fix = 1; const st = stages(sl.flags, inS); if (st) { st.forEach((x, i) => o.curve[i].push(x)); o.st = [0, 1, 2, 3].map(x => st.filter(y => y === x).length); }
  }
  if (day.length) { const m = minutes(day); o.load = load(m, o.rhr || cfg.rhr || 55, cfg.max || 190); o.steps = stepCount(day); o.peak = Math.round(Math.max(0, ...m.map(e => e.hr || 0))); o.cover = Math.round(m.length / 14.4);
    const base = o.rhr || cfg.rhr || 55, max = cfg.max || 190, w = m.filter(e => e.hr), five = new Map(); for (const e of w) { const k = Math.floor(e.t / 300) * 300; (five.get(k) || five.set(k, []).get(k)).push(e.hr); }
    o.dayc = [...five].map(([t, a]) => [t, Math.round(mean(a))]); o.acts = efforts(w, base, max);
    for (const a of o.acts) { const q = drop(day.filter(r => r.ts >= a.t && r.ts < a.t + a.min * 60 + 240 && r.hr > 25).map(r => [r.ts, r.hr])); if (q) a.drop = q; } o.naps = naps(m, o.start ? [o.start, o.end] : null);
    const busy = e => o.acts.some(a => e.t >= a.t - 300 && e.t < a.t + a.min * 60 + 1200) || (o.start && e.t >= o.start && e.t < o.end); o.tense = w.filter(e => !busy(e) && e.mot < .05 && e.hr >= base + 25).length;
    const nap = e => o.naps.some(a => e.t >= a.t - 300 && e.t < a.t + a.min * 60 + 300), hrs = new Map(); for (const e of w) if (!busy(e) && !nap(e) && e.mot < .05) { const k = Math.floor(e.t / 3600) * 3600; (hrs.get(k) || hrs.set(k, []).get(k)).push(e.hr); } o.quiet = [...hrs].filter(x => x[1].length >= 10).map(([t, a]) => [t, Math.round(mean(a) * 10) / 10, a.length]); }
  return o;
}
// Necessidade de sono da noite que termina em `date`: base, mais carga da véspera, mais dívida recente, menos cochilo
function sleepNeed(date, days, cfg) {
  const base = cfg.need || 480, by = new Map(days.map(d => [d.date, d])), v = by.get(daysAgo(date, 1)), load = v && v.load != null ? Math.round(45 * clamp((v.load - 30) / 60, 0, 1)) : 0; let debt = 0;
  for (let k = 1, w = .5; k <= 5; k++, w /= 2) { const d = by.get(daysAgo(date, k)); if (d && d.asleep != null) debt += w * clamp(base - d.asleep, -60, 240); }
  debt = Math.round(clamp(debt, 0, 75)); const nap = Math.min(90, v && v.naps ? v.naps.reduce((a, x) => a + x.min, 0) : 0); return { base, load, debt, nap, total: Math.max(300, base + load + debt - nap) };
}
// Nota do sono, 0 a 100: horas 45, consistência 15, eficiência 15 e estresse 15, como a WHOOP, mais inquietação 10, como a Oura. Nenhuma das duas publica os pesos; estes são nossos.
function sleepScore(day, days, cfg) {
  if (!day || day.asleep == null) return null; const need = sleepNeed(day.date, days, cfg), h = day.asleep / need.total, parts = [{ k: 'horas', w: 45, v: clamp(h, 0, 1) ** 1.35, x: h }];
  const past = days.filter(d => d.date < day.date && d.date >= daysAgo(day.date, 4) && d.start), cama = day.bed ? day.bed + (day.lat || 0) : day.awake != null ? day.asleep + day.awake : null; let falta = 0;
  if (day.start) { if (past.length >= 2) { const dif = (f, m) => Math.abs(curto(m(day, f) - volta24(past.map(d => m(d, f))).mid)), fora = m => (dif('start', m) + dif('end', m)) / 2, la = fora(horaN), ca = fora((d, f) => volta(Math.floor(d[f] / 60), 1440)), /* trocou de fuso: vale o horário daqui (la) ou o de onde ele veio (ca), o que estiver mais perto. Nenhum dos dois é desleixo */
    off = Math.min(la, ca), v = clamp(1 - (off - 5) / 125, 0, 1); parts.push({ k: 'consistencia', w: 15, v, x: v, off: Math.round(off), ...(Math.abs(la - ca) >= 30 ? { fuso: ca < la ? 'casa' : 'aqui' } : {}) }); } else falta = 2 - past.length; }
  if (cama) { const e = day.asleep / cama; parts.push({ k: 'eficiencia', w: 15, v: clamp((e - .65) / .33, 0, 1), x: e, cama }); }
  const on = (day.curve || []).filter(c => c[2]); if (on.length > 60 && day.rhr) { const ref = median(days.filter(d => d.date < day.date && d.date >= daysAgo(day.date, 14) && d.rhr).map(d => d.rhr).concat(day.rhr)), p = on.filter(c => c[1] >= ref + 12).length / on.length; parts.push({ k: 'estresse', w: 15, v: clamp(1 - (p - .01) / .35, 0, 1), x: p }); }
  if (on.length > 60) { let n = 0; day.curve.forEach((c, i, a) => { if (!c[2] && i && a[i - 1][2] && a.slice(i + 1).some(q => q[2])) n++; }); parts.push({ k: 'inquietacao', w: 10, v: clamp(1 - (n / (on.length / 60) - .4) / 3, 0, 1), x: n }); }
  const W = parts.reduce((a, p) => a + p.w, 0), score = Math.round(clamp(Math.min(parts.reduce((a, p) => a + p.w * p.v, 0) / W * 100, h * 100 + 3), 1, 100)), pior = parts.map(p => [p.k, p.w * (1 - p.v)]).sort((a, b) => b[1] - a[1])[0];
  return { score, parts, need, falta, pior: pior[1] > 2.5 ? pior[0] : null, tag: score >= 85 ? 'otimo' : score >= 70 ? 'bom' : 'fraco' };
}
/* ---------- agenda do sono ---------- */
const isoDe = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
// Depois da meia-noite e antes das 5h ainda é a noite do dia anterior: é nela que o diário entra.
const diaDaNoite = now => { const d = new Date(now * 1000); if (d.getHours() < 5) d.setDate(d.getDate() - 1); return isoDe(d); };
// Próximo despertar: o ajuste de uma noite só vale mais que a rotina da semana.
function nextWake(cfg, now) {
  const hj = isoDe(new Date(now * 1000));
  for (let i = 0; i < 9; i++) { const d = daysAgo(hj, -i), [y, m, q] = d.split('-').map(Number), dia = new Date(y, m - 1, q).getDay(), um = cfg.umavez && cfg.umavez.date === d ? cfg.umavez : null;
    const op = um ? um.h == null ? [] : [{ h: um.h, src: 'umavez' }] : (cfg.agenda || []).filter(a => a.on !== false && a.dias.includes(dia)).map(a => ({ h: a.h, src: 'agenda', id: a.id }));
    const l = op.map(o => ({ ...o, date: d, ts: naHora(d, o.h) })).filter(o => o.ts > now + 60).sort((a, b) => a.ts - b.ts); if (l.length) return l[0]; }
  return null;
}
const META = { completo: 1, bom: .85, minimo: .7 };
// Plano da próxima noite: a que horas deitar para acordar no horário marcado, com o sono que o corpo pede.
function plan(cfg, days, now) {
  let w = nextWake(cfg, now); const t = days.filter(d => d.start && d.end).sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 7);
  if (!w) { if (t.length < 3) return null; const h = Math.round(volta24(t.map(d => horaN(d, 'end'))).mid) % 1440, hj = isoDe(new Date(now * 1000)); w = { h, src: 'costume', date: hj, ts: naHora(hj, h) }; if (w.ts <= now + 60) { w.date = daysAgo(hj, -1); w.ts = naHora(w.date, h); } }
  const nx = sleepNeed(w.date, days, cfg), meta = META[cfg.meta] ? cfg.meta : 'completo', alvo = Math.round(nx.total * META[meta]), awake = Math.round(clamp(t.length ? mean(t.map(d => d.awake || 0)) : 18, 8, 45)), bed = w.ts - (alvo + awake) * 60;
  return { ...w, wake: w.ts, bed, need: nx.total, nx, meta, alvo, awake, passou: now > bed, cabe: Math.max(0, Math.round((w.ts - Math.max(now, bed)) / 60 - awake)) };
}

/* ---------- viagem: quanto o sono já mudou para o horário daqui ----------
   Casa é o fuso em que ele passou mais tempo nos últimos 60 dias. Só fala a partir de 2 horas de diferença, que é de onde o CDC conta o jet lag.
   A medida é o meio do sono, no relógio local, contra o costume de casa: sem ajuste nenhum ele fica deslocado pela diferença toda; ajustado, volta à hora de sempre. Usa a média das 2 últimas noites.
   Isso é o horário em que ele dorme, não o relógio do corpo, que a pulseira não mede. Na volta vale o mesmo, se ele passou 3 dias ou mais fora.
   modo: ida ou volta. dif: minutos à frente (+) ou atrás (-) de onde ele veio. foi e falta: minutos. curta: está fora há menos de 2 dias, e viagem assim não pede ajuste. pronto: já chegou ao horário daqui. novo: foi na última noite.
   ritmo: dias que a média das pessoas leva, pelo CDC: 1 hora por dia para o leste e 1h30 para o oeste. */
const FUSOMIN = 120, BASEV = 5;
function viagem(days, now) {
  const L = FUSOS, n = L.length; if (n < 2) return null; const de = now - 60 * 86400, em = L.map(f => noFuso(f, now)), fim = i => i + 1 < n ? L[i + 1][0] : now, longe = (a, b) => Math.abs(curto(a - b)) >= FUSOMIN, peso = new Map();
  for (let i = 0; i < n; i++) { const d = fim(i) - Math.max(de, i ? L[i][0] : de); if (d > 0) peso.set(em[i], (peso.get(em[i]) || 0) + d); } const casa = [...peso].sort((a, b) => b[1] - a[1])[0][0];
  let c = n - 1; while (c > 0 && !longe(em[c - 1], em[n - 1])) c--; const cheg = L[c][0]; let modo = 'ida', ref = casa, corte = cheg; if (!c) return null;
  if (!longe(em[n - 1], casa)) { let k = c - 1; while (k > 0 && longe(em[k - 1], em[n - 1])) k--; if (!k || cheg - L[k][0] < 3 * 86400) return null; modo = 'volta'; corte = L[k][0]; let f = c - 1; while (f > k && fim(f) - L[f][0] < 86400) f--; ref = em[f]; } // escala de menos de um dia não conta como lugar
  const qual = v => { for (let i = n - 1; i >= 0; i--) if (em[i] === v) return L[i]; }, lR = qual(ref), lC = qual(casa), boa = d => d.start && d.asleep >= 180 && !d.parc && !d.mao && !d.ab, ord = (a, b) => a.start - b.start, dif = t => curto(noFuso(L[n - 1], t) - noFuso(lR, t)), D = dif(now);
  const B = days.filter(d => boa(d) && d.start < corte && d.start > corte - 35 * 86400 && Math.abs(curto(fusoN(d) - noFuso(lC, d.start))) < 60).sort(ord).slice(-14), N = days.filter(d => boa(d) && d.start >= cheg).sort(ord), dias = (now - cheg) / 86400;
  const o = { modo, dif: D, nome: L[n - 1][1], de: lR[1], cheg, dias, n: N.length, curta: modo === 'ida' && dias < 2, ritmo: Math.max(1, Math.round(Math.abs(D) / (D > 0 ? 60 : 90))), noites: [] }; if (B.length < BASEV) return { ...o, sem: BASEV - B.length };
  const q = volta24(B.map(meioN)), lim = clamp(q.sd, 30, 60), resta = (p, d) => clamp(Math.abs(d) >= 480 ? Math.abs(p) : p * Math.sign(d), 0, Math.abs(d)); // perto de 12 horas de diferença o sono pode andar para qualquer um dos lados
  o.costume = Math.round(q.mid) % 1440; o.noites = N.map((d, i) => { const g = dif(d.start), p = curto(meioN(d) - q.mid), a = i ? curto(meioN(N[i - 1]) - q.mid) : p, m = i ? p + curto(a - p) / 2 : p; return { date: d.date, meio: meioN(d), dif: g, falta: resta(p, g), med: i ? resta(m, g) : null }; });
  const u = o.noites[o.noites.length - 1], ok = o.noites.findIndex(x => x.med != null && x.med <= lim); if (!u || u.med == null) return o; o.falta = ok >= 0 ? Math.min(u.med, Math.round(lim)) : u.med; o.falta = Math.round(o.falta); o.foi = Math.abs(u.dif) - o.falta; o.pronto = ok >= 0; o.novo = ok === o.noites.length - 1; return o;
}

/* ---------- até que horas tomar café ----------
   Horas entre o último café e a hora de deitar, da revisão de 24 estudos de Gardiner e outros (2023): 8,8 para um café comum, de uns 100 mg, e 13,2 para uns 200 mg de uma vez.
   É conta estatística e folgada: no teste direto do mesmo grupo (2025, 23 homens jovens), 100 mg 4 horas antes de deitar não mexeu no sono, e 400 mg mexeu até 12 horas antes. */
const CAFE = 8.8, CAFEF = 13.2, CAFEP = 4;
// dia: o da tarde em que ele toma o café; a noite é a que vem depois. O limite não pode andar durante o dia, senão um café que estava dentro passaria a estar fora: por isso treino e cochilo de hoje não entram.
// Sem despertador para aquela noite vale o costume, como no plano. Sem os dois, null.
function cafe(cfg, days, dia) {
  const L = days.filter(d => d.date <= dia).map(d => d.date === dia ? { ...d, load: null, naps: [] } : d), t = naHora(dia, 900), serve = p => p && p.bed > t - 10800 && p.bed < t + 75600 ? p : null, p = serve(plan(cfg, L, t)) || serve(plan({ ...cfg, agenda: [], umavez: null }, L, t)); if (!p) return null;
  const q = h => { const x = Math.floor((p.bed - h * 3600) / 60) * 60; return x - new Date(x * 1000).getMinutes() % 15 * 60; }; return { dia, bed: p.bed, src: p.src, ate: q(CAFE), forte: q(CAFEF), prova: q(CAFEP) };
}

/* ---------- a que horas o batimento chegou ao ponto mais baixo ----------
   São os mesmos 10 minutos seguidos que dão o batimento de repouso. t é o meio deles, dep são os minutos desde que pegou no sono. largo: ficou a 1 bpm disso em momentos espalhados por mais de metade da noite, e aí a hora exata diz pouco. */
function fundo(day) {
  const c = day && day.start && day.asleep != null && day.curve || []; if (c.length < 90) return null; const r = [], S = [0]; for (const x of c) S.push(S.at(-1) + x[1]); for (let i = 0; i + 10 <= c.length; i++) if (c[i + 9][0] - c[i][0] <= 900) r.push([(c[i][0] + c[i + 9][0]) / 2 + 30, (S[i + 10] - S[i]) / 10]); if (!r.length) return null;
  const m = r.reduce((a, x) => x[1] < a[1] ? x : a), n = r.filter(x => x[1] <= m[1] + 1); return { t: Math.round(m[0] / 60) * 60, hr: day.rhr ?? Math.round(m[1]), dep: Math.round((m[0] - day.start) / 60), largo: n.length >= 30 && n.at(-1)[0] - n[0][0] > (day.end - day.start) / 2 };
}
// Contra o costume dele, em tempo de sono: não existe hora certa. Só chama de diferente o que passa de 1 hora e da variação comum das noites dele.
function fundoDe(day, days) {
  const f = fundo(day); if (!f) return null; if (day.parc || day.mao) return { ...f, jeito: 'parte' }; const v = days.filter(d => d.date < day.date && d.date >= daysAgo(day.date, 30) && d.src !== 'whoop' && !d.parc && !d.mao).sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 21).map(fundo).filter(Boolean).map(x => x.dep); if (v.length < 7) return { ...f, n: v.length };
  const m = median(v), s = Math.max(60, 2 * 1.48 * median(v.map(x => Math.abs(x - m)))), d = f.dep - m; return { ...f, n: v.length, base: Math.round(m), d: Math.round(d), jeito: f.largo ? 'largo' : d >= s ? 'tarde' : d <= -s ? 'cedo' : 'igual' };
}

/* ---------- pergunta da noite: o que o dia deixou para a noite ---------- */
const semAlcool = (x, diary) => { const q = diary[daysAgo(x.date, 1)]; return !(q && q.alcool); };
function nightStudy(day, days, diary) { // uma noite contra as suas noites limpas
  if (!day || day.asleep == null) return null; const mark = diary[daysAgo(day.date, 1)] || null, past = days.filter(x => x.date !== day.date && x.date >= daysAgo(day.date, 90) && x.asleep != null), clean = past.filter(x => semAlcool(x, diary)), ref = clean.length >= 3 ? clean : past.length >= 3 ? past : null; if (!ref) return { mark, n: past.length, rows: [] };
  const piso = { hrv: 3, rhr: 1.5, asleep: 20, nota: 4, temp: .15 }, rows = []; for (const k of ['rhr', 'hrv', 'nota', 'asleep', 'temp']) { const v = ref.map(x => x[k]).filter(x => x != null); if (day[k] == null || v.length < 3) continue; const m = median(v), d = day[k] - m, s = Math.max(piso[k], 1.48 * median(v.map(x => Math.abs(x - m)))); rows.push({ k, v: day[k], ref: m, d, z: d / s }); }
  return { mark, n: ref.length, limpo: clean.length >= 3, rows };
}
function doses(days, diary, k) { // quanto cada dose mexe na sua noite; precisa de 5 noites com e 5 sem
  const p = days.map(x => { const q = diary[daysAgo(x.date, 1)]; return q && x[k] != null ? [Math.min(6, +q.alcool || 0), x[k]] : null; }).filter(Boolean), com = p.filter(x => x[0] > 0).length; if (com < 5 || p.length - com < 5) return { com, sem: p.length - com };
  const mx = mean(p.map(x => x[0])), my = mean(p.map(x => x[1])), sx = p.reduce((s, x) => s + (x[0] - mx) ** 2, 0), b = p.reduce((s, x) => s + (x[0] - mx) * (x[1] - my), 0) / sx, e = Math.sqrt(p.reduce((s, x) => s + (x[1] - my - b * (x[0] - mx)) ** 2, 0) / Math.max(1, p.length - 2) / sx) || 1e-6; return { com, sem: p.length - com, por: b, sure: Math.abs(b / e) >= 2.9 };
}
const grupos = (g, extra) => { if (g[0].length < 5 || g[1].length < 5) return null; const a = mean(g[1]), b = mean(g[0]), se = Math.sqrt(sd(g[1]) ** 2 / g[1].length + sd(g[0]) ** 2 / g[0].length) || 1e-6; return { ...extra, with: a, without: b, n: [g[1].length, g[0].length], t: (a - b) / se, sure: Math.abs((a - b) / se) >= 2.9 }; };
function autoHabits(days) { // hábitos que a própria pulseira viu, sem precisar marcar nada
  const by = new Map(days.map(d => [d.date, d])), carga = days.map(d => d.load).filter(x => x != null), alto = carga.length >= 12 ? Math.max(45, quant(carga, .7)) : null, ini = days.filter(d => d.start).map(d => (d.start - naHora(d.date, 0)) / 60), meio = ini.length >= 10 ? median(ini) : null, out = [];
  const T = { autoCarga: d => { const v = by.get(daysAgo(d.date, 1)); return alto == null || !v || v.load == null ? null : v.load >= alto; }, autoTreino: d => { const v = by.get(daysAgo(d.date, 1)); if (!v || !d.start || !v.acts || !v.acts.length) return null; const u = Math.max(...v.acts.map(a => a.t + a.min * 60)); return d.start - u < 3 * 3600 && d.start > u; }, autoTarde: d => meio == null || !d.start ? null : (d.start - naHora(d.date, 0)) / 60 > meio + 60 };
  for (const tag in T) for (const k of ['hrv', 'rhr', 'asleep', 'nota']) { if (tag === 'autoTarde' && k === 'asleep') continue; const g = [[], []]; for (const d of days) { const r = T[tag](d); if (r != null && d[k] != null) g[r ? 1 : 0].push(d[k]); } const x = grupos(g, { tag, k, lim: tag === 'autoCarga' ? Math.round(alto) : null }); if (x) out.push(x); }
  return out.sort((x, y) => Math.abs(y.t) - Math.abs(x.t));
}

/* ---------- temperatura da pele ---------- */
function tempMin(recs) { const m = new Map(); for (const r of recs) { if (r.temp == null) continue; const k = Math.floor(r.ts / 60), e = m.get(k) || [0, 0]; e[0] += r.temp; e[1]++; m.set(k, e); } return [...m].sort((a, b) => a[0] - b[0]).map(([k, e]) => [k * 60, Math.round(e[0] / e[1] * 100) / 100]); }

/* ---------- modo corrida: a sessão sai do que a pulseira guardou ---------- */
// Versões da pulseira com relatos de histórico bloqueado para outros apps. São relatos de usuários: a WHOOP não confirmou.
const fwRuim = fw => /^50\.4[34](\D|$)/.test(String(fw || ''));
// Só entra segundo que a pulseira mediu de verdade. O que faltar vira furo: [de, até, 1 se ela registrou o horário mas não leu o batimento].
function montar(recs, t0, t1) {
  const data = [], furos = []; let a = t0, mudos = 0; const fecha = z => { if (z - a >= 10) furos.push([a, z, mudos >= (z - a) / 2 ? 1 : 0]); };
  for (const r of recs) { if (r.ts < t0 || r.ts >= t1 || r.ts < a) continue; if (r.hr > 25 && r.hr <= 230) { fecha(r.ts); data.push([r.ts, r.hr, ...(r.rr || [])]); a = r.ts + 1; mudos = 0; } else mudos++; } fecha(t1);
  return { data, furos, n: data.length, tot: t1 - t0 };
}

/* ---------- atividades: o treino que ele fez aparece sozinho ----------
   O que a pulseira guarda por segundo: batimento, movimento, contador de passos e uma classe (0 parado, 1 andando, 2 correndo). O sentido da classe vem de quem estudou a pulseira 5.0, não da WHOOP, então ela só ajuda: quem decide é a cadência.
   Só corrida a pé e caminhada ganham nome pelos dados. O resto é "Atividade" até ele dizer o que foi, e daí em diante as parecidas aprendem com ele. */
function passoMin(recs) {
  const m = new Map(); let p = null;
  for (const r of recs) { const k = Math.floor(r.ts / 60); let e = m.get(k); if (!e) m.set(k, e = { t: k * 60, h: [], m: [], st: 0, run: 0, walk: 0, s: 0, n: 0 }); e.n++; if (r.hr >= 25 && r.hr <= 230) e.h.push(r.hr); if (r.mot != null) e.m.push(r.mot); if (r.state === 2) e.s++;
    if (p) { const dt = r.ts - p.ts, d = (r.steps - p.steps) & 0xFFFF; if (dt > 0 && dt <= 60 && d > 0 && d <= dt * 5 + 5) { e.st += d; if (r.act === 2) e.run += d; else if (r.act === 1) e.walk += d; } } p = r; }
  return [...m.values()].map(e => ({ t: e.t, hr: mean(e.h), mot: mean(e.m) ?? 0, c: e.st * 60 / Math.max(20, e.n), run: e.run, walk: e.walk, slp: e.s / e.n > .5, n: e.n }));
}
const ehCorrer = e => { const q = e.run + e.walk; return e.c >= 140 || (e.c >= 115 && q > 0 && e.run / q >= .5); }, mexeu = e => e.mot >= .12 || e.c >= 15, parte = (a, f) => a.length ? a.filter(f).length / a.length : 0;
// Retrato de um trecho: é com ele que o app compara uma atividade com as que ele já corrigiu.
function perfil(L, rhr, max) {
  const x = L.map(e => (e.hr - rhr) / Math.max(40, max - rhr)), mt = L.map(e => e.mot), r = L.reduce((s, e) => s + e.run, 0), w = L.reduce((s, e) => s + e.walk, 0), c2 = (v, n) => Math.round(v * n) / n;
  return { c: Math.round(median(L.map(e => e.c))), r: r + w ? c2(r / (r + w), 100) : 0, m: c2(median(mt), 1000), dm: c2(quant(mt, .75) - quant(mt, .25), 1000), x: c2(mean(x), 100), dx: c2(sd(x), 1000), d: L.length, h: c2(minDia(L[0].t) / 60, 10) };
}
function nomeDe(L) { // só dá nome quando os passos sustentam
  const R = L.filter(ehCorrer), c = R.map(e => e.c), faixa = quant(c, .75) - quant(c, .25), r = L.reduce((s, e) => s + e.run, 0), q = r / (r + L.reduce((s, e) => s + e.walk, 0) || 1);
  if (R.length >= 8 && R.length >= L.length * .5 && faixa <= 45 && (q >= .5 || faixa <= 20)) return 'Corrida a pé'; // vibração de carro também conta passo, mas sem ritmo
  return parte(L, e => e.c >= 60) >= .7 && R.length < L.length * .2 && q <= .3 && mean(L.map(e => e.x)) <= .6 ? 'Caminhada' : null;
}
// o: { rhr, max, sono: [[de, até]], fora: [[de, até]] }. Em "fora" entra o que já tem dono: sessão gravada, modo corrida, atividade que ele corrigiu ou apagou.
function atividades(recs, o) {
  const res = Math.max(40, o.max - o.rhr), em = (l, t) => (l || []).some(b => t + 60 > b[0] && t < b[1]), M = passoMin(recs).filter(e => e.hr && e.n >= 15 && !e.slp && !em(o.sono, e.t) && !em(o.fora, e.t)), S = []; if (M.length < 10) return []; for (const e of M) e.x = (e.hr - o.rhr) / res;
  const muro = (a, z) => (o.fora || []).concat(o.sono || []).some(b => b[0] < z && b[1] > a), vao = (i, j) => M[j].t - M[i].t - 60;
  // 1. esforço: a partir de 40% da reserva de batimento, aceitando descanso entre séries se ele continuou mexendo
  let c = null; const poe = () => { if (c && c.n >= 8 && c.n >= (c.z - c.a + 1) * .5) S.push([c.a, c.z]); c = null; };
  M.forEach((e, i) => { if (e.x < .4) return; if (c) { const v = vao(c.z, i), q = M.slice(c.z + 1, i); if (muro(M[c.z].t + 60, e.t) || !(v <= 300 || (v <= 600 && q.length * 60 >= v * .6 && mean(q.map(y => y.x)) >= .25 && parte(q, mexeu) >= .5))) poe(); } if (!c) c = { a: i, n: 0 }; c.z = i; c.n++; }); poe();
  const cola = (i, j) => M[i] && M[j] && M[Math.max(i, j)].t - M[Math.min(i, j)].t <= 120 && !muro(Math.min(M[i].t, M[j].t) + 60, Math.max(M[i].t, M[j].t)), livre = i => !S.some(s => i >= s[0] && i <= s[1]), passeio = (i, p) => { let n = 0; while (cola(i, i - p) && M[i].c >= 70 && n < 15) { n++; i += p; } return n >= 15; }; // caminhada comprida antes ou depois é outra atividade
  for (const s of S) { if (parte(M.slice(s[0], s[1] + 1), mexeu) >= .7) { for (let k = 0; k < 6 && !mexeu(M[s[1]]); k++) s[1]--; for (let k = 0; k < 6 && !mexeu(M[s[0]]); k++) s[0]++; } if (!passeio(s[0] - 1, -1)) for (let k = 0; k < 10 && cola(s[0] - 1, s[0]) && livre(s[0] - 1) && M[s[0] - 1].x >= .25 && mexeu(M[s[0] - 1]); k++) s[0]--; if (!passeio(s[1] + 1, 1)) for (let k = 0; k < 5 && cola(s[1] + 1, s[1]) && livre(s[1] + 1) && M[s[1] + 1].x >= .3 && (M[s[1] + 1].c >= 40 || M[s[1] + 1].mot >= .2); k++) s[1]++; }
  // uma corrida grudada em outra coisa comprida vira duas: correr 30 min e emendar na academia
  const F = []; for (const [a, z] of S) { let m = null, q = null; const fim = () => { if (q && (!m || q[1] - q[0] > m[1] - m[0])) m = q; }; for (let i = a; i <= z; i++) if (ehCorrer(M[i])) { if (q && M[i].t - M[q[1]].t <= 360) q[1] = i; else { fim(); q = [i, i]; } } fim(); if (m && m[1] - m[0] >= 9) { const e = m[0] - a >= 15, d = z - m[1] >= 15; if (e) F.push([a, m[0] - 1]); F.push([e ? m[0] : a, d ? m[1] : z]); if (d) F.push([m[1] + 1, z]); } else F.push([a, z]); }
  // 2. passada constante: caminhada de 15 minutos ou mais, mesmo com o batimento baixo
  let w = null; const anda = () => { if (w && M[w[1]].t - M[w[0]].t >= 840 && parte(M.slice(w[0], w[1] + 1), e => e.c >= 70) >= .8) F.push(w); w = null; }, tem = i => F.some(s => i >= s[0] && i <= s[1]);
  M.forEach((e, i) => { if (tem(i)) return anda(); if (e.c < 70 || e.hr < o.rhr + 12) return; if (w && (M[i].t - M[w[1]].t > 240 || muro(M[w[1]].t + 60, e.t))) anda(); if (w) w[1] = i; else w = [i, i]; }); anda();
  const out = []; for (const [a, z] of F) { const L = M.slice(a, z + 1), t0 = L[0].t, t1 = L.at(-1).t + 60, d = (t1 - t0) / 60, tipo = nomeDe(L), lo = load(L, o.rhr, o.max), mx = mean(L.map(e => e.x)); if (d < 10) continue; let duv = 0;
    if (!tipo) { if (parte(L, mexeu) >= .4) { if (!(d >= 15 && lo >= 8) && lo < 15) continue; if (d > 360) duv = 1; } else if (mx >= .45 && d >= 15 && d <= 240) duv = 1; else continue; } // parado com o batimento alto: calor, tensão, café. Só pergunta se for bem alto
    out.push({ t0, t1, tipo, duv, f: perfil(L, o.rhr, o.max) }); }
  return out.sort((x, y) => x.t0 - y.t0);
}
// As mais parecidas entre as que ele já nomeou ou apagou. Devolve o tipo, '' para "não é treino" ou null para "não sei".
function parecida(f, ex) {
  const lg = (a, b, k) => Math.log((a + k) / (b + k)), D = g => { const h = Math.abs(f.h - g.h); return Math.sqrt(((f.c - g.c) / 35) ** 2 + ((f.r - g.r) / .4) ** 2 + (lg(f.m, g.m, .03) / .6) ** 2 + (lg(f.dm, g.dm, .03) / .8) ** 2 + ((f.x - g.x) / .12) ** 2 + ((f.dx - g.dx) / .07) ** 2 + (lg(f.d, g.d, 0) / .8) ** 2 + .5 * (Math.min(h, 24 - h) / 5) ** 2); };
  const l = ex.map(e => [D(e.f), e.del ? '' : e.tipo]).filter(x => x[0] <= 1.8).sort((a, b) => a[0] - b[0]).slice(0, 3); if (l.length < 2 || l.some(x => x[1] !== l[0][1])) return null; return { tipo: l[0][1], n: l.length };
}
const cobre = (a, b) => Math.max(0, Math.min(a[1], b[1]) - Math.max(a[0], b[0])) / Math.max(1, Math.min(a[1] - a[0], b[1] - b[0])), faixaA = x => x.cob || [x.t0, x.t1], tocada = x => !!(x.del || x.ed || x.rel), encosta = (x, y) => Math.min(x.t1, y.t1) - Math.max(x.t0, y.t0) > 60;
// Junta o que foi achado agora com o que já estava guardado. O que ele mexeu não muda; o que é só do app acompanha os dados que ainda estavam chegando.
function encaixa(l, achados, novoId) {
  const ex = l.filter(x => x.f && (x.del || ((x.por === 'voce' || x.por === 'relogio') && x.tipo))), novos = [], mudou = [], vivos = new Set();
  for (const a of achados) {
    if (l.some(x => tocada(x) && cobre(faixaA(x), [a.t0, a.t1]) >= .5)) continue; let { tipo, duv } = a, por = tipo ? 'dados' : null; const p = parecida(a.f, ex);
    if (p && p.tipo && (!tipo || p.n >= 3)) { if (p.tipo !== tipo) por = 'aprendeu'; tipo = p.tipo; duv = 0; } else if (p && !p.tipo) { if (p.n >= 3) continue; duv = 1; } // apagou três iguais: para de anotar
    const v = l.filter(x => !tocada(x) && cobre([x.t0, x.t1], [a.t0, a.t1]) >= .5).sort((x, y) => cobre([y.t0, y.t1], [a.t0, a.t1]) - cobre([x.t0, x.t1], [a.t0, a.t1])), x = v.find(y => y.por === 'voce' || y.sim) || v[0];
    if (!x) { const n = { id: novoId(), t0: a.t0, t1: a.t1, tipo, por, duv: duv ? 1 : 0, f: a.f }; l.push(n); novos.push(n); mudou.push(n); vivos.add(n); continue; }
    for (const y of v) if (y !== x && y.por !== 'voce' && !y.sim && y.t0 >= a.t0 - 120 && y.t1 <= a.t1 + 120) l.splice(l.indexOf(y), 1);
    vivos.add(x); const muda = x.t0 !== a.t0 || x.t1 !== a.t1; if (muda) { x.t0 = a.t0; x.t1 = a.t1; x.f = a.f; } if (x.por !== 'voce' && tipo && (tipo !== x.tipo || por !== x.por)) { x.tipo = tipo; x.por = por; mudou.push(x); } if (x.duv && !duv) x.duv = 0; if (muda || !x.r) mudou.push(x);
  }
  for (const y of l.filter(y => !vivos.has(y) && !tocada(y) && y.por !== 'voce' && !y.sim && [...vivos].some(x => encosta(x, y)))) l.splice(l.indexOf(y), 1); // sobra de um achado antigo
  l.sort((x, y) => x.t0 - y.t0); return { novos, mudou: [...new Set(mudou)] };
}
// Cópia de segurança: junta duas listas. No mesmo registro vence o do iPhone; entre um do app e um que ele corrigiu, vence o corrigido.
function uneAtiv(a, b) { const l = a.map(x => x), ids = new Set(l.map(x => x.id)), dele = x => tocada(x) || x.por === 'voce' || x.sim; for (const x of b || []) { if (!x || !x.id || ids.has(x.id) || !(x.t1 > x.t0)) continue; const c = l.filter(y => cobre(faixaA(y), faixaA(x)) >= .5); if (c.some(dele) || (c.length && !dele(x))) continue; for (const y of c) l.splice(l.indexOf(y), 1); l.push(x); ids.add(x.id); } return l.sort((x, y) => x.t0 - y.t0); }
// Quanto o batimento cai depois que o esforço acaba: entre os momentos fortes dos 5 minutos finais, parte de onde ele mais caiu em 1 minuto.
function recupera(data, t1) {
  const m = new Map(data.map(x => [x[0], x[1]])), md = t => { const v = []; for (let k = t - 4; k <= t + 4; k++) { const h = m.get(k); if (h > 25) v.push(h); } return v.length >= 4 ? median(v) : null; }; let top = 0; const q = []; for (let t = t1 - 300; t <= t1 + 30; t += 2) { const h = md(t); if (h) { q.push([t, h]); top = Math.max(top, h); } } if (q.length < 30 || md(t1 + 55) == null) return null;
  let b = null; for (const [t, h] of q) { if (h < top - 12) continue; const a = md(t + 60); if (a != null && (!b || h - a >= b.h - b.a)) b = { t, h, a }; } return b && { t: b.t, h: [b.h, b.a, md(b.t + 120)].map(x => x == null ? null : Math.round(x)) };
}
function resumoAtiv(recs, t0, t1, rhr, max) { const d = recs.filter(r => r.ts >= t0 && r.ts < t1), h = d.filter(r => r.hr > 25 && r.hr <= 230), b = h.map(r => r.hr), e = recs.filter(r => r.ts >= t0 - 60 && r.ts < t1 + 240 && r.hr > 25 && r.hr <= 230).map(r => [r.ts, r.hr]), q = recupera(e, t1); if (!b.length) return { n: 0, tot: t1 - t0 }; const M = passoMin(d); return { n: h.length, tot: t1 - t0, med: Math.round(mean(b)), pico: b.reduce((x, y) => Math.max(x, y), 0), carga: load(M, rhr, max), pas: stepCount(d), cad: Math.round(median(M.filter(x => x.c >= 60).map(x => x.c)) || 0), ...(q ? { rec: q.h } : {}) }; }

/* ---------- treino do Apple Watch: o trajeto dele com o batimento da pulseira ----------
   Quem lê o app Saúde é o Saude.swift. Aqui só entram números: ponto = [segundo, latitude, longitude, altitude, erro em metros] e batimento = [segundo, bpm].
   A pulseira não tem GPS e o relógio não sabe do batimento dela: o que junta os dois é o relógio de parede, segundo a segundo. */
// Guardado como diferenças inteiras: uma hora de trajeto cabe em uns 20 KB.
const empacota = (p, h) => { const d = (a, k) => { let u = 0; return a.map(x => { const v = Math.round(x * k), r = v - u; u = v; return r; }); }; p = p.filter(x => x.slice(0, 3).every(Number.isFinite)); return { v: 1, t: d(p.map(x => x[0]), 1), y: d(p.map(x => x[1]), 1e6), x: d(p.map(x => x[2]), 1e6), a: d(p.map(x => x[3] || 0), 10), e: p.map(x => Math.round(Math.max(-1, Math.min(999, x[4] ?? -1)))), ht: d(h.map(x => x[0]), 1), hb: d(h.map(x => x[1]), 1) }; };
const desempacota = g => { const s = (a, k) => { let u = 0; return (a || []).map(x => (u += x) / k); }; if (!g || !g.t) return { p: [], h: [] }; const [t, y, x, a, ht, hb] = [s(g.t, 1), s(g.y, 1e6), s(g.x, 1e6), s(g.a, 10), s(g.ht, 1), s(g.hb, 1)]; return { p: t.map((q, i) => [q, y[i], x[i], a[i], g.e[i]]), h: ht.map((q, i) => [q, hb[i]]) }; };
const metros = (a, b) => { const r = Math.PI / 180, x = (b[2] - a[2]) * r * Math.cos((a[1] + b[1]) / 2 * r), y = (b[1] - a[1]) * r; return Math.hypot(x, y) * 6371008.8; };
const VMAX = { 'Corrida a pé': 9, Caminhada: 5, Bicicleta: 30, Futebol: 11, 'Tênis ou padel': 11, 'Natação': 5 };
// Limpa e alisa. Sai { t, y, x, a, d, s }: d é a distância em metros desde o começo e s muda quando o sinal some por mais de 20 segundos.
function linha(p, t0, t1, tipo) {
  const vm = VMAX[tipo] || 90, q = []; let u = null, fora = 0;
  for (const x of p) { if (x[0] < t0 || x[0] > t1 || !(x[4] >= 0 && x[4] <= 50) || (u && x[0] <= u[0])) continue; if (u && metros(u, x) / (x[0] - u[0]) > vm && ++fora < 6) continue; fora = 0; q.push(x); u = x; } // ponto que exigiria velocidade impossível é erro de GPS
  const out = []; let d = 0, s = 0; q.forEach((x, i) => { let y = 0, z = 0, a = 0, w = 0; for (let j = Math.max(0, i - 3); j <= Math.min(q.length - 1, i + 3); j++) { const b = q[j]; if (Math.abs(b[0] - x[0]) > 6) continue; const k = (4 - Math.abs(j - i)) / Math.max(3, b[4]); y += b[1] * k; z += b[2] * k; a += b[3] * k; w += k; } const n = { t: x[0], y: y / w, x: z / w, a: a / w }, v = out.at(-1); if (v) { d += metros([0, v.y, v.x], [0, n.y, n.x]); if (n.t - v.t > 20) s++; } out.push({ ...n, d, s }); }); return out;
}
// Subida acumulada, contando só o que passa de 2 metros: abaixo disso é ruído do barômetro.
const subida = (L, i = 0, z = L.length - 1) => { let r = 0, lo = null; for (let k = i; k <= z; k++) { const a = L[k].a; if (lo == null || a < lo) lo = a; else if (a - lo >= 2) { r += a - lo; lo = a; } } return r; };
const parado = (pau, a, z) => (pau || []).reduce((s, p) => s + Math.max(0, Math.min(p[1], z) - Math.max(p[0], a)), 0);
const passoTrecho = d => d < 2500 ? 500 : d <= 16000 ? 1000 : d <= 40000 ? 5000 : 10000;
// Um item por trecho. k acerta a distância do GPS pela que o relógio calculou, que usa também a passada. hr é um Map de segundo para bpm.
function trechos(L, hr, { passo, k = 1, pau, ate } = {}) {
  if (L.length < 2) return []; const D = L.at(-1).d * k; passo = passo || passoTrecho(D); const out = [], em = m => { let i = 1; while (i < L.length - 1 && L[i].d * k < m) i++; const a = L[i - 1], b = L[i], f = b.d > a.d ? clamp((m / k - a.d) / (b.d - a.d), 0, 1) : 1; return { t: a.t + (b.t - a.t) * f, i }; };
  for (let m = 0, a = { t: L[0].t, i: 0 }; m < D - Math.min(passo * .1, 50); m += passo) { const fim = Math.min(m + passo, D), z = fim >= D ? { t: ate && ate - L.at(-1).t < 60 ? Math.max(ate, L.at(-1).t) : L.at(-1).t, i: L.length - 1 } : em(fim), b = []; for (let t = Math.ceil(a.t); t < z.t; t++) { const h = hr.get(t); if (h) b.push(h); } const s = Math.max(1, z.t - a.t - parado(pau, a.t, z.t)), med = b.length >= Math.min(20, s * .3) ? mean(b) : null; out.push({ de: m, ate: fim, t0: a.t, t1: z.t, s, km: (fim - m) / 1000, hr: med && Math.round(med), sub: Math.round(subida(L, a.i, z.i)), ...(med ? { bk: Math.round(med * s / 60 / ((fim - m) / 1000)) } : {}), ...(fim - m < passo * .95 ? { resto: 1 } : {}) }); a = z; }
  return out;
}
// O coração trabalhou mais para o mesmo ritmo na segunda metade? Compara metros por batimento, sem os 5 minutos iniciais. Só vale em esforço longo, contínuo e com subida parecida dos dois lados.
function deriva(L, hr, pau) {
  if (L.length < 60) return null; const a = L[0].t + 300, z = L.at(-1).t; if (z - a < 1500 || parado(pau, a, z) > (z - a) * .1) return null; const meio = (a + z) / 2, em = t => L.reduce((b, x) => Math.abs(x.t - t) < Math.abs(b.t - t) ? x : b), P1 = [em(a), em(meio), em(z)], lado = (p, q) => { const b = []; for (let t = Math.ceil(p.t); t < q.t; t++) { const h = hr.get(t); if (h) b.push(h); } const s = q.t - p.t - parado(pau, p.t, q.t); return b.length < s * .8 ? null : { hr: mean(b), v: (q.d - p.d) / s, m: (q.a - p.a) / Math.max(1, q.d - p.d) }; }, A = lado(P1[0], P1[1]), B = lado(P1[1], P1[2]);
  if (!A || !B || A.v < .5 || B.v < .5 || Math.abs(A.m - B.m) > .01) return null; return { pc: Math.round((1 - (B.v / B.hr) / (A.v / A.hr)) * 1000) / 10, hr: [Math.round(A.hr), Math.round(B.hr)], v: [A.v, B.v] };
}
// Relógio e pulseira no mesmo segundo. dif é pulseira menos relógio. Não diz quem acertou: só um cinto no peito diria.
function compara(hr, w) {
  const par = []; for (const [t, b] of w) { const v = []; for (let k = t - 2; k <= t + 2; k++) { const h = hr.get(k); if (h) v.push(h); } if (v.length) par.push([t, median(v), b]); } if (par.length < 20) return null; const d = par.map(x => x[1] - x[2]), L = []; let c = null;
  for (const [t, a, b] of par) { const f = a - b; if (Math.abs(f) >= 12 && (!c || (Math.sign(f) === Math.sign(c.f) && t - c.z <= 20))) { if (!c) c = { a: t, z: t, f: 0, n: 0 }; c.z = t; c.f += f; c.n++; } else { if (c && c.z - c.a >= 30) L.push(c); c = null; } } if (c && c.z - c.a >= 30) L.push(c);
  return { n: par.length, dif: Math.round(mean(d) * 10) / 10, perto: d.filter(x => Math.abs(x) <= 5).length / d.length, fora: L.map(x => ({ t0: x.a, t1: x.z, dif: Math.round(x.f / x.n) })).sort((x, y) => (y.t1 - y.t0) - (x.t1 - x.t0)).slice(0, 3), par };
}
const pegaT = (a, b) => Math.max(0, Math.min(a.t1, b.t1) - Math.max(a.t0, b.t0));
// O treino do relógio que vale para esta atividade: o que mais cobre o horário dela.
const doRelogio = (a, l) => (l || []).filter(w => !w.dup && pegaT(a, w) >= Math.min(w.t1 - w.t0, a.t1 - a.t0) * .5 && pegaT(a, w) >= 60).sort((x, y) => pegaT(a, y) - pegaT(a, x))[0] || null;
/* Põe o treino do relógio na lista de atividades, sem repetir. O relógio sabe a hora certa de começo e fim e o tipo; o que a pessoa corrigiu, nomeou ou apagou continua mandando.
   Devolve { x, novo }, ou null quando não deve entrar. */
function casaRel(l, w, novoId) {
  const ov = x => pegaT(x, w), dw = w.t1 - w.t0, dx = x => Math.max(1, x.t1 - x.t0); if (l.some(x => x.del && pegaT({ t0: faixaA(x)[0], t1: faixaA(x)[1] }, w) >= dw * .5)) return null;
  const perto = l.filter(x => !x.del && ov(x) > 60 && ov(x) >= Math.min(dw, dx(x)) * .5), dele = x => !!(x.ed || x.por === 'voce' || x.sim), meu = l.find(x => x.rel === w.id && !x.del && !x.ed), D = perto.filter(dele);
  if (!meu && (D.length > 1 || D.some(x => x.ed || ov(x) < dx(x) * .5))) { for (const x of D) { x.rel = w.id; if (!x.tipo && w.tipo) { x.tipo = w.tipo; x.por = 'relogio'; } } return { x: D[0], novo: false, todos: D }; }
  let x = meu || D[0] || perto.sort((a, b) => ov(b) - ov(a))[0], novo = !x; if (novo) l.push(x = { id: novoId(), por: null, tipo: null }); for (const y of perto) if (y !== x && !dele(y)) l.splice(l.indexOf(y), 1);
  Object.assign(x, { t0: w.t0, t1: w.t1, rel: w.id, duv: 0 }); if (x.por !== 'voce' && w.tipo) { x.tipo = w.tipo; x.por = 'relogio'; } else if (!x.tipo && !x.por) x.por = 'relogio'; l.sort((a, b) => a.t0 - b.t0); return { x, novo, todos: [x] };
}
// Um batimento por segundo a partir das leituras do relógio, que vêm a cada 5 segundos mais ou menos. Falha maior que 15 segundos fica vazia.
function porSegundo(h) { const m = new Map(); h.forEach(([t, b], i) => { const z = i + 1 < h.length ? Math.min(h[i + 1][0], t + 15) : t + 5; for (let k = Math.round(t); k < Math.max(t + 1, z); k++) m.set(k, b); }); return m; }

/* ---------- cochilo: a contagem começa quando ele dorme ----------
   Durante o cochilo os registros chegam aos poucos, e a cada chegada tudo é refeito do começo. Um minuto conta como sono de dois jeitos:
   - a própria pulseira marcou sono (3 minutos seguidos bastam);
   - ele está parado e o batimento caiu do que era deitado e acordado (5 minutos seguidos). Só ficar parado não vale: quem está tentando dormir também fica parado.
   Os 2 primeiros minutos não servem de referência, porque o batimento cai só de deitar. Três minutos seguidos acordado pausam a conta; o que já dormiu fica. */
function cochilo(mins, t0, o) {
  const w = mins.filter(e => e.hr && e.t + 60 > t0), teto = (o && o.rhr || 55) + 15, runs = []; let ref = null, r = null; const fecha = () => { if (r && r.ok) runs.push(r); r = null; };
  w.forEach((e, i) => {
    if (i && e.t - w[i - 1].t > 180) fecha(); const v = w.slice(Math.max(0, i - 2), i + 1).filter(x => x.t >= t0 + 120).map(x => x.hr), marca = e.slp && e.mot < .09, corpo = ref != null && e.mot < .045 && e.hr <= ref - Math.max(4, ref * .07) && e.hr <= teto;
    if (v.length === 3) ref = Math.max(ref ?? 0, median(v));
    if (marca || corpo) { if (!r) r = { a: Math.max(t0, e.t), n: 0, m: 0 }; r.z = Math.min(e.t + 60, o && o.ate || 9e12); r.n++; if (marca) r.m++; r.f = 0; if (r.m >= 3 || r.n >= 5) r.ok = 1; } else if (r && ++r.f >= (r.ok ? 3 : 2)) fecha();
  });
  const on = !!(r && r.ok), L = on ? runs.concat(r) : runs, antes = (on ? runs : []).reduce((s, x) => s + x.z - x.a, 0), tot = L.reduce((s, x) => s + x.z - x.a, 0), ate = w.length ? w[w.length - 1].t + 60 : 0; if (!L.length) return { min: 0, on: false, ate };
  return { de: L[0].a, fim: L[L.length - 1].z, min: Math.floor(tot / 60), on, ini: on ? r.a - antes : null, fonte: L.reduce((s, x) => s + x.m, 0) >= L.reduce((s, x) => s + x.n, 0) / 2 ? 'pulseira' : 'corpo', ate }; // ini + minutos pedidos = hora de vibrar
}
// O cochilo que ele iniciou conta mesmo curto. Se o app também achou aquele sono sozinho, fica um só, o mais comprido. O apagado (del) leva junto o que o app achou no mesmo horário.
function juntaCochilos(naps, meus, noite) {
  let l = (naps || []).slice(); for (const c of meus) { if (c.del) { l = l.filter(x => !(x.t < c.z && x.t + x.min * 60 > c.a)); continue; } if (!(c.min >= 3) || (noite && c.t < noite[1] && c.t + c.min * 60 > noite[0])) continue; const i = l.findIndex(x => x.t < c.z && x.t + x.min * 60 > c.a); if (i < 0) l.push({ t: c.t, min: c.min, meu: 1 }); else l[i] = { ...(l[i].min > c.min ? l[i] : { t: c.t, min: c.min }), meu: 1 }; }
  return l.sort((a, b) => a.t - b.t);
}

/* ---------- pressão, sempre medida por aparelho de braço ---------- */
// Faixas para medida em casa da Diretriz Brasileira de Hipertensão de 2025: normal abaixo de 12 por 8, limite de casa 13 por 8.
const treinoDe = d => !d || d.load == null ? null : d.load >= 60 ? 3 : d.load >= 35 ? 2 : d.load >= 12 ? 1 : 0; // sugestão pela carga que a pulseira viu
function pressClass(s, d) { return s >= 180 || d >= 110 ? 'urgente' : s >= 130 || d >= 80 ? 'acima' : s >= 120 ? 'atencao' : s < 90 || d < 60 ? 'baixa' : 'normal'; }
function pressMean(list, now, dias) { const l = list.filter(x => x.t > now - dias * 86400 && x.t <= now + 60); return l.length ? { s: Math.round(mean(l.map(x => x.s))), d: Math.round(mean(l.map(x => x.d))), n: l.length, dias: new Set(l.map(x => diaEm(x.t))).size } : null; }
function pressLinks(list, days, diary) { // a pressão de um dia contra a noite que veio antes dele
  const by = new Map(days.map(d => [d.date, d])), dia = new Map(); for (const x of list) { const k = diaEm(x.t), e = dia.get(k) || []; e.push(x.s); dia.set(k, e); } const L = [...dia].map(([k, v]) => ({ k, s: mean(v), d: by.get(k), q: diary[daysAgo(k, 1)] })), mh = median(L.map(x => x.d && x.d.hrv).filter(x => x != null)), out = [];
  const T = { sono: x => x.d && x.d.asleep != null ? x.d.asleep < 420 : null, hrv: x => x.d && x.d.hrv != null && mh != null ? x.d.hrv < mh : null, alcool: x => x.q ? !!x.q.alcool : null, tenso: x => x.q && x.q.tenso != null ? !!x.q.tenso : null }; for (const tag in T) { const g = [[], []]; for (const x of L) { const r = T[tag](x); if (r != null) g[r ? 1 : 0].push(x.s); } const e = grupos(g, { tag }); if (e) out.push(e); } return out;
}
function baseline(days, key, date) {
  const past = days.filter(d => d.date < date && d[key] != null).sort((a, b) => a.date < b.date ? 1 : -1), own = past.filter(d => d.src !== 'whoop');
  const use = (own.length >= 7 ? own : past).slice(0, 28).map(d => key === 'hrv' ? Math.log(d[key]) : d[key]); if (use.length < 7) return { n: use.length };
  const floor = { hrv: .06, rhr: 1.2, resp: .35, temp: .15, asleep: 25 }[key] || 0, m = mean(use), s = Math.max(sd(use), floor), back = key === 'hrv' ? Math.exp : x => x;
  return { n: use.length, m, s, lo: back(m - s), hi: back(m + s), mid: back(m) };
}
function readiness(day, days, cfg) {
  const b = {}, z = {}; for (const k of ['hrv', 'rhr', 'resp', 'temp', 'asleep']) { b[k] = baseline(days, k, day.date); if (b[k].m != null && day[k] != null) z[k] = clamp(((k === 'hrv' ? Math.log(day[k]) : day[k]) - b[k].m) / b[k].s, -3, 3); }
  const need = cfg.need || 480, parts = {};
  if (z.hrv == null || z.rhr == null || day.asleep == null) return { base: b, z, n: Math.min(b.hrv.n || 0, b.rhr.n || 0), score: null, parts };
  parts.hrv = 13 * z.hrv; parts.rhr = -9 * z.rhr; parts.asleep = 45 * clamp((day.asleep - need) / need, -.5, .15);
  parts.resp = z.resp != null ? -7 * Math.max(0, z.resp - 1) : 0; parts.temp = z.temp != null ? -7 * Math.max(0, Math.abs(z.temp) - 1.5) : 0;
  const score = Math.round(clamp(62 + Object.values(parts).reduce((s, x) => s + x, 0), 1, 99));
  return { base: b, z, parts, score, n: b.hrv.n, tag: score >= 70 ? 'forcar' : score >= 45 ? 'manter' : 'leve' };
}

/* ---------- histórico parado: a pulseira conectada, no pulso, e nada novo chega ----------
   Conta tempo provado no pulso, e não hora do relógio: batimento ao vivo chegando, ou a própria pulseira dizendo que está no pulso. Por isso fora do pulso, no carregador, sem bateria e longe do iPhone não contam.
   e = { ult, fim, p, n, t1, on, como }. ult: último registro guardado no iPhone. fim: o mais novo que a pulseira já mandou. p: trechos [de, até] no pulso depois de ult. n e t1: quantas vezes pedi sem vir nada novo, e desde quando.
   Só avisa com 1h30 no pulso sem registro, sem contar os últimos 20 minutos (a pulseira grava em blocos), 4 pedidos seguidos sem nada e 1 hora entre o primeiro e o de agora. Qualquer registro novo zera tudo. */
const PARADO = { pulso: 5400, pedidos: 4, span: 3600, folga: 1200 }, ZERADO = { ult: 0, fim: 0, p: [], n: 0, t1: 0, on: 0, como: '' };
function somaPulso(p, t, corta) { const u = p[p.length - 1]; if (u && t < u[1]) return p; if (u && !corta && t - u[1] <= 1200) u[1] = t; else p.push([t, t]); if (p.length > 200) p.splice(0, p.length - 200); return p; }
const semRegistro = (p, ult, agora) => p.reduce((a, [x, y]) => a + Math.max(0, Math.min(y, agora - PARADO.folga) - Math.max(x, ult)), 0);
// r: o que a pulseira respondeu { why, recs, last, other, err }. ult: último registro guardado depois disso.
function histParado(e, r, ult, agora) {
  e = { ...ZERADO, p: [], ...e }; if (ult > e.ult || (r.recs > 0 && r.last > e.fim)) return { ...ZERADO, ult, fim: Math.max(e.fim, r.last || 0), p: e.p.filter(x => x[1] > ult).map(x => [Math.max(x[0], ult), x[1]]) };
  if (!['completo', 'parou', 'recusado', 'erro'].includes(r.why) || /desconect/.test(r.err || '')) return e; // caiu no meio ou parou para o ECG: não é resposta
  const n = e.n + 1, t1 = e.t1 && e.t1 <= agora ? e.t1 : agora, como = r.why === 'erro' && /não gravou/.test(r.err || '') ? 'disco' : r.other > 0 && !r.recs ? 'outro' : r.why === 'parou' || r.why === 'erro' ? 'mudo' : 'vazio';
  return { ...e, n, t1, como, on: e.on || (n >= PARADO.pedidos && agora - t1 >= PARADO.span && semRegistro(e.p, ult, agora) >= PARADO.pulso ? Math.round(agora) : 0) };
}
// "as 14:10", "ontem às 23:40", "24/12 às 23:40": para vir depois de "desde"
function desde(t, agora) { const d = diaEm(t), h = isoDe(new Date(agora * 1000)), m = minDia(t), hm = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(Math.floor(m % 60)).padStart(2, '0'); return d === h ? `as ${hm}` : `${d === daysAgo(h, 1) ? 'ontem' : `${+d.slice(8)}/${+d.slice(5, 7)}`} às ${hm}`; }

/* ---------- conversa com a pulseira (não sabe de rádio nem de tela) ---------- */
class Strap {
  // write(bytes) envia; save(regs) só resolve com os dados gravados; on(evento, dado)
  constructor({ write, save, on, now = () => Date.now(), wait = 6000, idle = 15000 }) { Object.assign(this, { write, save, on, now, wait, idle }); this.seq = 1; this.pend = new Map(); this.asm = {}; this.chain = Promise.resolve(); this.reset(); }
  reset() { this.hist = null; this.chunk = []; this.tot = { recs: 0, chunks: 0, other: 0, first: null, last: null }; }
  feed(channel, bytes) { for (const f of (this.asm[channel] ||= new Assembler()).push(bytes)) { const p = parse(f); this.route(p, f); } }
  route(p, f) {
    if (p.kind === 'resp') { const q = this.pend.get(p.cmd + ':' + p.origin); if (q && p.result !== 2) { this.pend.delete(p.cmd + ':' + p.origin); q(p); } }
    else if (p.kind === 'live' || p.kind === 'ecg') this.on(p.kind, p);
    else if (p.kind === 'event') this.on('event', p);
    else if (this.hist && (p.kind === 'rec' || p.kind === 'other' || p.kind === 'meta')) { this.beat(); 
      if (p.kind === 'rec') this.chunk.push(p); else if (p.kind === 'other') { this.tot.other++; (this.tot.layouts ||= {})[p.layout] = (this.tot.layouts[p.layout] || 0) + 1; }
      else if (p.meta === 2 && p.token) { const recs = this.chunk; this.chunk = []; this.chain = this.chain.then(() => this.commit(recs, p.token)).catch(e => this.finish('erro', e)); }
      else if (p.meta === 3) this.chain = this.chain.then(() => this.finish('completo')); }
    else if (p.kind === 'unknown') this.on('unknown', p);
  }
  async commit(recs, token) {
    if (!this.hist) return; const now = this.now() / 1000, ok = recs.filter(r => r.ts > 1.6e9 && r.ts < now + 86400);
    if (ok.length) await this.save(ok);                       // grava primeiro...
    this.tot.recs += ok.length; this.tot.chunks++; for (const r of ok) { if (!this.tot.first || r.ts < this.tot.first) this.tot.first = r.ts; if (!this.tot.last || r.ts > this.tot.last) this.tot.last = r.ts; }
    await this.write(command(this.next(), 23, [1, ...token])); // ...e só então confirma à pulseira
    this.on('progress', { ...this.tot }); this.beat();
  }
  next() { this.seq = this.seq % 255 + 1; return this.seq; }
  async ask(cmd, body, wait = this.wait) { const s = this.next(), key = cmd + ':' + s; const ans = new Promise(r => { const t = setTimeout(() => { this.pend.delete(key); r(null); }, wait); this.pend.set(key, p => { clearTimeout(t); r(p); }); }); await this.write(command(s, cmd, body)); return ans; }
  async open() {
    await this.write(command(1, 145, [1])); const r = await this.ask(145, [3]); return r && r.result === 1 ? hello(r.body) : null;
  }
  async clock() { const t = this.now(), s = Math.floor(t / 1000), k = Math.floor((t % 1000) * 32768 / 1000);
    await this.ask(146, [1, s & 255, s >>> 8 & 255, s >>> 16 & 255, s >>> 24 & 255, k & 255, k >> 8]); const r = await this.ask(147, [1]); if (!r || r.body.length < 5) return null;
    return new DataView(r.body.buffer, r.body.byteOffset).getUint32(1, true) - Math.floor(this.now() / 1000); }
  // vibração: n toques curtos. alarme: um horário, guardado na própria pulseira, dispara uma vez.
  async buzz(n = 1) { const r = await this.ask(19, [1, 47, 152, 0, 0, 0, 0, 0, 0, 0, 0, n - 1], 9000); return !!r && r.result === 1; }
  async alarm(ts) { const e = [ts & 255, ts >>> 8 & 255, ts >>> 16 & 255, ts >>> 24 & 255], r = await this.ask(66, [4, 1, ...e, 0, 0, 47, 152, 0, 0, 0, 0, 0, 0, 0, 0, 7, 60, 0]); return r && r.result === 1 ? await this.alarmAt() : null; }
  async alarmAt() { const r = await this.ask(67, [4, 1]); if (!r || r.result !== 1 || r.body.length < 6 || r.body[0] !== 4) return null; return new DataView(r.body.buffer, r.body.byteOffset).getUint32(2, true); }
  async alarmOff() { const r = await this.ask(69, [2, 1]); return !!r && r.result === 1; }
  async ecgStart(wrist) { this.finish('pausado para o ECG'); for (const [c, b] of [[123, [1, wrist]], [139, [1, 1]], [125, [1, 1]], [20, [0]], [124, [1, 2]]]) { const r = await this.ask(c, b, 4000); if (!r || r.result !== 1) { if (c === 20) continue; await this.ecgStop(); return { ok: false, cmd: c, result: r ? r.result : null }; } } return { ok: true }; }
  async ecgStop() { let ok = true; for (const [c, b] of [[124, [1, 1]], [125, [1, 0]], [139, [1, 0]]]) { const r = await this.ask(c, b, 4000); ok = ok && !!r && r.result === 1; } return ok; }
  async battery() { const r = await this.ask(26, [0]); if (!r || r.result !== 1 || r.body.length < 4) return null; const x = new DataView(r.body.buffer, r.body.byteOffset).getUint32(0, true); return x > 0 && x <= 100 ? x : null; }
  async worn() { const r = await this.ask(84, [1]); return r && r.result === 1 && r.body.length >= 4 ? r.body[3] === 1 : null; }
  async charger() { const r = await this.ask(151, [0]); return r && r.result === 1 ? pack151(r.body.subarray(1)) : null; } // em algumas versões só vem pelo evento 109
  live(on) { return this.ask(3, [on ? 1 : 0]); }
  beat() { clearTimeout(this.timer); if (this.hist) this.timer = setTimeout(() => this.finish('parou'), this.idle); }
  finish(why, err) { if (!this.hist) return; clearTimeout(this.timer); const h = this.hist; this.hist = null; h({ why, err: err && String(err.message || err), ...this.tot }); }
  async history() { this.reset(); const done = new Promise(r => { this.hist = r; }); this.beat(); const a = await this.ask(22, [0]); if (a && (a.result === 0 || a.result === 3)) this.finish('recusado'); return done; }
}
root.Pulse = { histParado, somaPulso, semRegistro, desde, PARADO, ZERADO, fusos, fusoVe, juntaFusos, carimbo, diaEm, horaN, meioN, fusoN, desvio, curto, viagem, juntos, noitesBase, falaSinais, JUNTAS, empacota, desempacota, metros, linha, subida, parado, passoTrecho, trechos, deriva, compara, doRelogio, casaRel, porSegundo, cochilo, juntaCochilos, noite, passoMin, perfil, atividades, parecida, cobre, encaixa, uneAtiv, recupera, resumoAtiv, fwRuim, montar, treinoDe, nextWake, plan, META, cafe, fundo, fundoDe, isoDe, naHora, diaDaNoite, nightStudy, doses, autoHabits, tempMin, pressClass, pressMean, pressLinks, quant, sleepScore, sleepNeed, pack151, SVC, CH, command, Assembler, parse, hello, heartRate, crc16, crc32, pack, unpack, merge, SZ, rmssd, breaths, minutes, findSleep, procuraSono, marcaDe, MARCA, dormindo, stages, naps, drop, training, signals, tension, effects, acordar, week, resumo, licao, falaLicao, segunda, minDia, volta24, MINSEM, KSEM, daysAgo, summarize, baseline, readiness, efforts, coach, autonomy, load, mean, median, clamp, Strap };
})(typeof window !== 'undefined' ? window : globalThis);
