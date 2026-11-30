// [Stage 13 Batch B 2026-11-29] amongustext — xorizn-bot pulse ephoto; pola Stage 12 Batch D (brandcrowd): sock (tak ada di ctx) -> conn; reaksi 2-arg (kirim teks kosong di LegacyClient) -> helper raw sock; global.namaBot -> wabot-aq.
import { ephoto } from '../../lib/scrape/ephoto.js';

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
		const { buffer } = await ephoto('https://en.ephoto360.com/create-a-cover-image-for-the-game-among-us-online-762.html', text);

		const caption = `✅ *AMONGUSTEXT Text*\n` +
			`📝 *Teks:* ${text}\n\n` +
			'© wabot-aq';

		await sock.sendMessage(m.chat, {
			image: buffer,
			caption: caption
		}, { quoted: m });

		await react('✨');

	} catch (e) {
		console.error('[EPHOTO:amongustext]', e?.message || e);
		await react('⚠️');
		reply(`Gagal generate *amongustext*.\nReason: ${e?.message || 'Error occurred'}`);
	}
};

handler.help = ['amongustext <teks>'];
handler.tags = ['maker', 'ephoto'];
handler.command = ['amongustext', 'amo'];
handler.limit = true

export default handler;