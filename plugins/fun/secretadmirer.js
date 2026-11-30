// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/pulse/plugins/fun/secretadmirer.js -> plugins/fun/secretadmirer.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const LINES = [
	'Seseorang di grup ini diam-diam selalu memperhatikan chat kamu.',
	'Ada yang selalu tersenyum saat melihat foto profil atau pesanmu.',
	'Seseorang menyimpan pesan lucumu sebagai favorit.',
	'Ada seseorang yang merasa hari-harinya lebih berwarna karena kamu.'
];

const handler = async (m, { conn: sock }) => {

	const caption = `💌 *PESAN MISTERIUS* 💌\n\n` +
		`"${pick(LINES)}"\n\n` +
		`© wabot-aq`;

	return sock.sendMessage(m.chat, { text: caption }, { quoted: m });
};

handler.help = ['secretadmirer'];
handler.tags = ['fun'];
handler.command = ['secretadmirer', 'secr'];
handler.limit = true

module.exports = handler;
