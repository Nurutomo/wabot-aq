// Diadaptasi dari xorizn-bot src/engine/aurora/plugins/tools/fakepolling.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn -> handler wabot-aq. Poll palsu (pollResultSnapshotMessage dengan jumlah vote
// buatan) dipertahankan; dikirim via relayMessage sock mentah ((conn.sock || conn), mengikuti pola
// plugins/game/flappybird.js target). Parsing teks multi-baris dipertahankan; prefix diambil dari
// usedPrefix (sumber hardcode '.'). Maksimal 10 opsi.
// Command dipertahankan: fakepoll, fakepolling.
let handler = async (m, { conn, usedPrefix }) => {
  try {
    const fullText = (m.text || '').trim()
    if (!fullText) return m.reply('❌ *Ups! Tidak ada teks.*\n> Kirim pertanyaan + opsi menggunakan ENTER!')
    if (!fullText.includes('\n')) throw '⚠️ WAJIB pakai ENTER! Jangan semua di 1 baris.'
    const lines = fullText.split('\n').map((l) => l.trim()).filter((l) => l)
    const p = (usedPrefix || '.').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const cmdPattern = new RegExp(`^${p}(fakepoll|fakepolling)(\\s+(.+))?$`, 'i')
    const match = lines[0].match(cmdPattern)
    if (!match) throw `❌ Perintah salah! Gunakan ${usedPrefix || '.'}fakepoll atau ${usedPrefix || '.'}fakepolling`
    let question, pollVotes
    if (match[3]) {
      question = match[3].trim()
      if (lines.length < 2) throw '⚠️ WAJIB ada minimal 1 opsi!'
      pollVotes = lines.slice(1).map((l, i) => {
        const split = l.split('|').map((v) => v.trim())
        if (split.length < 2) throw `⚠️ Opsi ke-${i + 1} "${l}" salah format! Gunakan opsi|jumlah`
        return { optionName: split[0], optionVoteCount: split[1].toString() }
      })
    } else {
      if (lines.length < 3) throw '⚠️ WAJIB ada pertanyaan + minimal 1 opsi!'
      question = lines[1]
      pollVotes = lines.slice(2).map((l, i) => {
        const split = l.split('|').map((v) => v.trim())
        if (split.length < 2) throw `⚠️ Opsi ke-${i + 1} "${l}" salah format! Gunakan opsi|jumlah`
        return { optionName: split[0], optionVoteCount: split[1].toString() }
      })
    }
    if (pollVotes.length > 10) throw `⚠️ Maksimal 10 opsi, kamu masukkan ${pollVotes.length} opsi`
    const sock = (conn && conn.sock) || conn
    const relay = (sock && typeof sock.relayMessage === 'function') ? sock.relayMessage.bind(sock) : (typeof conn.relayMessage === 'function' ? conn.relayMessage.bind(conn) : null)
    if (!relay) throw 'Socket bot tidak mendukung relayMessage.'
    await relay(m.chat, {
      pollResultSnapshotMessage: {
        name: `${question}`,
        pollVotes,
        contextInfo: {
          forwardingScore: 999,
          isForwarded: true,
          forwardedNewsletterMessageInfo: { newsletterName: '✨ Poll ✨', newsletterJid: 'https://whatsapp.com/channel/0029VbEAM5cGJP8FzJH1JH0R' }
        }
      }
    }, { messageId: m.key.id, quoted: m })
    return m.reply(`✅ Poll berhasil dibuat dengan *${pollVotes.length} opsi*!`)
  } catch (e) {
    console.log('[FAKEPOLL HANDLER]', e)
    m.reply(`❌ *Error*\n> ${e}\n\n🌸 *Contoh:*\n${usedPrefix || '.'}fakepoll Siapa karakter favoritmu?\nAi Hoshino|420\nAqua Hoshino|380`)
  }
}
handler.help = ['fakepoll <pertanyaan>']
handler.tags = ['tools']
handler.command = /^(fakepoll|fakepolling|fkp|fkpl)$/i

module.exports = handler
