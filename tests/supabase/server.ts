import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { example } from './example.ts'

/**
 * Kleiner Nachbau von Supabase im Arbeitsspeicher, nur mit dem, was die App benutzt.
 * Jede E-Mail ist ein eigenes, leeres Konto, das Passwort lautet immer PASSWORD.
 * Adressen mit „gefuellt“ am Anfang bringen Beispielkleidung mit.
 */
const PORT = 4174
const PASSWORD = 'richtiges-passwort'

export type Row = Record<string, unknown>
export interface Account {
  id: string
  email: string
  password: string
  tables: Record<string, Row[]>
}

const KEYS: Record<string, string[]> = {
  garments: ['id'],
  garment_variants: ['garment_id', 'id'],
  base_pictures: ['user_id'],
  outfits: ['id'],
}
const DEFAULTS: Record<string, Row> = {
  garments: {
    brand: '', color: '', material: '', size: '', seasons: [], care: '', note: '', favorite: false,
    product_path: null, product_photo_path: null, label_path: null,
  },
  garment_variants: { tucked: false, anchor_x: 0.5, anchor_y: 0.5, fit_x: 0, fit_y: 0, fit_scale: 1, layer_path: null },
  base_pictures: {},
  outfits: {},
}

const accounts = new Map<string, Account>()
const files = new Map<string, { type: string; data: Buffer }>()

function accountFor(email: string): Account {
  let account = accounts.get(email)
  if (!account) {
    const id = crypto.randomUUID()
    account = { id, email, password: PASSWORD, tables: Object.fromEntries(Object.keys(KEYS).map((name) => [name, []])) }
    if (email.startsWith('gefuellt')) example(account, files)
    accounts.set(email, account)
  }
  return account
}

