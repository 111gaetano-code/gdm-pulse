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
const two = n => String(n).padStart(2, '0'), iso = d => d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()), at = (s, h) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, h).getTime() / 1000; }, shift = (s, n) => { const [y, m, d] = s.split('-').map(Number); return iso(new Date(y, m - 1, d + n)); };
const hm = t => { const d = new Date(t * 1000); return two(d.getHours()) + ':' + two(d.getMinutes()); }, dia = t => { const d = iso(new Date(t * 1000)), h = iso(new Date()); return d === h ? 'hoje' : d === shift(h, -1) ? 'ontem' : +d.slice(8) + '/' + +d.slice(5, 7); }, dur = m => Math.floor(m / 60) + 'h' + two(Math.round(m % 60)), mil = n => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
const nap = t => new Promise(r => root.setTimeout(r, t)), msg = e => e && e.message ? e.message : String(e);

/* ---------- gravação ---------- */
const get = (s, k) => { const t = H.load(s, String(k)); return t == null || t === '' ? undefined : JSON.parse(t); };
const put = (s, k, v) => { if (!H.save(s, String(k), JSON.stringify(v))) throw new Error('o iPhone não gravou ' + s); };
const keys = s => JSON.parse(H.keys(s) || '[]');
const lines = get('kv', 'log') || []; let sujo = 0;
const log = t => { lines.push(iso(new Date()).slice(5) + ' ' + new Date().toTimeString().slice(0, 8) + ' ' + t); if (lines.length > 400) lines.splice(0, 100); if (++sujo > 15) { sujo = 0; try { put('kv', 'log', lines); } catch { } } H.log(t); };
const emit = o => { if (M.vis) H.emit(JSON.stringify(o)); };
let cfg = { max: 190, need: 480 }, fixes = {}, pul = { bat: null, chg: null, worn: null, sync: null, log: [] }, dias = null;
const leCfg = () => { cfg = { max: 190, need: 480, ...(get('kv', 'cfg') || {}) }; fixes = get('kv', 'fixes') || {}; };
const todos = () => { if (!dias) { dias = new Map(); for (const k of keys('days')) { const d = get('days', k); if (d) dias.set(d.date, d); } } return dias; };
const gravaPul = () => { put('kv', 'pul', pul); emit({ k: 'pul', pul }); };
function hora(h) { const s = H.loadB64('hours', String(h)); if (!s) return []; const b = un64(s), r = P.merge(P.unpack(b), []); if (b.length > r.length * P.SZ * 1.3) H.saveB64('hours', String(h), b64(P.pack(r))); return r; }
function ler(a, z) { const out = []; for (let h = Math.floor(a / 3600); h < Math.ceil(z / 3600); h++) for (const r of hora(h)) if (r.ts >= a && r.ts < z) out.push(r); return out; }
const tocados = new Set(get('kv', 'tocados') || []);
async function guarda(recs) { const by = new Map(); for (const r of recs) { const h = Math.floor(r.ts / 3600); (by.get(h) || by.set(h, []).get(h)).push(r); } let n = tocados.size; for (const [h, a] of by) { const d = iso(new Date(h * 3.6e6)); tocados.add(d); tocados.add(shift(d, 1)); } if (tocados.size !== n) put('kv', 'tocados', [...tocados]); for (const [h, a] of by) if (!H.append('hours', String(h), b64(P.pack(a)))) throw new Error('o iPhone não gravou os registros'); }
async function calcula() { const hj = iso(new Date()), lista = [...tocados].sort(); let mudou = 0; for (const d of lista) { if (d <= hj) { const n = ler(at(shift(d, -1), 18), at(d, 15)), t = ler(at(d, 0), at(shift(d, 1), 0)); if (n.length || t.length) { const o = P.summarize(d, n, t, cfg, fixes[d]); if (o.asleep != null || o.load != null) { put('days', d, o); todos().set(d, o); mudou++; manha(o); } } await nap(0); } tocados.delete(d); } put('kv', 'tocados', [...tocados]); if (mudou) emit({ k: 'dias' }); return mudou; }

