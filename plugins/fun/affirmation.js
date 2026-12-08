// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/pulse/plugins/fun/affirmation.js -> plugins/fun/affirmation.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const AFFIRMATIONS = [
	'Kamu jauh lebih kuat dan hebat dari yang kamu kira.',
	'Setiap langkah kecil yang kamu ambil hari ini tetaplah sebuah kemajuan.',
	'Kamu pantas mendapatkan hal-hal baik dan kebahagiaan hari ini.',
	'Kesalahan hari ini adalah guru berharga untuk keberhasilanmu besok.',
	'Percaya pada dirimu sendiri, kamu mampu melewati semua tantangan.'
];

const handler = async (m, { conn: sock, reply }) => {

	const text = `🌻 *AFIRMASI HARI INI*\n\n` +
		`"${pick(AFFIRMATIONS)}"\n\n` +
		`© wabot-aq`;

	return reply ? reply(text) : m.reply(text);
};

handler.help = ['affirmation'];
handler.tags = ['fun'];
handler.command = ['affirmation', 'afirmasi', 'aff', 'afir'];
handler.limit = true

module.exports = handler;
