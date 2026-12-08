// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Migrasi RYO 2026-11-30] 'fast'/'fat' dihapus dari command+help: milik plugins/tools/voicechanger.js lokal (sesuai komentar sumber Stage 14).
// [Stage 14 Batch E 2026-11-29] Adaptasi ke wabot-aq (Baileys 7 + lowdb target).
// Perubahan dari sumber dicatat di implementation-stage14-batchE.md.
const { unlinkSync, readFileSync, writeFileSync, existsSync, mkdirSync } = require('fs')
const os = require('os')
const { join } = require('path')
const { exec } = require('child_process')

let handler = async (m, { conn, args, __dirname, usedPrefix, command }) => {
    // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
    const _ALIASMAP = { 'hg': 'highpass', 'low': 'lowpass', 'ndrw': 'underwater' };
    command = _ALIASMAP[command] || command;
    try {
        let q = m.quoted ? m.quoted : m;
        let mime = (m.quoted ? m.quoted : m.msg).mimetype || '';
        let set;

        if (/bass/.test(command)) set = '-af equalizer=f=94:width_type=o:width=2:g=30';
        if (/blown/.test(command)) set = '-af acrusher=.1:1:64:0:log';
        if (/deep/.test(command)) set = '-af atempo=4/4,asetrate=44500*2/3';
        if (/earrape/.test(command)) set = '-af volume=12';
        if (/fast/.test(command)) set = '-filter:a "atempo=1.63,asetrate=44100"';
        if (/fat/.test(command)) set = '-filter:a "atempo=1.6,asetrate=22100"';
        if (/nightcore/.test(command)) set = '-filter:a atempo=1.06,asetrate=44100*1.25';
        if (/reverse/.test(command)) set = '-filter_complex "areverse"';
        if (/robot/.test(command)) set = '-filter_complex "afftfilt=real=\'hypot(re,im)*sin(0)\':imag=\'hypot(re,im)*cos(0)\':win_size=512:overlap=0.75"';
        if (/slow/.test(command)) set = '-filter:a "atempo=0.7,asetrate=44100"';
        if (/smooth/.test(command)) set = '-filter:v "minterpolate=\'mi_mode=mci:mc_mode=aobmc:vsbmc=1:fps=120\'"';
        if (/tupai|squirrel|chipmunk/.test(command)) set = '-filter:a "atempo=0.5,asetrate=65100"';
        if (/highpass/.test(command)) set = '-filter:a "highpass=f=500"';
        if (/lowpass/.test(command)) set = '-filter:a "lowpass=f=500"';
        if (/underwater/.test(command)) set = '-af "asetrate=44100*0.5,atempo=2,lowpass=f=300"';


        if (/audio/.test(mime)) {
            let ran = getRandom('.mp3');
            let filename = join(os.tmpdir(), 'wabot-audio', ran);
            // Batch E: q.download() target mengembalikan Buffer (bukan path) -> tulis ke tmp dulu.
            const _buf = await q.download(true);
            if (!Buffer.isBuffer(_buf)) throw 'Gagal mengunduh audio.';
            const _tmpDir = join(os.tmpdir(), 'wabot-audio');
            if (!existsSync(_tmpDir)) mkdirSync(_tmpDir, { recursive: true });
            let media = join(_tmpDir, `ryo-in-${Date.now()}-${Math.floor(Math.random() * 100000)}.mp3`);
            writeFileSync(media, _buf);
            exec(`ffmpeg -i ${media} ${set} ${filename}`, async (err, stderr, stdout) => {
                await unlinkSync(media);
                if (err) throw `_*Error!*_`;
                let buff = await readFileSync(filename);
                conn.sendFile(m.chat, buff, ran, null, m, { ptt: true }); // Batch E: type audioMessage merusak buildContent target
            });
        } else throw `*[❗ɴᴏᴛᴇ ] Reply audio atau vn kamu yang akan dimodifikasi, menggunakan perintah ${usedPrefix + command}*`;
    } catch (e) {
        throw e;
    }
};

handler.help = ['highpass', 'lowpass', 'underwater']
handler.tags = ['audio'];
handler.command = /^(highpass|lowpass|underwater)$|^hg$|^low$|^ndrw$/i  // [Stage 14 coord] 12 kata dipangkas — milik tools/voicechanger.js lokal; // Batch E: chorus/distortion/flanger/pitch/reverb dipangkas -> milik file xorizn satu-efek

module.exports = handler
const getRandom = (ext) => {
    return `${Math.floor(Math.random() * 10000)}${ext}`;
};
