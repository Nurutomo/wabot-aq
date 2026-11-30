// [Stage 13 Batch C 2026-11-29] Hapus uploadImage (hasil upload tidak dipakai sumber -> buang-buang upload media user); detik divalidasi angka 1-3600; conn.sendMessage 2-arg (teks kosong di LegacyClient) -> raw sock.

async function handler(m, { conn, usedPrefix, command, args, text }) {
	if (!text) return m.reply('kirim video/audio dengan caption .fakesecond <angka>');
  	const angka = Math.min(3600, Math.max(1, parseInt(args[0], 10) || 0))
  	if (!angka) return m.reply('Angka detik tidak valid. Contoh: .fakesecond 60')
    const q = m.quoted ? m.quoted : m;
    const mime = (q.msg || q).mimetype || q.mediaType || '';
    if (!mime) throw 'Reply video/audio'
      const img = await q.download();
	let fileSizeLimit = 15 * 1024 * 1024 // 15MB ðŸ—¿
  if (img.length > fileSizeLimit) {
    throw 'Ukuran media tidak boleh melebihi 15MB'
  }
      const raw = conn.sock || conn
    if (/^video/.test(mime)) {
      await raw.sendMessage(m.chat, {
    video: img,
    gifPlayback: false,
    seconds: angka})
   } else if (/^audio/.test(mime)) {
    	await raw.sendMessage(m.chat, {
    audio: img,
    seconds: angka})
    } else {
      m.reply(`Kirim audio/video dengan caption *${usedPrefix + command}* <angka> atau tag audio/video yang sudah dikirim.`);
    }
}

handler.help = ['fakesecond <angka>'];
handler.tags = ['tools'];
handler.command = ['fakesecond', 'fksc'];
handler.premium = false;
handler.limit = false;

module.exports = handler
