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

export default handler;
