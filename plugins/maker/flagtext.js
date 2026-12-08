// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/pulse/plugins/ephoto/flagtext.js -> plugins/maker/flagtext.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 13 Batch D 2026-11-29] Adaptasi xorizn-bot pulse ephoto/flagtext.js — sock->conn, reply di-shim ke m.reply, react 2-arg -> m.react?.(), scraper lib/scrape/ephoto.js disalin.
const { ephoto } = require('../../lib/xorizn/ephoto.js');

const handler = async (m, { conn, text, command, usedPrefix }) => {
	const sock = conn
	const reply = (t) => m.reply(t)
	if (!text) return reply(`Masukkan teks!\nContoh: *${usedPrefix}${command}* xorizn`);

	await m.react?.('⏳')

	try {
		const { buffer } = await ephoto('https://en.ephoto360.com/nigeria-3d-flag-text-effect-online-free-753.html', text);

		const caption = `✅ *FLAGTEXT Text*\n` +
			`📝 *Teks:* ${text}\n\n` +
			`© wabot-aq`;

		await sock.sendMessage(m.chat, {
			image: buffer,
			caption: caption
		}, { quoted: m });

		await m.react?.('✨')

	} catch (e) {
		console.error('[EPHOTO:flagtext]', e?.message || e);
		await m.react?.('⚠️')
		reply(`Gagal generate *flagtext*.\nReason: ${e?.message || 'Error occurred'}`);
	}
};

handler.help = ['flagtext <teks>'];
handler.tags = ['maker', 'ephoto'];
handler.command = ['flagtext', 'flg'];
handler.limit = true

module.exports = handler;
