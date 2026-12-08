// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage10-BatchF] Patch: cek stok terhadap (user[item]||0); undefined < jumlah sebelumnya false sehingga stok jadi NaN.
let handler = async (m, { args }) => {
  let user = global.db.data.users[m.sender]
  if (!args[0] || !args[1]) {
    return m.reply(`Contoh:
.jual trash 10
.jual wood 5`)
  }

  const item = args[0].toLowerCase()
  const jumlah = parseInt(args[1])

  if (isNaN(jumlah) || jumlah <= 0) return m.reply('Jumlah tidak valid.')

  const harga = {
    trash: 50,
    wood: 200,
    rock: 150,
    iron: 500,
    string: 300,
    petfood: 250
  }

  if (!(item in harga)) {
    return m.reply(`Item tidak bisa dijual.

Yang bisa dijual:
trash, wood, rock, iron, string, petfood`)
  }

  const punya = user[item] || 0
  if (punya < jumlah) {
    return m.reply(`Item kamu tidak cukup.`)
  }

  let total = harga[item] * jumlah
  user[item] = punya - jumlah
  user.money = (user.money || 0) + total

  m.reply(`Berhasil menjual ${jumlah} ${item}
Mendapat uang: Rp${total.toLocaleString()}`)
}

handler.help = ['jual <item> <jumlah>']
handler.tags = ['rpg']
handler.command = /^jual$/i
handler.rpg = true
handler.limit = true

module.exports = handler