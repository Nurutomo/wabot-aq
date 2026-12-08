// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/pulse/plugins/ephoto/papercutstyle.js -> plugins/maker/papercutstyle.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 13 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage13-batchE.md).
// - sock (tak ada di ctx) -> conn; react 2-arg (teks kosong di LegacyClient) -> m.react?.().
// - global.namaBot (tak ada) -> wabot-aq; reply di-shim ke m.reply.
const { ephoto } = require('../../lib/xorizn/ephoto.js');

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

module.exports = handler;
