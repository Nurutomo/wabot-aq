// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/pulse/plugins/ephoto/blackpinklogo.js -> plugins/maker/blackpinklogo.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 13 Batch C 2026-11-29] sock/reply tidak ada di ctx dispatcher -> sock = conn.sock || conn, reply = m.reply; global.namaBot (tidak ada) -> 'wabot-aq'; reaksi + kirim gambar via raw sock.
const { ephoto } = require('../../lib/xorizn/ephoto.js');

const handler = async (m, { conn, text, command, usedPrefix }) => {
	const sock = conn.sock || conn
	const reply = (...a) => m.reply(...a)
	if (!text) return reply(`Masukkan teks!\nContoh: *${usedPrefix}${command}* xorizn`);

	await sock.sendMessage(m.chat, { react: { text: '⏳', key: m.key } });

	try {
		const { buffer } = await ephoto('https://en.ephoto360.com/create-blackpink-logo-online-free-607.html', text);

		const caption = `✅ *BLACKPINKLOGO Text*\n` +
			`📝 *Teks:* ${text}\n\n` +
			`© wabot-aq`;

		await sock.sendMessage(m.chat, {
			image: buffer,
			caption: caption
		}, { quoted: m });

		await sock.sendMessage(m.chat, { react: { text: '✨', key: m.key } });

	} catch (e) {
		console.error('[EPHOTO:blackpinklogo]', e?.message || e);
		await sock.sendMessage(m.chat, { react: { text: '⚠️', key: m.key } });
		reply(`Gagal generate *blackpinklogo*.\nReason: ${e?.message || 'Error occurred'}`);
	}
};

handler.help = ['blackpinklogo <teks>'];
handler.tags = ['maker', 'ephoto'];
handler.command = ['blackpinklogo', 'bgo'];
handler.limit = true

module.exports = handler;
