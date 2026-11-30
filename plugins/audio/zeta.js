// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage 15 Batch E 2026-11-29] adapter ESM dari RYO-YAMADA-MD
// plugins/audio/zeta.js (GPL-3.0-or-later, atribusi dipertahankan).
// Perubahan dari sumber:
// - BUG SUMBER DIPERBAIKI: m.reply(wait) memakai 'wait' yang TIDAK PERNAH
//   didefinisikan (ReferenceError tiap kali ada audio) -> teks tunggu lokal.
// - BUG SUMBER DIPERBAIKI: ws.onclose memakai 'msg.reply' dengan 'msg' yang
//   tidak ada -> m.reply.
// - generateRandomLetters() dipanggil tanpa panjang (menghasilkan '') ->
//   dipanggil dengan panjang 8.
// - Guard: bila Gradio tidak mengembalikan URL hasil, balas error jelas
//   (bukan crash sendFile dengan undefined).
// - Timeout 90 detik untuk janji WebSocket supaya dispatcher tidak menggantung
//   bila Gradio diam.
// - Endpoint wss://yanzbotz-waifu-yanzbotz.hf.space/queue/join terverifikasi
//   dari VPS 2026-11-29 (WS terbuka, server langsung membalas send_hash);
//   konversi suara end-to-end (upload audio -> URL hasil) BELUM terverifikasi
//   live (butuh audio nyata + antrean Gradio).
/* 
Zeta Voice Audio Effect 
Type : Plugins ESM 
*/
const WebSocket = require('ws')
const fs = require('fs')

let handler = async (m, { conn, usedPrefix, command }) => {
	let q = m.quoted ? m.quoted : m;
	let mime = (q.msg || q).mimetype || q.mediaType || "";
	if (/audio|video/.test(mime)) {
		let media = await q.download?.();
		if (!media || !media.length) throw `Gagal mengunduh audio/video. Coba lagi.`;
		m.reply('⏳ *Memproses efek suara Zeta...*');
		let wss = "wss://yanzbotz-waifu-yanzbotz.hf.space/queue/join";

		function generateRandomLetters(length) {
			let result = "";
			const alphabetLength = 26;

			for (let i = 0; i < length; i++) {
				const randomValue = Math.floor(Math.random() * alphabetLength);
				const randomLetter = String.fromCharCode(
					"a".charCodeAt(0) + randomValue,
				);
				result += randomLetter;
			}

			return result;
		}

		const zeta = async (audio) => {
			return new Promise(async (resolve, reject) => {
				let name =
					Math.floor(Math.random() * 100000000000000000) +
					(await generateRandomLetters(8)) +
					".mp4";
				let result = {};
				let send_has_payload = {
					fn_index: 0,
					session_hash: "xyuk2cf684b",
				};
				let send_data_payload = {
					fn_index: 0,
					data: [
						{
							data: "data:audio/mpeg;base64," + audio.toString("base64"),
							name: name,
						},
						10,
						"pm",
						0.6,
						false,
						"",
						"en-US-AnaNeural-Female",
					],
					event_data: null,
					session_hash: "xyuk2cf684b",
				};
				const ws = new WebSocket(wss);
				const timer = setTimeout(() => {
					try { ws.close(); } catch {}
					reject(new Error("Timeout: Gradio tidak merespons dalam 90 detik"));
				}, 90000);
				ws.onopen = function () {
					console.log("Connected to websocket");
				};

				ws.onmessage = async function (event) {
					let message = JSON.parse(event.data);

					switch (message.msg) {
						case "send_hash":
							ws.send(JSON.stringify(send_has_payload));
							break;

						case "send_data":
							console.log("Processing your audio....");
							ws.send(JSON.stringify(send_data_payload));
							break;
						case "process_completed":
							result.base64 =
								"https://yanzbotz-waifu-yanzbotz.hf.space/file=" +
								message.output.data[1].name;
							break;
					}
				};

				ws.onclose = function (event) {
					clearTimeout(timer);
					if (event.code === 1000) {
						console.log("Process completed️");
					} else {
						m.reply("Err : WebSocket Connection Error:\n");
					}
					resolve(result);
				};
				ws.onerror = function () {
					clearTimeout(timer);
					reject(new Error("WebSocket error"));
				};
			});
		};
		let abcd = await zeta(await media);

		if (!abcd.base64) throw `Gagal memproses audio (Gradio tidak mengembalikan hasil). Coba lagi nanti.`;
		conn.sendFile(m.chat, abcd.base64, "", "", m);
	} else throw `Reply video/audio with caption *${usedPrefix + command}*`;
};

handler.help = ["zetavoice"];
handler.command = ["zetavoice", "zet"];
handler.tags = ["audio"];
handler.premium = false;

module.exports = handler