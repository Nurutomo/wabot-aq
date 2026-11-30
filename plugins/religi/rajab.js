// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/religi/rajab.js -> plugins/religi/rajab.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 14 Batch A 2026-11-29] adapter ESM dari xorizn-bot src/engine/zenith/plugins/religi/rajab.js; axios tak terpakai dihapus; footer branding asing -> wabot-aq; m.react -> helper raw sock.

const pluginConfig = {
  name: 'rajab',
  alias: ['bulanrajab', 'rajab', 'blnr'],
  category: 'religi',
  description: 'Informasi lengkap tentang Bulan Rajab (doa, amalan, keutamaan, dan peristiwa penting)',
  usage: '.rajab',
  example: '.rajab',
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 3,
  isEnabled: true,
};

async function react(m, sock, emoji) { try { const raw = (sock && sock.sock) || sock; if (raw && raw.sendMessage) await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } }) } catch {} }
async function handler(m, { sock }) {
  const now = new Date();
  const year = now.getFullYear();

  // Perkiraan 1 Rajab 1448 H (berdasarkan kalender Hijriah)
  // 1 Rajab 1448 H jatuh sekitar 10 Desember 2026
  const targetDate = new Date('2026-12-10T00:00:00+07:00');
  const diffMs = targetDate - now;
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  let countdownText = '';
  let statusEmoji = '';
  let statusMessage = '';

  if (diffDays <= 0) {
    statusEmoji = '🌙';
    statusMessage = '✨ Bulan Rajab telah tiba! ✨';
    countdownText = '🌙 Bulan Allah yang penuh berkah!';
  } else {
    statusEmoji = '⏳';
    statusMessage = 'Menuju Bulan Rajab';
    countdownText = `${diffDays} hari lagi`;
  }

  const caption = `🕌 *BULAN RAJAB*
${statusEmoji} ${statusMessage}

📅 Tanggal: 1 Rajab 1448 H
🌙 Waktu: Awal bulan Rajab
📆 Perkiraan: ${targetDate.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
⏳ Countdown: ${countdownText}

✨ Keutamaan Bulan Rajab:
1. Bulan Allah (Syahrullah) yang dimuliakan
2. Salah satu dari 4 bulan haram (suci)
3. Pintu menuju Ramadhan (bulan persiapan)
4. Malam Isra Miraj terjadi di bulan ini
5. Doa-doa lebih mudah dikabulkan

📋 Amalan yang Dianjurkan:
• Puasa Sunnah (1 Rajab, 27 Rajab, atau senin-kamis)
• Perbanyak Istighfar (Sayyidul Istighfar)
• Membaca Doa Rajab
• Shalat Sunnah Rajab (12 rakaat)
• Bersedekah dan berbuat baik

🤲 Doa Rajab:
اَللَّهُمَّ بَارِكْ لَنَا فِيْ رَجَبٍ وَشَعْبَانَ وَبَلِّغْنَا رَمَضَانَ
Allahumma barik lana fi Rajaba wa Sya'bana wa ballighna Ramadhan.
Ya Allah, berkahilah kami di bulan Rajab dan Sya'ban, dan sampaikan kami ke bulan Ramadhan.

🌙 Peristiwa Penting di Bulan Rajab:
• 1 Rajab: Awal bulan Rajab
• 13 Rajab: Hari ulang tahun Ali bin Abi Thalib
• 27 Rajab: Isra Miraj Nabi Muhammad SAW

📚 Sumber: HR. Bukhari, Muslim, dan kitab-kitab fiqih

wabot-aq`;

  await m.reply(caption);
  await react(m, sock, '🕌');
}

module.exports = wrapRichbot(pluginConfig, handler);
