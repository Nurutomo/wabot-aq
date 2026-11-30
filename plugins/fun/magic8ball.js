// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/pulse/plugins/fun/magic8ball.js -> plugins/fun/magic8ball.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const ANSWERS = [
	'Ya, pasti!', 'Tidak diragukan lagi.', 'Sepertinya begitu.',
	'Tanya lagi nanti.', 'Lebih baik tidak kuberitahu sekarang.',
	'Jangan terlalu berharap.', 'Sangat meragukan.', 'Tidak mungkin.', 'Bisa jadi.',
	'Peluangnya 100%!'
];

const handler = async (m, { conn: sock, text, args }) => {
	const q = (args.join(' ') || text || '').trim();


	const caption = `🎱 *MAGIC 8-BALL* 🎱\n\n` +
		(q ? `❓ *Pertanyaan:* "${q}"\n\n` : '') +
		`🔮 *Jawaban:* *${pick(ANSWERS)}*\n\n` +
		`© wabot-aq`;

	return sock.sendMessage(m.chat, { text: caption }, { quoted: m });
};

handler.help = ['magic8ball'];
handler.tags = ['fun'];
handler.command = ['magic8ball', 'mag']; // Koordinator Stage 10: '8ball' dipangkas — .8ball ditangani RYO stiker-nekopack.js
handler.limit = true

module.exports = handler;
