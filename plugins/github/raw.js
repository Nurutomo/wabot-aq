// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/plugins/extra/github/raw.js -> plugins/github/raw.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 14 Batch B 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage14-batchB.md).
// m.react -> m.react?. (m target tak punya react). Tanpa token; raw publik saja. Fallback main->master (sumber mengasumsikan main).
// Feature: GitHub Suite Automation

const axios = require('axios');

const handler = async (m, { sock, text, usedPrefix, command }) => {
	if (!text) {
		return m.reply(`❌ *Format Salah!*\n\nContoh: *${usedPrefix}${command} whiskeysockets/baileys/package.json*\natau raw URL GitHub.`);
	}

	let rawUrl = text.trim();
	if (rawUrl.startsWith('https://raw.githubusercontent.com/')) {
	} else if (rawUrl.startsWith('https://github.com/')) {
		rawUrl = rawUrl.replace('github.com', 'raw.githubusercontent.com').replace('/blob/', '/');
	} else {
		const parts = rawUrl.split('/');
		if (parts.length >= 3) {
			const owner = parts[0];
			const repo = parts[1];
			const filePath = parts.slice(2).join('/');
			rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/main/${filePath}`;
		} else {
			return m.reply(`❌ Format tidak valid! Gunakan format *owner/repo/path/file.ext*`);
		}
	}

	await m.react?.('⏳');

	try {
		const headers = { 'user-agent': 'Mozilla/5.0' };
		let res;
		try {
			res = await axios.get(rawUrl, { headers, timeout: 10000 });
		} catch (e) {
			// Cabang default tidak selalu 'main' (banyak repo masih 'master'): coba sekali lagi.
			if (e?.response?.status === 404 && rawUrl.includes('/main/')) {
				res = await axios.get(rawUrl.replace('/main/', '/master/'), { headers, timeout: 10000 });
				rawUrl = rawUrl.replace('/main/', '/master/');
			} else throw e;
		}

		let fileContent = typeof res.data === 'object' ? JSON.stringify(res.data, null, 2) : String(res.data);

		if (fileContent.length > 4000) {
			fileContent = fileContent.slice(0, 4000) + '\n\n... (Terpotong karena isi file terlalu panjang)';
		}

		await m.reply(`📄 *RAW FILE GITHUB*\n🔗 ${rawUrl}\n\n\`\`\`\n${fileContent}\n\`\`\``);
		await m.react?.('✅');
	} catch (err) {
		console.error('[GHRAW ERROR]', err?.message || err);
		await m.react?.('❌');
		return m.reply(`❌ Gagal mengambil raw file GitHub! Pastikan path file atau URL benar.\nURL: ${rawUrl}`);
	}
};

handler.command = ['ghraw', 'ghfile', 'rawgithub', 'raw'];
handler.limit = true;
handler.help = ['ghraw'];
handler.tags = ['github'];
handler.description = 'Ambil isi kode/file raw langsung dari GitHub';

handler.register = true;

handler.noJadiBot = true;

module.exports = handler;
