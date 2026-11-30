// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/pulse/plugins/fun/dadjoke.js -> plugins/fun/dadjoke.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const DAD_JOKES = [
	'Kenapa programmer suka alam? Karena banyak tree (pohon data)!',
	'Apa minuman favorit hantu? Es kunti(lanak)... eh, es teh maksudnya.',
	'Kenapa komputer gak pernah lapar? Karena udah punya byte!',
	'Kenapa laut gak pernah pinjam uang? Karena udah banyak "bank" (pantai)!',
	'Kenapa bebek goreng enak rasanya? Karena ada huruf B nya, coba kalau gak ada... jadi ekek goreng!',
	'Pocong apa yang paling disenangi ibu-ibu? Pocongan harga!',
	'Kenapa matahari tenggelam? Karena gak bisa berenang!',
	'Hewan apa yang bersaudara? Katak-beradik!',
	'Jus apa yang paling gak enak? Just friend...',
	'Kenapa superman bajunya ketat? Karena kalau longgar namanya super jumbo!'
];

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const handler = async (m, { conn: sock }) => {

	const caption = `😂 *DAD JOKE* 😂\n\n` +
		`${pick(DAD_JOKES)}\n\n` +
		`© wabot-aq`;

	return sock.sendMessage(m.chat, { text: caption }, { quoted: m });
};

handler.help = ['dadjoke'];
handler.tags = ['fun'];
handler.command = ['dadjoke', 'jokes', 'dadj'];
handler.limit = true

module.exports = handler;
