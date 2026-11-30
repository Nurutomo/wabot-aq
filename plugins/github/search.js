// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/plugins/extra/github/search.js -> plugins/github/search.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 12 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage12-batchE.md).
// Feature: GitHub Suite Automation

const axios = require('axios');

const handler = async (m, { sock, text, usedPrefix, command }) => {
	if (!text) {
		return m.reply(`❌ *Format Salah!*\n\nContoh: *${usedPrefix}${command} baileys bot*`);
	}


	try {
		const headers = { 'user-agent': 'Mozilla/5.0' };
		if (global.tokengh) headers['Authorization'] = `token ${global.tokengh}`;

		const { data } = await axios.get(`https://api.github.com/search/repositories?q=${encodeURIComponent(text)}&per_page=5`, { headers, timeout: 10000 });

		if (!data || !data.items || data.items.length === 0) {
			return m.reply(`❌ Repositori GitHub untuk pencarian "*${text}*" tidak ditemukan!`);
		}

		let resultMsg = `🔍 *PENCARIAN REPOSITORI GITHUB*\n\n` +
			`Kata Kunci: *${text}*\n` +
			`Total Hasil: *${data.total_count.toLocaleString('id-ID')}*\n\n`;

		data.items.forEach((item, index) => {
			resultMsg += `${index + 1}. *${item.full_name}*\n` +
				`   📝 Desc: ${item.description || 'Tidak ada deskripsi'}\n` +
				`   ⭐ Stars: ${item.stargazers_count} | 🔀 Forks: ${item.forks_count}\n` +
				`   💻 Bahasa: ${item.language || '-'}\n` +
				`   🔗 ${item.html_url}\n\n`;
		});

		// [Stage 12 Batch E] LegacyClient tidak punya sendButtons — kirim teks biasa.
		const firstRepo = data.items[0];
		await m.reply(`${resultMsg}\n📦 Download ZIP: ketik \`.ghclone ${firstRepo.full_name}\``);

	} catch (err) {
		console.error('[GHSEARCH ERROR]', err?.message || err);
		return m.reply(`❌ Gagal mencari repositori GitHub: ${err?.message || 'Error occurred'}`);
	}
};

handler.command = ['searchrepo', 'seao'];
handler.limit = true;
handler.help = ['ghsearch'];
handler.tags = ['github'];
handler.description = 'Cari repositori di GitHub berdasarkan kata kunci';

handler.register = true;

handler.noJadiBot = true;

module.exports = handler;
