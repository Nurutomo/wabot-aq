// Adaptasi dari xorizn-bot (ISC) src/plugins/info/cekbaileys.js + src/lib/compat.js
// — Stage 7 Batch B (2026-11-29).
// Perubahan:
// - Helper xorizn lib/compat (report, baileysVersion) + lib/uitext (panel)
//   yang TIDAK ADA di target di-inline ke plugin ini (logika pemeriksaan sama:
//   daftar fungsi socket yang dicek per kelompok + proto Message).
// - baileysVersion: sumber mencoba '@whiskeysockets/baileys' dulu lalu 'baileys';
//   target memakai paket 'baileys' 7.0.0-rc14 (lihat package.json), jadi urutan
//   dibalik — 'baileys' dulu.
// - Socket yang dicek adalah raw socket (conn.sock || conn), karena conn target
//   adalah LegacyClient wrapper. Cek proto memakai require('baileys').proto.
// - Kontrak engine xorizn (run: { sock, reply }) -> kontrak target wabot-aq:
//   (m, { conn }), m.reply. Tip update disesuaikan (paket 'baileys', bukan
//   '@whiskeysockets/baileys').
// - Tanpa API.
const fs = require('fs')
const path = require('path')

const CAPS = [
  ['Saluran: info & ikuti', ['newsletterMetadata', 'newsletterFollow', 'newsletterUnfollow']],
  ['Saluran: kelola', ['newsletterCreate', 'newsletterUpdateName', 'newsletterUpdateDescription', 'newsletterUpdatePicture']],
  ['Saluran: reaksi & senyap', ['newsletterReactMessage', 'newsletterMute', 'newsletterUnmute']],
  ['Grup: kelola member', ['groupParticipantsUpdate', 'groupSettingUpdate', 'groupMetadata']],
  ['Grup: pengaturan lanjut', ['groupToggleEphemeral', 'groupMemberAddMode', 'groupJoinApprovalMode', 'groupRequestParticipantsList', 'groupRequestParticipantsUpdate']],
  ['Pesan: kirim & kirim ulang', ['sendMessage', 'relayMessage', 'waUploadToServer']]
]

function baileysVersion() {
  for (const name of ['baileys', '@whiskeysockets/baileys']) {
    try {
      let dir = path.dirname(require.resolve(name))
      for (let i = 0; i < 6; i++) {
        const f = path.join(dir, 'package.json')
        if (fs.existsSync(f)) {
          const j = JSON.parse(fs.readFileSync(f, 'utf8'))
          if (j.name === name) return `${name}@${j.version}`
        }
        dir = path.dirname(dir)
      }
    } catch {}
  }
  return 'tidak terbaca'
}

function report(sock) {
  let proto = null
  try {
    proto = require('baileys').proto
  } catch {}
  const msgProto = (proto && proto.Message && proto.Message.prototype) || {}
  const items = CAPS.map(([label, fns]) => {
    const missing = fns.filter((f) => typeof sock?.[f] !== 'function')
    return { label, ok: !missing.length, missing }
  })
  items.push({ label: 'Status Grup (.swgc)', ok: 'groupStatusMessageV2' in msgProto, missing: ['groupStatusMessageV2'] })
  items.push({ label: 'Pesan interaktif (tombol)', ok: !!(proto && proto.Message && proto.Message.InteractiveMessage), missing: ['InteractiveMessage'] })
  return { version: baileysVersion(), node: process.version, items, allOk: items.every((i) => i.ok) }
}

let handler = async (m, { conn }) => {
  const sock = (conn && conn.sock) || conn
  const r = report(sock)
  const bad = r.items.filter((i) => !i.ok)
  const lines = []
  lines.push('🧬 *CEK BAILEYS*')
  lines.push('')
  lines.push('🧬 *VERSI*')
  lines.push(`Paket : ${r.version}`)
  lines.push(`Node : ${r.node}`)
  lines.push('')
  lines.push('✅ *DUKUNGAN FITUR*')
  for (const i of r.items) lines.push(`${i.ok ? '✅' : '❌'} ${i.label}`)
  if (bad.length) {
    lines.push('')
    lines.push('⚠️ *YANG KURANG*')
    for (const i of bad) lines.push(`${i.label}: ${i.missing.join(', ')}`)
  }
  lines.push('')
  lines.push(bad.length
    ? '💡 Update paket baileys lalu restart bot. Fitur yang kurang akan memberi pesan jelas, bukan crash.'
    : '💡 Semua fungsi yang dipakai bot tersedia.')
  await m.reply(lines.join('\n'))
}

handler.help = ['cekbaileys', 'baileys', 'cekkompat']
handler.tags = ['info']
handler.command = /^(cekbaileys|baileys|cekkompat|ckb|bai|ckkm)$/i

module.exports = handler
