// .setch — atur saluran tujuan bawaan untuk .swch, .playch, .chname, dll.
// Diadaptasi Stage 8 Batch B (2026-11-29) dari xorizn-bot (ISC)
// src/plugins/channel/setch.js + src/lib/channels.js + src/lib/uitext.js.
// Perbedaan dari sumber:
//   - Kontrak engine xorizn (run({sock, body, prefix, reply}), module.exports
//     {name, command, category, emoji, desc, usage, owner, run}) diganti
//     kontrak wabot-aq (handler(m, {conn, text, usedPrefix, command}),
//     handler.help/tags/command, handler.owner).
//   - panel() dari lib/uitext sumber di-inline di sini (hanya dipakai untuk
//     tampilan bantuan); lib/channels.js di-port ke lib/channels.js target
//     (store JSON sinkron lib/channels.json, tanpa createStore sumber).
//   - Perilaku dipertahankan: tanpa argumen tampilkan saluran bawaan +
//     cara pakai; `off/hapus/reset` menghapus; link/ID lain diverifikasi
//     via newsletterMetadata lalu disimpan (dengan peringatan bila bot
//     bukan admin/pemilik saluran).
// Catatan: saluran bawaan ini dipakai perintah saluran lain bila dipasang
// (.swch/.chname ada di sisa Wave 1 other, bukan batch ini); .updatechannel
// target saat ini masih memakai saluran hardcode-nya sendiri.
const ch = require('../../lib/channels')

const line = '──────────────────────'

function panel(title, sections = [], { intro, tip } = {}) {
  const out = [`> ―――《 ❝ ${title} ❞ 》―――`]
  if (intro) out.push(...[].concat(intro).map((l) => `> ${l}`))
  for (const s of sections.filter((x) => x && x.lines && x.lines.length)) {
    out.push('')
    if (s.head) out.push(`> [ ${s.head} ]`)
    for (const l of s.lines) out.push(s.plain ? `> ${l}` : `> ${s.bullet || '➥'} ${l}`)
  }
  if (tip) out.push('', `> ${line}`, `> ${tip}`)
  return out.join('\n')
}

const rawSock = (conn) => (conn && conn.sock) || conn

let handler = async (m, { conn, text, usedPrefix }) => {
  const sock = rawSock(conn)
  const arg = (text || '').trim()
  const cur = ch.getCurrent()

  if (!arg) {
    return m.reply(
      panel('SALURAN TUJUAN', [
        { head: '📌 *SALURAN BAWAAN*', lines: cur ? [`Nama : ${cur.name}`, `ID : ${cur.id}`, `Peran bot : ${cur.role ? cur.role.toLowerCase() : 'tidak diketahui'}`] : ['Belum diatur'] },
        { head: '📖 *CARA PAKAI*', lines: [`${usedPrefix}setch <link saluran>`, `${usedPrefix}setch off  (hapus)`, `Setelah itu: ${usedPrefix}swch, ${usedPrefix}playch, ${usedPrefix}chname, dll`] }
      ], { tip: '💡 Nomor bot harus jadi admin/pemilik saluran supaya bisa memposting.' })
    )
  }
  if (['off', 'hapus', 'reset'].includes(arg.toLowerCase())) {
    ch.setCurrent(null)
    return m.reply('Saluran bawaan dihapus.')
  }

  const ref = ch.parseRef(arg)
  if (!ref) return m.reply(`Itu bukan link/ID saluran.\nContoh: ${usedPrefix}setch https://whatsapp.com/channel/0029VaXXXXXXXXXX`)
  try {
    const md = await ch.metadata(sock, ref)
    ch.setCurrent({ id: md.id, name: md.name, role: md.role })
    const warn = md.role && !ch.isAdminRole(md.role) ? `\n⚠️ Akun bot hanya "${md.role.toLowerCase()}" di saluran ini. Jadikan admin dulu supaya bisa memposting.` : ''
    return m.reply(`✅ Saluran bawaan: *${md.name}*\nPengikut: ${md.subs.toLocaleString('id-ID')}${md.role ? `\nPeran bot: ${md.role.toLowerCase()}` : ''}${warn}`)
  } catch (err) {
    console.log('[CH] setch:', err.message)
    return m.reply(`❌ ${ch.explain(err)}`)
  }
}

handler.help = ['setch <link saluran>', 'setch off']
handler.tags = ['owner']
handler.command = /^(setch|setsaluran|saluranku|sets|sal)$/i
handler.owner = true

module.exports = handler