/* ---------- avisos no celular ---------- */
const FR = { forcar: 'pode forçar', manter: 'mantenha o ritmo', leve: 'pegue leve' };
function manha(o) { const n = new Date(), h = n.getHours(); if (cfg.avisos === false || o.date !== iso(n) || o.asleep == null || pul.manha === o.date || h < 4 || h >= 14 || n / 1000 - o.end < 1200) return; const r = P.readiness(o, [...todos().values()], cfg); pul.manha = o.date; gravaPul(); H.notify('manha', r.score != null ? `Prontidão ${r.score}: ${FR[r.tag]}` : 'Sua noite chegou', `Você dormiu ${dur(o.asleep)}.` + (o.hrv ? ` HRV ${o.hrv} ms, repouso ${o.rhr} bpm.` : ''), 0); }
function bateria(b) { if (b == null) return; pul.bat = Math.round(b); const n = Math.round(Date.now() / 1000), l = pul.log[pul.log.length - 1]; if (!l || l[1] !== pul.bat || n - l[0] > 3600) pul.log = pul.log.concat([[n, pul.bat]]).slice(-400); if (pul.bat > 30) pul.av = 0; if (pul.bat <= 15 && !pul.av && !pul.chg && cfg.avisos !== false) { pul.av = 1; H.notify('bateria', `Pulseira com ${pul.bat}% de bateria`, 'Carregue antes de dormir para não perder a noite.', 0); } gravaPul(); }

