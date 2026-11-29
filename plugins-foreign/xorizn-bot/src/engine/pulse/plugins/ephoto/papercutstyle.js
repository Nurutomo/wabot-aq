// [Stage 13 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage13-batchE.md).
// - sock (tak ada di ctx) -> conn; react 2-arg (teks kosong di LegacyClient) -> m.react?.().
// - global.namaBot (tak ada) -> wabot-aq; reply di-shim ke m.reply.
import { ephoto } from '../../lib/scrape/ephoto.js';

const handler = async (m, { conn, text, command, usedPrefix }) => {
	const reply = (...a) => m.reply(...a)
	if (!text) return reply(`Masukkan teks!\nContoh: *${usedPrefix}${command}* xorizn`);

	await m.react?.('⏳');

	try {
		const { buffer } = await ephoto('https://en.ephoto360.com/multicolor-3d-paper-cut-style-text-effect-658.html', text);

		const caption = `✅ *PAPERCUTSTYLE Text*\n` +
			`📝 *Teks:* ${text}\n\n` +
			`© wabot-aq`;

		await conn.sendMessage(m.chat, {
			image: buffer,
			caption: caption
		}, { quoted: m });

		await m.react?.('✨');

	} catch (e) {
		console.error('[EPHOTO:papercutstyle]', e?.message || e);
		await m.react?.('❌');
		reply(`Gagal generate *papercutstyle*.\nReason: ${e?.message || 'Error occurred'}`);
	}
};

handler.help = ['papercutstyle <teks>'];
handler.tags = ['maker', 'ephoto'];
handler.command = ['papercutstyle', 'pape'];
handler.limit = true

export default handler;