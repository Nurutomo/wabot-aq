// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/pulse/plugins/ephoto/cartoonstyle.js -> plugins/maker/cartoonstyle.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 13 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage13-batchE.md).
// - sock (tak ada di ctx) -> conn; react 2-arg (teks kosong di LegacyClient) -> m.react?.().
// - global.namaBot (tak ada) -> wabot-aq; reply di-shim ke m.reply.
const { ephoto } = require('../../lib/xorizn/ephoto.js');

const handler = async (m, { conn, text, command, usedPrefix }) => {
	const reply = (...a) => m.reply(...a)
	if (!text) return reply(`Masukkan teks!\nContoh: *${usedPrefix}${command}* Elysia AI`);

	await m.react?.('⏳');

	try {
		const { buffer } = await ephoto('https://en.ephoto360.com/create-a-cartoon-style-graffiti-text-effect-online-668.html', text);

		const caption = `✅ *CARTOONSTYLE Text*\n` +
			`📝 *Teks:* ${text}\n\n` +
			`© wabot-aq`;

		await conn.sendMessage(m.chat, {
			image: buffer,
			caption: caption
		}, { quoted: m });

		await m.react?.('✨');

	} catch (e) {
		console.error('[EPHOTO:cartoonstyle]', e?.message || e);
		await m.react?.('❌');
		reply(`Gagal generate *cartoonstyle*.\nReason: ${e?.message || 'Error occurred'}`);
	}
};

handler.help = ['cartoonstyle <teks>'];
handler.tags = ['maker', 'ephoto'];
handler.command = ['cartoonstyle', 'care'];
handler.limit = true

module.exports = handler;
