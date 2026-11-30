// [Fase 6 OTHERS+RTXZY 2026-11-29] Adaptasi RTXZY-MD plugins/sticker-smeme.js (MIT).
// - TRIM command: `smeme` dan `stikermeme` sudah dipakai plugin Stage 13
//   plugins-foreign/richbot/plugins/sticker/smeme.js (name smeme, alias stikermeme).
//   Regex asal /^(s(tic?ker)?me(me)?)$/i diganti daftar eksplisit tanpa keduanya.
// - `conn.sendImageAsSticker` TIDAK ADA di LegacyClient -> lib/stage16-helpers.js
//   sendImageAsSticker(client, chat, buffer, m, {packname, author}); meme (URL)
//   di-fetch dulu jadi Buffer.
// - `file-type` target v16.5.4 hanya mengekspor `fromBuffer` (bukan
//   `fileTypeFromBuffer` v17+) -> import diperbaiki.
// - Bare global `packname`/`author` -> global.packname/global.author.
// - Endpoint keyless: memegen.link (200 saat live-verify) + upload
//   file.botcahx.eu.org (endpoint hidup; root-nya Cloudflare 403 tapi
//   POST /api/upload.php menjawab 400 JSON aplikasi). form-data + file-type
//   sudah terpasang di bot (tidak ada newDep).
import FormData from 'form-data';
import fileTypePkg from 'file-type';
const { fromBuffer } = fileTypePkg; // file-type v16 CJS: named import ESM tidak terdeteksi, pakai default
import fetch from 'node-fetch'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const h16 = require('../../../lib/stage16-helpers.js')


let handler = async (m, { conn, text, usedPrefix, command }) => {

    let [atas, bawah] = text.split`|`
    let q = m.quoted ? m.quoted : m
    let mime = (q.msg || q).mimetype || ''
    if (!mime) throw `balas gambar dengan perintah\n\n${usedPrefix + command} <${atas ? atas : 'teks atas'}>|<${bawah ? bawah : 'teks bawah'}>`
    if (!/image\/(jpe?g|png)/.test(mime)) throw `_*Mime ${mime} tidak didukung!*_`
    let img = await q.download()
    let url = await uploadImage(img)
    let meme = `https://api.memegen.link/images/custom/${encodeURIComponent(atas ? atas : '')}/${encodeURIComponent(bawah ? bawah : '')}.png?background=${url}`
    let res = await fetch(meme)
    if (!res.ok) throw `Gagal mengambil meme (HTTP ${res.status})`
    let buf = Buffer.from(await res.arrayBuffer())
    await h16.sendImageAsSticker(conn, m.chat, buf, m, { packname: global.packname || '', author: global.author || '' })

}
handler.help = ['stickermeme <teks>|<teks>']
handler.tags = ['sticker']
handler.command = /^(sme|stickerme|stickermeme|stikerme)$/i

handler.limit = false

export default handler

async function uploadImage(buffer) { 
  let { ext } = await fromBuffer(buffer);
  let bodyForm = new FormData();
  bodyForm.append("file", buffer, "file." + ext);
  let res = await fetch("https://file.botcahx.eu.org/api/upload.php", {
    method: "post",
    body: bodyForm,
  });
  let data = await res.json();
  let resultUrl = data.result ? data.result.url : '';
  return resultUrl;
}
