// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/channel/setch.js -> lib/rich-setch.js.
// Adapted for wabot-aq — Stage 15 Batch C (2026-11-29). Source: richbot (ISC).
/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
const { ElysiaRuntime } = require('./rich-bridge')

// HELPER-ONLY (Stage 15 Batch C, pasca-deploy 2026-11-29): file ini HANYA
// menyediakan helper (parseRef/metadata/getCurrent/assertCanPost/explain)
// untuk chptv.js/chvn.js. Command .setch milik plugin LOKAL owner/setch.js
// (regex) — guard adapter tidak mendeteksi bentrok regex, jadi registrasi
// plugin dihapus supaya loader me-skip file ini sebagai "bukan fungsi handler"
// dan .setch tetap dirutekan ke plugin lokal.

const saveDB = ElysiaRuntime.saveDB;

class ChannelError extends Error {}

function parseRef(input) {
    const s = String(input || '').trim()
    let m = s.match(/whatsapp\.com\/channel\/([A-Za-z0-9_-]+)(?:\/(\d+))?/i)
    if (m) return { type: 'invite', code: m[1], serverId: m[2] || null }
    m = s.match(/^(\d{8,25})@newsletter$/i)
    if (m) return { type: 'jid', jid: `${m[1]}@newsletter` }
    return null
}

function need(sock, ...fns) {
    const missing = fns.filter((f) => typeof sock[f] !== 'function')
    if (missing.length) throw new ChannelError(`Versi Baileys di bot ini belum punya fitur saluran (${missing.join(', ')}). Update paket baileys dulu.`)
}

const textOf = (v) => (v && typeof v === 'object' ? v.text ?? '' : v ?? '')

function normalize(md) {
    const vm = md.viewer_metadata || {}
    return {
        id: md.id,
        name: String(textOf(md.name) || textOf(md.thread_metadata?.name) || '-'),
        desc: String(textOf(md.description) || textOf(md.thread_metadata?.description) || ''),
        invite: md.invite || md.thread_metadata?.invite || '',
        subs: Number(md.subscribers ?? md.thread_metadata?.subscribers_count ?? 0) || 0,
        verified: /verified/i.test(String(md.verification || md.thread_metadata?.verification || '')),
        created: Number(md.creation_time ?? md.thread_metadata?.creation_time ?? 0) || 0,
        role: String(vm.role || vm.view_role || '').toUpperCase(),
        state: String(md.state?.type ?? md.state ?? '')
    }
}

async function metadata(sock, ref) {
    need(sock, 'newsletterMetadata')
    const md = ref.type === 'jid' ? await sock.newsletterMetadata('jid', ref.jid) : await sock.newsletterMetadata('invite', ref.code)
    if (!md || !md.id) throw new ChannelError('Saluran tidak ditemukan. Periksa link atau ID-nya.')
    return normalize(md)
}

const isAdminRole = (role) => role === 'OWNER' || role === 'ADMIN'
const link = (invite) => (invite ? `https://whatsapp.com/channel/${invite}` : '')

const getCurrent = () => global.db?.channelKit?.current || null
function setCurrent(c) {
    global.db.channelKit ||= {}
    global.db.channelKit.current = c
    try { saveDB(global.db) } catch {}
}

async function pickTarget(sock, rawText, prefix = '.') {
    const raw = String(rawText || '')
    const m = raw.match(/^\s*(\S+)\s*([\s\S]*)$/)
    if (m && parseRef(m[1])) {
        const ref = parseRef(m[1])
        const md = await metadata(sock.sock || sock, ref)
        return { id: md.id, name: md.name, role: md.role, rest: m[2].trim(), serverId: ref.serverId, md }
    }
    const cur = getCurrent()
    if (!cur) throw new ChannelError(`Belum ada saluran tujuan. Atur dulu dengan: ${prefix}setch <link saluran>\n(atau tulis link saluran di awal perintah ini)`)
    return { id: cur.id, name: cur.name, role: cur.role || '', rest: raw.trim(), serverId: null, md: null }
}

function assertCanPost(t) {
    if (t.role && !isAdminRole(t.role)) throw new ChannelError(`Akun bot hanya "${t.role.toLowerCase()}" di saluran *${t.name}*, bukan admin/pemilik, jadi tidak bisa memposting.\nJadikan nomor bot admin saluran, lalu ulangi .setch.`)
}

function explain(err) {
    const m = String((err && (err.message || err)) || 'error tidak diketahui')
    if (err instanceof ChannelError) return m
    if (/not-authorized|forbidden|\b40[13]\b|unauthorized/i.test(m)) return 'Akun bot tidak punya izin di saluran ini (harus pemilik/admin saluran).'
    if (/\b404\b|not-found|item-not-found/i.test(m)) return 'Saluran atau pesan tidak ditemukan. Periksa link/ID-nya.'
    if (/time(d)? ?out/i.test(m)) return 'WhatsApp tidak merespons (timeout). Coba lagi sebentar lagi.'
    return m
}

module.exports = { parseRef, need, normalize, metadata, setCurrent, pickTarget, assertCanPost, explain, ChannelError, isAdminRole, link, getCurrent }
