// [Stage 10 Batch E] Diadaptasi dari RTXZY-MD (MIT). Patch lokal: lihat implementation-stage10-batchE.md
let handler = async (m, {
	conn,
	args
}) => {
	if (!args[0] || isNaN(args[0])) {
		throw '*Example*: .buydefense 100';
	}

	/*conn.sendMessage(m.chat, {
		react: {
			text: '✅',
			key: m.key,
		}
	})*/

	let count = parseInt(args[0]);
	let hrg = 50000;
	let price = count * hrg;
	let users = global.db.data.users;
	let user = users[m.sender];
  // [Stage 10 Batch E] inisialisasi field RPG RTXZY yang belum ada di user target
  for (const [__k, __v] of Object.entries({defense: 0})) if (typeof user[__k] !== 'number') user[__k] = __v

	if (price > user.money) {
		throw `Maaf, uang kamu tidak cukup untuk membeli ${count} defense. Harga 1 defense adalah ${hrg} money.\n\nMembutuhkan ${price} Money.`;
	}
	user.money -= price;
	user.defense += count;
	conn.reply(m.chat, `Berhasil membeli ${count} defense dengan harga ${price} money.`, m);
}

handler.help = ['buydefense <jumlah>'];
handler.tags = ['rpg'];
handler.command = /^buydefense$|^byd$/i;
handler.register = true;
handler.rpg = true

module.exports = handler