/* ---------- conexão ---------- */
const M = { vis: false, link: false, step: {} }; let strap = null, ger = 0, ids = 0, fila = Promise.resolve(), sinc = null, ultima = 0, ses = null, teto = { hi: 0, last: 0 }, ecg = null, vivoLigado = false; const espera = new Map();
const set = (k, s, t) => { M.step[k] = { s, t }; log(k + ': ' + t); emit({ k: 'step', id: k, s, t }); };
const pede = (f, ms = 20000) => new Promise((ok, no) => { const id = ++ids, t = root.setTimeout(() => { espera.delete(id); no(new Error('a pulseira não respondeu')); }, ms); espera.set(id, e => { root.clearTimeout(t); espera.delete(id); e ? no(new Error(e)) : ok(); }); f(id); });
const envia = b => fila = fila.catch(() => { }).then(() => { if (!M.link) throw new Error('desconectada'); return pede(id => H.send(id, hex(b)), 45000); });
const PAREAR = 'Para parear: 1) nos Ajustes do iPhone, Bluetooth, toque no "i" ao lado da WHOOP e em Esquecer Este Dispositivo, se ela aparecer; 2) toque várias vezes na pulseira até a luz piscar azul; 3) volte aqui, toque em Conectar e aceite o pedido de emparelhar.';
M.sent = (id, e) => { const f = espera.get(id); if (f) f(e || null); };
M.radio = (s, t) => set('radio', s, t);
M.info = (u, t) => { t = String(t).replace(/\0/g, ''); M.dev = { ...(M.dev || {}), [u]: t }; if (u === '2A26' || u === '2A27') { const fw = M.dev['2A26'], hw = M.dev['2A27'], ruim = /^50\.43/.test(fw || ''); if (fw) set('fw', ruim ? 'al' : 'ok', 'Firmware ' + fw + (hw ? ', ' + hw : '') + (/^WS50/.test(hw || '') ? '. Parece ser a WHOOP MG' : '') + (ruim ? '. Há relatos de histórico bloqueado nesta versão' : '')); } };
function vivo(hr, rr) { if (!hr) return; if (!M.chegou) { M.chegou = true; set('vivo', 'ok', 'Chegando agora'); } emit({ k: 'live', hr, rr }); if (ses) { ses.data.push([Math.round(Date.now() / 1000), hr, ...rr]); if (ses.data.length % 60 === 0) put('kv', 'sesviva', ses); const n = Date.now(); if (cfg.teto && hr >= cfg.teto) { teto.hi ||= n; if (n - teto.hi >= (root.GDM_TETO ?? 5000) && n - teto.last > 60000) { teto.last = n; strap && strap.buzz(3).catch(() => { }); } } else teto.hi = 0; } }
function evento(x) { const agora = Date.now() / 1000; if (Math.abs(x.ts - agora) > 60) return; if (x.id === 14 && ses) { ses.laps.push(x.ts); emit({ k: 'lap', t: x.ts }); } if (x.id === 9 || x.id === 10) { pul.worn = x.id === 9; gravaPul(); } if (x.id === 7 || x.id === 8) { pul.chg = x.id === 7; gravaPul(); } if ([7, 8, 9, 10, 14, 56, 57, 58, 60].includes(x.id)) log('evento ' + x.id); }
M.ready = async () => { const eu = ++ger, ok = () => eu === ger && M.link; M.link = true; M.chegou = false; fila = Promise.resolve(); set('radio', 'ok', 'Conectado'); emit({ k: 'link', on: true }); H.unnotify('longe'); vivoLigado = false;
  try {
    for (let i = 1; ; i++) { if (step('par') !== 'ok') set('par', 'ir', i === 1 ? 'Aceite o pedido de emparelhar, se aparecer' : `Aceite o pedido de emparelhar. Tentativa ${i} de 6`); try { await envia(P.command(1, 145, [1])); break; } catch (e) { log(`parear, tentativa ${i}: ${msg(e)}`); if (!ok()) return; if (i === 6) throw e; await nap(root.GDM_PAUSA || 2500); if (!ok()) return; } }
    await pede(id => H.subscribe(id), 30000); if (!ok()) return;
    strap = new P.Strap({ save: guarda, write: envia, on: (k, x) => { if (k === 'live') { M.proprio = true; vivo(x.hr, x.rr); } else if (k === 'progress') { if (x.chunks % 5 === 0 || M.vis) set('hist', 'ir', `${mil(x.recs)} segundos recebidos, até ${x.last ? dia(x.last) + ' ' + hm(x.last) : '--'}`); } else if (k === 'ecg') emit({ k: 'ecg', p: x }); else if (k === 'event') evento(x); } });
    let h = await strap.open(); if (!h && ok()) h = await strap.open(); if (!ok()) return; set('par', h ? 'ok' : 'al', h ? 'Pareada e respondendo' : 'Pareou, mas não respondeu ao nosso comando');
    if (h) { M.trava = h.lock; if (h.battery > 0 && h.battery <= 100) bateria(h.battery); if (step('fw') !== 'ok') set('fw', /^50\.43/.test(h.fw) ? 'al' : 'ok', 'Firmware ' + h.fw); const d = h.left ? Math.floor(h.left / 86400) : 0; set('trava', h.lock === 'livre' ? 'ok' : 'al', ({ livre: 'A pulseira diz que está livre', travada: 'A pulseira diz que está bloqueada', indefinido: 'A pulseira ainda não sabe dizer' }[h.lock] || 'Não informou') + (d ? `. Contador interno: ${d} dias` : '')); emit({ k: 'aviso', t: h.lock === 'travada' ? 'A própria pulseira está segurando os dados e pede assinatura ativa da WHOOP. Este app não contorna esse bloqueio.' : '' }); }
    const k = await strap.clock(); if (!ok()) return; set('relogio', k != null && Math.abs(k) < 5 ? 'ok' : 'al', k == null ? 'Sem resposta' : Math.abs(k) < 5 ? 'Certo' : `Diferença de ${k} s`);
    M.pronta = true; await estado(); await ajustaVivo(); root.setTimeout(() => { if (ok() && vivoLigado && !M.chegou) { H.hrOn(true); set('vivo', 'al', 'Nada chegou em 15 segundos. A pulseira está no pulso?'); } }, 15000); await sync();
  } catch (e) { if (eu !== ger) return; const t = msg(e); if (step('par') === 'ok') log('falhou: ' + t); else { set('par', 'al', 'Falhou: ' + t); emit({ k: 'aviso', t: PAREAR }); H.drop(); } } };
