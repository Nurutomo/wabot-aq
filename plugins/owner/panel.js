// Migrated from plugins-foreign/rara-rewrite/rara-aiB2-panel.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiB2-panel.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiB2-panel.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (7 klaster panel/VPS yang bisa ditulis ulang tanpa key):
//  - cpanel-allow: akses create panel ber-role (basic/reseller/admin) + durasi.
//  - cpanelprotect: pengaturan proteksi panel (master, fitur, guard cpu/ram/disk).
//    CATATAN: file ini hanya menyimpan PENGATURAN. Penegakan (blokir/mematikan
//    server) butuh API panel yang memakai key — tidak ditulis ulang di sini.
//  - seller: kelola daftar seller/reseller panel (lokal).
//  - myvps: daftar VPS milik sendiri dari registry lokal (tanpa password;
//    entri ditambah owner secara manual).
//  - addresspanel: kelola role owner/ceo/reseller per server (v1-v100).
//  - cekjeda: status jeda pembuatan panel.
//  - panelmenu: menu panel + role pengguna.
// Semua state di memori proses (globalThis.__raraB2). Tanpa API, tanpa key,
// tanpa SSH. Perintah sensitif dicek m.isOwner di dalam handler.
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim()
const queryOf = (m, text) => clean(text) || clean((m.args || []).join(' ')) || clean((m.text || '').split(/\s+/).slice(1).join(' '))

function storeB2 () {
  if (!globalThis.__raraB2) globalThis.__raraB2 = {}
  const s = globalThis.__raraB2
  if (!s.cpanelAllow) s.cpanelAllow = new Map() // id -> {role, by, until|null, type}
  if (!s.protect) s.protect = { master: false, features: { create: true, delete: true, stop: true, restart: true, kill: true, upload: true }, guard: { enabled: false, cpuMax: 0, ramMax: 0, diskMax: 0, intervalMenit: 5, action: 'stop' } }
  if (!s.sellers) s.sellers = new Map() // nomor -> {by, at}
  if (!s.vps) s.vps = [] // {id, ip, label, provider, owner}
  if (!s.panelRoles) s.panelRoles = new Map() // `${server}:${nomor}` -> {role, by}
  if (!s.jeda) s.jeda = { ms: 0, last: 0 }
  return s
}

function normId (raw) {
  const s = String(raw || '').trim()
  if (/^tg:\d+$/i.test(s)) return s.toLowerCase()
  const d = s.replace(/[^0-9]/g, '')
  if (d.length < 8) return ''
  return d
}

function parseDur (raw) {
  const s = String(raw || '').trim().toLowerCase()
  if (!s || s === 'unli' || s === 'selamanya' || s === '0') return null // selamanya
  let m = s.match(/^(\d+)\s*m$/)
  if (m) return Date.now() + parseInt(m[1], 10) * 60000
  m = s.match(/^(\d+)\s*h$/)
  if (m) return Date.now() + parseInt(m[1], 10) * 3600000
  m = s.match(/^(\d+)\s*d$/)
  if (m) return Date.now() + parseInt(m[1], 10) * 86400000
  m = s.match(/^(\d+)\s*w$/)
  if (m) return Date.now() + parseInt(m[1], 10) * 7 * 86400000
  m = s.match(/^(\d{1,2}):(\d{2})$/)
  if (m) { const d = new Date(); d.setHours(parseInt(m[1], 10), parseInt(m[2], 10), 0, 0); if (d.getTime() < Date.now()) d.setDate(d.getDate() + 1); return d.getTime() }
  m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/)
  if (m) return new Date(parseInt(m[3], 10), parseInt(m[2], 10) - 1, parseInt(m[1], 10)).getTime()
  return undefined // tidak dikenal
}

