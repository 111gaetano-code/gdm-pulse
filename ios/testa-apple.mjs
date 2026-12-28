import assert from 'node:assert/strict'
import { generateKeyPairSync, verify } from 'node:crypto'
import { cracha, confere } from './apple.mjs'
const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' })
const t = cracha(privateKey.export({ type: 'pkcs8', format: 'pem' }), 'K1', 'I1', 1000), [a, b, c] = t.split('.')
assert.ok(verify('sha256', Buffer.from(a + '.' + b), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(c, 'base64url')))
assert.deepEqual(JSON.parse(Buffer.from(b, 'base64url')), { iss: 'I1', iat: 1000, exp: 1600, aud: 'appstoreconnect-v1' })
const falso = (ids, apps, vistos = []) => [vistos, async (m, r) => { vistos.push(m + ' ' + r.split('?')[0]); return { data: m === 'POST' ? {} : r.startsWith('apps') ? apps : ids } }]
const id = { attributes: { identifier: 'br.gdm.pulse' } }, app = { attributes: { bundleId: 'br.gdm.pulse', name: 'GDM Pulse' } }
let [v, p] = falso([], [app]); await confere(p); assert.deepEqual(v, ['GET bundleIds', 'POST bundleIds', 'GET apps'])
;[v, p] = falso([id], [app]); await confere(p); assert.deepEqual(v, ['GET bundleIds', 'GET apps'])
;[v, p] = falso([{ attributes: { identifier: 'br.gdm.pulse.outro' } }], []); await assert.rejects(confere(p), /Falta criar a ficha/)
console.log('conta da Apple: 5 ok')