const step = k => (M.step[k] || {}).s;
M.gone = t => { ger++; M.link = false; M.pronta = false; M.proprio = false; vivoLigado = false; for (const f of [...espera.values()]) f('desconectada'); if (strap) { strap.finish('desconectou'); strap = null; } ecg = null; set('radio', 'ir', (t ? t + '. ' : '') + 'Reconecta sozinha quando chegar perto'); pul.worn = null; emit({ k: 'link', on: false }); if (cfg.avisos !== false) H.notify('longe', 'Pulseira longe do iPhone', 'Sem conexão há 8 horas. Ela guarda os dados e entrega quando você chegar perto.', 8 * 3600); };
M.data = (ch, h) => { if (strap) strap.feed(ch, unhex(h)); M.wake(); };
M.hr = h => { if (!M.proprio && vivoLigado) { const b = unhex(h), x = P.heartRate(new DataView(b.buffer)); vivo(x.hr, x.rr); } };
async function estado() { const s = strap; if (!s) return; try { bateria(await s.battery()); const w = await s.worn(); if (w != null) { pul.worn = w; gravaPul(); } } catch (e) { log('estado: ' + msg(e)); } }
// Batimento contínuo mantém o iPhone acordado para o app. Com a pulseira em 20% ou menos, só fica ligado se a tela ou uma sessão precisar.
async function ajustaVivo() { if (!strap || !M.pronta || ecg) return; const quer = M.vis || !!ses || (cfg.continuo !== false && !(pul.bat != null && pul.bat <= 20 && !pul.chg)); if (quer === vivoLigado) return; vivoLigado = quer; if (!quer) M.chegou = false; try { await strap.live(quer ? 1 : 0); } catch (e) { log('ao vivo: ' + msg(e)); } }
function sync(forcar) { if (sinc) return sinc; if (!strap || !M.pronta || ecg) return Promise.resolve(null); const passou = Date.now() - ultima; if (!forcar && passou < 12 * 6e4 && (M.step.hist || {}).s === 'ok') return Promise.resolve(null);
  ultima = Date.now(); H.busy(true); const s = strap; sinc = (async () => { try { set('hist', 'ir', 'Pedindo à pulseira'); const r = await s.history(); log('histórico ' + JSON.stringify(r)); if (r.why === 'completo') { pul.sync = Date.now(); gravaPul(); }
    set('hist', r.recs ? r.why === 'erro' ? 'al' : 'ok' : r.why === 'completo' ? 'ok' : 'al', r.recs ? `${mil(r.recs)} segundos, de ${dia(r.first)} ${hm(r.first)} a ${dia(r.last)} ${hm(r.last)}` + (r.why === 'completo' ? '' : '. Parou antes do fim, tento de novo sozinho') : r.why === 'completo' ? 'Em dia, nada novo' : r.err ? 'Erro: ' + r.err : 'Nada chegou'); if (r.why !== 'completo') ultima = Date.now() - 10 * 6e4; await calcula(); await completa(); return r; } catch (e) { log('sincronizar: ' + msg(e)); return { why: 'erro', err: msg(e) }; } finally { sinc = null; H.busy(false); } })(); return sinc; }
let cuidado = 0; M.wake = () => { const n = Date.now(); if (n - cuidado < 30000) return; cuidado = n; if (M.pronta && !sinc && !ecg && n - ultima >= 15 * 6e4) estado().then(() => ajustaVivo()).then(() => sync()); };

