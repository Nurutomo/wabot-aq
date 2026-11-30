// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/pulse/plugins/fun/compliment.js -> plugins/fun/compliment.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const jidNum = (jid = '') => String(jid).split('@')[0].split(':')[0];

const handler = async (m, { conn: sock }) => {
	const target = (m.mentionedJid && m.mentionedJid[0]) || (m.quoted ? m.quoted.sender : null);
	const lines = [
		'punya energi positif yang menular ke orang sekitarnya!',
		'selalu bikin orang sekitar nyaman dan tersenyum.',
		'punya potensi besar dan aura yang memikat!',
		'adalah orang hebat yang pantas dibanggakan.',
		'punya hati yang tulus dan selalu menghangatkan suasana.'
	];
	const puji = pick(lines);


	if (target) {
		const text = `✨ @${jidNum(target)} ${puji}\n\n` +
			`© wabot-aq`;

		return sock.sendMessage(m.chat, {
			text,
			mentions: [target]
		}, { quoted: m });
	} else {
		const text = `✨ Kamu ${puji}\n\n` +
			`© wabot-aq`;

		return sock.sendMessage(m.chat, { text }, { quoted: m });
	}
};

handler.help = ['compliment'];
handler.tags = ['fun'];
handler.command = ['compliment', 'puji', 'cot'];
handler.limit = true

module.exports = handler;
