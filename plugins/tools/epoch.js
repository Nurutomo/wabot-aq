// Diadaptasi dari xorizn-bot src/plugins/tools/epoch.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn ({name, command, run}) -> handler wabot-aq; logika konversi dipertahankan verbatim.
// Command dipertahankan: epoch, timestamp, unixtime.
const TZ = 'Asia/Jakarta'
const f = (d) => d.toLocaleString('id-ID', { timeZone: TZ, dateStyle: 'full', timeStyle: 'medium' })

let handler = async (m, { args, usedPrefix }) => {
  const a = args.join(' ').trim()
  if (!a) {
    const n = new Date()
    return m.reply(`🕰️ *EPOCH*\n\n▬ *Sekarang:* ${f(n)}\n▬ *Detik:* ${Math.floor(n / 1000)}\n▬ *Milidetik:* ${n.getTime()}\n▬ *ISO:* ${n.toISOString()}`)
  }
  let d
  if (/^\d{9,13}$/.test(a)) d = new Date(a.length <= 10 ? Number(a) * 1000 : Number(a))
  else {
    const mm = a.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2}))?$/)
    if (mm) d = new Date(`${mm[1]}-${mm[2]}-${mm[3]}T${String(mm[4] || '0').padStart(2, '0')}:${mm[5] || '00'}:00+07:00`)
  }
  if (!d || isNaN(d)) return m.reply(`Format salah.\nContoh: ${usedPrefix}epoch 1700000000\nContoh: ${usedPrefix}epoch 2025-12-31 23:59`)
  await m.reply(`🕰️ *EPOCH*\n\n▬ *WIB:* ${f(d)}\n▬ *Detik:* ${Math.floor(d / 1000)}\n▬ *Milidetik:* ${d.getTime()}\n▬ *ISO (UTC):* ${d.toISOString()}`)
}
handler.help = ['epoch [timestamp | yyyy-mm-dd]']
handler.tags = ['tools']
handler.command = /^(epoch|timestamp|unixtime|tms|uni)$/i

module.exports = handler
