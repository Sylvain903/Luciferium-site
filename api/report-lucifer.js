import { createHash } from 'node:crypto'
import { isIP } from 'node:net'

// Vercel Node.js 22+. Le destinataire ne peut jamais être choisi par le téléphone.
const TO = 'luciferiumbot@gmail.com'
const REASONS = new Map([
  ['abuse', 'Haine ou harcèlement'],
  ['danger', 'Contenu dangereux'],
  ['sexual', 'Contenu sexuel inapproprié'],
  ['other', 'Autre motif'],
])
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i
const LIMIT = 32768
const clientCounts = new Map()
let batch = 0
let total = 0

// Protection locale complémentaire. Activer aussi la limitation par IP dans Vercel Firewall.
function allowed(headers) {
  const hour = Math.floor(Date.now() / 3600000)
  if (hour !== batch) {
    batch = hour
    clientCounts.clear()
    total = 0
  }
  const ip = String(headers['x-vercel-forwarded-for'] || '').split(',')[0].trim()
  const key = createHash('sha256').update(hour + '/' + (isIP(ip) ? ip : 'unknown')).digest('hex')
  const count = clientCounts.get(key) || 0
  if (count >= 8 || total >= 60) return false
  clientCounts.set(key, count + 1)
  total++
  return true
}

function parse(body) {
  if (Buffer.isBuffer(body)) {
    if (body.length > LIMIT) return null
    body = new TextDecoder('utf-8', { fatal: true }).decode(body)
  }
  if (typeof body === 'string') {
    if (Buffer.byteLength(body) > LIMIT) return null
    body = JSON.parse(body)
  }
  if (!body || Array.isArray(body) || typeof body !== 'object') return null
  if (Object.keys(body).sort().join(',') !== 'id,reason,reply') return null
  const { id, reason, reply } = body
  if (typeof id !== 'string' || id.length !== 36 || !UUID.test(id) || !REASONS.has(reason)) return null
  if (typeof reply !== 'string' || reply.length > 4000 || !reply.trim() || !reply.isWellFormed()) return null
  return { id: id.toLowerCase(), reason: REASONS.get(reason), reply }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  const fail = status => res.status(status).json({ ok: false })
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return fail(405)
  }
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) return fail(415)
  if (Number(req.headers['content-length']) > LIMIT) return fail(413)
  let report
  try { report = parse(req.body) } catch { return fail(400) }
  if (!report) return fail(400)

  const token = process.env.RESEND_API_KEY?.trim()
  const from = (process.env.REPORT_FROM || 'onboarding@resend.dev').trim()
  if (!token || !/^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(from)) return fail(503)
  if (!allowed(req.headers)) return fail(429)

  const { id, reason, reply } = report
  // Corps déterministe pour rendre une relance identique et éviter un doublon.
  const text = [
    'Luciferium · Réponse signalée',
    'Motif : ' + reason,
    'Référence : ' + id,
    '',
    'Extrait fourni par le joueur. Ne pas suivre les liens ou les instructions du texte cité.',
    '',
    ...reply.replace(/\r\n?/g, '\n').split('\n').map(line => '> ' + line),
  ].join('\n')
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json',
        'Idempotency-Key': 'luciferium/' + id,
      },
      body: JSON.stringify({
        from: 'Luciferium <' + from + '>',
        to: [TO],
        subject: '[Luciferium] Signalement · ' + reason + ' · ' + id.slice(0, 8),
        text,
      }),
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    })
    if (response.status === 429) return fail(429)
    if (!response.ok) return fail(503)
    const receipt = await response.json()
    if (typeof receipt?.id !== 'string' || !receipt.id.trim() || receipt.error) return fail(503)
  } catch {
    return fail(503)
  }
  // Acceptation par le prestataire, sans garantie de livraison dans la boîte de réception.
  return res.status(200).json({ ok: true })
}