/* ---------- sessão: o que faltar vem da memória da pulseira ---------- */
async function completa() { const f = get('kv', 'sesfalta') || []; if (!f.length) return; const resta = []; for (const t0 of f) { const s = get('sessions', t0); if (!s) continue; const tem = new Set(s.data.map(x => x[0])), novos = ler(s.t0, s.t1).filter(r => r.hr > 25 && !tem.has(r.ts)).map(r => [r.ts, r.hr, ...r.rr]); if (novos.length) { s.data = s.data.concat(novos).sort((a, b) => a[0] - b[0]); s.mem = (s.mem || 0) + novos.length; put('sessions', t0, s); emit({ k: 'sessoes' }); } if (s.data.length < (s.t1 - s.t0) * .9 && Date.now() / 1000 - s.t1 < 3 * 86400) resta.push(t0); } put('kv', 'sesfalta', resta); }

/* ---------- pedidos da tela ---------- */
const ops = {
  estado: () => ({ link: M.link, pronta: !!M.pronta, step: M.step, pul, ses, log: lines.slice(-200), conhecida: H.known() }),
  visivel: v => { M.vis = v; if (!v) { try { put('kv', 'log', lines); } catch { } } ajustaVivo(); if (v) M.wake(); return true; },
  conectar: () => { H.ask(); H.connect(); return true; }, esquecer: () => { H.forget(); return true; }, sync: () => sync(true), cfg: () => { leCfg(); ajustaVivo(); return true; },
  recalc: async l => { for (const d of l) tocados.add(d); put('kv', 'tocados', [...tocados]); return calcula(); }, tudo: async () => { for (const h of keys('hours')) { const d = iso(new Date(h * 3.6e6)); tocados.add(d); tocados.add(shift(d, 1)); } dias = null; put('kv', 'tocados', [...tocados]); return calcula(); },
  battery: () => strap && strap.battery(), worn: () => strap && strap.worn(), buzz: n => strap ? strap.buzz(n) : false, alarm: t => strap ? strap.alarm(t) : null, alarmOff: () => strap ? strap.alarmOff() : false,
  ecgStart: async l => { if (!strap) return { ok: false }; const s = strap; if (sinc) { s.finish('pausado para o ECG'); await sinc; } ecg = Date.now(); const r = await s.ecgStart(l); if (!r.ok) ecg = null; else { const e = ecg; root.setTimeout(() => { if (ecg === e) ops.ecgStop(); }, 12e4); } return r; },
  ecgStop: async () => { if (!strap || !ecg) return true; const r = await strap.ecgStop(); ecg = null; vivoLigado = false; await ajustaVivo(); return r; },
  sesIni: (tipo, t0) => { ses = { t0, tipo, data: [], laps: [] }; teto = { hi: 0, last: 0 }; put('kv', 'sesviva', ses); ajustaVivo(); return true; }, sesLap: t => { if (ses) ses.laps.push(t); return !!ses; },
  sesFim: () => { const s = ses; if (!s) return null; ses = null; s.t1 = Math.round(Date.now() / 1000); put('sessions', s.t0, s); put('kv', 'sesfalta', (get('kv', 'sesfalta') || []).concat(s.t0)); H.save('kv', 'sesviva', ''); ajustaVivo(); root.setTimeout(() => sync(true), 1500); return s; } };
M.call = async (id, op, args) => { try { const r = await ops[op](...JSON.parse(args)); H.reply(id, JSON.stringify(r === undefined ? null : r), null); } catch (e) { log(op + ': ' + msg(e)); H.reply(id, null, msg(e)); } };
leCfg(); pul = { ...pul, ...(get('kv', 'pul') || {}), chg: null, worn: null }; { const s = get('kv', 'sesviva'); if (s && Date.now() / 1000 - s.t0 < 43200) ses = s; }
if (tocados.size) root.setTimeout(() => calcula().catch(e => log('cálculo: ' + msg(e))), 1000); log('motor ligado');
M.ops = ops; return M; };
})(typeof window !== 'undefined' ? window : globalThis);