function fmtUntil (until) {
  if (until === null || until === undefined) return 'selamanya'
  const d = new Date(until)
  return d.toLocaleString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function fmtDur (ms) {
  if (!ms) return 'OFF'
  const s = Math.floor(ms / 1000)
  if (s < 60) return s + ' detik'
  if (s < 3600) return Math.floor(s / 60) + ' menit'
  if (s < 86400) return Math.floor(s / 3600) + ' jam'
  return Math.floor(s / 86400) + ' hari'
}

function fmtLeft (ms) {
  if (ms <= 0) return '0 detik'
  return fmtDur(ms)
}

const PROTECT_FEATURES = ['create', 'delete', 'stop', 'restart', 'kill', 'upload']
const FEATURE_LABEL = {
  create: 'Create — blokir bikin akun/server panel',
  delete: 'Delete — blokir hapus server & panel',
  stop: 'Stop — blokir matikan server',
  restart: 'Restart — blokir restart server',
  kill: 'Kill — blokir hentikan paksa server',
  upload: 'Upload — blokir upload file ke server'
}

function callerRole (m) {
  if (m.isOwner) return 'owner'
  const s = storeB2()
  const id = normId(String(m.sender || '').split('@')[0])
  const e = s.cpanelAllow.get(id)
  if (e && (e.until === null || e.until > Date.now())) return e.role
  return ''
}

function protectSettingsText (prefix) {
  const st = storeB2().protect
  const g = st.guard
  const lines = []
  lines.push('🛡️ *Cpanel Protect — pengaturan*')
  lines.push('')
  lines.push(`Master: ${st.master ? '🟢 ON' : '🔴 OFF'}`)
  lines.push('')
  for (const f of PROTECT_FEATURES) lines.push(`${st.master && st.features[f] ? '✅' : '⛔'} ${FEATURE_LABEL[f]}`)
  lines.push('')
  lines.push(`Monitor guard: ${g.enabled ? '🟢 JALAN' : '🔴 MATI'}`)
  lines.push(`${g.cpuMax > 0 ? '✅' : '⛔'} CPU — matikan server kalau lewat ${g.cpuMax > 0 ? g.cpuMax + '%' : '(belum diset)'}`)
  lines.push(`${g.ramMax > 0 ? '✅' : '⛔'} RAM — matikan kalau lewat ${g.ramMax > 0 ? g.ramMax + '% dari limit' : '(belum diset)'}`)
  lines.push(`${g.diskMax > 0 ? '✅' : '⛔'} Disk — matikan kalau lewat ${g.diskMax > 0 ? g.diskMax + '% dari limit' : '(belum diset)'}`)
  lines.push(`Cek tiap ${g.intervalMenit} mnt • Aksi: ${g.action === 'stop' ? 'stop (halus)' : 'kill (paksa)'}`)
  lines.push('')
  lines.push(`${prefix}cpanelprotect on/off — nyalakan/matikan semua proteksi`)
  lines.push(`${prefix}cpanelprotect <fitur> on/off — toggle per aksi`)
  lines.push(`${prefix}cpanelprotect all on/off — set semua fitur sekaligus`)
  lines.push(`${prefix}cpanelprotect guard on/off — nyalakan/matikan guard resource`)
  lines.push(`${prefix}cpanelprotect cpu/ram/disk <batas> — set limit (0 = mati)`)
  lines.push(`${prefix}cpanelprotect interval <menit> — jeda cek guard`)
  lines.push(`${prefix}cpanelprotect action stop/kill — aksi pas lewati batas`)
  lines.push('')
  lines.push('⚠️ Catatan: ini menyimpan pengaturan saja. Penegakan ke server panel butuh API panel (key) yang belum tersambung.')
  return lines.join('\n')
}

const config = {
  name: 'cpanel-allow',
  alias: ['addaksescpanel', 'delaksescpanel', 'listaksescpanel', 'addcpanel', 'delcpanel', 'listcpanel', 'listallowed', 'cpanelprotect', 'panelprotect', 'protectcpanel', 'seller', 'myvps', 'vpsku', 'addresspanel', 'cekjeda', 'panelmenu', 'ddk', 'ddc', 'dlk', 'dlc', 'lstk', 'lil', 'led', 'cpa', 'pane', 'prot', 'addr', 'ckjd', 'pnl'],
  category: 'panel',
  description: 'Panel lokal: akses cpanel, protect, seller, VPS, role server, jeda, menu',
  usage: '.panelmenu'
}

async function handler (m, { text, command, usedPrefix , isOwner: __ctxisOwner, isROwner: __ctxisROwner, isAdmin: __ctxisAdmin, isBotAdmin: __ctxisBotAdmin}) {
  // [Migrasi rara 2026-11-30] legacy `m` tidak membawa flag peran/media — salin dari ctx/mtype.
  m.isOwner = m.isOwner || __ctxisOwner
  m.isROwner = m.isROwner || __ctxisROwner
  m.isAdmin = m.isAdmin || __ctxisAdmin
  m.isBotAdmin = m.isBotAdmin || __ctxisBotAdmin
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'addr': 'addresspanel', 'ckjd': 'cekjeda', 'cpa': 'cpanelprotect', 'ddc': 'addcpanel', 'ddk': 'addaksescpanel', 'dlc': 'delcpanel', 'dlk': 'delaksescpanel', 'led': 'listallowed', 'lil': 'listcpanel', 'lstk': 'listaksescpanel', 'pane': 'panelprotect', 'pnl': 'panelmenu', 'prot': 'protectcpanel' };
  command = _ALIASMAP[command] || command;
  const cmd = String(command || '').toLowerCase()
  const prefix = usedPrefix || '.'
  const q = queryOf(m, text)
  const s = storeB2()
  const me = String(m.sender || '').split('@')[0]

  // ---------- cpanel-allow ----------
  if (['addaksescpanel', 'addcpanel', 'delaksescpanel', 'delcpanel', 'listaksescpanel', 'listcpanel', 'listallowed'].includes(cmd)) {
    const role = callerRole(m)
    const isAdd = cmd === 'addaksescpanel' || cmd === 'addcpanel'
    const isDel = cmd === 'delaksescpanel' || cmd === 'delcpanel'
    if (isAdd) {
      // format: <role>, <nomor>, <durasi>  |  <nomor> <role> <durasi>
      const parts = q.split(',').map((x) => x.trim()).filter(Boolean)
      let roleNew = ''
      let target = ''
      let durRaw = ''
      if (parts.length >= 2 && ['basic', 'reseller', 'admin'].includes(parts[0].toLowerCase())) {
        roleNew = parts[0].toLowerCase(); target = parts[1]; durRaw = parts[2] || ''
      } else {
        const sp = q.split(/\s+/).filter(Boolean)
        target = sp[0] || ''
        roleNew = (sp[1] || '').toLowerCase()
        durRaw = sp[2] || ''
      }
      if (!['basic', 'reseller', 'admin'].includes(roleNew)) {
        return m.reply(`💡 Format: ${prefix}addaksescpanel <basic|reseller|admin>, <nomor>, <durasi>\nContoh: ${prefix}addaksescpanel basic, 628123456789, 7d\nDurasi: 30m / 12h / 7d / 2w / unli / 17-05-2026 / 16:00 (kosong = selamanya)`)
      }
      if (role !== 'owner' && role !== 'admin' && !(role === 'reseller' && roleNew === 'basic')) {
        return m.reply('❌ Kamu tidak punya izin menambah akses panel.\n\nHanya *owner*, *admin*, dan *reseller* (reseller hanya boleh nambah basic).\nMinta akses ke owner.')
      }
      const id = normId(target)
      if (!id) return m.reply('❌ Nomor tidak valid. Contoh: 628123456789')
      const until = parseDur(durRaw)
      if (until === undefined) return m.reply('❌ Durasi tidak dikenal. Pakai: 30m / 12h / 7d / 2w / unli / 17-05-2026 / 16:00')
      s.cpanelAllow.set(id, { role: roleNew, by: role === 'owner' ? 'owner' : me, until })
      return m.reply(`✅ Akses panel ditambahkan\n\nNomor: ${id}\nRole: ${roleNew}\nBerlaku sampai: ${fmtUntil(until)}\nDitambah oleh: ${role === 'owner' ? 'owner' : 'reseller ' + me}`)
    }
    if (isDel) {
      const id = normId(q.split(/\s+/)[0] || '')
      if (!id) return m.reply(`💡 Format: ${prefix}delaksescpanel <nomor>\nContoh: ${prefix}delaksescpanel 628123456789`)
      const cur = s.cpanelAllow.get(id)
      if (!cur) return m.reply('❌ Nomor itu tidak ada di daftar akses panel.')
      if (role !== 'owner' && role !== 'admin' && !(role === 'reseller' && cur.by === me && cur.role === 'basic')) {
        return m.reply('❌ Kamu tidak boleh menghapus akses ini. Reseller hanya boleh menghapus basic yang dia tambahkan sendiri.')
      }
      s.cpanelAllow.delete(id)
      return m.reply(`✅ Akses panel dihapus\n\nNomor: ${id} (role ${cur.role})`)
    }
    // list
    if (role !== 'owner' && role !== 'admin' && role !== 'reseller') {
      return m.reply('❌ Kamu tidak punya izin melihat daftar akses panel.\n\nHanya *owner*, *admin*, dan *reseller*.')
    }
    const rows = [...s.cpanelAllow.entries()].filter(([id, e]) => {
      if (role === 'owner' || role === 'admin') return true
      return e.by === me // reseller: hanya basic yang dia tambahkan
    })
    if (!rows.length) return m.reply('📋 *Daftar akses panel*\n\nBelum ada yang terdaftar.')
    const lines = ['📋 *Daftar akses panel*', `Total: ${rows.length}`, '']
    for (const [id, e] of rows) lines.push(`• ${id} — ${e.role} — sampai ${fmtUntil(e.until)} (oleh ${e.by})`)
    return m.reply(lines.join('\n'))
  }

  // ---------- cpanelprotect ----------
  if (['cpanelprotect', 'panelprotect', 'protectcpanel'].includes(cmd)) {
    if (!m.isOwner) return m.reply('❌ Khusus owner bot.')
    const st = s.protect
    const low = q.toLowerCase()
    if (!low || low === 'settings' || low === 'status') return m.reply(protectSettingsText(prefix))
    if (low === 'on') { st.master = true; return m.reply('✅ Proteksi panel DINYALAKAN.\n\n' + protectSettingsText(prefix)) }
    if (low === 'off') { st.master = false; return m.reply('⛔ Proteksi panel DIMATIKAN.\n\n' + protectSettingsText(prefix)) }
    if (low === 'all on' || low === 'all off') {
      const on = low.endsWith('on')
      for (const f of PROTECT_FEATURES) st.features[f] = on
      return m.reply(`✅ Semua fitur proteksi ${on ? 'DINYALAKAN' : 'DIMATIKAN'}.`)
    }
    const featMatch = low.match(/^(create|delete|stop|restart|kill|upload)\s+(on|off)$/)
    if (featMatch) {
      st.features[featMatch[1]] = featMatch[2] === 'on'
      return m.reply(`✅ Fitur ${featMatch[1]} ${featMatch[2] === 'on' ? 'DINYALAKAN' : 'DIMATIKAN'}.`)
    }
    if (low === 'guard on' || low === 'guard off') {
      st.guard.enabled = low.endsWith('on')
      return m.reply(`✅ Guard resource ${st.guard.enabled ? 'DINYALAKAN' : 'DIMATIKAN'}.`)
    }
    const limMatch = low.match(/^(cpu|ram|disk)\s+(\d+)$/)
    if (limMatch) {
      const key = limMatch[1] === 'cpu' ? 'cpuMax' : limMatch[1] === 'ram' ? 'ramMax' : 'diskMax'
      st.guard[key] = parseInt(limMatch[2], 10)
      return m.reply(`✅ Limit ${limMatch[1].toUpperCase()} diset: ${limMatch[2] === '0' ? 'mati' : limMatch[2] + '%'}.`)
    }
    const intMatch = low.match(/^interval\s+(\d+)$/)
    if (intMatch) { st.guard.intervalMenit = parseInt(intMatch[1], 10); return m.reply(`✅ Interval cek guard: ${intMatch[1]} menit.`) }
    const actMatch = low.match(/^action\s+(stop|kill)$/)
    if (actMatch) { st.guard.action = actMatch[1]; return m.reply(`✅ Aksi guard: ${actMatch[1]}.`) }
    return m.reply(protectSettingsText(prefix))
  }

  // ---------- seller ----------
  if (cmd === 'seller') {
    if (!m.isOwner) return m.reply('❌ Khusus owner bot.')
    const low = q.toLowerCase()
    if (low.startsWith('add ')) {
      const id = normId(q.slice(4).trim().split(/\s+/)[0] || '')
      if (!id) return m.reply(`💡 Format: ${prefix}seller add <nomor>\nContoh: ${prefix}seller add 628123456789`)
      s.sellers.set(id, { by: 'owner', at: Date.now() })
      return m.reply(`✅ Seller ditambahkan: ${id}`)
    }
    if (low.startsWith('del ')) {
      const id = normId(q.slice(4).trim().split(/\s+/)[0] || '')
      if (!s.sellers.has(id)) return m.reply('❌ Nomor itu bukan seller.')
      s.sellers.delete(id)
      return m.reply(`✅ Seller dihapus: ${id}`)
    }
    if (!s.sellers.size) return m.reply(`📋 *Daftar Seller/Reseller*\n\nBelum ada seller terdaftar.\n\nTambah: ${prefix}seller add <nomor>\nHapus: ${prefix}seller del <nomor>`)
    const lines = ['📋 *Daftar Seller/Reseller*', `Total: ${s.sellers.size} seller`, '']
    let i = 1
    for (const id of s.sellers.keys()) lines.push(`${i++}. ${id}`)
    lines.push('')
    lines.push(`Tambah: ${prefix}seller add <nomor> • Hapus: ${prefix}seller del <nomor>`)
    return m.reply(lines.join('\n'))
  }

  // ---------- myvps ----------
  if (cmd === 'myvps' || cmd === 'vpsku') {
    const low = q.toLowerCase()
    const showAll = m.isOwner && low === 'all'
    if (low.startsWith('add ')) {
      if (!m.isOwner) return m.reply('❌ Khusus owner bot.')
      const parts = q.slice(4).trim().split(/\s+/)
      const ip = parts[0] || ''
      const label = parts[1] || '-'
      const provider = parts[2] || '-'
      if (!/^(\d{1,3}\.){3}\d{1,3}$/.test(ip) && !/^[a-z0-9.-]+$/i.test(ip)) return m.reply(`💡 Format: ${prefix}myvps add <ip/host> <label> <provider>\nContoh: ${prefix}myvps add 192.168.1.10 web-1 linode`)
      const id = 'VPS-' + (s.vps.length + 1)
      s.vps.push({ id, ip, label, provider, owner: me })
      return m.reply(`✅ VPS dicatat: ${id}\nIP: ${ip}\nLabel: ${label}\nProvider: ${provider}`)
    }
    if (low.startsWith('del ')) {
      if (!m.isOwner) return m.reply('❌ Khusus owner bot.')
      const id = q.slice(4).trim().split(/\s+/)[0] || ''
      const idx = s.vps.findIndex((v) => v.id.toLowerCase() === id.toLowerCase())
      if (idx === -1) return m.reply('❌ ID VPS tidak ditemukan. Lihat daftar: ' + prefix + 'myvps all')
      const gone = s.vps.splice(idx, 1)[0]
      return m.reply(`✅ VPS dihapus: ${gone.id} (${gone.ip})`)
    }
    const list = showAll ? s.vps : s.vps.filter((v) => v.owner === me)
    if (!list.length) {
      return m.reply('「 ✦ VPS ' + (showAll ? 'Semua' : 'Saya') + ' ✦ 」\n\n' + (showAll ? 'Belum ada VPS terdaftar.' : 'Kamu belum punya VPS terdaftar.') + `\n\nOwner mencatat VPS manual: ${prefix}myvps add <ip> <label> <provider>`)
    }
    const lines = ['「 ✦ VPS ' + (showAll ? 'Semua' : 'Saya') + ' ✦ 」', `Total: ${list.length} VPS`, '']
    for (const e of list) {
      lines.push(`ID: ${e.id} | ${e.ip}`)
      lines.push(`Label: ${e.label} | Provider: ${e.provider}`)
      if (showAll) lines.push(`Pemilik: +${e.owner}`)
      lines.push('')
    }
    return m.reply(lines.join('\n'))
  }

  // ---------- addresspanel ----------
  if (cmd === 'addresspanel') {
    if (!m.isOwner && !q) return m.reply('❌ Khusus owner bot untuk kelola role panel.')
    const low = q.toLowerCase()
    if (!q || low.startsWith('list')) {
      const srv = (low.match(/v\d{1,3}/) || [])[0] || ''
      const rows = [...s.panelRoles.entries()].filter(([k]) => !srv || k.startsWith(srv + ':'))
      const visible = m.isOwner ? rows : rows.filter(([k, v]) => k.endsWith(':' + me))
      if (!visible.length) return m.reply(`📋 *Role panel${srv ? ' ' + srv.toUpperCase() : ''}*\n\nBelum ada role terdaftar.\n\nTambah (owner): ${prefix}addresspanel add <owner|ceo|reseller> <nomor> <vN>`)
      const lines = [`📋 *Role panel${srv ? ' ' + srv.toUpperCase() : ''}*`, `Total: ${visible.length}`, '']
      for (const [k, v] of visible) {
        const [server, nomor] = k.split(':')
        lines.push(`• ${server.toUpperCase()} — ${v.role} — ${nomor} (oleh ${v.by})`)
      }
      return m.reply(lines.join('\n'))
    }
    if (!m.isOwner) return m.reply('❌ Khusus owner bot.')
    const addM = low.match(/^add\s+(owner|ceo|reseller)\s+(\S+)\s+(v\d{1,3})$/)
    if (addM) {
      const id = normId(addM[2])
      if (!id) return m.reply('❌ Nomor tidak valid.')
      s.panelRoles.set(addM[3] + ':' + id, { role: addM[1], by: 'owner' })
      return m.reply(`✅ Role ditambahkan\n\nServer: ${addM[3].toUpperCase()}\nRole: ${addM[1]}\nNomor: ${id}`)
    }
    const delM = low.match(/^del\s+(owner|ceo|reseller)\s+(\S+)\s+(v\d{1,3})$/)
    if (delM) {
      const id = normId(delM[2])
      const key = delM[3] + ':' + id
      if (!s.panelRoles.has(key)) return m.reply('❌ Role itu tidak ditemukan.')
      s.panelRoles.delete(key)
      return m.reply(`✅ Role dihapus: ${delM[3].toUpperCase()} ${delM[1]} ${id}`)
    }
    return m.reply(`💡 *Address Panel — kelola role server*\n\n${prefix}addresspanel list [vN]\n${prefix}addresspanel add <owner|ceo|reseller> <nomor> <vN>\n${prefix}addresspanel del <owner|ceo|reseller> <nomor> <vN>\n\nContoh: ${prefix}addresspanel add reseller 628123456789 v1`)
  }

  // ---------- cekjeda ----------
  if (cmd === 'cekjeda') {
    const low = q.toLowerCase()
    if (low.startsWith('set ')) {
      if (!m.isOwner) return m.reply('❌ Khusus owner bot.')
      const raw = q.slice(4).trim()
      if (raw === '0' || raw.toLowerCase() === 'off') { s.jeda.ms = 0; return m.reply('✅ Jeda panel dimatikan (no jeda).') }
      const mnt = raw.match(/^(\d+)\s*m?$/)
      const jam = raw.match(/^(\d+)\s*h$/)
      let ms = 0
      if (jam) ms = parseInt(jam[1], 10) * 3600000
      else if (mnt) ms = parseInt(mnt[1], 10) * 60000
      else return m.reply(`💡 Format: ${prefix}cekjeda set <durasi>\nContoh: ${prefix}cekjeda set 5m • ${prefix}cekjeda set 1h • ${prefix}cekjeda set 0 (mati)`)
      s.jeda.ms = ms
      return m.reply(`✅ Jeda panel diset: ${fmtDur(ms)}.`)
    }
    const now = Date.now()
    const remaining = Math.max(0, s.jeda.ms - (now - s.jeda.last))
    const status = s.jeda.ms === 0 ? '⚡ *no jeda*' : remaining > 0 ? `⏳ *masih jeda — ${fmtLeft(remaining)} lagi*` : '✅ *boleh create*'
    return m.reply(`⏱️ *Status jeda panel*\n\nStatus: ${status}\nJeda: *${s.jeda.ms === 0 ? 'OFF' : fmtDur(s.jeda.ms)}*\nTerakhir create: ${s.jeda.last ? new Date(s.jeda.last).toLocaleString('id-ID') : '(belum pernah)'}\n\nOwner set jeda: ${prefix}cekjeda set <durasi>`)
  }

  // ---------- panelmenu ----------
  const myRoles = []
  for (const [k, v] of s.panelRoles.entries()) {
    const [server, nomor] = k.split(':')
    if (nomor === me) myRoles.push(server.toUpperCase() + ':' + v.role)
  }
  const allowRole = callerRole(m)
  const roleText = m.isOwner ? 'Bot Owner' : [...myRoles, allowRole ? 'cpanel:' + allowRole : ''].filter(Boolean).join(', ') || 'Tidak ada'
  const lines = []
  lines.push('🖥️ *Menu Panel*')
  lines.push('')
  lines.push(`Role kamu: *${roleText}*`)
  lines.push('')
  lines.push('Server (v1-v5):')
  for (let i = 1; i <= 5; i++) lines.push(`• v${i} — \`${prefix}listserverv${i}\` | \`${prefix}delserverv${i}\` | \`${prefix}serverinfov${i}\``)
  lines.push('')
  lines.push(`Slot 6-100: \`${prefix}listserver 50\` | \`${prefix}delserver 50\` | \`${prefix}serverinfo 50\``)
  lines.push('')
  lines.push('Perintah terkait:')
  lines.push(`• ${prefix}cekjeda — status jeda create panel`)
  lines.push(`• ${prefix}cpanelprotect settings — pengaturan proteksi`)
  lines.push(`• ${prefix}myvps — VPS milikmu`)
  lines.push('')
  lines.push('⚠️ Perintah panel (create/list/del server) butuh API panel (key) dan tidak termasuk dalam rewrite ini.')
  return m.reply(lines.join('\n'))
}

handler.command = ['addaksescpanel', 'addcpanel', 'delaksescpanel', 'delcpanel', 'listaksescpanel', 'listcpanel', 'listallowed', 'cpanelprotect', 'panelprotect', 'protectcpanel', 'seller', 'myvps', 'vpsku', 'addresspanel', 'cekjeda', 'panelmenu', 'addr', 'ckjd', 'cpa', 'ddc', 'ddk', 'dlc', 'dlk', 'led', 'lil', 'lstk', 'pane', 'pnl', 'prot']
handler.help = ['addaksescpanel <role>, <nomor>, <durasi>', 'delaksescpanel <nomor>', 'listaksescpanel', 'cpanelprotect settings', 'seller', 'myvps', 'addresspanel list', 'cekjeda', 'panelmenu']
handler.tags = ['panel']

module.exports = handler