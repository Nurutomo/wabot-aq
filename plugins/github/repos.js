// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/plugins/extra/github/repos.js -> plugins/github/repos.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 14 Batch B 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage14-batchB.md).
// sock.sendButtons (tak ada di LegacyClient) diganti m.reply teks; m.react -> m.react?. . Tanpa token (opsional global.tokengh).
// Feature: GitHub Suite Automation

const axios = require('axios');

const handler = async (m, { text, usedPrefix, command }) => {
	if (!text) {
		return m.reply(`❌ *Format Salah!*\n\nContoh: *${usedPrefix}${command} torvalds*`);
	}

	const username = text.trim().replace('@', '');
	await m.react?.('⏳');

	try {
		const headers = { 'user-agent': 'Mozilla/5.0' };
		if (global.tokengh) headers['Authorization'] = `token ${global.tokengh}`;

		const { data: repos } = await axios.get(`https://api.github.com/users/${username}/repos?sort=updated&per_page=10`, { headers, timeout: 10000 });

		if (!repos || repos.length === 0) {
			await m.react?.('❌');
			return m.reply(`ℹ️ User *@${username}* tidak memiliki repositori publik.`);
		}

		let textMsg = `📦 *REPOSITORI GITHUB: @${username}*\n\n` +
			`Menampilkan 10 repositori terbaru:\n\n`;

		repos.forEach((repo, i) => {
			textMsg += `${i + 1}. *${repo.name}*\n` +
				`   📝 ${repo.description || 'Tidak ada deskripsi'}\n` +
				`   ⭐ ${repo.stargazers_count} Stars | 🔀 ${repo.forks_count} Forks | 💻 ${repo.language || '-'}\n` +
				`   🔗 ${repo.html_url}\n\n`;
		});

		textMsg += `\nKetik *${usedPrefix}ghclone <owner/repo>* untuk mendownload ZIP repo`;
		await m.reply(textMsg);

		await m.react?.('✅');
	} catch (err) {
		console.error('[GHREPOS ERROR]', err?.message || err);
		await m.react?.('❌');
		if (err?.response?.status === 404) {
			return m.reply(`❌ Username GitHub *${username}* tidak ditemukan!`);
		}
		return m.reply(`❌ Gagal mengambil daftar repositori: ${err?.message || 'Error occurred'}`);
	}
};

handler.command = ['ghrepos', 'userrepos', 'githubrepos', 'ghr', 'srr', 'gis'];
handler.limit = true;
handler.help = ['ghrepos'];
handler.tags = ['github'];
handler.description = 'Tampilkan daftar repositori publik milik user GitHub';

handler.register = true;

handler.noJadiBot = true;

module.exports = handler;
