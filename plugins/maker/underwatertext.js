// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/pulse/plugins/ephoto/underwatertext.js -> plugins/maker/underwatertext.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 13 Batch B 2026-11-29] underwatertext — xorizn-bot pulse ephoto; pola Stage 12 Batch D (brandcrowd): sock (tak ada di ctx) -> conn; reaksi 2-arg (kirim teks kosong di LegacyClient) -> helper raw sock; global.namaBot -> wabot-aq.
const { ephoto } = require('../../lib/xorizn/ephoto.js');

const handler = async (m, { conn, text, command, usedPrefix }) => {
  const sock = conn;
  const reply = (...a) => m.reply(...a);
  const react = async (emoji) => {
    try {
      const raw = (conn && conn.sock) || conn;
      await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } });
    } catch {}
  };

	if (!text) return reply(`Masukkan teks!\nContoh: *${usedPrefix}${command}* xorizn`);

	await react('⏳');

	try {
		const { buffer } = await ephoto('https://en.ephoto360.com/3d-underwater-text-effect-online-682.html', text);

		const caption = `✅ *UNDERWATERTEXT Text*\n` +
			`📝 *Teks:* ${text}\n\n` +
			'© wabot-aq';

		await sock.sendMessage(m.chat, {
			image: buffer,
			caption: caption
		}, { quoted: m });

		await react('✨');

	} catch (e) {
		console.error('[EPHOTO:underwatertext]', e?.message || e);
		await react('⚠️');
		reply(`Gagal generate *underwatertext*.\nReason: ${e?.message || 'Error occurred'}`);
	}
};

handler.help = ['underwatertext <teks>'];
handler.tags = ['maker', 'ephoto'];
handler.command = ['underwatertext', 'unt'];
handler.limit = true

module.exports = handler;
