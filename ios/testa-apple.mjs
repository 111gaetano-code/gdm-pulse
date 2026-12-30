import assert from 'node:assert/strict'
import { generateKeyPairSync, verify } from 'node:crypto'
import { cracha, confere, libera } from './apple.mjs'
const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' })
const t = cracha(privateKey.export({ type: 'pkcs8', format: 'pem' }), 'K1', 'I1', 1000), [a, b, c] = t.split('.')
assert.ok(verify('sha256', Buffer.from(a + '.' + b), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(c, 'base64url')))
assert.deepEqual(JSON.parse(Buffer.from(b, 'base64url')), { iss: 'I1', iat: 1000, exp: 1600, aud: 'appstoreconnect-v1' })
const saude = [{ attributes: { capabilityType: 'HEALTHKIT' } }], falso = (ids, apps, vistos = [], cap = saude) => [vistos, async (m, r) => { vistos.push(m + ' ' + r.split('?')[0]); return { data: m === 'POST' ? { id: 'novo' } : r.includes('/bundleIdCapabilities') ? cap : r.startsWith('apps') ? apps : ids } }]
const id = { id: 'I', attributes: { identifier: 'br.gdm.pulse' } }, app = { attributes: { bundleId: 'br.gdm.pulse', name: 'GDM Pulse' } }
let [v, p] = falso([], [app]); await confere(p); assert.deepEqual(v, ['GET bundleIds', 'POST bundleIds', 'GET apps', 'GET bundleIds/novo/bundleIdCapabilities'])
;[v, p] = falso([id], [app]); await confere(p); assert.deepEqual(v, ['GET bundleIds', 'GET apps', 'GET bundleIds/I/bundleIdCapabilities'])
// HealthKit: sem o sim do dono só avisa; com ele, liga uma vez
;[v, p] = falso([id], [app], [], []); await assert.rejects(confere(p), /Falta ligar o HealthKit/); assert(!v.some(x => x.startsWith('POST')))
;[v, p] = falso([id], [app], [], []); await confere(p, true); assert.equal(v.at(-1), 'POST bundleIdCapabilities')
;[v, p] = falso([id], [app]); await confere(p, true); assert(!v.some(x => x.startsWith('POST')))
;[v, p] = falso([{ attributes: { identifier: 'br.gdm.pulse.outro' } }], []); await assert.rejects(confere(p), /Falta criar a ficha/)
// liberar: cria grupo e testador uma vez só, espera processar, nunca mostra o e-mail
const mundo = (estados, final = 'IN_BETA_TESTING') => { const m = { grupos: [], testadores: [], feitos: [], n: 0 }
  m.pede = async (metodo, rota, d) => { if (metodo === 'POST') m.feitos.push(rota)
    if (rota.startsWith('apps')) return { data: [{ id: 'A', ...app }] }
    if (rota.startsWith('users')) return { data: [{ attributes: { username: 'dono@x.com', firstName: 'Fulano', lastName: 'Silva' } }] }
    if (rota.startsWith('betaGroups')) { if (metodo === 'GET') return { data: m.grupos }; const g = { id: 'G', attributes: d.data.attributes }; m.grupos.push(g); return { data: g } }
    if (rota.startsWith('betaTesters')) { if (metodo === 'GET') return { data: m.testadores }; m.testadores.push({ id: 'T' }); return { data: {} } }
    if (rota.includes('buildBetaDetail')) return { data: { attributes: { internalBuildState: final } } }
    const e = estados[Math.min(m.n++, estados.length - 1)]; return { data: e ? [{ id: 'B', attributes: { version: '2', processingState: e } }] : [] } }
  return m }
const falas = [], log = console.log; console.log = (...a) => falas.push(a.join(' '))
const op = { espera: async () => {}, vezes: 6, esconde: () => {} }
let m = mundo([null, 'PROCESSING', 'VALID']); assert.equal(await libera(m.pede, '2', op), 'IN_BETA_TESTING'); assert.deepEqual(m.feitos, ['betaGroups', 'betaTesters'])
m.feitos.length = 0; await libera(m.pede, '2', op); assert.deepEqual(m.feitos, [])
await assert.rejects(libera(mundo(['INVALID']).pede, '2', op), /recusou/); await assert.rejects(libera(mundo(['PROCESSING']).pede, '2', op), /ainda não terminou/)
await assert.rejects(libera(mundo(['VALID'], 'MISSING_EXPORT_COMPLIANCE').pede, '2', op), /criptografia/)
console.log = log; assert.ok(!falas.join().includes('dono@x.com'))
console.log('conta da Apple: 14 ok')
