// [Stage 13 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage13-batchE.md).
// - sock (tak ada di ctx) -> conn; react 2-arg (teks kosong di LegacyClient) -> m.react?.().
// - global.namaBot (tak ada) -> wabot-aq; reply di-shim ke m.reply.
import { ephoto } from '../../lib/scrape/ephoto.js';

const handler = async (m, { conn, text, command, usedPrefix }) => {
	const reply = (...a) => m.reply(...a)
	if (!text) return reply(`Masukkan teks!\nContoh: *${usedPrefix}${command}* xorizn`);

	await m.react?.('⏳');

	try {
		const { buffer } = await ephoto('https://en.ephoto360.com/light-effects-74.html', text);

		const caption = `✅ *LIGHTEFFECTS Text*\n` +
			`📝 *Teks:* ${text}\n\n` +
			`© wabot-aq`;

		await conn.sendMessage(m.chat, {
			image: buffer,
			caption: caption
		}, { quoted: m });

		await m.react?.('✨');

	} catch (e) {
		console.error('[EPHOTO:lighteffects]', e?.message || e);
		await m.react?.('❌');
		reply(`Gagal generate *lighteffects*.\nReason: ${e?.message || 'Error occurred'}`);
	}
};

handler.help = ['lighteffects <teks>'];
handler.tags = ['maker', 'ephoto'];
handler.command = ['lighteffects', 'ligh'];
handler.limit = true

export default handler;