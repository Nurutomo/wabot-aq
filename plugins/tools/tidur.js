// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/plugins/tools/tidur.js -> plugins/tools/tidur.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 13 Batch A 2026-11-29] REBUILD dari xorizn-bot src/plugins/tools/tidur.js
// (lihat implementation-stage13-batchA.md).
// Alasan rebuild (bukan salin verbatim):
// - Sumber memakai kontrak engine xorizn (module.exports = { name, command, run }) —
//   bukan fungsi handler; loader target akan melewatinya ('bukan fungsi handler').
// - Logika murni (hitung siklus tidur 90 menit, tanpa API/dep) ditulis ulang sebagai
//   handler ESM standar (ctx args + m.reply).
// - Command 'tidur' DIPANGKAS: sudah dipakai sebagai alias di
//   plugins-foreign/xorizn-bot/src/engine/nimbus/plugins/rpg/meditation.js.
//   Tersisa: .sleepcalc dan .jamtidur.
const pad = (n) => String(n).padStart(2, '0')
const add = (h, m, mins) => { const t = (h * 60 + m + mins + 1440 * 3) % 1440; return `${pad(Math.floor(t / 60))}:${pad(t % 60)}` }

let handler = async (m, { args, usedPrefix }) => {
  const prefix = usedPrefix || '.'
  const mode = (args[0] || '').toLowerCase()
  const t = (args[1] || '').match(/^(\d{1,2})[:.](\d{2})$/)
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }))
  if (mode === 'sekarang') {
    const list = [3, 4, 5, 6].map((c) => `${add(now.getHours(), now.getMinutes(), 15 + c * 90)} (${c} siklus • ${c * 1.5} jam)`)
    return m.reply(`😴 *TIDUR SEKARANG*\n\nJika tidur sekarang (±15 menit untuk terlelap), bangun idealnya:\n${list.map((l) => `➥ ${l}`).join('\n')}`)
  }
  if (!['bangun', 'tidur'].includes(mode) || !t) return m.reply(`Format:\n${prefix}sleepcalc bangun 06:00 → kapan harus tidur\n${prefix}sleepcalc tidur 22:30 → kapan bangun\n${prefix}sleepcalc sekarang`)
  const h = +t[1], mnt = +t[2]
  if (h > 23 || mnt > 59) return m.reply('Jam tidak valid.')
  if (mode === 'bangun') return m.reply(`😴 *JAM TIDUR IDEAL*\n\nAgar bangun *${pad(h)}:${pad(mnt)}*, tidurlah pada:\n${[6, 5, 4, 3].map((c) => `➥ ${add(h, mnt, -(c * 90) - 15)} (${c} siklus • ${c * 1.5} jam)`).join('\n')}\n_Sudah termasuk ±15 menit untuk terlelap._`)
  return m.reply(`😴 *JAM BANGUN IDEAL*\n\nJika tidur *${pad(h)}:${pad(mnt)}*, bangunlah pada:\n${[3, 4, 5, 6].map((c) => `➥ ${add(h, mnt, 15 + c * 90)} (${c} siklus • ${c * 1.5} jam)`).join('\n')}`)
}

handler.help = ['sleepcalc bangun <jam>', 'sleepcalc tidur <jam>', 'sleepcalc sekarang']
handler.tags = ['tools']
handler.command = /^(sleepcalc|jamtidur|slp|jamt)$/i

module.exports = handler;
