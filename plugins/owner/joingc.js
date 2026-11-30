// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/plugins/extra/owner/join.js -> plugins/owner/joingc.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// Adaptasi Stage 11 Batch B (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: src/plugins/extra/owner/join.js.
// Dipasang via adapter ESM (lib/plugin-compat.js); handler.owner dibaca
// dispatcher lewat lib/permission.js (checkAccess).
// Patch lokal:
// - command `join` DICOPOT: bentrok dengan plugins/owner/join.js lama
//   (/^join$/i, premium). Sisa: joingc, joingroup;
// - handler.rowner = true ditambahkan (gate owner ketat, sesuai aturan
//   batch: owner hanya 628xxxxxxxxxx);
// - `reply` dari ctx TIDAK ADA di dispatcher target (lib/wa/normalize.js
//   hanya menyediakan m.reply) -> pakai m.reply;
// - client.groupAcceptInvite tidak ada di LegacyClient (lib/wa/legacy.js,
//   temuan Stage 5 §4) -> pakai socket Baileys mentah
//   ((conn.sock || conn) / (sock.sock || sock)), pola Stage 9;
//   groupAcceptInvite terverifikasi ada di Baileys 7.0.0-rc14.
const handler = async (m, { sock, conn, text, usedPrefix, command }) => {
	const client = (conn && conn.sock) || (sock && sock.sock) || conn || sock
	if (!text) {
		return m.reply(
			`📌 *Gunakan format:*\n\n` +
			`• *${usedPrefix + command} <link_grup>*\n` +
			`  _Contoh: ${usedPrefix + command} https://chat.whatsapp.com/ExAmPlEcOdE123_\n\n` +
			`• *${usedPrefix + command} <code_invite>*\n` +
			`  _Contoh: ${usedPrefix + command} ExAmPlEcOdE123_`
		)
	}

	const linkRegex = /chat\.whatsapp\.com\/([0-9A-Za-z_-]{18,26})/i
	let match = text.match(linkRegex)

	let inviteCode = ''
	if (match) {
		inviteCode = match[1]
	} else {
		inviteCode = text.trim().split('/').pop().split('?')[0].replace(/[^0-9A-Za-z_-]/g, '')
	}

	if (!inviteCode || inviteCode.length < 15) {
		return m.reply('❌ Link atau Kode Invite Grup tidak valid!')
	}

	try {
		await m.reply('🔄 Sedang mencoba bergabung ke grup...')
		const res = await client.groupAcceptInvite(inviteCode)

		if (res) {
			m.reply(`✅ Berhasil bergabung ke grup!\n🆔 JID: \`${res.endsWith('@g.us') ? res : res + '@g.us'}\``)
		} else {
			m.reply('✅ Berhasil mengirim permintaan bergabung ke grup.')
		}
	} catch (err) {
		console.error('[JOIN ERROR]', err)
		const errMsg = err?.output?.payload?.message || err?.message || String(err)
		if (errMsg.includes('bad-request')) {
			m.reply('❌ *Gagal bergabung:* Link invite tidak valid, telah kedaluwarsa, atau bot telah dikeluarkan dari grup.')
		} else if (errMsg.includes('not-authorized')) {
			m.reply('❌ *Gagal bergabung:* Bot di-ban dari grup ini atau grup memerlukan persetujuan admin.')
		} else {
			m.reply(`❌ Gagal bergabung ke grup:\n${errMsg}`)
		}
	}
}

handler.help = ['join <link/code>']
handler.tags = ['owner']
handler.command = ['joingc', 'joingroup', 'jn']
handler.owner = true
handler.rowner = true
handler.register = true
handler.noJadiBot = true

module.exports = handler;
