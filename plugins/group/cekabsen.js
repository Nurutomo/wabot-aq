// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/group/cekabsen.js -> plugins/group/cekabsen.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 15 Batch E 2026-11-29] adapter ESM dari xorizn-bot
// src/engine/nimbus/plugins/group/cekabsen.js (ISC, atribusi dipertahankan).
// Perubahan dari sumber:
// - Perintah 'cekabsen' DIPANGKAS (sudah ada plugins/group/absen-cekabsen.js
//   lokal). Plugin ini jadi 'daftarabsen'/'lihathadir'/'listabsen'.
// - Store sesi DIUBAH: sumber membaca global.absensi (tidak ada produsen sesi
//   itu di bot ini) -> baca store absen LOKAL conn.absen (plugins/group/
//   absen-start.js + absen.js): conn.absen[id] = [msgId, peserta[], keterangan].
//   Format tampilan disesuaikan (store lokal tidak menyimpan pembuat/tanggal
//   mulai, jadi yang ditampilkan tanggal hari ini + keterangan + peserta).
// - Impor config dibuang (saluran tidak dipakai lagi); moment-timezone dipertahankan.
const moment = require('moment-timezone');
const pluginConfig = {
  name: "daftarabsen",
  alias: ["listabsen", "lihathadir", "den", "len", "lh"],
  category: "group",
  description: "Lihat daftar peserta yang sudah absen",
  usage: ".daftarabsen",
  example: ".daftarabsen",
  isOwner: false,
  isPremium: false,
  isGroup: true,
  isPrivate: false,
  cooldown: 5,
  energi: 0,
  isEnabled: true,
};
async function handler(m, { sock }) {
  const chatId = m.chat;
  const conn = sock || {};
  const store = conn.absen || {};
  if (!store[chatId]) {
    return m.reply(
      `❌ *ᴛɪᴅᴀᴋ ᴀᴅᴀ ᴀʙsᴇɴ*\n\n` +
        `> Belum ada sesi absen di grup ini!\n\n` +
        `> Admin dapat memulai dengan\n` +
        `> *.mulaiabsen [keterangan]*`,
    );
  }
  const sesi = store[chatId];
  const peserta = Array.isArray(sesi[1]) ? sesi[1] : [];
  const keterangan = sesi[2] || "";
  const now = moment().tz("Asia/Jakarta");
  const dateStr = now.format("D MMMM YYYY");
  let list = "┃ _Belum ada yang absen_";
  if (peserta.length > 0) {
    list = peserta
      .map((jid, i) => `┃ ${i + 1}. @${jid.split("@")[0]}`)
      .join("\n");
  }
  await m.reply(
    `📋 *DAFTAR YANG UDAH ABSEN*\n\n` +
      `╭┈┈⬡「 📋 *INFO* 」\n` +
      (keterangan ? `┃ 📝 ${keterangan}\n` : ``) +
      `┃ 📅 ${dateStr}\n` +
      `├┈┈⬡「 👥 *PESERTA (${peserta.length})* 」\n` +
      `${list}\n` +
      `╰┈┈┈┈┈┈┈┈⬡\n\n` +
      `Ketik *${m.prefix}absen* untuk hadir`,
    m.chat,
    { mentions: [...peserta] },
  );
}

module.exports = wrapRichbot(pluginConfig, handler);
