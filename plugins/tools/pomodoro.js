// Diadaptasi dari xorizn-bot src/plugins/tools/pomodoro.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn -> handler wabot-aq. lib/scheduler sumber (tidak ada di target, menyimpan
// pengingat persisten) diganti setTimeout in-memory + conn.sendMessage.
// BATASAN: timer HILANG bila bot restart; tidak ada daftar/batal timer. Batas fokus 1-180 mnt,
// istirahat 1-60 mnt dipertahankan.
// Command dipertahankan: pomodoro, fokus.
const timers = new Map()

let handler = async (m, { conn, args, usedPrefix }) => {
  const focus = args[0] ? parseInt(args[0], 10) : 25
  const rest = args[1] ? parseInt(args[1], 10) : 5
  if (!(focus >= 1 && focus <= 180) || !(rest >= 1 && rest <= 60)) return m.reply(`Format: ${usedPrefix}pomodoro [fokus 1-180] [istirahat 1-60]\nContoh: ${usedPrefix}pomodoro 25 5`)
  const key = `${m.chat}:${m.sender}`
  const old = timers.get(key)
  if (old) old.forEach((t) => clearTimeout(t))
  const list = []
  list.push(setTimeout(async () => {
    try { await conn.sendMessage(m.chat, { text: `🍅 Waktu fokus ${focus} menit selesai! Istirahat ${rest} menit dulu.` }, { quoted: m }) } catch (e) { console.error('[pomodoro]', e.message) }
  }, focus * 60000))
  list.push(setTimeout(async () => {
    try { await conn.sendMessage(m.chat, { text: `⏰ Istirahat ${rest} menit selesai. Siap fokus lagi? Ketik ${usedPrefix}pomodoro ${focus} ${rest}` }, { quoted: m }) } catch (e) { console.error('[pomodoro]', e.message) }
    timers.delete(key)
  }, (focus + rest) * 60000))
  timers.set(key, list)
  await m.reply(`🍅 *POMODORO DIMULAI*\n\n▬ Fokus: ${focus} menit\n▬ Istirahat: ${rest} menit\n\nAku kabari saat waktunya habis. Selamat bekerja!\n\n_(Timer ini hilang bila bot restart.)_`)
}
handler.help = ['pomodoro [fokus] [istirahat]']
handler.tags = ['tools']
handler.command = /^(pomodoro|fokus|pom)$/i

module.exports = handler
