// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/pulse/plugins/fun/thisorthat.js -> plugins/fun/thisorthat.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const PAIRS = [
	['Kucing', 'Anjing'], ['Pagi Hari', 'Malam Hari'], ['Pantai', 'Gunung'],
	['Teh Manis', 'Kopi Susu'], ['Nonton Film', 'Baca Buku'], ['Musim Panas', 'Musim Hujan'],
	['Mie Goreng', 'Mie Kuah'], ['Game PC', 'Game Mobile'], ['Uang Banyak', 'Waktu Luang']
];

const handler = async (m, { conn: sock }) => {

	const [a, b] = pick(PAIRS);
	const caption = `⚖️ *THIS OR THAT* ⚖️\n\n` +
		`*${a}* 🆚 *${b}*\n\n` +
		`Pilih salah satu dan tuliskan alasanmu!\n\n` +
		`© wabot-aq`;

	return sock.sendMessage(m.chat, { text: caption }, { quoted: m });
};

handler.help = ['thisorthat'];
handler.tags = ['fun'];
handler.command = ['thisorthat', 'pilihmana', 'thi', 'plhm'];
handler.limit = true

module.exports = handler;
