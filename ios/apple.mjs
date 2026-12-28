// Confere a conta da Apple antes de enviar: chave, identificador e ficha do app. Nunca imprime a chave.
import { createPrivateKey, sign } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const BUNDLE = 'br.gdm.pulse', API = 'https://api.appstoreconnect.apple.com/v1/'
const b64 = x => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url')

export function cracha(p8, keyId, issuer, agora = Math.floor(Date.now() / 1000)) {
  const corpo = b64({ alg: 'ES256', kid: keyId, typ: 'JWT' }) + '.' + b64({ iss: issuer, iat: agora, exp: agora + 600, aud: 'appstoreconnect-v1' })
  return corpo + '.' + sign('sha256', Buffer.from(corpo), { key: createPrivateKey(p8), dsaEncoding: 'ieee-p1363' }).toString('base64url')
}

export async function confere(pede) {
  const ids = await pede('GET', `bundleIds?filter[identifier]=${BUNDLE}&limit=200`)
  if (!ids.data.some(d => d.attributes.identifier === BUNDLE)) {
    await pede('POST', 'bundleIds', { data: { type: 'bundleIds', attributes: { identifier: BUNDLE, name: 'GDM Pulse', platform: 'IOS' } } })
    console.log('Identificador ' + BUNDLE + ' registrado.')
  }
  const apps = await pede('GET', `apps?filter[bundleId]=${BUNDLE}&limit=200`)
  const app = apps.data.find(d => d.attributes.bundleId === BUNDLE)
  if (!app) throw new Error(`Falta criar a ficha do app: appstoreconnect.apple.com > Apps > + > Novo app > iOS, identificador ${BUNDLE}, SKU gdm-pulse. Depois rode de novo.`)
  console.log('Tudo certo com a conta. App: ' + app.attributes.name)
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const { ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_FILE } = process.env
  const pede = async (metodo, rota, dados) => {
    const r = await fetch(API + rota, { method: metodo, headers: { authorization: 'Bearer ' + cracha(readFileSync(ASC_KEY_FILE, 'utf8'), ASC_KEY_ID, ASC_ISSUER_ID), 'content-type': 'application/json' }, body: dados && JSON.stringify(dados) })
    const j = await r.json().catch(() => ({}))
    if (r.ok) return j
    const m = (j.errors || []).map(e => `${e.title}: ${e.detail}`).join(' | ')
    throw new Error(`A Apple respondeu ${r.status}. ${r.status === 401 ? 'Chave, Key ID ou Issuer ID não batem. ' : r.status === 403 ? 'A chave precisa ser Admin e os contratos da conta precisam estar aceitos. ' : ''}${m}`)
  }
  confere(pede).catch(e => { console.log('::error::' + e.message); process.exit(1) })
}
