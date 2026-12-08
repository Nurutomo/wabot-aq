// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/rpg/jadian2.js -> plugins/rpg/jadian2.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Adaptasi Stage 10 Batch C (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: src/engine/zenith/plugins/rpg/jadian2.js. Dipasang via adapter ESM
// (lib/plugin-compat.js); impor database/level/context/config dipetakan ke
// shim target di plugins-foreign/xorizn-bot/src/engine/*/src/lib/ (+config).
// Patch lokal: hapus m.react tak-terjaga, perbaiki m.reply(teks,{opsi}),
// pangkas alias bentrok, branding xorizn-bot -> wabot-aq.


const { getDatabase } = require('../../lib/xorizn/zenith-database.js');

const kataTembak = [
  `Hai.

Aku mau jujur tentang sesuatu.

Selama ini aku merasa nyaman saat ngobrol dan menghabiskan waktu denganmu.

Aku punya perasaan lebih dari sekadar teman.

Jadi...

Maukah kamu menjadi pasanganku? ❤️`,

  `Aku tidak pandai merangkai kata.

Tapi aku ingin mengatakan apa yang sebenarnya aku rasakan.

Semakin lama mengenalmu, semakin aku sadar kalau kamu adalah orang yang spesial bagiku.

Karena itu aku memberanikan diri untuk bertanya.

Maukah kamu menjadi pasanganku? 💖`,

  `Awalnya aku menganggap kita hanya teman biasa.

Namun waktu membuat perasaanku berubah.

Kamu selalu berhasil membuat hariku terasa lebih baik.

Hari ini aku ingin jujur.

Aku menyukaimu.

Maukah kamu menjadi pasanganku? 🌹`,

  `Di setiap waktu yang kita lalui bersama, aku selalu menemukan alasan baru untuk mengagumimu.

Bukan karena kamu sempurna.

Tapi karena kamu adalah dirimu sendiri.

Aku tidak ingin terus menyimpan perasaan ini sendirian.

Maukah kamu menjadi pasanganku? ❤️`,

  `Mungkin ini terdengar tiba-tiba.

Tapi aku sudah cukup lama menyimpan perasaan ini.

Aku suka caramu berbicara.
Aku suka caramu bersikap.
Dan aku suka kehadiranmu.

Jadi hari ini aku memilih untuk jujur.

Maukah kamu menjadi pasanganku? 💕`,
];

const pluginConfig = {
  name: "tembak2",
  alias: ["terima2", "tolak2", "putus2", "pasangan2", "temb", "trm2", "pa2"],
  category: "rpg",
  description: "Fitur hubungan: tembak, terima, tolak, putus, dan cek pasangan",
  usage:
    ".tembak @tag\n.terima\n.tolak\n.putus\n.pasangan",
  example: ".tembak @6281234567890",
  isOwner: false,
  isPremium: false,
  isGroup: true,
  isPrivate: false,
  cooldown: 3,
  energi: 0,
  isEnabled: true,
};

function cleanJid(jid) {
  return String(jid || "").trim();
}

function numberOf(jid) {
  return cleanJid(jid).split("@")[0];
}

function getPending(user) {
  if (!user.rpg || typeof user.rpg !== "object") user.rpg = {};
  if (!user.rpg.tembak || typeof user.rpg.tembak !== "object") {
    user.rpg.tembak = null;
  }
  return user.rpg.tembak;
}

