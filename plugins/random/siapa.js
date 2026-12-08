// Diadaptasi dari xorizn-bot src/plugins/group/siapa.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 3 Batch A).
// Adaptasi: ditulis ulang ke kontrak plugin target (handler + handler.command regex, m.reply +
// contextInfo.mentionedJid pola tagall.js/mampir.js); groupMetadata dari extra handler.js dengan
// fallback conn.groupMetadata; helper shuffle/pick/userOf di-inline (lib/fx sumber); filter bot
// memakai conn.user.jid. Command dipertahankan semua: siapa, siapayang, randomtag, acakmember.
// Cek konflik 2026-11-29: `siapa` BEBAS — plugins/game/siapakahaku.js memakai /^siapa(kah)?aku/i
// (butuh "aku", tidak cocok dengan kata `siapa` saja).
function pickRandom(list) { return list[Math.floor(Math.random() * list.length)] }
function shuffle(a) {
  const x = [...a]
  for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]] }
  return x
}
const userOf = (jid) => String(jid || '').split('@')[0].split(':')[0]

let handler = async (m, { conn, text, args, command, usedPrefix, groupMetadata }) => {
  const _ALIASMAP = { 'spyn': 'siapayang', 'rand': 'randomtag', 'aca': 'acakmember' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  let meta = groupMetadata
  if (!meta || !meta.participants) meta = await conn.groupMetadata(m.chat)
  const botNum = userOf(conn.user && conn.user.jid)
  const ids = (meta.participants || []).map((p) => p.jid || p.id).filter(Boolean)
    .filter((id) => userOf(id) !== botNum)
  if (!ids.length) return m.reply('Tidak ada member lain di grup ini.')
  if (command === 'randomtag' || command === 'acakmember') {
    const n = Math.max(1, Math.min(15, parseInt(args[0], 10) || 3))
    const sel = shuffle(ids).slice(0, n)
    return m.reply(`🎲 *${sel.length} MEMBER TERPILIH*\n\n${sel.map((j, i) => `${i + 1}. @${userOf(j)}`).join('\n')}`, m.chat, { contextInfo: { mentionedJid: sel } })
  }
  if (!text) return m.reply(`Contoh: ${usedPrefix}siapa yang paling sering telat?`)
  const j = pickRandom(ids)
  const lead = pickRandom(['Menurut ramalan bot,', 'Setelah dihitung dengan teliti,', 'Tidak diragukan lagi,', 'Hasil voting semesta:'])
  return m.reply(`🎯 *SIAPA YANG PALING...*\n\n❓ ${text.replace(/^yang\s+/i, '')}\n\n${lead} jawabannya adalah 👉 @${userOf(j)}\n_Bercanda ya, jangan baper!_`, m.chat, { contextInfo: { mentionedJid: [j] } })
}
handler.help = ['siapa <pertanyaan>', 'randomtag <jumlah>', 'acakmember <jumlah>']
handler.tags = ['group']
handler.command = /^(siapa|siapayang|randomtag|acakmember|spyn|rand|aca)$/i
handler.group = true

module.exports = handler
