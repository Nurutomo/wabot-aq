// Adaptasi Stage 8 Batch A dari ShiraoriBOT-V3 plugins/hadiah.js (MIT) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Hadiah registrasi satu kali untuk user Premium: +10.000 koin, hanya di chat pribadi.
// Perubahan dari sumber:
// - require ../lib/jidUtils (butuh shiraori-baileys + lidMap, tidak ada di target)
//   DIBUANG; getDbUser di-inline minimal (key JID penuh, fallback nomor).
// - handler.prems (flag Shiraori) -> handler.premium (flag target, lib/permission.js);
//   cek premium di dalam handler dipertahankan sebagai pesan error yang jelas.
// - handler.private + handler.register dipertahankan (didukung handler.js target).
// - Field baru user.hadiahClaimed (boolean) menandai sudah klaim; tidak ada field
//   ekonomi lain yang diubah.
// Lisensi sumber MIT; file ini mengikuti lisensi repo target (GPL-3.0).
'use strict'

function numOf(jid) { return String(jid || '').split('@')[0].split(':')[0] }

function getDbUser(jid) {
  const users = global.db.data.users || {}
  if (users[jid]) return users[jid]
  const num = numOf(jid)
  if (users[num]) return users[num]
  if (users[num + '@s.whatsapp.net']) return users[num + '@s.whatsapp.net']
  for (const key of Object.keys(users)) {
    if (numOf(key) === num) return users[key]
  }
  return null
}

let handler = async function (m, { usedPrefix }) {
  const user = getDbUser(m.sender)
  if (!user) throw '❌ Kamu belum terdaftar!'
  if (!user.registered) throw '❌ Kamu belum terdaftar! Ketik *!daftar nama.umur* dulu.'

  if (user.hadiahClaimed) throw `❌ Kamu sudah pernah klaim hadiah sebelumnya!\nHadiah hanya bisa diklaim *1 kali* per akun.`

  const senderNum = numOf(m.sender)
  const premNums = (global.prems || []).map((v) => String(v).replace(/[^0-9]/g, ''))
  const isPremium = user.premium === true || premNums.includes(senderNum)

  if (!isPremium) throw `❌ Hadiah hanya untuk user *Premium*!\nHubungi owner untuk mendapatkan status premium.`

  const hadiahKoin = 10000
  user.money = (user.money || 0) + hadiahKoin
  user.hadiahClaimed = true

  await global.db.write()

  m.reply(`
╭─「 🎁 *HADIAH REGISTRASI* 」
│
│  👤 *${user.name}*
│  💎 Status: ✨ Premium
│
│  💵 *+${hadiahKoin.toLocaleString('id-ID')} koin* telah ditambahkan!
│  💰 Total koin: ${user.money.toLocaleString('id-ID')}
│
│  Selamat bergabung! Gunakan koinmu untuk
│  membeli pet, upgrade karakter, dan lainnya.
│  Ketik *${usedPrefix}menu* untuk melihat semua fitur.
│
╰─────────────────
`.trim())
}

handler.help = ['hadiah']
handler.tags = ['xp']
handler.command = /^hadiah$/i
handler.private = true // hanya di chat pribadi
handler.group = false
handler.premium = true // flag target (sumber: handler.prems)
handler.register = true
handler.exp = 0

module.exports = handler
