// Adaptasi dari xorizn-bot src/plugins/fun/umurhewan.js (ISC) — Stage 3 Batch B, 2026-11-29.
// Perubahan: kontrak xorizn -> handler wabot-aq; logika konversi umur verbatim.
// usedPrefix dipakai untuk contoh pemakaian (sumber memakai prefix).
let handler = async (m, { args, command, usedPrefix }) => {
  const _ALIASMAP = { 'um': 'umurhewan', 'umu': 'umurkucing', 'mrn': 'umuranjing' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  let jenis = (args[0] || '').toLowerCase()
  let u = Number(String(args[1] || args[0] || '').replace(',', '.'))
  if (command === 'umurkucing') { jenis = 'kucing'; u = Number(String(args[0] || '').replace(',', '.')) }
  if (command === 'umuranjing') { jenis = 'anjing'; u = Number(String(args[0] || '').replace(',', '.')) }
  if (!['kucing', 'anjing'].includes(jenis) || !(u > 0 && u <= 40)) return m.reply(`Contoh: ${usedPrefix}umurhewan kucing 3\natau ${usedPrefix}umuranjing 5`)
  const h = jenis === 'kucing' ? (u <= 1 ? u * 15 : u <= 2 ? 15 + (u - 1) * 9 : 24 + (u - 2) * 4) : (u <= 1 ? u * 15 : u <= 2 ? 15 + (u - 1) * 9 : 24 + (u - 2) * 5)
  m.reply(`🐾 *UMUR ${jenis.toUpperCase()}*\n\n▬ *Umur hewan:* ${u} tahun\n▬ *Setara manusia:* ±${Math.round(h)} tahun\n_Perkiraan umum, tiap ras berbeda._`)
}
handler.help = ['umurhewan <kucing|anjing> <umur>', 'umurkucing <umur>', 'umuranjing <umur>']
handler.tags = ['fun']
handler.command = /^(umurhewan|umurkucing|umuranjing|um|umu|mrn)$/i

module.exports = handler
