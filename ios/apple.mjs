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

// O treino do Apple Watch precisa do HealthKit ligado neste registro. Ligar muda a conta do dono: só acontece quando ele diz sim (ligar).
export async function confere(pede, ligar = false) {
  const ids = await pede('GET', `bundleIds?filter[identifier]=${BUNDLE}&limit=200`)
  let id = ids.data.find(d => d.attributes.identifier === BUNDLE)
  if (!id) {
    id = (await pede('POST', 'bundleIds', { data: { type: 'bundleIds', attributes: { identifier: BUNDLE, name: 'GDM Pulse', platform: 'IOS' } } })).data
    console.log('Identificador ' + BUNDLE + ' registrado.')
  }
  const apps = await pede('GET', `apps?filter[bundleId]=${BUNDLE}&limit=200`)
  const app = apps.data.find(d => d.attributes.bundleId === BUNDLE)
  if (!app) throw new Error(`Falta criar a ficha do app: appstoreconnect.apple.com > Apps > + > Novo app > iOS, identificador ${BUNDLE}, SKU gdm-pulse. Depois rode de novo.`)
  if (!(await pede('GET', `bundleIds/${id.id}/bundleIdCapabilities`)).data.some(c => c.attributes.capabilityType === 'HEALTHKIT')) {
    if (!ligar) throw new Error('Falta ligar o HealthKit no registro do app na conta da Apple. Depois do sim do dono, rode com ligar_saude.')
    await pede('POST', 'bundleIdCapabilities', { data: { type: 'bundleIdCapabilities', attributes: { capabilityType: 'HEALTHKIT', settings: [] }, relationships: { bundleId: { data: { type: 'bundleIds', id: id.id } } } } })
    console.log('HealthKit ligado no registro do app.')
  }
  console.log('Tudo certo com a conta. App: ' + app.attributes.name)
}

export const ligacao = ({ ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_FILE } = process.env) => async (metodo, rota, dados) => {
  const r = await fetch(API + rota, { method: metodo, headers: { authorization: 'Bearer ' + cracha(readFileSync(ASC_KEY_FILE, 'utf8'), ASC_KEY_ID, ASC_ISSUER_ID), 'content-type': 'application/json' }, body: dados && JSON.stringify(dados) })
  const j = await r.json().catch(() => ({}))
  if (r.ok) return j
  const m = (j.errors || []).map(e => `${e.title}: ${e.detail}`).join(' | ')
  throw Object.assign(new Error(`A Apple respondeu ${r.status}. ${r.status === 401 ? 'Chave, Key ID ou Issuer ID não batem. ' : r.status === 403 ? 'A chave precisa ser Admin e os contratos da conta precisam estar aceitos. ' : ''}${m}`), { status: r.status })
}

// Espera a Apple processar a versão e libera no TestFlight só para o dono da conta. Nunca imprime e-mail.
export async function libera(pede, versao, { espera = ms => new Promise(f => setTimeout(f, ms)), vezes = 80, esconde = v => console.log('::add-mask::' + v) } = {}) {
  const app = (await pede('GET', `apps?filter[bundleId]=${BUNDLE}&limit=200`)).data.find(d => d.attributes.bundleId === BUNDLE)
  if (!app) throw new Error('Não achei a ficha do app.')
  const dono = (await pede('GET', 'users?filter[roles]=ACCOUNT_HOLDER&limit=2')).data[0]
  if (!dono) throw new Error('Não achei o dono da conta.')
  const { username: email, firstName, lastName } = dono.attributes; [email, firstName, lastName].filter(Boolean).forEach(esconde)
  const grupos = (await pede('GET', `betaGroups?filter[app]=${app.id}&limit=200`)).data
  let grupo = grupos.find(g => g.attributes.isInternalGroup && g.attributes.hasAccessToAllBuilds)
  if (!grupo) {
    grupo = (await pede('POST', 'betaGroups', { data: { type: 'betaGroups', attributes: { name: 'Dono', isInternalGroup: true, hasAccessToAllBuilds: true }, relationships: { app: { data: { type: 'apps', id: app.id } } } } })).data
    console.log('Grupo interno criado.')
  }
  const dentro = async () => (await pede('GET', `betaTesters?filter[betaGroups]=${grupo.id}&filter[email]=${encodeURIComponent(email)}&limit=10`)).data[0]
  if (!await dentro()) {
    await pede('POST', 'betaTesters', { data: { type: 'betaTesters', attributes: { email, firstName, lastName }, relationships: { betaGroups: { data: [{ type: 'betaGroups', id: grupo.id }] } } } })
    console.log(await dentro() ? 'Dono incluído como testador interno.' : 'Pedido de testador enviado, mas ainda não aparece no grupo.')
  } else console.log('Dono já é testador interno.')
  for (let i = 0; i < vezes; i++) {
    const b = (await pede('GET', `builds?filter[app]=${app.id}&sort=-uploadedDate&limit=10${versao ? '&filter[version]=' + versao : ''}`)).data[0]
    const e = b?.attributes.processingState
    if (e === 'VALID') {
      const d = (await pede('GET', `builds/${b.id}/buildBetaDetail`)).data.attributes
      console.log(`Versão ${b.attributes.version} processada. Teste interno: ${d.internalBuildState}.`)
      if (d.internalBuildState === 'MISSING_EXPORT_COMPLIANCE') throw new Error('Falta responder a pergunta de criptografia na Apple.')
      if (d.internalBuildState === 'IN_BETA_TESTING' || (d.internalBuildState === 'READY_FOR_BETA_TESTING' && i > 6)) {
        const t = await dentro(); console.log('Convite: ' + (t?.attributes?.state || 'sem informação'))
        if (t?.attributes?.state === 'NOT_INVITED') {
          await pede('POST', 'betaTesterInvitations', { data: { type: 'betaTesterInvitations', relationships: { app: { data: { type: 'apps', id: app.id } }, betaTester: { data: { type: 'betaTesters', id: t.id } } } } })
          console.log('Convite enviado agora.')
        }
        return d.internalBuildState
      }
    } else if (e === 'INVALID' || e === 'FAILED') throw new Error('A Apple recusou a versão no processamento: ' + e)
    else if (i % 4 === 0) console.log('Ainda processando: ' + (e || 'a versão ainda não apareceu'))
    await espera(20000)
  }
  throw new Error('A Apple ainda não terminou de processar. Rode de novo mais tarde.')
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const pede = ligacao();
  (process.argv[2] === 'libera' ? libera(pede, process.argv[3]) : confere(pede, process.env.LIGAR_SAUDE === 'sim')).catch(e => { console.log('::error::' + e.message); process.exit(1) })
}
