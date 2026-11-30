// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/lumen/plugins/info/info-listprem.js -> plugins/info/info-listprem.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 11 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage11-batchE.md).
let handler = async (m) => {
	let response = '• *PREMIUM SUBSCRIPTION*\n\n';
	let totalPremium = 0;

	for (let user in global.db.data.users) {
		if (global.db.data.users[user].premium) {
			let number = user.split('@')[0];
			let name = global.db.data.users[user].name || '';
			let days = Math.abs(Math.floor((global.db.data.users[user].premiumTime - new Date()) / (24 * 60 * 60 * 1000)));
			let hours = Math.abs(Math.floor((global.db.data.users[user].premiumTime - new Date()) / (60 * 60 * 1000))) % 24;
			let minutes = Math.abs(Math.floor((global.db.data.users[user].premiumTime - new Date()) / (60 * 1000))) % 60;

			response += `∝───────•••───────\n◦  *${number}*\n•  ${name}\n*Active period*: ${days} Hari ${hours} Jam ${minutes} Menit\n∝───────•••───────\n`;

			totalPremium++;
		}
	}

	response += `┌  ◦  Total Premium : *${totalPremium}*\n`;
	response += '└  ◦  Upgrade Premium: *.owner*';

	m.reply(response, m.from, {
		contextInfo: {
			mentionedJid: Object.keys(global.db.data.users).filter((jid) => global.db.data.users[jid].premium),
		},
	});
};

handler.help = ['listpremium'];
handler.command = /^(listpremium|listpremiums|lism|lms)$/i;
handler.rowner = true // [Stage 11 Batch E] sumber tanpa gate; target listprem.js owner-only — samakan
handler.tags = ['info'];

module.exports = handler;