/** Sieht aus wie ein echtes Token, enthält aber nur die Konto-ID. */
const tokenOf = (id: string) => ['kopf', Buffer.from(JSON.stringify({ sub: id })).toString('base64url'), 'unterschrift'].join('.')
const signedIn = (request: IncomingMessage) => [...accounts.values()].find((a) => request.headers.authorization === `Bearer ${tokenOf(a.id)}`)
const userOf = ({ id, email }: Account) => ({ id, email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' })
const sessionOf = (account: Account) => ({
  access_token: tokenOf(account.id),
  refresh_token: account.id,
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: userOf(account),
})

async function bodyOf(request: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = []
  for await (const chunk of request) chunks.push(chunk as Buffer)
  return Buffer.concat(chunks)
}
const jsonOf = async (request: IncomingMessage) => JSON.parse((await bodyOf(request)).toString() || '{}')

function send(response: ServerResponse, status: number, body?: unknown, type = 'application/json') {
  response.writeHead(status, { 'content-type': type })
  response.end(body === undefined ? undefined : body instanceof Buffer ? body : JSON.stringify(body))
}

async function auth(request: IncomingMessage, response: ServerResponse, url: URL) {
  if (url.pathname === '/auth/v1/token') {
    const body = await jsonOf(request)
    if (url.searchParams.get('grant_type') === 'refresh_token') {
      const account = [...accounts.values()].find((a) => a.id === body.refresh_token)
      return account ? send(response, 200, sessionOf(account)) : send(response, 400, { error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token' })
    }
    const account = accountFor(body.email)
    if (body.password !== account.password) return send(response, 400, { error_code: 'invalid_credentials', msg: 'Invalid login credentials' })
    return send(response, 200, sessionOf(account))
  }
  if (url.pathname === '/auth/v1/logout') return send(response, 204)
  const account = signedIn(request)
  if (url.pathname !== '/auth/v1/user' || !account) return send(response, 401, { error_code: 'no_authorization', msg: 'Nicht angemeldet' })
  if (request.method === 'PUT') account.password = (await jsonOf(request)).password
  return send(response, 200, userOf(account))
}

async function rest(request: IncomingMessage, response: ServerResponse, url: URL, account: Account) {
  const name = url.pathname.split('/').at(-1)!
  const table = account.tables[name]
  if (!table) return send(response, 404, { code: 'PGRST205', message: `Tabelle fehlt: ${name}` })
  const filters = [...url.searchParams].filter(([, value]) => value.startsWith('eq.'))
  const isMatch = (row: Row) => filters.every(([key, value]) => String(row[key]) === value.slice(3))
  const answer = (rows: Row[]) => send(response, 200, request.headers.accept?.includes('pgrst.object') ? rows[0] : rows)

  if (request.method === 'GET') return answer(table.filter(isMatch))
  if (request.method === 'PATCH') {
    const change = await jsonOf(request)
    table.filter(isMatch).forEach((row) => Object.assign(row, change))
    return send(response, 204)
  }
  if (request.method === 'DELETE') {
    const gone = table.filter(isMatch)
    account.tables[name] = table.filter((row) => !isMatch(row))
    if (name === 'garments')
      account.tables.garment_variants = account.tables.garment_variants!.filter((v) => !gone.some((g) => g.id === v.garment_id))
    return send(response, 204)
  }
  const values = await jsonOf(request)
  const now = new Date().toISOString()
  const known = table.find((row) => KEYS[name]!.every((key) => row[key] === (values[key] ?? (key === 'user_id' ? account.id : undefined))))
  if (known && !request.headers.prefer?.includes('merge-duplicates')) return send(response, 409, { code: '23505', message: 'Schon vorhanden' })
  if (known) {
    Object.assign(known, values)
    return answer([known])
  }
  const row = { ...DEFAULTS[name], user_id: account.id, created_at: now, updated_at: now, ...values }
  table.push(row)
  return answer([row])
}

async function storage(request: IncomingMessage, response: ServerResponse, url: URL) {
  const path = decodeURIComponent(url.pathname.replace('/storage/v1/object/', ''))
  // Signierte Adressen gelten ohne Anmeldung
  if (request.method === 'GET' && path.startsWith('sign/bilder/')) {
    const file = files.get(path.replace('sign/bilder/', ''))
    if (!file || url.searchParams.get('token') !== 'signiert') return send(response, 400, { message: 'Ungültige Signatur' })
    return send(response, 200, file.data, file.type)
  }
  const account = signedIn(request)
  if (!account) return send(response, 403, { message: 'new row violates row-level security policy' })
  const isOwn = (file: string) => file.startsWith(`${account.id}/`)

  if (path === 'sign/bilder') {
    const { paths } = (await jsonOf(request)) as { paths: string[] }
    return send(response, 200, paths.map((file) =>
      isOwn(file) && files.has(file)
        ? { path: file, signedURL: `/object/sign/bilder/${file}?token=signiert`, error: null }
        : { path: file, signedURL: null, error: 'Either the object does not exist or you do not have access to it' }))
  }
  if (request.method === 'DELETE') {
    const { prefixes } = (await jsonOf(request)) as { prefixes: string[] }
    prefixes.filter(isOwn).forEach((file) => files.delete(file))
    return send(response, 200, [])
  }
  const file = path.replace('bilder/', '')
  if (!isOwn(file) || files.has(file)) return send(response, 403, { message: 'new row violates row-level security policy' })
  const form = await new Response(new Uint8Array(await bodyOf(request)), { headers: { 'content-type': request.headers['content-type']! } }).formData()
  const upload = [...form.values()].find((value) => value instanceof Blob) as Blob
  files.set(file, { type: upload.type, data: Buffer.from(await upload.arrayBuffer()) })
  return send(response, 200, { Id: crypto.randomUUID(), Key: `bilder/${file}` })
}

createServer(async (request, response) => {
  const url = new URL(request.url!, `http://localhost:${PORT}`)
  response.setHeader('access-control-allow-origin', '*')
  response.setHeader('access-control-allow-headers', '*, authorization, apikey, content-type, prefer, x-client-info, x-supabase-api-version, x-upsert, accept-profile, content-profile, cache-control')
  response.setHeader('access-control-allow-methods', 'GET, POST, PUT, PATCH, DELETE')
  if (request.method === 'OPTIONS') return send(response, 204)
  try {
    if (url.pathname === '/bereit') return send(response, 200, {})
    // Nur für Tests: welche Dateien ein Konto noch hat
    if (url.pathname.startsWith('/dateien/')) {
      const account = accountFor(decodeURIComponent(url.pathname.slice('/dateien/'.length)))
      return send(response, 200, [...files.keys()].filter((file) => file.startsWith(account.id)))
    }
    if (url.pathname.startsWith('/auth/')) return await auth(request, response, url)
    if (url.pathname.startsWith('/storage/')) return await storage(request, response, url)
    const account = signedIn(request)
    if (!account) return send(response, 401, { code: '42501', message: 'permission denied' })
    return await rest(request, response, url, account)
  } catch (error) {
    console.error(error)
    return send(response, 500, { message: String(error) })
  }
}).listen(PORT)
