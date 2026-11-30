// [Stage 10 Batch E] Diadaptasi dari RTXZY-MD (MIT). Patch lokal: lihat implementation-stage10-batchE.md
let handler = async (m, { isPrems, conn, text, usedPrefix, command }) => {
  const user = global.db.data.users[m.sender];
  if (typeof user.jail !== 'boolean') user.jail = false
  if (typeof user.perkerjaandua !== 'number') user.perkerjaandua = 0
  if (typeof user.perkerjaandua !== 'number') user.perkerjaandua = 0

  
  if (user.jail && (!user.perkerjaandua || user.perkerjaandua > Date.now())) {
    if (user.perkerjaandua) {
      let remainingTime = user.perkerjaandua - Date.now();
      let minutes = Math.floor((remainingTime / (1000 * 60)) % 60);
      let seconds = Math.floor((remainingTime / 1000) % 60);
      
      if (m.sender === text) {
        return m.reply(`_Kamu masih berada di penjara_\n*Sisa waktu penjara:* ${minutes} menit ${seconds} detik`);
      } else {
        return m.reply(`_kamu masih berada di penjara_\n*Sisa waktu penjara*: ${minutes} menit ${seconds} detik`, null, { mentions: [m.sender] });
      }
    }
  } else if (user.jail === true) {
    if (m.sender === text) {
      return m.reply('*Kamu dipenjara seumur hidup!*');
    } else {
      return m.reply(`_kamu telah dipenjara seumur hidup_`, null, { mentions: [m.sender] });
    }
  } else {
    if (m.sender === text) {
      return m.reply('*Kamu tidak sedang dipenjara*');
    } else {
      return m.reply(`_kamu tidak sedang dalam penjara_`, null, { mentions: [m.sender] });
    }
  }
}

handler.help = ['checkjail', 'cj', 'statuspenjara', 'jailstatus']
handler.tags = ['rpg']
handler.command = /^(checkjail|cj|statuspenjara|jailstatus)$|^chl$|^sra$|^jai$/i
handler.rpg = true

module.exports = handler