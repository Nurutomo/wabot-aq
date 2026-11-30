// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage10-BatchF] Patch: emoticon lokal; coerce field material (||0); jalur fishingrod/pickaxe dinyatakan belum tersedia (tidak ada resep .craft untuk keduanya di target; sword/armor bisa via .craft target).
// [Stage10-BatchF] Pengganti global.rpg.emoticon (tidak ada di target).
const EMO = { pisang: '\u{1F34C}', anggur: '\u{1F347}', mangga: '\u{1F96D}', jeruk: '\u{1F34A}', apel: '\u{1F34E}', bibitpisang: '\u{1F331}', bibitanggur: '\u{1F331}', bibitmangga: '\u{1F331}', bibitjeruk: '\u{1F331}', bibitapel: '\u{1F331}', money: '\u{1F4B0}', wood: '\u{1FAB5}', rock: '\u{1FAA8}', string: '\u{1F9F5}', iron: '\u{26D3}\u{FE0F}', trash: '\u{1F5D1}\u{FE0F}', limit: '\u{1F3AB}', diamond: '\u{1F48E}', banteng: '\u{1F402}', harimau: '\u{1F405}', gajah: '\u{1F418}', kambing: '\u{1F410}', panda: '\u{1F43C}', buaya: '\u{1F40A}', kerbau: '\u{1F403}', sapi: '\u{1F404}', monyet: '\u{1F412}', ayam: '\u{1F414}', babi: '\u{1F416}', babihutan: '\u{1F417}' }
const emoticon = (s) => EMO[s] || '\u2726'
let handler = async (m, { conn, command, args, usedPrefix }) => {
    try {
        const user = global.db.data.users[m.sender]
        const em = emoticon

        let wood = (user.wood || 0) * 1
        let rock = (user.rock || 0) * 1
        let string = (user.string || 0) * 1
        let money = (user.money || 0) * 1
        let iron = (user.iron || 0) * 1

        let fishingrod = (user.fishingrod || 0) * 1
        let pickaxe = (user.pickaxe || 0) * 1
        let sword = (user.sword || 0) * 1
        let armor = (user.armor || 0) * 1

        let type = (args[0] || '').toLowerCase()

        let txt = `
Gunakan format *${usedPrefix + command} <type>*

Contoh:
${usedPrefix + command} fishingrod
${usedPrefix + command} pickaxe
${usedPrefix + command} sword
${usedPrefix + command} armor

📌 Upgrade yang tersedia:
🎣 FishingRod
⛏️ Pickaxe
⚔️ Sword
🥼 Armor
`.trim()

        switch (type) {
            case 'fishingrod': {
                if (fishingrod < 1) {
                    return m.reply(`Kamu belum memiliki FishingRod.\nFishingRod belum tersedia di bot ini.`)
                }

                if (fishingrod >= 10) {
                    return m.reply('🎣 FishingRod sudah mencapai level maksimal.')
                }

                let needWood = fishingrod * 25
                let needString = fishingrod * 15
                let needMoney = fishingrod * 10000

                if (
                    wood < needWood ||
                    string < needString ||
                    money < needMoney
                ) {
                    return m.reply(
                        `Material tidak cukup!\n\n` +
                        `${wood < needWood ? `${em('wood')} Wood: ${needWood - wood}\n` : ''}` +
                        `${string < needString ? `${em('string')} String: ${needString - string}\n` : ''}` +
                        `${money < needMoney ? `${em('money')} Money: ${needMoney - money}` : ''}`
                    )
                }

                user.fishingrod += 1
                user.wood -= needWood
                user.string -= needString
                user.money -= needMoney
                user.fishingroddurability = user.fishingrod * 50

                return m.reply(
                    `✅ FishingRod berhasil di-upgrade ke Level ${user.fishingrod}

${em('wood')} -${needWood}
${em('string')} -${needString}
${em('money')} -${needMoney}`
                )
            }

            case 'pickaxe': {
                if (pickaxe < 1) {
                    return m.reply(`Kamu belum memiliki Pickaxe.\nPickaxe belum tersedia di bot ini.`)
                }

                if (pickaxe >= 10) {
                    return m.reply('⛏️ Pickaxe sudah mencapai level maksimal.')
                }

                let needRock = pickaxe * 25
                let needWood = pickaxe * 15
                let needMoney = pickaxe * 15000

                if (
                    rock < needRock ||
                    wood < needWood ||
                    money < needMoney
                ) {
                    return m.reply(
                        `Material tidak cukup!\n\n` +
                        `${rock < needRock ? `${em('rock')} Rock: ${needRock - rock}\n` : ''}` +
                        `${wood < needWood ? `${em('wood')} Wood: ${needWood - wood}\n` : ''}` +
                        `${money < needMoney ? `${em('money')} Money: ${needMoney - money}` : ''}`
                    )
                }

                user.pickaxe += 1
                user.rock -= needRock
                user.wood -= needWood
                user.money -= needMoney
                user.pickaxedurability = user.pickaxe * 50

                return m.reply(
                    `✅ Pickaxe berhasil di-upgrade ke Level ${user.pickaxe}

${em('rock')} -${needRock}
${em('wood')} -${needWood}
${em('money')} -${needMoney}`
                )
            }

            case 'sword': {
                if (sword < 1) {
                    return m.reply(`Kamu belum memiliki Sword.\nGunakan *${usedPrefix}craft sword* terlebih dahulu.`)
                }

                if (sword >= 10) {
                    return m.reply('⚔️ Sword sudah mencapai level maksimal.')
                }

                let needIron = sword * 25
                let needWood = sword * 15
                let needMoney = sword * 10000

                if (
                    iron < needIron ||
                    wood < needWood ||
                    money < needMoney
                ) {
                    return m.reply(
                        `Material tidak cukup!\n\n` +
                        `${iron < needIron ? `${em('iron')} Iron: ${needIron - iron}\n` : ''}` +
                        `${wood < needWood ? `${em('wood')} Wood: ${needWood - wood}\n` : ''}` +
                        `${money < needMoney ? `${em('money')} Money: ${needMoney - money}` : ''}`
                    )
                }

                user.sword += 1
                user.iron -= needIron
                user.wood -= needWood
                user.money -= needMoney
                user.sworddurability = user.sword * 50

                return m.reply(
                    `✅ Sword berhasil di-upgrade ke Level ${user.sword}

${em('iron')} -${needIron}
${em('wood')} -${needWood}
${em('money')} -${needMoney}`
                )
            }

            case 'armor': {
                if (armor < 1) {
                    return m.reply(`Kamu belum memiliki Armor.\nGunakan *${usedPrefix}craft armor* terlebih dahulu.`)
                }

                if (armor >= 10) {
                    return m.reply('🥼 Armor sudah mencapai level maksimal.')
                }

                let needIron = armor * 30
                let needMoney = armor * 20000

                if (
                    iron < needIron ||
                    money < needMoney
                ) {
                    return m.reply(
                        `Material tidak cukup!\n\n` +
                        `${iron < needIron ? `${em('iron')} Iron: ${needIron - iron}\n` : ''}` +
                        `${money < needMoney ? `${em('money')} Money: ${needMoney - money}` : ''}`
                    )
                }

                user.armor += 1
                user.iron -= needIron
                user.money -= needMoney
                user.armordurability = user.armor * 50

                return m.reply(
                    `✅ Armor berhasil di-upgrade ke Level ${user.armor}

${em('iron')} -${needIron}
${em('money')} -${needMoney}`
                )
            }

            default:
                return m.reply(txt)
        }
    } catch (e) {
        console.error(e)
        m.reply('Terjadi kesalahan saat upgrade.')
    }
}

handler.help = ['upgrade']
handler.tags = ['rpg']
handler.command = /^(upgrade|up|pg)$/i
handler.rpg = true

module.exports = handler