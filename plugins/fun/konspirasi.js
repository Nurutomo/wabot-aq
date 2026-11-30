// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/pulse/plugins/fun/konspirasi.js -> plugins/fun/konspirasi.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const CONSPIRACY_FUN = [
	'Burung itu sebenarnya drone pengawas pemerintah.',
	'Kucing tidur 16 jam sehari karena merencanakan dominasi dunia.',
	'Setiap kali WiFi lambat, itu karena tetangga lagi download alam semesta paralel.',
	'Semua kaus kaki yang hilang di mesin cuci sebenarnya diculik dimensi lain.',
	'Bulan sebenarnya adalah satelit buatan raksasa yang dipakai untuk pemancar mimpi manusia.',
	'Cermin di rumah kita sebenarnya pintu ke dimensi lain yang cuma terbuka kalau kita gak lihat.'
];

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const handler = async (m, { conn: sock }) => {

	const caption = `👽 *TEORI KONSPIRASI RANDOM* 👽\n\n` +
		`${pick(CONSPIRACY_FUN)}\n\n` +
		`_(murni untuk hiburan ya!)_\n\n` +
		`© wabot-aq`;

	return sock.sendMessage(m.chat, { text: caption }, { quoted: m });
};

handler.help = ['konspirasi'];
handler.tags = ['fun'];
handler.command = ['konspirasi', 'conspiracy', 'kons', 'cons'];
handler.limit = true

module.exports = handler;
