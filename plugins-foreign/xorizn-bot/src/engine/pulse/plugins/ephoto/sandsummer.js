// [Stage 13 Batch D 2026-11-29] Adaptasi xorizn-bot pulse ephoto/sandsummer.js — sock->conn, reply di-shim ke m.reply, react 2-arg -> m.react?.(), scraper lib/scrape/ephoto.js disalin.
import { ephoto } from '../../lib/scrape/ephoto.js';

const handler = async (m, { conn, text, command, usedPrefix }) => {
	const sock = conn
	const reply = (t) => m.reply(t)
	if (!text) return reply(`Masukkan teks!\nContoh: *${usedPrefix}${command}* xorizn`);

	await m.react?.('⏳')

	try {
		const { buffer } = await ephoto('https://en.ephoto360.com/write-in-sand-summer-beach-online-576.html', text);

		const caption = `✅ *SANDSUMMER Text*\n` +
			`📝 *Teks:* ${text}\n\n` +
			`© wabot-aq`;

		await sock.sendMessage(m.chat, {
			image: buffer,
			caption: caption
		}, { quoted: m });

		await m.react?.('✨')

	} catch (e) {
		console.error('[EPHOTO:sandsummer]', e?.message || e);
		await m.react?.('⚠️')
		reply(`Gagal generate *sandsummer*.\nReason: ${e?.message || 'Error occurred'}`);
	}
};

handler.help = ['sandsummer <teks>'];
handler.tags = ['maker', 'ephoto'];
handler.command = ['sandsummer', 'snds'];
handler.limit = true

export default handler;