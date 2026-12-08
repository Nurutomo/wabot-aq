// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/lumen/plugins/owner/owner-fakemsg.js -> plugins/owner/owner-fakemsg.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 15 Batch B 2026-11-29] Adaptasi ke wabot-aq dari xorizn-bot (ISC)
// src/engine/lumen/plugins/owner/owner-fakemsg.js — ubah teks tampil pesan yang
// di-reply via trik protocolMessage edit (type 14).
// Patch lokal:
// - impor fork-baileys dipetakan ke paket 'baileys' yang terinstall.
// - relay/sendMessage lewat socket mentah ((conn.sock) || conn, pola target).
// - m.quoted target tidak punya .id -> stanzaId dari m.msg.contextInfo.stanzaId.
// - PERUBAHAN: handler.owner = false di sumber diubah jadi true. Fitur ini
//   memalsukan isi pesan orang lain; tidak boleh terbuka untuk semua user.
//   Batch ini Owner, jadi dikunci owner (dispatcher menegakkan via permission.js).
// Dipasang via adapter ESM (lib/plugin-compat.js); export default langsung
// dipakai dispatcher (ctx: conn, text).
// BELUM terverifikasi live (butuh edit pesan sungguhan); trik ini bergantung
// pada perilaku server WhatsApp dan bisa berhenti jalan sewaktu-waktu.
const { delay } = require('baileys');

const handler = async (m, { conn, text }) => {
	const raw = (conn && conn.sock) || conn
	if (!m.quoted) {
		return m.reply('Reply pesan yang ingin diproses.')
	}

	if (!text) {
		return m.reply('Masukkan teks pengganti.')
	}

	const stanzaId = (m.msg && m.msg.contextInfo && m.msg.contextInfo.stanzaId) || m.quoted.id

	try {
		const tempId = await raw.relayMessage(
			m.chat,
			{
				extendedTextMessage: {
					text: '',
					contextInfo: {
						isGroupStatus: true,
					},
				},
			},
			{}
		)

		const tempId2 = await raw.relayMessage(
			m.chat,
			{
				protocolMessage: {
					key: {
						jid: m.chat,
						fromMe: true,
						id: tempId,
					},
					type: 14,
					editedMessage: {
						extendedTextMessage: {
							text,
							contextInfo: {
								isGroupStatus: false,
							},
						},
					},
				},
			},
			{
				messageId: stanzaId,
			}
		)

		await delay(100)

		await Promise.allSettled([
			raw.sendMessage(m.chat, {
				delete: {
					remoteJid: m.chat,
					id: tempId,
					fromMe: true,
				},
			}),
			raw.sendMessage(m.chat, {
				delete: {
					remoteJid: m.chat,
					id: tempId2,
					fromMe: true,
				},
			}),
		])
	} catch (e) {
		console.error('[fakemsg]', e)
		await m.reply('Error: ' + (e?.message || e))
	}
}

handler.help = ['fakemsg']
handler.tags = ['owner']
handler.command = /^fakemsg$|^fkms$/i
handler.owner = true
handler.group = true

module.exports = handler;
