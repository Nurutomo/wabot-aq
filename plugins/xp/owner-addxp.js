// [Migrasi RTXZY-MD 2026-11-30] ESM -> CJS (plugins-foreign/RTXZY-MD -> plugins/).
// [Stage 14 Batch E 2026-11-29] Adaptasi ke wabot-aq (Baileys 7 + lowdb target).
// Perubahan dari sumber dicatat di implementation-stage14-batchE.md.

let handler = async (m, { conn, text }) => {
  if (!text) {
    throw 'Masukkan jumlah xp yang ingin ditambahkan pada pengguna. Contoh: .addxp @user 10';
  }
    
 	conn.chatRead(m.chat)
	conn.sendMessage(m.chat, {
		react: {
			text: '🕒',
			key: m.key,
		}
	}, { quoted: m }) // Batch E: bentuk 3-arg ini valid di target (type objek -> buildContent default mengembalikan {react} apa adanya)

  let mentionedJid = m.mentionedJid[0];
  if (!mentionedJid) {
    throw 'Tag pengguna yang ingin ditambahkan xpnya Contoh: .addxp @user 10';
  }

  let pointsToAdd = parseInt(text.split(' ')[1]);
  if (isNaN(pointsToAdd)) {
    throw 'Jumlah xp yang dimasukkan harus berupa angka. Contoh: .addxp @user 10';
  }

  let users = global.db.data.users;
  // Batch E: JANGAN timpa record user (sumber mengganti seluruh objek -> field lain hilang).
  if (!users[mentionedJid] || typeof users[mentionedJid] !== 'object') users[mentionedJid] = {};
  if (typeof users[mentionedJid].exp !== 'number') users[mentionedJid].exp = 0;

  users[mentionedJid].exp += pointsToAdd;

  conn.reply(m.chat, `Berhasil menambahkan ${pointsToAdd}exp untuk @${mentionedJid.split('@')[0]}.`, m, {
    mentions: [mentionedJid]
  });
};

handler.help = ['addxp @user <jumlah xp>'];
handler.tags = ['xp'];
handler.command = /^addxp$/i;
handler.owner = true;

module.exports = handler;
