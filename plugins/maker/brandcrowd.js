// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/pulse/plugins/ephoto/brandcrowd.js -> plugins/maker/brandcrowd.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 12 Batch D 2026-11-29] brandcrowd — xorizn pulse plugins/ephoto/brandcrowd.js; reply di-shim ke m.reply; react 2-arg (teks kosong di LegacyClient) -> m.react?.(); global.namaBot (tak ada) -> wabot-aq; sock (tak ada di ctx, file tanpa config export sehingga adapter tidak membungkus) -> conn.
const brandcrowd = require('../../lib/xorizn/brandcrowd.js');

const handler = async (m, { conn, text, prefix, command }) => {
	const reply = (...a) => m.reply(...a)
	const pfx = prefix || '.';
	const botName = 'wabot-aq';
	const input = text || (m.quoted && (m.quoted.text || m.quoted.caption));

	if (!input) {
		return reply(
			'🎨 *BRANDCROWD LOGO MAKER*\n\n' +
			'Cari inspirasi dan generate logo otomatis berdasarkan nama brand/usaha kamu.\n\n' +
			'*Format Penggunaan:*\n' +
			`• \`${pfx + command} <nama brand / teks>\`\n\n` +
			'*Contoh:*\n' +
			`• \`${pfx + command} portkit2nd Cafe\`\n` +
			`• \`${pfx + command} Zyro Cyber\``
		);
	}

	await m.react?.('⏳');

	try {
		const logos = await brandcrowd.searchLogos(input.trim());

		if (!logos || !logos.length) {
			await m.react?.('❌');
			return reply(`❌ Tidak ditemukan template logo untuk nama: *${input.trim()}*`);
		}

		const randomLogo = logos[Math.floor(Math.random() * logos.length)];

		const caption = [
			'🎨 *BRANDCROWD LOGO DESIGN*',
			'',
			`• 🏷️ *Brand:* ${input.trim()}`,
			`• 📦 *Total Pilihan:* ${logos.length} Desain`,
			'',
			`Ketik ulang perintah \`${pfx + command}${input.trim()}\` untuk mencari variasi desain lainnya.`,
			'',
			`© ${botName}`
		].join('\n');

		await conn.sendMessage(
			m.chat,
			{
				image: { url: randomLogo },
				caption
			},
			{ quoted: m }
		);

		await m.react?.('✨');

	} catch (e) {
		console.error('[BRANDCROWD ERROR]:', e);
		await m.react?.('❌');
		return reply(`❌ Gagal mengambil template logo: ${e.message || e}`);
	}
};

handler.help = ['brandcrowd <nama brand>'];
handler.tags = ['maker', 'internet'];
handler.command = ['brandcrowd', 'bcrowd', 'logomaker', 'bran', 'logo'];
handler.limit = true

module.exports = handler;
