// Adaptasi dari xorizn-bot (ISC) — src/plugins/group/undi.js — 2026-11-28.
// Perubahan: format modul sumber {name, command, run} -> kontrak target
// (handler + handler.command); helper userOf/sameUser diganti fungsi lokal;
// command 'gacha' TIDAK dibawa (sudah dipakai plugins/rpg/open.js);
// peserta diambil dari participants/groupMetadata yang disediakan handler.js,
// bot dikeluarkan dari daftar undian.
const shuffle = (a) => {
  const r = [...a]
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[r[i], r[j]] = [r[j], r[i]]
  }
  return r
}
const numOf = (jid) => String(jid || '').split('@')[0].split(':')[0]

let handler = async (m, { conn, args, participants, groupMetadata }) => {
  let n = 1
  if (/^\d+$/.test(args[0] || '')) n = Math.min(Math.max(Number(args.shift()), 1), 10)
  const prize = args.join(' ').trim()

  let parts = (participants && participants.length ? participants : [])
  if (!parts.length && groupMetadata && groupMetadata.participants) parts = groupMetadata.participants
  if (!parts.length) {
    try {
      const meta = await conn.groupMetadata(m.chat)
      parts = (meta && meta.participants) || []
    } catch (e) {
      throw 'Gagal membaca daftar member grup.'
    }
  }
  const me = numOf(conn && conn.user && conn.user.jid)
  const list = parts
    .map((p) => p.jid || p.id)
    .filter((jid) => jid && numOf(jid) !== me)
  if (!list.length) throw 'Tidak ada member untuk diundi.'

  const winners = shuffle(list).slice(0, n)
  const text = [
    '🎉 *HASIL UNDIAN*',
    ...(prize ? [`Hadiah: *${prize}*`] : []),
    '',
    ...winners.map((w, i) => `${i + 1}. @${numOf(w)}`),
    '',
    `_Dari ${list.length} member_`,
  ].join('\n')
  m.reply(text, m.chat, { mentions: winners })
}
handler.help = ['undi [jumlah] [hadiah]', 'arisan [jumlah] [hadiah]']
handler.tags = ['group']
handler.command = /^(undi|arisan)$/i
handler.group = true

module.exports = handler
