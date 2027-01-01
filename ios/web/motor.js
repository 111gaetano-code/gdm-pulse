// GDM Pulse, motor do app de iPhone. Roda fora da tela, dentro do app, e continua vivo com a tela apagada.
// Quem fala com o Bluetooth é o Radio.swift; aqui ficam a conversa com a pulseira, a gravação e os cálculos.
(function (root) {
'use strict';
root.GDMMotor = function (H, P) {
if (typeof root.setTimeout !== 'function') { let n = 0; const T = new Map(); root.setTimeout = (f, ms) => { n++; T.set(n, f); H.timer(n, Math.max(0, ms || 0)); return n; }; root.clearTimeout = i => { T.delete(i); }; root.gdmTick = i => { const f = T.get(i); T.delete(i); if (f) f(); }; }
const A64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', R64 = new Uint8Array(128); for (let i = 0; i < 64; i++) R64[A64.charCodeAt(i)] = i;
const b64 = b => { const o = []; let s = ''; for (let i = 0; i < b.length; i += 3) { const x = b[i] << 16 | (b[i + 1] || 0) << 8 | (b[i + 2] || 0); s += A64[x >> 18] + A64[x >> 12 & 63] + (i + 1 < b.length ? A64[x >> 6 & 63] : '=') + (i + 2 < b.length ? A64[x & 63] : '='); if (s.length > 8000) { o.push(s); s = ''; } } o.push(s); return o.join(''); };
const un64 = s => { const e = s.endsWith('==') ? 2 : s.endsWith('=') ? 1 : 0, n = s.length / 4 * 3 - e, b = new Uint8Array(n); for (let i = 0, j = 0; i < s.length; i += 4) { const x = R64[s.charCodeAt(i)] << 18 | R64[s.charCodeAt(i + 1)] << 12 | (R64[s.charCodeAt(i + 2)] || 0) << 6 | (R64[s.charCodeAt(i + 3)] || 0); if (j < n) b[j++] = x >> 16; if (j < n) b[j++] = x >> 8 & 255; if (j < n) b[j++] = x & 255; } return b; };
const HX = [...Array(256)].map((_, i) => i.toString(16).padStart(2, '0')), hex = b => { let s = ''; for (const x of b) s += HX[x]; return s; }, unhex = s => { const b = new Uint8Array(s.length / 2); for (let i = 0; i < b.length; i++) b[i] = parseInt(s.substr(2 * i, 2), 16); return b; };
const two = n => String(n).padStart(2, '0'), iso = d => d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()), at = (s, h) => P.naHora(s, h * 60), shift = (s, n) => { const [y, m, d] = s.split('-').map(Number); return iso(new Date(y, m - 1, d + n)); };
const hm = t => { const m = P.minDia(t); return two(Math.floor(m / 60)) + ':' + two(m % 60); }, dia = t => { const d = P.diaEm(t), h = iso(new Date()); return d === h ? 'hoje' : d === shift(h, -1) ? 'ontem' : +d.slice(8) + '/' + +d.slice(5, 7); }, dur = m => Math.floor(m / 60) + 'h' + two(Math.round(m % 60)), mil = n => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
const nap = t => new Promise(r => root.setTimeout(r, t)), msg = e => e && e.message ? e.message : String(e);

/* ---------- gravação ---------- */
const faixaSes = new Map(); // começo e fim de cada sessão, para não reler as sessões inteiras
const get = (s, k) => { const t = H.load(s, String(k)); return t == null || t === '' ? undefined : JSON.parse(t); };
const put = (s, k, v) => { if (!H.save(s, String(k), JSON.stringify(v))) throw new Error('o iPhone não gravou ' + s); if (s === 'sessions') faixaSes.delete(String(k)); };
const keys = s => JSON.parse(H.keys(s) || '[]');
const lines = get('kv', 'log') || []; let sujo = 0;
const log = t => { lines.push(iso(new Date()).slice(5) + ' ' + new Date().toTimeString().slice(0, 8) + ' ' + t); if (lines.length > 400) lines.splice(0, 100); if (++sujo > 15) { sujo = 0; try { put('kv', 'log', lines); } catch { } } H.log(t); };
const emit = o => { if (M.vis) H.emit(JSON.stringify(o)); else M.perdeu = true; };
let cfg = { max: 190, need: 480 }, fixes = {}, pul = { bat: null, chg: null, worn: null, sync: null, log: [] }, dias = null;
const leCfg = () => { cfg = { max: 190, need: 480, ...(get('kv', 'cfg') || {}) }; fixes = get('kv', 'fixes') || {}; };
// Os fusos por onde ele passou (P.fusoVe no core.js). Cada mudança que o iPhone mostra vira uma linha em kv/fusos, e cada noite leva o dela.
P.fusos(get('kv', 'fusos') || []);
let fusoNovo = 0; function olhaFuso() { const era = P.fusos().length; if (!P.fusoVe(Date.now() / 1000)) return false; const l = P.fusos(); try { put('kv', 'fusos', l); } catch (e) { log('fuso: ' + msg(e)); } emit({ k: 'fusos', l }); if (era) fusoNovo = 1; return era > 0; }
const todos = () => { if (!dias) { dias = new Map(); for (const k of keys('days')) { const d = get('days', k); if (d) dias.set(d.date, d); } } return dias; };
const gravaPul = () => { put('kv', 'pul', pul); emit({ k: 'pul', pul }); };
function hora(h) { const s = H.loadB64('hours', String(h)); if (!s) return []; const b = un64(s), r = P.merge(P.unpack(b), []); if (b.length > r.length * P.SZ * 1.3) H.saveB64('hours', String(h), b64(P.pack(r))); return r; }
function ler(a, z) { const out = []; for (let h = Math.floor(a / 3600); h < Math.ceil(z / 3600); h++) for (const r of hora(h)) if (r.ts >= a && r.ts < z) out.push(r); return out; }
const tocados = new Set(get('kv', 'tocados') || []), vesperas = new Set(get('kv', 'vesperas') || []); // vesperas: chegaram registros das 3 primeiras horas do dia seguinte, e um treino começado antes da meia-noite pode ter acabado ali
async function guarda(recs) { const by = new Map(); for (const r of recs) { const h = Math.floor(r.ts / 3600); (by.get(h) || by.set(h, []).get(h)).push(r); } const v = new Set(); let n = tocados.size; for (const [h, a] of by) { const d = P.diaEm(h * 3600); tocados.add(d); tocados.add(shift(d, 1)); if (h * 3600 - at(d, 0) < 10800) v.add(shift(d, -1)); } if (tocados.size !== n) put('kv', 'tocados', [...tocados]); const nv = vesperas.size; for (const d of v) vesperas.add(d); if (vesperas.size !== nv) put('kv', 'vesperas', [...vesperas]); let q = null; for (const r of recs) if (r.temp != null && (!q || r.ts > q.ts)) q = r; for (const [h, a] of by) if (!H.append('hours', String(h), b64(P.pack(a)))) throw new Error('o iPhone não gravou os registros'); for (const h of by.keys()) tcache.delete(h); if (q && q.ts > ((pul.temp || {}).t || 0) && q.ts < Date.now() / 1000 + 300) { pul.temp = { t: q.ts, v: q.temp, aux: q.aux || [] }; emit({ k: 'temp', ...pul.temp }); } }
/* ---------- a noite só ganha nota quando acaba ----------
   No registro do dia: ab = { ate, dorme, de, on } enquanto a noite não fechou (sem nota nenhuma). Depois, f é até onde ela vale, e o que chegar mais tarde não muda a nota.
   parc: a pulseira parou de registrar no meio. mao: ele pediu a nota antes. mud: por que a nota mudou depois de vista ('voltou' a dormir, 'chegou' o resto ou 'prova': saiu o tempo em que ele só estava parado).
   quieto = [de, até]: não houve sono, mas ele ficou parado esse tempo todo. Só serve para a tela explicar.
   Correção com começo igual ao fim, fixes[d] = [t, t], quer dizer "até t eu não dormi": o que veio antes não conta, e o app segue procurando sozinho dali em diante.
   Dia antigo, calculado antes disto existir, continua como estava. */
const confere = new Set(get('kv', 'confere') || []); // noites que a atualização mandou conferir pela regra nova. Só elas podem dizer 'prova': numa noite comum, os registros chegarem de outro jeito também encolhe a conta, e a frase sairia à toa
const SONO = ['start', 'end', 'lat', 'bed', 'asleep', 'awake', 'rhr', 'hrv', 'resp', 'temp', 'curve', 'st'], forca = new Set(), ESPERA = 43200;
const respondeu = ate => (pul.sync || 0) / 1000 >= ate + 1200 || (negou / 1000 >= ate + 1200 && Date.now() / 1000 - ate > 21600); // a pulseira entregou tudo bem depois do último registro e não havia mais nada. Recusa só conta depois de 6 horas
// O que o app sabe do sono dele, para a conta exigir prova. pul.mk: a pulseira já marcou sono neste aparelho, então noite sem marca nenhuma é noite acordado. rhr: o repouso de costume.
let olhouMk = false; const marcaSono = m => { if (!pul.mk && P.marcaDe(m) >= P.MARCA) { pul.mk = 1; put('kv', 'pul', pul); } };
function sabeSono(d) { if (!pul.mk && !olhouMk) { olhouMk = true; const hj = iso(new Date()); for (let i = 0; i < 10 && !pul.mk; i++) marcaSono(P.minutes(ler(at(shift(hj, -i), 0), at(shift(hj, -i), 10)))); } const v = lista().filter(x => x.rhr && x.date < d && x.date >= shift(d, -30)).map(x => x.rhr); return { sabe: !!pul.mk, rhr: v.length >= 3 ? P.median(v) : cfg.rhr || null }; }
const naoDormiu = d => { const f = fixes[d]; return f && f[1] <= f[0] ? f[0] : 0; }, cruza = (a, o) => !!(a && a.start && o.start && Math.min(a.end, o.end) - Math.max(a.start, o.start) > 1800);
// Das 18h da véspera às 15h. Se às 15h ele ainda dormia, vai até as 18h, quando começa a noite seguinte.
function lerNoite(d) { const z = at(d, 15), n = ler(at(shift(d, -1), 18), z); return n.length && P.dormindo(P.minutes(n.filter(r => r.ts >= z - 900)), z) ? n.concat(ler(z, at(d, 18))) : n; }
function resumeDia(d, n, t, hj) {
  const a = todos().get(d), agora = Date.now() / 1000, nao = naoDormiu(d), fx = nao ? null : fixes[d]; if (fx) { const o = P.summarize(d, n, t, cfg, fx); if (o.asleep != null) { if (a && a.f) Object.assign(o, { f: a.f, ...(a.vista ? { vista: 1 } : {}) }); return o; } }
  if (nao) n = n.filter(r => r.ts >= nao); const M1 = P.minutes(n); marcaSono(M1); const so = sabeSono(d), conta = l => { const o = P.summarize(d, l, t, cfg, null, so); if (nao && o.naps) o.naps = o.naps.filter(c => c.t >= nao); return o; };
  if (d < hj && a && a.asleep != null && !a.f) return conta(n);
  const q = P.noite(M1, at(d, 4), a && a.f && !a.parc ? a.f : 0, so), passou = agora - q.ate > ESPERA || (d < hj && ultimoReg() > at(d, 15)), fim = passou || respondeu(q.ate), era = a && a.f ? P.findSleep(M1.filter(e => e.t < a.f), null, so) : null; let f = q.f, parc = 0, mao = 0; // era: o que o fechamento guardado vale pela regra de agora
  if (!f && era) { f = a.f; parc = a.parc; mao = a.mao; } else if (!f && q.s && forca.has(d)) { f = q.ate; mao = 1; } else if (!f && q.s && fim) { f = q.ate; parc = 1; } else if (f && a && a.f === f) mao = a.mao;
  if (f) { const o = conta(n.filter(r => r.ts < f)); o.f = f; if (parc) o.parc = 1; if (mao) o.mao = 1; if (a && a.vista && cruza(a, o)) { o.vista = 1; const prova = confere.has(d) && era && !a.fix && a.asleep - era.asleep > 15, /* só quando encolheu com os mesmos registros: registro que chega depois só aumenta a noite */ m = prova ? 'prova' : a.f !== f ? a.parc || a.mao ? 'chegou' : 'voltou' : a.mud; if (m) o.mud = m; } return o; }
  const o = conta(n); if (q.s || (d === hj && agora > at(d, 4) && q.ate && q.ate < Math.min(agora - 1800, at(d, 12)) && !fim)) { for (const k of SONO) delete o[k]; o.ab = { ate: q.ate, dorme: q.s ? q.s.asleep : 0, ...(q.s ? { de: q.s.start } : {}), on: agora - q.ate < 1800 ? 1 : 0 }; } else if (q.quieto) o.quieto = [q.quieto.de, q.quieto.ate]; return o;
}
// A noite guardada não era sono: sai também o que nasceu dela, para a noite de verdade começar do zero.
function desfazNoite(a, o) {
  if (!a || !a.start || a.src === 'whoop' || cruza(a, o)) return; const d = a.date, A = get('kv', 'acordou') || {}; log(`noite de ${d} refeita: ${hm(a.start)} a ${hm(a.end)} não era sono`);
  if (A[d] && !(o.end && A[d].t >= o.end)) { delete A[d]; put('kv', 'acordou', A); emit({ k: 'acordou' }); } if (d !== iso(new Date())) return; H.unnotify('sinais'); H.unnotify('manha'); if (pul.manha === d || pul.sinais === d) { if (pul.manha === d) pul.manha = null; if (pul.sinais === d) pul.sinais = null; gravaPul(); }
}
// Sem registro novo ninguém recalcula: daqui a noite fecha quando a pulseira já respondeu que não tem mais nada, ou depois de 12 horas de espera.
const noiteAberta = () => { const hj = iso(new Date()); return [hj, shift(hj, -1)].filter(d => (todos().get(d) || {}).ab); };
async function fechaNoite() { const n = Date.now() / 1000, L = noiteAberta().filter(d => { const { ate } = todos().get(d).ab; return respondeu(ate) || n - ate > ESPERA; }); if (!L.length) return; for (const d of L) tocados.add(d); await calcula(); }
async function calcula() { const hj = iso(new Date()), lista = [...tocados].sort(); let mudou = 0; for (const d of lista) { if (d <= hj) { const n = lerNoite(d), t = ler(at(d, 0), at(shift(d, 1), 0)); if (n.length || t.length) { const a = todos().get(d), o = P.carimbo(resumeDia(d, n, t, hj)), meus = doDiaC(d); if (meus.length) o.naps = P.juntaCochilos(o.naps, meus, o.start ? [o.start, o.end] : null); if (o.asleep != null || o.load != null || o.ab || (a && a.f)) { desfazNoite(a, o); put('days', d, o); todos().set(d, o); mudou++; manha(o); sinais(o); } refazRel(d); procura(d); } await nap(0); } tocados.delete(d); confere.delete(d); } put('kv', 'tocados', [...tocados]); if (get('kv', 'confere')) H.save('kv', 'confere', confere.size ? JSON.stringify([...confere]) : ''); if (vesperas.size) { for (const d of [...vesperas].sort()) if (!lista.includes(d)) procura(d); vesperas.clear(); H.save('kv', 'vesperas', ''); } if (mudou) { emit({ k: 'dias' }); agenda(); } return mudou; }

/* ---------- temperatura: média por minuto, com cada hora guardada depois de lida ---------- */
const tcache = new Map(), thora = h => { if (!tcache.has(h)) tcache.set(h, P.tempMin(hora(h))); return tcache.get(h); };
let tvez = 0; const tempCiclo = v => { if (v !== tvez || !M.vis) return; root.setTimeout(() => tempCiclo(v), root.GDM_TEMP || 45000); if (M.pronta && !sinc && !ecg) sync(true, true); };

/* ---------- avisos no celular ---------- */
const lista = () => { const hj = iso(new Date()); return [...todos().values()].filter(d => d.date <= hj); }, // voando para o oeste, o dia de amanhã pode ter começado antes do pouso. Ele fica guardado até chegar aqui também
   avisa = (id, t, x, s, cat) => H.notify(id, t, x, s, cat || '');
// Deixa marcados os avisos das próximas noites: a pergunta do dia, a hora de deitar e o despertar.
function agenda() { olhaFuso(); avisosNoite(); avisoSemana(); acertaD(); }
function avisosNoite() { agendaMc(); const n = Date.now() / 1000, on = cfg.avisos !== false, L = lista(), D = get('kv', 'diary') || {}; let base = n; for (let i = 0; i < 7; i++) { for (const k of ['check', 'deitar', 'acordar']) H.unnotify(k + i); if (!on) continue; const p = P.plan(cfg, L, base), hj = P.daysAgo(P.isoDe(new Date(n * 1000)), -i);
    const q = cfg.checkH != null || !p ? P.naHora(p ? P.diaDaNoite(p.bed) : hj, cfg.checkH ?? 1320) : p.bed - 45 * 60; if (cfg.check !== false && q > n + 30 && !(D[P.diaDaNoite(q)] || {}).feito) avisa('check' + i, 'Como foi o seu dia?', 'Bebida, treino, café. Leva 20 segundos, e o app cruza com a sua noite.', q - n, 'pergunta');
    if (p) { if (cfg.lembrar !== false && p.src !== 'costume' && p.bed - 1200 > n + 30) avisa('deitar' + i, `Deite até ${hm(p.bed)}`, `Para acordar às ${hm(p.wake)} com ${dur(p.alvo)} de sono.`, p.bed - 1200 - n); if (cfg.despertar && p.src !== 'costume' && p.wake > n + 30 && !tq.marc.includes(p.wake)) avisa('acordar' + i, 'Hora de acordar', `São ${hm(p.wake)}.`, p.wake - n); base = p.wake + 60; } } }
// A pulseira guarda um alarme só. Quem decide qual é esta conta, sempre a partir do que está guardado: o que vier primeiro entre o despertar da manhã e o cochilo em andamento.
// Por isso cancelar, reconectar ou reabrir o app sempre devolve o da manhã. alInc: um comando saiu e a pulseira ainda não confirmou, então ninguém sabe qual alarme está nela e é preciso mandar de novo.
// A conta olha 60 segundos para trás porque o nextWake pula o que falta menos de 1 minuto: sem isso, o alarme de hoje era trocado pelo de amanhã na última hora.
const manhaAl = n => { const p = cfg.despertar ? P.nextWake(cfg, n - 60) : null; return p && p.ts > n ? p.ts : null; }, querAl = n => { const m = manhaAl(n), c = coch && coch.alvo > n ? coch.alvo : null; return m && c ? Math.min(m, c) : m || c; };
/* ---------- despertador do iPhone (AlarmKit, no Despertador.swift) ----------
   Toca no silencioso e com Foco, com o app fechado ou a pulseira longe. É outro alarme, separado do da pulseira: o cochilo segura e devolve o dela e não encosta neste.
   cfg.toca = { on, mais }: mais são os minutos de espera depois da pulseira, para ela acordar antes, sem barulho. Sem a vibração ligada não há espera.
   Ficam marcadas no iPhone as próximas 7 manhãs, em hora exata: querD diz quais, acertaD manda, e tq guarda o que o iPhone respondeu que tem. Só o que ele confirmou aparece como marcado e tira o aviso comum.
   pul.jaAc: o despertar em que ele já levantou antes de o iPhone tocar. */
let tq = { pode: null, marc: [], toca: [], erro: '' }, nD = 0, aD = null, dD = false, provaD = 0; const esperaD = new Map();
const desp = (op, a = {}, ms = 20000) => new Promise((ok, no) => { if (!H.desp) return no(new Error('sem')); const id = ++nD, t = root.setTimeout(() => { esperaD.delete(id); no(new Error('o iPhone não respondeu')); }, ms); esperaD.set(id, (r, e) => { root.clearTimeout(t); e ? no(new Error(e)) : ok(JSON.parse(r)); }); H.desp(id, op, JSON.stringify(a)); });
const adiaD = () => cfg.despertar && cfg.toca && [5, 10].includes(cfg.toca.mais) ? cfg.toca.mais : 0, ligaD = () => !!(cfg.toca && cfg.toca.on), estadoD = () => ({ ...tq, mais: adiaD() });
function querD(n) { const q = [], ad = adiaD() * 60; if (!ligaD()) return q; for (let i = 0, b = n - ad - 60; i < 7; i++) { const w = P.nextWake(cfg, b); if (!w) break; b = w.ts; if (w.ts + ad > n + 2 && w.ts !== pul.jaAc) q.push(w.ts + ad); } return q; }
const vezD = n => { const ad = adiaD() * 60, w = ligaD() && ad ? P.nextWake(cfg, n - ad - 60) : null; return w && w.ts <= n && w.ts !== pul.jaAc ? w.ts : null; }; // a pulseira já vibrou e o iPhone ainda vai tocar
function poeD(e) { const era = JSON.stringify(tq), m = JSON.stringify(tq.marc); tq = { ...tq, ...e }; if (JSON.stringify(tq) === era) return; if (JSON.stringify(tq.marc) !== m) { log(tq.marc.length ? `iPhone vai tocar ${dia(tq.marc[0])} ${hm(tq.marc[0])}, ${tq.marc.length} marcados` : 'iPhone sem despertador marcado'); avisosNoite(); } emit({ k: 'desp', ...estadoD() }); }
function acertaD() { if (!H.desp) return Promise.resolve(); if (aD) { dD = true; return aD; } return aD = (async () => { try { do { dD = false; poeD(await desp('acerta', { ts: querD(Date.now() / 1000) })); } while (dD); } catch (e) { log('despertador do iPhone: ' + msg(e)); poeD({ marc: [], erro: msg(e) }); } finally { aD = null; } })(); }
// Dois toques na pulseira: param o iPhone que está tocando ou, se ele ainda ia tocar, avisam que já levantou.
function jaD() { const w = vezD(Date.now() / 1000); if (!w) return false; pul.jaAc = w; gravaPul(); log('já acordou: o iPhone não toca'); acertaD(); return true; }
function toqueD() { if (!H.desp || !(ligaD() || Date.now() - provaD < 3e5) || jaD()) return; desp('para').then(poeD).catch(e => log('despertador do iPhone: ' + msg(e))); }
const opsD = {
  despVe: estadoD, despEstado: async () => { try { poeD(await desp('estado')); } catch { } return estadoD(); },
  despPede: async () => { log('pedindo a permissão de alarmes'); try { poeD(await desp('pede', {}, 6e5)); } catch (e) { log('despertador do iPhone: ' + msg(e)); } log('permissão de alarmes: ' + tq.pode); await acertaD(); return estadoD(); },
  despTesta: async () => { provaD = Date.now(); const e = await desp('testa', { seg: 10 }); poeD(e); return e.pode; },
  despPara: async () => { poeD(await desp('para')); return estadoD(); }, despJa: async () => { jaD(); await acertaD(); return estadoD(); }, despAjustes: async () => { await desp('ajustes'); return true; } };
let armando = null, denovo = false, soltou = false, tentAl = 0;
function arma(solta) { if (solta) soltou = true; if (armando) { denovo = true; return armando; } return armando = (async () => { try { do { denovo = false; await arma1(); } while (denovo); } finally { armando = null; } })(); }
async function arma1() {
  const solta = soltou; soltou = false; if (!strap || !M.pronta || ecg) return; const n = Date.now() / 1000, quer = querAl(n), tem = pul.alarme > n ? pul.alarme : null, tocou = Math.max(pul.alarme && pul.alarme <= n ? pul.alarme : 0, coch && coch.alvo <= n ? coch.alvo : 0), m = manhaAl(n), tocando = tocou && n - tocou < (m && m - tocou < 120 ? 20 : 90);
  if (tocando && !solta) return; // acabou de tocar, mesmo que a pulseira não tenha confirmado: mexer agora poderia calar a vibração. Com o da manhã logo depois, espera menos
  if (quer === tem && !pul.alInc && !(tocando && solta)) return voltouAl(quer);
  pul.alInc = 1; put('kv', 'pul', pul); try { if (quer) { const r = await strap.alarm(quer); pul.alarme = r === quer ? quer : null; pul.alarmeErro = r !== quer; if (r === quer) pul.alInc = 0; log(r === quer ? `alarme armado para ${dia(quer)} ${hm(quer)}` : 'a pulseira não confirmou o alarme'); } else { const ok = await strap.alarmOff(); if (ok) { pul.alarme = null; pul.alInc = 0; } pul.alarmeErro = !ok; } if (!pul.alInc) { tentAl = 0; voltouAl(quer); } gravaPul(); } catch (e) { log('alarme: ' + msg(e)); }
}
const FR = { forcar: 'pode forçar', manter: 'mantenha o ritmo', leve: 'pegue leve' };
function manha(o) { const n = new Date(), h = n.getHours(); if (cfg.avisos === false || o.date !== iso(n) || o.asleep == null || pul.manha === o.date || h < 4 || h >= 14 || n / 1000 - o.end < 1200) return; const r = P.readiness(o, [...todos().values()], cfg); pul.manha = o.date; gravaPul(); const sn = P.sleepScore(o, [...todos().values()], cfg); if (o.mao) return; if (cfg.acordou !== false && !o.vista && n / 1000 - o.end < 28800 && !(get('kv', 'acordou') || {})[o.date]) return avisa('manha', 'Como você acordou?', 'Sua noite está pronta. Responda antes de ver a nota.', 0); /* o aviso não pode entregar a nota antes da resposta */ const j = tresDe(o); if (j) { pul.sinais = o.date; gravaPul(); return avisa('manha', j.t, `${j.s} Prontidão ${r.score}, alivie o treino hoje.`, 0); } avisa('manha', r.score != null ? `Prontidão ${r.score}: ${FR[r.tag]}` : `Nota do sono: ${sn.score}`, `Você dormiu ${dur(o.asleep)}.` + (o.parc ? ` A pulseira só registrou até ${hm(o.f)}.` : o.hrv ? ` HRV ${o.hrv} ms, repouso ${o.rhr} bpm.` : ''), 0); }
/* Os três sinais juntos (P.juntos). Só um aviso por noite: vai no lugar do da manhã quando a nota já pode aparecer. Com a pergunta da manhã esperando, ele entregaria a noite:
   fica marcado para quando ela deixa de valer, 8 horas depois de acordar, e some se ele abrir a nota antes. Com o app aberto quem mostra é a tela. pul.sinais é o dia já avisado ou marcado. */
const tresDe = o => { if (cfg.avisos === false || cfg.sinais === false) return null; const j = P.juntos(o, lista(), cfg); if (!j.tres) return null; const f = P.falaSinais(j.out); return { t: f.t, s: f.s + (j.seq > 1 ? `, pela ${j.seq}ª noite seguida.` : '.') }; };
function sinais(o) {
  const n = Date.now() / 1000; if (!o || o.date !== iso(new Date())) return; const j = o.vista ? null : tresDe(o); if (!j) { H.unnotify('sinais'); if (pul.sinais === o.date && pul.sinT > n) { pul.sinais = null; gravaPul(); } return; }
  const espera = cfg.acordou !== false && !(get('kv', 'acordou') || {})[o.date], t = espera ? o.end + 28800 : n, x = `${j.s} Alivie o treino hoje.`, hora = new Date(t * 1000).getHours(), dia1 = P.diaEm(t) === o.date && hora >= 4 && hora < 22;
  if (t > n + 30) { if (!dia1) return H.unnotify('sinais'); avisa('sinais', j.t, x, t - n); pul.sinais = o.date; pul.sinT = t; gravaPul(); } else if (pul.sinais !== o.date && dia1 && !M.vis && n - o.end >= 1200) { avisa('sinais', j.t, x, 0); pul.sinais = o.date; pul.sinT = 0; gravaPul(); }
}
const sinaisHoje = () => sinais(todos().get(iso(new Date())));
/* Resumo da semana (P.resumo), domingo às 19h: depois das corridas e antes da pergunta da noite. Fica marcado assim que a semana tem 4 noites, para sair mesmo com o app fechado, e por isso só leva a lição quando
   a conta é do próprio domingo. Se a pulseira só chegou perto domingo à noite, sai na hora, até 21h30. pul.semana é a semana já avisada ou marcada, pul.semT a hora do aviso. Desliga em cfg.semana. */
function avisoSemana() {
  const n = Date.now() / 1000, d = new Date(n * 1000), hj = iso(d), seg = P.segunda(hj), dom = P.daysAgo(seg, -6), t = P.naHora(dom, 1140), h = d.getHours() + d.getMinutes() / 60, solta = () => { H.unnotify('semana'); if (pul.semana === seg && pul.semT > n) { pul.semana = null; gravaPul(); } }; if (cfg.avisos === false || cfg.semana === false) return solta();
  const AC = get('kv', 'acordou') || {}, esconde = o => cfg.acordou !== false && o.date === hj && !o.vista && !AC[hj] && o.end && o.end + 28800 > t, L = lista().map(o => esconde(o) ? { ...o, asleep: null } : o), x = { hoje: hj, h: hj === dom ? Math.max(18, h) : h, fora: new Set(leAt().l.filter(a => a.r && a.r.src === 'relogio').map(a => P.diaEm(a.t0))) }; // a noite de hoje não pode aparecer antes de "Como você acordou?"
  const D = get('kv', 'diary') || {}, r = P.resumo(L, D, cfg, seg, x); if (r.falta) return solta(); const l = hj === dom ? P.licao(L, D, cfg, r, x) : null, sai = s => { avisa('semana', 'Seu resumo da semana', l ? P.falaLicao(l, r, cfg).t + '. Toque para ver a semana inteira.' : 'Veja o que mudou contra a anterior, e uma lição para a próxima.', s); pul.semana = seg; pul.semT = s ? t : 0; gravaPul(); };
  if (t > n + 30) return sai(t - n); if (hj === dom && pul.semana !== seg && !M.vis && h < 21.5) sai(0);
}
function bateria(b) { if (b == null) return; pul.bat = Math.round(b); const n = Math.round(Date.now() / 1000), l = pul.log[pul.log.length - 1]; if (!l || l[1] !== pul.bat || n - l[0] > 3600) pul.log = pul.log.concat([[n, pul.bat]]).slice(-400); if (pul.bat > 30) pul.av = 0; if (pul.bat <= 15 && !pul.av && !pul.chg && cfg.avisos !== false) { pul.av = 1; avisa('bateria', `Pulseira com ${pul.bat}% de bateria`, 'Carregue antes de dormir para não perder a noite.', 0); } gravaPul(); }

/* ---------- conexão ---------- */
const M = { vis: false, link: false, step: {} }; let coch = get('kv', 'cochilo') || null; if (coch && coch.arm) { coch = null; H.save('kv', 'cochilo', ''); } let strap = null, ger = 0, ids = 0, fila = Promise.resolve(), sinc = null, ultima = 0, ses = null, teto = { hi: 0, last: 0 }, ecg = null, vivoLigado = false; const espera = new Map();
const set = (k, s, t, mudo) => { M.step[k] = { s, t }; if (!mudo) log(k + ': ' + t); emit({ k: 'step', id: k, s, t }); };
const pede = (f, ms = 20000) => new Promise((ok, no) => { const id = ++ids, t = root.setTimeout(() => { espera.delete(id); no(new Error('a pulseira não respondeu')); }, ms); espera.set(id, e => { root.clearTimeout(t); espera.delete(id); e ? no(new Error(e)) : ok(); }); f(id); });
const envia = b => fila = fila.catch(() => { }).then(() => { if (!M.link) throw new Error('desconectada'); return pede(id => H.send(id, hex(b)), 45000); });
const PAREAR = 'Para parear: 1) nos Ajustes do iPhone, Bluetooth, toque no "i" ao lado da WHOOP e em Esquecer Este Dispositivo, se ela aparecer; 2) toque várias vezes na pulseira até a luz piscar azul; 3) volte aqui, toque em Conectar e aceite o pedido de emparelhar.';
M.sent = (id, e) => { const f = espera.get(id); if (f) f(e || null); };
M.despR = (id, r, e) => { const f = esperaD.get(id); if (f) { esperaD.delete(id); f(r || null, e || null); } }; M.despMuda = () => { acertaD(); };
M.radio = (s, t) => set('radio', s, t);
M.info = (u, t) => { t = String(t).replace(/\0/g, ''); M.dev = { ...(M.dev || {}), [u]: t }; if (u === '2A26' || u === '2A27') { const fw = M.dev['2A26'], hw = M.dev['2A27'], ruim = P.fwRuim(fw); if (fw) set('fw', ruim ? 'al' : 'ok', 'Firmware ' + fw + (hw ? ', ' + hw : '') + (/^WS50/.test(hw || '') ? '. Parece ser a WHOOP MG' : '') + (ruim ? '. Há relatos de histórico bloqueado nesta versão' : '')); } };
function vivo(hr, rr) { if (!hr) return; if (!M.chegou) { M.chegou = true; set('vivo', 'ok', 'Chegando agora'); } emit({ k: 'live', hr, rr }); if (ses) { ses.data.push([Math.round(Date.now() / 1000), hr, ...rr]); if (ses.data.length % 60 === 0) put('kv', 'sesviva', ses); const n = Date.now(); if (cfg.teto && hr >= cfg.teto) { teto.hi ||= n; if (n - teto.hi >= (root.GDM_TETO ?? 5000) && n - teto.last > 60000) { teto.last = n; strap && strap.buzz(3).catch(() => { }); } } else teto.hi = 0; } }
function evento(x) { const agora = Date.now() / 1000; if (Math.abs(x.ts - agora) > 60) return; if (x.id === 14) toqueD(); if (x.id === 14 && coch && coch.st === 'tocou') fimC('toque'); if (x.id === 14 && ses) { ses.laps.push(x.ts); emit({ k: 'lap', t: x.ts }); } if (x.id === 9 || x.id === 10) { pul.worn = x.id === 9; gravaPul(); } if (x.id === 7 || x.id === 8) { pul.chg = x.id === 7; gravaPul(); } if (x.id === 21) { pul.chg = true; pul.pack = { ...(pul.pack || {}), on: true }; gravaPul(); carregador(); } if (x.id === 22) { pul.chg = false; if (pul.pack) pul.pack.on = false; gravaPul(); } if (x.id === 109 && x.pack) guardaPack(x.pack); if ([7, 8, 9, 10, 14, 21, 22, 56, 57, 58, 60, 109].includes(x.id)) log('evento ' + x.id); }
function guardaPack(p) { if (p.on) { pul.pack = { on: true, soc: Math.round(p.soc), t: Date.now() }; if (p.soc <= 15 && !pul.avc && cfg.avisos !== false) { pul.avc = 1; avisa('carregador', `Carregador com ${Math.round(p.soc)}%`, 'Coloque o carregador para carregar antes de viajar.', 0); } if (p.soc > 30) pul.avc = 0; } else if (pul.pack) pul.pack.on = false; gravaPul(); }
async function carregador() { try { const p = strap && await strap.charger(); if (p) guardaPack(p); } catch (e) { log('carregador: ' + msg(e)); } }
M.ready = async () => { const eu = ++ger, ok = () => eu === ger && M.link; M.link = true; M.chegou = false; fila = Promise.resolve(); set('radio', 'ok', 'Conectado'); emit({ k: 'link', on: true }); H.unnotify('longe'); vivoLigado = false;
  try {
    for (let i = 1; ; i++) { if (step('par') !== 'ok') set('par', 'ir', i === 1 ? 'Aceite o pedido de emparelhar, se aparecer' : `Aceite o pedido de emparelhar. Tentativa ${i} de 6`); try { await envia(P.command(1, 145, [1])); break; } catch (e) { log(`parear, tentativa ${i}: ${msg(e)}`); if (!ok()) return; if (i === 6) throw e; await nap(root.GDM_PAUSA || 2500); if (!ok()) return; } }
    await pede(id => H.subscribe(id), 30000); if (!ok()) return;
    strap = new P.Strap({ save: guarda, write: envia, on: (k, x) => { if (k === 'live') { M.proprio = true; vivo(x.hr, x.rr); } else if (k === 'progress') { if (x.chunks % 5 === 0 || M.vis) set('hist', 'ir', `${dur(x.recs / 60)} recebidas, até ${x.last ? dia(x.last) + ' ' + hm(x.last) : '--'}`, true); } else if (k === 'ecg') emit({ k: 'ecg', p: x }); else if (k === 'event') evento(x); } });
    let h = await strap.open(); if (!h && ok()) h = await strap.open(); if (!ok()) return; set('par', h ? 'ok' : 'al', h ? 'Pareada e respondendo' : 'Pareou, mas não respondeu ao nosso comando');
    if (h) { M.trava = h.lock; if (h.battery > 0 && h.battery <= 100) bateria(h.battery); if (step('fw') !== 'ok') { const r = P.fwRuim(h.fw); M.dev = { ...(M.dev || {}), '2A26': h.fw }; set('fw', r ? 'al' : 'ok', 'Firmware ' + h.fw + (r ? '. Há relatos de histórico bloqueado nesta versão' : '')); } const d = h.left ? Math.floor(h.left / 86400) : 0; log(`assinatura na pulseira: ${h.lock}, contador ${d} dias`); emit({ k: 'aviso', t: '' }); }
    const k = await strap.clock(); if (!ok()) return; set('relogio', k != null && Math.abs(k) < 5 ? 'ok' : 'al', k == null ? 'Sem resposta' : Math.abs(k) < 5 ? 'Certo' : `Diferença de ${k} s`);
    M.pronta = true; await estado(); await ajustaVivo(); tentAl = 0; await arma(); if (coch) laco(); root.setTimeout(() => { if (ok() && vivoLigado && !M.chegou) { H.hrOn(true); set('vivo', 'al', 'Nada chegou em 15 segundos. A pulseira está no pulso?'); } }, 15000); await sync(precisa());
  } catch (e) { if (eu !== ger) return; const t = msg(e); if (step('par') === 'ok') log('falhou: ' + t); else { set('par', 'al', 'Falhou: ' + t); emit({ k: 'aviso', t: PAREAR }); H.drop(); } } };
const step = k => (M.step[k] || {}).s;
M.gone = t => { ger++; M.link = false; M.pronta = false; M.proprio = false; vivoLigado = false; for (const f of [...espera.values()]) f('desconectada'); if (strap) { strap.finish('desconectou'); strap = null; } ecg = null; set('radio', 'ir', (t ? t + '. ' : '') + 'Reconecta sozinha quando chegar perto'); pul.worn = null; emit({ k: 'link', on: false }); if (cfg.avisos !== false) avisa('longe', 'Pulseira longe do iPhone', 'Sem conexão há 8 horas. Ela guarda os dados e entrega quando você chegar perto.', 8 * 3600); };
M.data = (ch, h) => { if (strap) strap.feed(ch, unhex(h)); M.wake(); if (coch) passoC(); };
M.hr = h => { if (!M.proprio && vivoLigado) { const b = unhex(h), x = P.heartRate(new DataView(b.buffer)); vivo(x.hr, x.rr); } };
async function estado() { const s = strap; if (!s) return; try { bateria(await s.battery()); const w = await s.worn(); if (w != null) { pul.worn = w; gravaPul(); } if (pul.chg !== false) await carregador(); } catch (e) { log('estado: ' + msg(e)); } }
// Batimento contínuo mantém o iPhone acordado para o app. Com a pulseira em 20% ou menos, só fica ligado se a tela ou uma sessão precisar.
async function ajustaVivo() { if (!strap || !M.pronta || ecg) return; const quer = M.vis || !!ses || !!coch || (cfg.continuo !== false && !(pul.bat != null && pul.bat <= 20 && !pul.chg)); if (quer === vivoLigado) return; vivoLigado = quer; if (!quer) M.chegou = false; try { await strap.live(quer ? 1 : 0); } catch (e) { log('ao vivo: ' + msg(e)); } }
let calc = 0; function sync(forcar, leve) { if (sinc) return sinc; if (!strap || !M.pronta || ecg) return Promise.resolve(null); const passou = Date.now() - ultima; if (!forcar && passou < 12 * 6e4 && (M.step.hist || {}).s === 'ok') return Promise.resolve(null);
  ultima = Date.now(); H.busy(true); const s = strap; sinc = (async () => { try { if (!leve) set('hist', 'ir', 'Pedindo à pulseira'); const r = await s.history(); if (!leve) log('histórico ' + JSON.stringify(r)); if (r.why === 'completo') { pul.sync = Date.now(); gravaPul(); }
    set('hist', r.recs ? r.why === 'erro' ? 'al' : 'ok' : r.why === 'completo' ? 'ok' : 'al', r.recs ? `${dur(r.recs / 60)} de dados, de ${dia(r.first)} ${hm(r.first)} a ${dia(r.last)} ${hm(r.last)}` + (r.why === 'completo' ? '' : '. Parou antes do fim, tento de novo sozinho') : r.why === 'completo' ? 'Em dia, nada novo' : r.err ? 'Erro: ' + r.err : 'Nada chegou', leve); if (!r.recs && M.trava === 'travada' && !keys('hours').length) emit({ k: 'aviso', t: 'Nenhum dado guardado chegou, e a pulseira diz que pede assinatura ativa da WHOOP. Este app não contorna esse bloqueio.' }); if (r.why !== 'completo') ultima = Date.now() - 10 * 6e4; if (!leve || Date.now() - calc > 6e5 || (M.vis && noiteAberta().length)) { calc = Date.now(); await calcula(); } await completa(); if (!r.recs && ['recusado', 'parou'].includes(r.why)) negou = Date.now(); await fechaNoite(); await fechaC(); montaMc(); fechaAt(); if (r.why === 'completo') cs.auto(); return r; } catch (e) { log('sincronizar: ' + msg(e)); return { why: 'erro', err: msg(e) }; } finally { sinc = null; H.busy(false); } })(); return sinc; }
// Mudou de fuso, ou entrou o horário de verão: despertadores e avisos vão para a hora daqui. Com fuso novo, os dias em volta da mudança também se refazem, porque começam e acabam em outra hora.
let fuso = new Date().getTimezoneOffset(); function veFuso() { olhaFuso(); const novo = fusoNovo, f = new Date().getTimezoneOffset(); fusoNovo = 0; if (!novo && f === fuso) return; fuso = f; log(`o fuso mudou${novo ? ` para ${P.fusos().at(-1)[1] || 'outro'}` : ''}: despertadores e avisos refeitos`); agenda(); arma(); if (!novo) return; const hj = iso(new Date()); for (const k of [-2, -1, 0]) if (todos().has(shift(hj, k))) tocados.add(shift(hj, k)); put('kv', 'tocados', [...tocados]); root.setTimeout(() => calcula().catch(e => log('cálculo: ' + msg(e))), 50); }
let cuidado = 0; M.wake = () => { const n = Date.now(); if (n - cuidado < 30000) return; cuidado = n; veFuso(); if (pul.alInc && M.pronta && !armando && tentAl < 6) { tentAl++; arma(); } const p = precisa(); if (M.pronta && !sinc && !ecg && n - ultima >= (p ? 2 : 15) * 6e4) estado().then(() => ajustaVivo()).then(() => arma()).then(() => sync(p)); };

/* ---------- sessão: o que faltar vem da memória da pulseira ---------- */
async function completa() { const f = get('kv', 'sesfalta') || []; if (!f.length) return; const resta = []; for (const t0 of f) { const s = get('sessions', t0); if (!s) continue; const tem = new Set(s.data.map(x => x[0])), novos = ler(s.t0, s.t1).filter(r => r.hr > 25 && !tem.has(r.ts)).map(r => [r.ts, r.hr, ...r.rr]); if (novos.length) { s.data = s.data.concat(novos).sort((a, b) => a[0] - b[0]); s.mem = (s.mem || 0) + novos.length; put('sessions', t0, s); emit({ k: 'sessoes' }); } if (s.data.length < (s.t1 - s.t0) * .9 && Date.now() / 1000 - s.t1 < 3 * 86400) resta.push(t0); } put('kv', 'sesfalta', resta); }

/* ---------- modo corrida: ele marca o horário, a pulseira guarda, e a sessão é montada quando os registros chegam ----------
   Os horários ficam em kv 'marcas' e só o motor grava ali. A sessão pronta vai para 'sessions', no mesmo formato das outras.
   m.r diz como está: n segundos com batimento de tot, fim quando não há mais o que esperar, hist quando a pulseira respondeu sem entregar aquele horário. */
const D14 = 14 * 86400; let negou = 0;
const leMc = () => get('kv', 'marcas') || [], gravaMc = l => put('kv', 'marcas', l.sort((a, b) => a.t0 - b.t0)), agoraMc = () => Date.now() / 1000, pronta = m => !!(m.r && m.r.fim);
const precisa = () => { const n = agoraMc(); return leMc().some(m => m.t1 < n - 5 && n - m.t1 < D14 && !pronta(m)); };
// Horário do último registro que já está no iPhone. A pulseira entrega do mais antigo para o mais novo: se ele passou do fim da sessão, o que ela tinha já veio.
const ultimoReg = () => { const n = agoraMc() + 60; for (const h of keys('hours').map(Number).filter(h => h * 3600 <= n).sort((a, b) => b - a)) { const r = hora(h).filter(x => x.ts <= n); if (r.length) return r[r.length - 1].ts; } return 0; };
const estadoMc = () => { const fw = (M.dev || {})['2A26'] || null; return { marcas: leMc(), ate: ultimoReg(), fw, ruim: P.fwRuim(fw) }; }, contaMc = () => emit({ k: 'marcas', ...estadoMc() }), tiraSes = m => { if (m.ses != null) { H.del('sessions', String(m.ses)); faixaSes.delete(String(m.ses)); emit({ k: 'sessoes' }); } };
const durMc = s => { const m = Math.round(s / 60); return m < 60 ? m + ' min' : dur(m); };
function montaMc(ids) {
  const l = leMc(), n = agoraMc(); if (!l.length) return; const alvo = l.filter(m => m.t1 <= n && (ids ? ids.includes(m.id) : n - m.t1 < D14 && (!pronta(m) || m.r.hist || (m.r.n < m.r.tot * .98 && n - m.t1 < 3 * 86400)))), ate = ultimoReg(), cede = []; let ses = false;
  for (const m of alvo) {
    const x = P.montar(ler(m.t0, m.t1), m.t0, m.t1), chegou = ate >= m.t1, hist = !chegou && Math.max(pul.sync || 0, negou) / 1000 >= m.t1 + 1200, fim = chegou || hist, v = m.r || {}, bom = fim && x.n >= 10, bpm = x.data.map(d => d[1]);
    m.r = { n: x.n, tot: x.tot, fim: fim ? 1 : 0, hist: hist ? 1 : 0, ate, em: v.fim && v.n === x.n ? v.em : Math.round(n), ...(bom ? { med: Math.round(P.mean(bpm)), pico: bpm.reduce((a, b) => Math.max(a, b), 0) } : {}) };
    if (bom && (m.ses == null || v.n !== x.n)) { let k = m.ses; if (k == null) for (k = m.t0; (s => s && s.marca !== m.id)(get('sessions', k)); k++); put('sessions', k, { t0: k, t1: m.t1, tipo: m.tipo, data: x.data, laps: [], mem: x.n, marca: m.id, cob: x.n / x.tot, furos: x.furos }); m.ses = k; ses = true; cede.push([m.t0, m.t1]); }
    if (fim && (!v.fim || (v.n < 10 && x.n >= 10))) { H.unnotify('corrida' + m.id); log(`modo corrida: ${x.n} de ${x.tot} s com batimento${hist ? ', histórico não veio' : ''}`); if (!M.vis && cfg.avisos !== false && n - m.t1 < 2 * 86400) { const c = x.n / x.tot; avisa('corrida' + m.id, bom ? `${m.tipo}: sessão montada` : hist ? `${m.tipo}: o histórico não veio` : `${m.tipo}: sem batimento`, bom ? `Média ${m.r.med} e pico ${m.r.pico} bpm.` + (c < .95 ? ` Batimento em ${durMc(x.n)} de ${durMc(x.tot)}.` : '') : hist ? 'A pulseira respondeu, mas não entregou esse horário. Abra para ver o que fazer.' : 'A pulseira não leu batimento nesse horário.', 0); } }
  }
  if (alvo.length) gravaMc(l); for (const f of cede) cedeAt(f); if (ses) emit({ k: 'sessoes' }); contaMc();
}
// Dois avisos por sessão marcada: 15 minutos antes, para conferir a pulseira, e 10 depois do fim, se ela ainda não tiver entregado.
function agendaMc() { const n = agoraMc(); let q = 0; for (const m of leMc()) { if (n - m.t1 > 3600 || pronta(m)) continue; const vale = cfg.avisos !== false && q++ < 12, poe = (id, t, a, b) => vale && t > n + 30 ? avisa(id, a, b, t - n) : H.unnotify(id); poe('corrida-antes' + m.id, m.t0 - 900, `${m.tipo} às ${hm(m.t0)}`, 'Pulseira no pulso e bem presa. O iPhone pode ficar no box.'); if (!vale || m.t1 + 600 > n + 30) poe('corrida' + m.id, m.t1 + 600, `${m.tipo} terminou`, 'Chegue com a pulseira perto do iPhone. Eu baixo o batimento e monto a sessão.'); } }
const opsMc = {
  mcEstado: estadoMc,
  mcSalva: m => { const t0 = Math.round(m.t0), t1 = Math.round(m.t1); if (!(t0 > 1.6e9) || !(t1 - t0 >= 60) || t1 - t0 > 43200) throw new Error('horário inválido'); const l = leMc(), v = l.find(x => x.id === m.id); let id = v ? v.id : Date.now(); while (!v && l.some(x => x.id === id)) id++;
    if (v && v.t0 === t0 && v.t1 === t1) { v.tipo = String(m.tipo); const s = v.ses != null && get('sessions', v.ses); if (s) { s.tipo = v.tipo; put('sessions', v.ses, s); emit({ k: 'sessoes' }); } gravaMc(l); }
    else { if (v) { tiraSes(v); H.unnotify('corrida-antes' + id); H.unnotify('corrida' + id); } gravaMc(l.filter(x => x !== v).concat({ id, t0, t1, tipo: String(m.tipo) })); montaMc([id]); }
    agendaMc(); if (precisa()) root.setTimeout(() => sync(true), 50); return estadoMc(); },
  mcApaga: id => { const l = leMc(), v = l.find(x => x.id === id); if (v) { if (v.ses != null) somem([v.t0, v.t1]); tiraSes(v); H.unnotify('corrida-antes' + id); H.unnotify('corrida' + id); gravaMc(l.filter(x => x !== v)); } return estadoMc(); },
  mcJunta: a => { const l = leMc(), t = new Set(l.map(x => x.id)); gravaMc(l.concat((a || []).filter(x => x && x.id && x.t1 > x.t0 && !t.has(x.id)))); agendaMc(); return estadoMc(); } };

/* ---------- atividades: o que ele fez aparece sozinho ----------
   Os dias e as sessões não mudam: a lista fica à parte, em kv 'ativ' { v, l }, e só o motor grava ali. v = 1 quando o histórico antigo já foi olhado.
   Cada uma: { id, t0, t1, tipo, por, duv, f, r }. por: 'dados', 'aprendeu' ou 'voce'. duv: só pergunta. ed e cob: horário mexido por ele, e a faixa que o app não toca mais. del: apagada, fica guardada para não voltar.
   Sessão gravada e modo corrida mandam: onde eles existem, o app não cria outra. */
const leAt = () => { const a = get('kv', 'ativ'); return a && Array.isArray(a.l) ? a : { v: 0, l: [] }; }, gravaAt = a => { put('kv', 'ativ', a); emit({ k: 'ativ' }); }; let idAt = 0; const novoAt = () => idAt = Math.max(Date.now(), idAt + 1);
const sesPerto = (a, z) => { const o = []; for (const k of keys('sessions')) { const t = +k; if (t > z || t < a - 86400) continue; let f = faixaSes.get(k); if (!f) { const s = get('sessions', k); if (!s) continue; faixaSes.set(k, f = [s.t0, s.t1 || s.t0]); } if (f[1] > a) o.push(f); } for (const m of leMc()) if (m.t0 < z && m.t1 > a) o.push([m.t0, m.t1]); if (ses) o.push([ses.t0, 9e9]); return o; };
const repouso = d => { const o = todos().get(d); if (o && o.rhr) return o.rhr; const v = lista().filter(x => x.rhr && x.date < d).sort((x, y) => x.date < y.date ? 1 : -1).slice(0, 7).map(x => x.rhr); return v.length ? Math.round(P.median(v)) : cfg.rhr || 55; };
const resumeAt = x => { const w = daAt(x), ant = x.r; x.r = P.resumoAtiv(ler(x.t0 - 90, x.t1 + 240), x.t0, x.t1, repouso(P.diaEm(x.t0)), cfg.max || 190); if (w) comRel(x, w, ant); return x; };
function procura(d, velho) {
  if (cfg.ativ === false) return 0; const de = at(d, 0), ate = at(shift(d, 1), 0), a0 = de - 10800, z0 = ate + 10800, recs = ler(a0, z0); if (!recs.length) return 0; const n = Date.now() / 1000, fim = recs[recs.length - 1].ts, A = leAt(), sono = [];
  for (const o of [todos().get(d), todos().get(shift(d, 1))]) if (o) { if (o.start) sono.push([o.start, o.end]); if (o.ab && o.ab.de) sono.push([o.ab.de, o.ab.ate]); for (const c of o.naps || []) sono.push([c.t, c.t + c.min * 60]); }
  const fora = sesPerto(a0, z0).map(f => [f[0] - 300, f[1] + 300]).concat(A.l.filter(x => x.del || x.ed).map(x => { const c = x.cob || [x.t0, x.t1]; return x.del ? [c[0] - 600, c[1] + 600] : c; })).concat(leRel().l.filter(w => !w.dup && w.t0 < z0 && w.t1 > a0).map(w => [w.t0 - 300, w.t1 + 300]));
  let falta = 0; const ach = P.atividades(recs, { rhr: repouso(d), max: cfg.max || 190, sono, fora }).filter(x => { if (x.t0 < de || x.t0 >= ate) return false; if (fim < x.t1 + 480 && n - x.t1 < 7200) { falta = Math.max(falta, x.t1 + 7200); return false; } return !(x.duv && n - x.t1 > 2 * 86400); }); if (falta !== ((A.ab || {})[d] || 0)) { A.ab = { ...A.ab }; if (falta) A.ab[d] = falta; else delete A.ab[d]; put('kv', 'ativ', A); }
  if (!ach.length) return 0; const { novos, mudou } = P.encaixa(A.l, ach, novoAt); if (!mudou.length) return 0; for (const x of mudou) resumeAt(x); gravaAt(A); if (novos.length) log(`atividades em ${d}: ${novos.map(x => `${x.tipo || 'atividade'}${x.duv ? ' (dúvida)' : ''} ${hm(x.t0)} a ${hm(x.t1)}`).join(', ')}`);
  if (!velho && !M.vis && cfg.avisos !== false) for (const x of novos) if (!x.duv && x.tipo !== 'Caminhada' && n - x.t1 < 6 * 3600) avisa('ativ' + x.id, `${x.tipo || 'Atividade'}: ${durMc(x.t1 - x.t0)}`, `Média ${x.r.med} e pico ${x.r.pico} bpm. ` + (x.tipo ? 'Toque para conferir.' : 'Toque para dizer o que foi.'), 0); return novos.length;
}
// Treino que acabou bem na hora em que a pulseira saiu do pulso: não chega mais nada para fechar, então 2 horas depois ele entra assim mesmo.
function fechaAt() { const A = leAt(), L = Object.keys(A.ab || {}).filter(d => A.ab[d] <= Date.now() / 1000); if (!L.length) return; for (const d of L) delete A.ab[d]; put('kv', 'ativ', A); for (const d of L) procura(d); }
// O histórico que já estava no iPhone, uma vez só, sem avisar e sem tocar em dia nenhum.
let olhando = false; async function procuraTudo() { if (olhando) return; olhando = true; try { const D = new Set(keys('hours').map(h => P.diaEm(h * 3600))); for (const d of [...D].sort()) { procura(d, true); await nap(0); } const A = leAt(); if (!A.v) { A.v = 1; gravaAt(A); } } catch (e) { log('atividades: ' + msg(e)); } finally { olhando = false; } }
// A sessão do modo corrida ficou pronta: o que o app tinha achado sozinho naquele horário sai, e o que sobra em volta é olhado de novo.
function cedeAt(f) { const A = leAt(), l = A.l.filter(x => x.del || x.ed || x.sim || x.por === 'voce' || Math.min(x.t1, f[1]) - Math.max(x.t0, f[0]) <= 60); if (l.length === A.l.length) return; antesAt = null; A.l = l; gravaAt(A); procura(P.diaEm(f[0]), true); }
// Ele apagou uma sessão do modo corrida: o app não pode trazer aquele horário de volta com outro nome.
const somem = f => { const A = leAt(); if (A.l.some(x => P.cobre([x.t0, x.t1], f) >= .5)) return; antesAt = null; A.l.push({ id: novoAt(), t0: f[0], t1: f[1], del: 1 }); gravaAt(A); };
const estadoAt = () => { const l = leAt().l; return { l: l.filter(x => !x.del), x: l.filter(x => x.del).map(x => x.cob || [x.t0, x.t1]), on: cfg.ativ !== false, desfaz: !!antesAt, rel: leRel().l.filter(w => !w.dup) }; }; let antesAt = null;
const mudaAt = f => { const A = leAt(), velha = JSON.parse(JSON.stringify(A.l)), acha = id => { const x = A.l.find(y => y.id === id && !y.del); if (!x) throw new Error('não achei essa atividade'); return x; }; f(A.l, acha); A.l.sort((x, y) => x.t0 - y.t0); antesAt = { velha, ids: new Set(velha.concat(A.l).map(x => x.id)) }; gravaAt(A); return estadoAt(); };
// Horário escolhido por ele: precisa ter batimento guardado e não passar por cima de outra.
const confereAt = (l, t0, t1, eu = []) => { if (!(t0 > 1.6e9) || !(t1 - t0 >= 180) || t1 - t0 > 43200 || t1 > Date.now() / 1000 + 60) throw new Error('horario'); if (l.some(x => !x.del && !x.duv && !eu.includes(x.id) && Math.min(x.t1, t1) - Math.max(x.t0, t0) > 60)) throw new Error('outra'); if (sesPerto(t0, t1).some(f => Math.min(f[1], t1) - Math.max(f[0], t0) > 60)) throw new Error('sessao'); };
const refazAt = x => { const recs = ler(x.t0, x.t1), L = P.passoMin(recs).filter(e => e.hr); if (L.length < 2) { if (daAt(x)) { delete x.f; return resumeAt(x); } throw new Error('vazio'); } x.f = P.perfil(L, repouso(P.diaEm(x.t0)), cfg.max || 190); return resumeAt(x); };
const opsAt = {
  atEstado: () => { fechaAt(); return estadoAt(); }, atProcura: async () => { await procuraTudo(); return estadoAt(); },
  atTipo: (id, tipo) => mudaAt((l, acha) => { const x = acha(id); x.tipo = tipo ? String(tipo) : null; x.por = tipo ? 'voce' : null; x.duv = 0; x.sim = 1; x.vis = 1; }), atSim: id => mudaAt((l, acha) => { const x = acha(id); x.duv = 0; x.sim = 1; x.vis = 1; }), atViu: id => { const A = leAt(), x = A.l.find(y => y.id === id); if (x && !x.vis) { x.vis = 1; put('kv', 'ativ', A); } H.unnotify('ativ' + id); return true; },
  atHora: (id, a, z) => mudaAt((l, acha) => { const x = acha(id), t0 = Math.round(a), t1 = Math.round(z), c = x.cob || [x.t0, x.t1]; confereAt(l, t0, t1, [id]); x.cob = [Math.min(c[0], t0), Math.max(c[1], t1)]; Object.assign(x, { t0, t1, ed: 1, duv: 0, vis: 1 }); refazAt(x); }),
  atDivide: (id, t) => mudaAt((l, acha) => { const x = acha(id), c = x.cob || [x.t0, x.t1], k = Math.round(t); if (!(k - x.t0 >= 180 && x.t1 - k >= 180)) throw new Error('horario'); const y = { ...x, id: novoAt(), t0: k, cob: [k, c[1]], ed: 1, duv: 0 }; Object.assign(x, { t1: k, cob: [c[0], k], ed: 1, duv: 0 }); refazAt(x); refazAt(y); l.push(y); }),
  atJunta: (id, outro) => mudaAt((l, acha) => { const x = acha(id), y = acha(outro), t0 = Math.min(x.t0, y.t0), t1 = Math.max(x.t1, y.t1), a = x.cob || [x.t0, x.t1], b = y.cob || [y.t0, y.t1]; confereAt(l, t0, t1, [id, outro]); l.splice(l.indexOf(y), 1); Object.assign(x, { t0, t1, cob: [Math.min(a[0], b[0]), Math.max(a[1], b[1])], ed: 1, duv: 0, vis: 1 }, x.tipo ? {} : { tipo: y.tipo, por: y.por }); refazAt(x); }),
  atApaga: id => { H.unnotify('ativ' + id); return mudaAt((l, acha) => { acha(id).del = 1; }); },
  atNova: o => { let id = null; const e = mudaAt(l => { const t0 = Math.round(o.t0), t1 = Math.round(o.t1); confereAt(l, t0, t1); id = novoAt(); for (const x of l.filter(x => x.duv && !x.del && Math.min(x.t1, t1) > Math.max(x.t0, t0))) l.splice(l.indexOf(x), 1); l.push(refazAt({ id, t0, t1, tipo: o.tipo ? String(o.tipo) : null, por: o.tipo ? 'voce' : null, duv: 0, ed: 1, mao: 1, vis: 1 })); }); return { ...e, id }; },
  atDesfaz: () => { if (antesAt) { const A = leAt(), b = antesAt; antesAt = null; A.l = b.velha.concat(A.l.filter(x => !b.ids.has(x.id) && !b.velha.some(y => !y.del && Math.min(x.t1, y.t1) - Math.max(x.t0, y.t0) > 60))).sort((x, y) => x.t0 - y.t0); gravaAt(A); } return estadoAt(); },
  atRecebe: a => { const A = leAt(); A.l = P.uneAtiv(A.l, a && a.l); gravaAt(A); return estadoAt(); } };

/* ---------- Apple Watch: o treino do relógio, com trajeto, entra na atividade daquele horário ----------
   Quem lê o app Saúde é o Saude.swift, e só lê. A lista fica em kv 'relogio' { l, ate, err } e o trajeto de cada treino no arquivo 'gps/<começo>': nada disso existia antes, e nada do que já existia muda de formato.
   Cada um da lista: { id, k (arquivo), t0, t1, tipo, km, sub, dentro, pau, n (pontos), nh (batimentos), rv (versão do trajeto no Saúde), dup }.
   cfg.relogio liga e desliga. O iPhone só entrega dados do Saúde destravado: se estiver travado, tento de novo quando ele abrir. */
const leRel = () => { const a = get('kv', 'relogio'); return a && Array.isArray(a.l) ? a : { l: [], ate: 0 }; }, gravaRel = a => put('kv', 'relogio', a), daAt = x => x.rel ? leRel().l.find(w => w.id === x.rel) : null, esperaSau = new Map(); let nSau = 0, relRoda = null, relDeve = false, relVez = 0;
const sau = (op, a = {}, ms = 60000) => new Promise((ok, no) => { if (!H.saude) return no(new Error('sem')); const id = ++nSau, t = root.setTimeout(() => { esperaSau.delete(id); no(new Error('demorou')); }, ms); esperaSau.set(id, (r, e) => { root.clearTimeout(t); e ? no(new Error(e)) : ok(r == null ? null : JSON.parse(r).r); }); H.saude(id, op, JSON.stringify(a)); });
M.sauR = (id, r, e) => { const f = esperaSau.get(id); if (f) { esperaSau.delete(id); f(r || null, e || null); } };
// Distância, subida e tempo em movimento do pedaço que é desta atividade, e o batimento do relógio quando a pulseira não tem nenhum.
function comRel(x, w, ant) {
  const g = P.desempacota(get('gps', w.k)), inteiro = Math.abs(x.t0 - w.t0) < 60 && Math.abs(x.t1 - w.t1) < 60;
  if ((x.r.n || 0) < 10 && g.h.length >= 10) { const h = [...P.porSegundo(g.h)].map(([ts, hr]) => ({ ts, hr, mot: null, steps: 0, act: 0, state: 0 })); x.r = { ...P.resumoAtiv(h, x.t0, x.t1, repouso(P.diaEm(x.t0)), cfg.max || 190), pas: 0, cad: 0, src: 'relogio' }; }
  let km = inteiro ? w.km : null, sub = inteiro ? w.sub : null; if (g.p.length > 10 && (km == null || sub == null)) { const L = P.linha(g.p, x.t0, x.t1, x.tipo), q = P.linha(g.p, w.t0, w.t1, x.tipo), c = w.km && q.length > 1 && q.at(-1).d ? P.clamp(w.km * 1000 / q.at(-1).d, .8, 1.25) : 1; if (L.length > 1) { if (km == null) km = L.at(-1).d * c / 1000; if (sub == null) sub = P.subida(L); } }
  if (km > .05) x.r.km = Math.round(km * 1000) / 1000; if (sub != null) x.r.sub = Math.round(sub); x.r.mov = Math.round(x.t1 - x.t0 - P.parado(w.pau, x.t0, x.t1));
}
// Chegou batimento da pulseira depois que o treino do relógio já tinha entrado: os números são refeitos.
function refazRel(d) { const de = at(d, 0), ate = at(shift(d, 1), 0), A = leAt(); let m = 0; for (const x of A.l) if (x.rel && !x.del && x.t0 >= de && x.t0 < ate && daAt(x) && (!x.r || x.r.src || x.r.n < x.r.tot * .98 || Math.abs(P.resumoAtiv(ler(x.t0 - 90, x.t1 + 240), x.t0, x.t1, 60, cfg.max || 190).med - x.r.med) >= 1)) { const a = JSON.stringify(x.r); resumeAt(x); if (!x.f && !x.r.src) { const L = P.passoMin(ler(x.t0, x.t1)).filter(e => e.hr); if (L.length > 1) x.f = P.perfil(L, repouso(d), cfg.max || 190); } if (JSON.stringify(x.r) !== a) m++; } if (m) gravaAt(A); }
function entraRel(w) { // o treino vira atividade, ou se junta à que já existe naquele horário
  if (sesPerto(w.t0, w.t1).some(f => Math.min(f[1], w.t1) - Math.max(f[0], w.t0) >= (w.t1 - w.t0) * .5)) return emit({ k: 'ativ' }); // sessão gravada ou modo corrida: a página dela mostra o trajeto
  const A = leAt(), c = P.casaRel(A.l, w, novoAt); if (!c) return; antesAt = null; for (const x of c.todos) { const L = P.passoMin(ler(x.t0, x.t1)).filter(e => e.hr); if (L.length > 1) x.f = P.perfil(L, repouso(P.diaEm(x.t0)), cfg.max || 190); resumeAt(x); } gravaAt(A); for (const d of new Set([P.diaEm(w.t0), P.diaEm(w.t1)])) procura(d, true);
  const x = c.x, n = Date.now() / 1000; if (c.novo && !M.vis && cfg.avisos !== false && n - x.t1 < 6 * 3600) avisa('ativ' + x.id, `${x.tipo || 'Atividade'}: ${x.r.km ? kmT(x.r.km) : durMc(x.t1 - x.t0)}`, `${x.r.med ? `Média ${x.r.med} e pico ${x.r.pico} bpm. ` : ''}Veio do Apple Watch. Toque para ver${w.n ? ' o trajeto' : ''}.`, 0);
}
const kmT = k => (Math.round(k * (k < 10 ? 100 : 10)) / (k < 10 ? 100 : 10)).toString().replace('.', ',') + ' km';
function relogio(tudo) {
  if (cfg.relogio !== true || !H.saude) return Promise.resolve(null); if (relRoda) { relDeve = true; return relRoda; } relDeve = false; relVez = Date.now(); H.busy(true);
  return relRoda = (async () => { let novos = 0, A = leRel(); try {
    const n = Date.now() / 1000, h0 = Math.min(...keys('hours').map(Number)) * 3600, ini = Number.isFinite(h0) ? h0 : n - 14 * 86400, de = tudo || !A.ate ? ini : Math.max(ini, Math.min(A.ate, n) - 7 * 86400); // o relógio pode ficar dias longe do iPhone
    const L = (await sau('lista', { de, ate: n + 300 })).filter(w => w.t1 - w.t0 >= 180).sort((a, b) => a.t0 - b.t0);
    for (const w of L) { const v = A.l.find(x => x.id === w.id), rv = w.rotas.join(), igual = v && v.t0 === w.t0 && v.t1 === w.t1; if (igual && v.dup) continue; if (igual && v.rv === rv && (v.nh || n - w.t1 > 86400)) continue;
      const d = await sau('treino', { id: w.id }), outro = A.l.find(x => x.id !== w.id && !x.dup && P.cobre([x.t0, x.t1], [w.t0, w.t1]) >= .8 && Math.min(x.t1 - x.t0, w.t1 - w.t0) >= .8 * Math.max(x.t1 - x.t0, w.t1 - w.t0)); A = leRel(); A.l = A.l.filter(x => x.id !== w.id);
      const e = { id: w.id, k: v && v.k ? v.k : w.t0, t0: w.t0, t1: w.t1, tipo: w.tipo || null, km: w.km ?? null, sub: w.sub ?? null, dentro: w.dentro ? 1 : 0, pau: w.pau || [], n: d.p.length, nh: d.h.length, rv }; if (outro && outro.n >= e.n) { A.l.push({ id: e.id, t0: e.t0, t1: e.t1, rv, dup: 1 }); gravaRel(A); continue; } // dois apps do relógio gravaram o mesmo treino
      if (!(v && v.k)) while (get('gps', e.k)) e.k++; put('gps', e.k, P.empacota(d.p, d.h)); if (outro) { const o = A.l.find(x => x.id === outro.id); o.dup = 1; H.del('gps', String(o.k)); const B = leAt(); for (const x of B.l) if (x.rel === o.id) x.rel = e.id; put('kv', 'ativ', B); }
      A.l.push(e); A.l.sort((a, b) => a.t0 - b.t0); gravaRel(A); entraRel(e); novos++; await nap(0); }
    A = leRel(); A.ate = Math.round(n); A.err = null; gravaRel(A); if (novos) log(`Apple Watch: ${novos} ${novos === 1 ? 'treino' : 'treinos'}`);
  } catch (e) { const m = msg(e); if (m !== 'trancado') log('Apple Watch: ' + m); relDeve = m === 'trancado'; A = leRel(); A.err = m; gravaRel(A); } finally { relRoda = null; H.busy(false); emit({ k: 'relogio' }); sau('pronto').catch(() => { }); } if (relDeve && (leRel().err !== 'trancado')) { relDeve = false; return relogio(); } return novos; })();
}
M.saude = () => { if (relRoda) relDeve = true; else relogio(); };
const estadoRel = async () => { const A = leRel(); let pedido = 'sem'; try { pedido = await sau('estado', {}, 8000); } catch (e) { pedido = msg(e); } return { pode: pedido === 'feito' || pedido === 'falta', pedido, on: cfg.relogio === true, n: A.l.filter(w => !w.dup).length, rota: A.l.filter(w => w.n).length, ult: A.l.filter(w => !w.dup).at(-1) || null, ate: A.ate || 0, err: A.err || null, roda: !!relRoda }; };
const poeCfg = o => { leCfg(); cfg = { ...cfg, ...o }; put('kv', 'cfg', { ...(get('kv', 'cfg') || {}), ...o }); };
const opsRel = { relEstado: estadoRel, relLiga: async () => { await sau('pede', {}, 6e5); poeCfg({ relogio: true }); await sau('vigia').catch(() => { }); await relogio(true); return estadoRel(); }, relBusca: async () => { await relogio(true); return estadoRel(); }, relDesliga: async () => { poeCfg({ relogio: false }); await sau('solta').catch(() => { }); return estadoRel(); },
  relApaga: async () => { while (relRoda) await relRoda; const A = leRel(), B = leAt(); for (const k of keys('gps')) H.del('gps', k); for (const x of B.l) if (x.rel) { delete x.rel; x.ed = x.ed || 1; for (const k of ['km', 'sub', 'mov']) if (x.r) delete x.r[k]; } A.l = []; A.ate = 0; antesAt = null; gravaRel(A); gravaAt(B); return estadoRel(); } };

/* ---------- cochilo: ele escolhe quanto quer dormir e um tempo máximo deitado ----------
   O que está em andamento fica em kv 'cochilo': { t0, quer, max, ate, alvo, st, de, min, fonte, dados, atr }. st: 'deitado', 'dorme' ou 'tocou'. arm: a pulseira ainda não confirmou o alarme; se o app fechar aí, o cochilo não chegou a começar. alvo é a hora de vibrar, e começa no tempo máximo (ate).
   O alarme do tempo máximo entra na pulseira logo no começo e só é adiantado quando o sono aparece nos registros: com o iPhone longe ou o app fechado, ela vibra no último alvo que recebeu.
   Os que acabaram ficam em kv 'cochilos' { t0, t1, quer, max, de, min, fonte, como, tocou, atr, ab, del }. ab: ainda falta chegar registro. del: apagado por ele, fica para o app não achar de novo. Só o motor grava nos dois. */
let olhaC = 0, vendoC = false, lacoC = 0; const listaC = () => get('kv', 'cochilos') || [], estadoC = () => ({ c: coch && !coch.arm ? coch : null, l: listaC().filter(x => !x.del), manha: manhaAl(Date.now() / 1000), volta: !coch && !!pul.volC }), contaC = () => emit({ k: 'cochilo', ...estadoC() });
const gravaC = () => { if (coch) put('kv', 'cochilo', coch); else H.save('kv', 'cochilo', ''); contaC(); }, doDiaC = d => listaC().filter(x => x.de && P.diaEm(x.de) === d).map(x => ({ t: x.de, min: x.min, a: x.t0, z: x.t1, del: x.del }));
const avisoC = () => { const n = Date.now() / 1000; if (coch.alvo > n + 1) avisa('cochilo', 'Hora de levantar', 'Seu cochilo acabou. A pulseira vibra junto.', coch.alvo - n); };
// Se o app for fechado no meio, ninguém devolve o despertar da manhã: estes dois avisos já ficam marcados no iPhone e só saem quando a pulseira confirma a volta.
function avisaVolta() { const n = Date.now() / 1000, m = manhaAl(n); if (!m) return; const x = `O cochilo usou o alarme da pulseira. Abra o app perto dela para o das ${hm(m)} voltar.`, p = P.plan(cfg, lista(), n); avisa('cochilo-volta', 'Seu despertador da manhã', x, coch.ate + 600 - n); if (p && p.bed - 1500 > coch.ate + 3600) avisa('cochilo-volta-noite', 'Antes de dormir, abra o GDM Pulse', x, p.bed - 1500 - n); }
function voltouAl(q) { if ((coch && coch.st !== 'tocou') || q !== manhaAl(Date.now() / 1000)) return; for (const k of ['cochilo-volta', 'cochilo-volta-noite']) H.unnotify(k); if (pul.volC) { pul.volC = 0; gravaPul(); contaC(); } }
const contaSono = (t0, ate) => P.cochilo(P.minutes(ler(t0, ate)), t0, { rhr: repouso(P.diaEm(t0)), ate });
// Roda a cada poucos segundos enquanto o cochilo existe: com a tela apagada, quem acorda o app é o batimento que chega da pulseira.
let vezC = 0; function passoC() {
  const m = Date.now(), n = m / 1000; if (!coch || m - vezC < (root.GDM_COCH || 15000) * .9) return; vezC = m;
  if (coch.st !== 'tocou' && n >= coch.alvo) { coch.st = 'tocou'; coch.tocou = coch.alvo; log('cochilo: hora de levantar'); gravaC(); }
  if (coch.st === 'tocou') { arma(); if (n >= coch.alvo + 1200) fimC('sozinho'); return; }
  arma(); if (!strap || !M.pronta || ecg || vendoC || m - olhaC < (root.GDM_COCH || 15000) * 4) return; olhaC = m; vendoC = true; sync(true, true).then(veC).catch(e => log('cochilo: ' + msg(e))).finally(() => { vendoC = false; });
}
function laco() { root.clearTimeout(lacoC); if (!coch) return; passoC(); lacoC = root.setTimeout(laco, root.GDM_LACO || 15000); }
async function veC() {
  const c = coch; if (!c || c.st === 'tocou') return; let n = Date.now() / 1000; const q = contaSono(c.t0, n + 1), rs = ler(Math.max(c.t0, n - 5400), n + 1), u = rs.length ? rs[rs.length - 1].ts : 0; if (u) { c.dados = u; (c.atrs ||= []).push(Math.max(0, Math.round(n - u))); }
  Object.assign(c, { de: q.de, min: q.min, fonte: q.fonte, st: q.on ? 'dorme' : 'deitado' }); const ideal = q.on ? q.ini + c.quer * 60 : c.ate, alvo = Math.round(Math.min(c.ate, Math.max(ideal, n + 10))), muda = Math.abs(alvo - c.alvo) >= 20 || (alvo === c.ate && c.alvo !== c.ate); // o registro atrasou e a hora já passou: vibra em 10 segundos
  if (!muda) return gravaC(); log(`cochilo: ${q.on ? `dormiu ${hm(q.de)} (${q.fonte}), leitura com ${Math.round(n - u)} s de atraso` : 'acordado de novo'}, alvo ${hm(alvo)}`); c.alvo = alvo; gravaC(); avisoC(); await arma(); n = Date.now() / 1000;
  if (coch === c && ideal <= n && pul.alarme !== querAl(n) && (pul.alInc || pul.alarme !== alvo)) { try { await strap.buzz(6); } catch (e) { log('cochilo: ' + msg(e)); } } // passou da hora e o alarme não foi aceito: vibra pelo outro caminho
}
function fimC(como) {
  const c = coch; if (!c) return null; const n = Math.round(Date.now() / 1000), t1 = como === 'sozinho' ? c.alvo : n, at1 = (c.atrs || []).slice().sort((a, b) => a - b); coch = null; H.unnotify('cochilo'); pul.volC = 1; gravaPul();
  const r = { t0: c.t0, t1, quer: c.quer, max: c.max, de: c.de, min: c.min || 0, fonte: c.fonte, como, tocou: c.tocou || null, atr: at1.length ? at1[at1.length >> 1] : null, ab: 1 }; put('kv', 'cochilos', listaC().filter(x => x.t0 !== r.t0).concat(r).sort((a, b) => a.t0 - b.t0)); gravaC();
  arma(true); ajustaVivo(); for (const t of [1500, 75000, 240000]) root.setTimeout(() => { if (listaC().some(x => x.ab)) sync(true, true); }, t); return r;
}
// Com o resto dos registros na mão, o cochilo é medido de novo e entra no dia. Cancelado sem ter dormido some da lista.
async function fechaC() {
  const l = listaC(), abertos = l.filter(x => x.ab && !x.del); if (!abertos.length) return; const u = ultimoReg(), n = Date.now() / 1000, dias = new Set(), fora = new Set(); let mudou = 0;
  for (const x of abertos) { const antes = JSON.stringify(x), q = contaSono(x.t0, x.como === 'sozinho' ? x.t1 + 3600 : x.t1); if (x.como === 'sozinho' && q.fim > x.t1) x.t1 = q.fim; if (x.de) dias.add(P.diaEm(x.de)); Object.assign(x, { de: q.de, min: q.min, fonte: q.fonte }); if (u >= x.t1 || respondeu(x.t1) || n - x.t1 > 2 * 86400) { x.ab = 0; if (!x.min && !x.tocou) fora.add(x); } if (x.de) dias.add(P.diaEm(x.de)); if (JSON.stringify(x) !== antes) mudou = 1; }
  if (!mudou) return; put('kv', 'cochilos', l.filter(x => !fora.has(x))); contaC(); for (const d of dias) tocados.add(d); if (dias.size) await calcula();
}
const opsC = {
  coEstado: estadoC,
  coIni: async o => {
    const quer = Math.round(o.quer), max = Math.round(o.max); if (!(quer >= 5 && quer <= 90) || !(max >= quer + 5 && max <= 180)) throw new Error('tempo'); if (coch) throw new Error('ja'); if (!strap || !M.pronta) throw new Error('longe'); if (ecg) throw new Error('ecg'); if (pul.worn === false) throw new Error('pulso');
    const t0 = Math.round(Date.now() / 1000), ate = t0 + max * 60; coch = { t0, quer, max, ate, alvo: ate, st: 'deitado', min: 0, arm: 1 }; vezC = olhaC = Date.now(); gravaC(); avisoC(); avisaVolta();
    const certo = () => coch && !pul.alInc && pul.alarme === querAl(Date.now() / 1000); await arma(); if (!certo()) await arma(); if (!certo()) { if (coch && coch.t0 === t0) coch = null; H.unnotify('cochilo'); pul.volC = 1; gravaPul(); gravaC(); arma(true); throw new Error('alarme'); }
    delete coch.arm; gravaC(); log(`cochilo de ${quer} min, no máximo até ${hm(ate)}`); ajustaVivo(); laco(); return estadoC(); },
  coFim: () => { fimC('voce'); return estadoC(); },
  coRecebe: a => { const l = listaC(), t = new Set(l.map(x => x.t0)); put('kv', 'cochilos', l.concat((Array.isArray(a) ? a : []).filter(x => x && x.t0 && !t.has(x.t0))).sort((x, y) => x.t0 - y.t0)); return estadoC(); },
  coApaga: async t0 => { const l = listaC(), x = l.find(y => y.t0 === t0); if (x) { x.del = 1; put('kv', 'cochilos', x.de ? l : l.filter(y => y !== x)); contaC(); if (x.de) { tocados.add(P.diaEm(x.de)); await calcula(); } } return estadoC(); } };

/* ---------- cópia de segurança (copia.js) ---------- */
const cs = root.GDMCopia(H, P, { get, put, keys, iso, nap, log, emit, msg, un64, b64, avisa, avisos: () => cfg.avisos !== false,
  depois: async (datas, tudo) => { leCfg(); olhaFuso(); emit({ k: 'fusos', l: P.fusos() }); dias = null; tcache.clear(); if (tudo) for (const h of keys('hours')) { const d = P.diaEm(h * 3600); datas.push(d, shift(d, 1)); } for (const d of datas) tocados.add(d); if (tocados.size) { put('kv', 'tocados', [...tocados]); await calcula(); } faixaSes.clear(); procuraTudo(); agenda(); ajustaVivo(); arma(); } });
M.copR = cs.volta; M.b64 = b64;

/* ---------- pedidos da tela ---------- */
const ops = { ...cs.ops, ...opsMc, ...opsAt, ...opsRel, ...opsC, ...opsD,
  notaJa: async d => { forca.add(d); tocados.add(d); try { await calcula(); } finally { forca.delete(d); } return true; }, viuNota: d => { const a = todos().get(d); if (a && a.f && !a.vista) { a.vista = 1; put('days', d, a); sinais(a); } return true; },
  estado: () => ({ link: M.link, pronta: !!M.pronta, step: M.step, pul, ses, log: lines.slice(-200), conhecida: H.known() }),
  visivel: v => { M.vis = v; if (v) { veFuso(); agenda(); fechaNoite().catch(e => log('noite: ' + msg(e))); } if (v && M.perdeu) { M.perdeu = false; emit({ k: 'volta' }); } if (!v) { try { put('kv', 'log', lines); } catch { } } ajustaVivo(); if (v) { M.wake(); root.setTimeout(() => cs.auto(), 6000); if (relDeve || Date.now() - relVez > 6e4) relogio(); } return true; },
  conectar: () => { H.ask(); H.connect(); return true; }, esquecer: () => { pul.alInc = 1; gravaPul(); H.forget(); return true; }, sync: () => sync(true), cfg: () => { leCfg(); ajustaVivo(); agenda(); sinaisHoje(); arma(); return true; },
  tempVivo: v => { tvez++; if (v) tempCiclo(tvez); return pul.temp || null; }, temps: h => { const n = Math.floor(Date.now() / 3.6e6), o = []; for (let k = n - h; k <= n; k++) o.push(...thora(k)); return o; },
  tempRef: () => { const n = Math.floor(Date.now() / 3.6e6), v = []; for (let d = 1; d <= 7; d++) { const a = thora(n - 24 * d); if (a.length >= 10) v.push(P.mean(a.map(x => x[1]))); } return v.length >= 3 ? { n: v.length, m: P.median(v), lo: Math.min(...v), hi: Math.max(...v) } : { n: v.length }; },
  checkNada: () => { const n = Date.now() / 1000, d = P.diaDaNoite(n), D = get('kv', 'diary') || {}, t = P.treinoDe(todos().get(d)); D[d] = { ...(D[d] || {}), alcool: 0, cafe: 0, tarde: 0, tela: 0, tenso: 0, ...(t == null ? {} : { treino: t }), feito: Math.round(n) }; put('kv', 'diary', D); emit({ k: 'diario' }); agenda(); return true; },
  fuJunta: l => { P.fusos(P.juntaFusos(P.fusos(), Array.isArray(l) ? l : [])); olhaFuso(); put('kv', 'fusos', P.fusos()); return true; },
  recalc: async l => { for (const d of l) tocados.add(d); put('kv', 'tocados', [...tocados]); return calcula(); }, tudo: async () => { for (const h of keys('hours')) { const d = P.diaEm(h * 3600); tocados.add(d); tocados.add(shift(d, 1)); } dias = null; put('kv', 'tocados', [...tocados]); return calcula(); },
  battery: () => strap && strap.battery(), worn: () => strap && strap.worn(), buzz: n => strap ? strap.buzz(n) : false, alarm: async t => { if (!strap) return null; const r = await strap.alarm(t); if (r === t) { pul.alarme = t; pul.alInc = 0; gravaPul(); } return r; }, alarmOff: () => strap ? strap.alarmOff() : false,
  ecgStart: async l => { if (!strap || coch) return { ok: false, coch: coch ? 1 : 0 }; const s = strap; if (sinc) { s.finish('pausado para o ECG'); await sinc; } ecg = Date.now(); const r = await s.ecgStart(l); if (!r.ok) ecg = null; else { const e = ecg; root.setTimeout(() => { if (ecg === e) ops.ecgStop(); }, 12e4); } return r; },
  ecgStop: async () => { if (!strap || !ecg) return true; const r = await strap.ecgStop(); ecg = null; vivoLigado = false; await ajustaVivo(); return r; },
  sesIni: (tipo, t0) => { ses = { t0, tipo, data: [], laps: [] }; teto = { hi: 0, last: 0 }; put('kv', 'sesviva', ses); ajustaVivo(); return true; }, sesLap: t => { if (ses) ses.laps.push(t); return !!ses; },
  sesFim: () => { const s = ses; if (!s) return null; ses = null; s.t1 = Math.round(Date.now() / 1000); while ((get('sessions', s.t0) || {}).marca) s.t0--; put('sessions', s.t0, s); put('kv', 'sesfalta', (get('kv', 'sesfalta') || []).concat(s.t0)); H.save('kv', 'sesviva', ''); ajustaVivo(); root.setTimeout(() => sync(true), 1500); return s; } };
M.call = async (id, op, args) => { try { const r = await ops[op](...JSON.parse(args)); H.reply(id, JSON.stringify(r === undefined ? null : r), null); } catch (e) { log(op + ': ' + msg(e)); H.reply(id, null, msg(e)); } };
leCfg(); pul = { ...pul, ...(get('kv', 'pul') || {}), chg: null, worn: null }; { const s = get('kv', 'sesviva'); if (s && Date.now() / 1000 - s.t0 < 43200) ses = s; }
if (get('kv', 'calc') !== 6) {
  // 6: sono com prova. Só as noites da própria pulseira, com os registros dela ainda aqui, são conferidas de novo; horário corrigido por ele não muda.
  if (get('kv', 'calc') === 5) { const H1 = new Set(keys('hours').map(Number)); for (const d of todos().values()) { if (d.src === 'whoop' || (fixes[d.date] && !naoDormiu(d.date)) || !(d.start || d.ab)) continue; let tem = true; if (d.start) for (let h = Math.floor(d.start / 3600); h * 3600 < d.end; h++) if (!H1.has(h)) tem = false; if (tem) { tocados.add(d.date); confere.add(d.date); } } put('kv', 'confere', [...confere]); }
  else for (const h of keys('hours')) { const d = P.diaEm(h * 3600); tocados.add(d); tocados.add(shift(d, 1)); }
  if (tocados.size) put('kv', 'tocados', [...tocados]); put('kv', 'calc', 6);
}
olhaFuso(); cs.retoma().catch(e => log('cópia: ' + msg(e))); root.setTimeout(() => { try { agenda(); } catch (e) { log('agenda: ' + msg(e)); } }, 500); root.setTimeout(async () => { try { if (tocados.size) await calcula(); } catch (e) { log('cálculo: ' + msg(e)); } fechaNoite().catch(e => log('noite: ' + msg(e))); if (!leAt().v) procuraTudo(); else fechaAt(); }, 1000); if (cfg.relogio === true && H.saude) sau('vigia').catch(e => log('Apple Watch: ' + msg(e))); if (coch) root.setTimeout(laco, 200); else H.unnotify('cochilo'); log('motor ligado');
M.ops = ops; M.copia = cs; return M; };
})(typeof window !== 'undefined' ? window : globalThis);
