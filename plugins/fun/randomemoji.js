// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/pulse/plugins/fun/randomemoji.js -> plugins/fun/randomemoji.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const EMOJIS = ['😀','😎','🤔','🥳','😴','🤯','🥶','😇','🤖','👻','🦄','🔥','💎','🌈','⚡','✨','🦊','🐱','🌸','🎉'];

const handler = async (m, { conn: sock }) => {
	const emoji = pick(EMOJIS);


	const caption = `🎲 *Emoji Random:* ${emoji}\n\n` +
		`© wabot-aq`;

	return sock.sendMessage(m.chat, { text: caption }, { quoted: m });
};

handler.help = ['randomemoji'];
handler.tags = ['fun'];
handler.command = ['randomemoji', 'rndm'];
handler.limit = true

module.exports = handler;