async function handler(m, { sock, command: ctxCommand }) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'pa2': 'pasangan2', 'temb': 'tembak2', 'trm2': 'terima2' };
  ctxCommand = _ALIASMAP[ctxCommand] || ctxCommand;
  const db = getDatabase();

  const user = db.getUser(m.sender) || db.setUser(m.sender);
  if (!user) return m.reply("❌ Data user kamu tidak tersedia.");

  let cmd = String(ctxCommand || m.command || "").toLowerCase().replace(/2$/, "");
  cmd = _ALIASMAP[cmd] || cmd; // [Fase 3 Fix-F] normalisasi alias (m.command)

  if (cmd === "tembak") {
    const who = cleanJid(m.mentionedJid?.[0] || m.quoted?.sender);

    if (!who) return m.reply("Tag orang yang mau ditembak");
    if (who === m.sender) return m.reply("Ga bisa nembak diri sendiri 😅");

    const target = db.getUser(who);
    if (!target) return m.reply("Target tidak ditemukan");

    if (user.jadian) return m.reply("Kamu sudah punya pasangan 💔");
    if (target.jadian) return m.reply("Dia sudah punya pasangan 💔");

    // Simpan request di data user target, bukan global.db.
    // Dengan begitu tetap memakai database wabot-aq dan ikut autosave.
    target.rpg = target.rpg || {};
    target.rpg.tembak = {
      from: m.sender,
      time: Date.now(),
    };
    db.setUser(who, target);
    db.save();

    const surat = kataTembak[Math.floor(Math.random() * kataTembak.length)];

    return m.reply(
      `💌 @${numberOf(m.sender)} menyatakan perasaannya kepada @${numberOf(who)}

${surat}

─────────────────

Ketik *.terima* untuk menerima
Ketik *.tolak* untuk menolak`, m.chat, 
      { mentions: [m.sender, who] });
  }

  if (cmd === "terima") {
    const req = getPending(user);

    if (!req?.from) return m.reply("Tidak ada yang menembak kamu");

    const sender = db.getUser(req.from);

    if (!sender) {
      user.rpg.tembak = null;
      db.setUser(m.sender, user);
      db.save();
      return m.reply("Data pengirim tidak ditemukan");
    }

    if (sender.jadian) {
      user.rpg.tembak = null;
      db.setUser(m.sender, user);
      db.save();
      return m.reply("Dia sudah memiliki pasangan");
    }

    user.jadian = true;
    user.pasangan = req.from;
    user.pacar = req.from;
    user.jadianTime = Date.now();
    user.rpg.tembak = null;

    sender.jadian = true;
    sender.pasangan = m.sender;
    sender.pacar = m.sender;
    sender.jadianTime = Date.now();

    db.setUser(m.sender, user);
    db.setUser(req.from, sender);
    db.save();

    return m.reply(
      `🎉 Selamat!

❤️ @${numberOf(req.from)}
❤️ @${numberOf(m.sender)}

Kalian sekarang resmi berpacaran 💍`, m.chat, 
      { mentions: [req.from, m.sender] });
  }

  if (cmd === "tolak") {
    const req = getPending(user);

    if (!req?.from) return m.reply("Tidak ada yang menembak kamu");

    user.rpg.tembak = null;
    db.setUser(m.sender, user);
    db.save();

    return m.reply(`💔 @${numberOf(req.from)} ditolak`, m.chat,  {
      mentions: [req.from],
    });
  }

  if (cmd === "putus") {
    if (!user.jadian || !user.pasangan) {
      return m.reply("Kamu sedang tidak memiliki pasangan");
    }

    const pasangan = user.pasangan;
    const target = db.getUser(pasangan);

    user.jadian = false;
    user.pasangan = "";
    user.pacar = "";
    user.jadianTime = 0;

    if (target) {
      target.jadian = false;
      target.pasangan = "";
      target.pacar = "";
      target.jadianTime = 0;
      db.setUser(pasangan, target);
    }

    db.setUser(m.sender, user);
    db.save();

    return m.reply(
      `💔 Hubungan @${numberOf(m.sender)} dan @${numberOf(pasangan)} telah berakhir.`, m.chat, 
      { mentions: [m.sender, pasangan] });
  }

  if (cmd === "pasangan") {
    if (!user.jadian || !user.pasangan) {
      return m.reply("Kamu belum memiliki pasangan");
    }

    const waktu = Math.max(0, Date.now() - (user.jadianTime || Date.now()));
    const hari = Math.floor(waktu / 86400000);
    const jam = Math.floor(waktu / 3600000) % 24;
    const menit = Math.floor(waktu / 60000) % 60;

    return m.reply(
      `💖 *STATUS HUBUNGAN*

👤 Pasangan:
@${numberOf(user.pasangan)}

📅 Lama Jadian:
${hari} Hari ${jam} Jam ${menit} Menit`, m.chat, 
      { mentions: [user.pasangan] });
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
