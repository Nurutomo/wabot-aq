// [Stage 10 Batch E] Diadaptasi dari RTXZY-MD (MIT). Patch lokal: lihat implementation-stage10-batchE.md
let handler = async (m, {
	conn,
	args
}) => {
	if (!args[0] || isNaN(args[0])) {
		throw '*Example*: .buystrenght 100';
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
  for (const [__k, __v] of Object.entries({strenght: 0})) if (typeof user[__k] !== 'number') user[__k] = __v

	if (price > user.money) {
		throw `Maaf, uang kamu tidak cukup untuk membeli ${count} strenght. Harga 1 strenght adalah ${hrg} money.\n\nMembutuhkan ${price} Money.`;
	}
	user.money -= price;
	user.strenght += count;
	conn.reply(m.chat, `Berhasil membeli ${count} strenght dengan harga ${price} money.`, m);
}

handler.help = ['buystrenght <jumlah>'];
handler.tags = ['rpg'];
handler.command = /^buystrenght$|^byst$/i;
handler.register = true;
handler.rpg = true;

module.exports = handler