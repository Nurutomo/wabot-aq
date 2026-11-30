// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/pulse/plugins/ephoto/summerbeach.js -> plugins/maker/summerbeach.js.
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
		const { buffer } = await ephoto('https://en.ephoto360.com/write-in-sand-summer-beach-online-free-595.html', text);

		const caption = `✅ *SUMMERBEACH Text*\n` +
			`📝 *Teks:* ${text}\n\n` +
			`© wabot-aq`;

		await conn.sendMessage(m.chat, {
			image: buffer,
			caption: caption
		}, { quoted: m });

		await m.react?.('✨');

	} catch (e) {
		console.error('[EPHOTO:summerbeach]', e?.message || e);
		await m.react?.('❌');
		reply(`Gagal generate *summerbeach*.\nReason: ${e?.message || 'Error occurred'}`);
	}
};

handler.help = ['summerbeach <teks>'];
handler.tags = ['maker', 'ephoto'];
handler.command = ['summerbeach', 'summ'];
handler.limit = true

module.exports = handler;
