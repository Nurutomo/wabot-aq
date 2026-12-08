// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/pulse/plugins/fun/luckynumber.js -> plugins/fun/luckynumber.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

const handler = async (m, { conn: sock }) => {

	const number = randInt(1, 99);
	const text = `🍀 *ANGKA KEBERUNTUNGAN HARI INI* 🍀\n\n` +
		`🎯 Angka Hoki: *${number}*\n\n` +
		`Semoga harimu penuh keberuntungan!\n\n` +
		`© wabot-aq`;

	return sock.sendMessage(m.chat, { text }, { quoted: m });
};

handler.help = ['luckynumber'];
handler.tags = ['fun'];
handler.command = ['luckynumber', 'angkehoki', 'luc', 'angk'];
handler.limit = true

module.exports = handler;
