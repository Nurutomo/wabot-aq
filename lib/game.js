// Adaptasi Stage 2 Batch B (2026-11-28) — sumber: HITOSHIMD-V4 plugins/game/lib/game.js (engine) (MIT, © Kureza MD).
// Kontrak dipetakan ke wabot-aq: startGame(gameType, m, sock, Reply); path data absolut (data/game/*.json); gate registrasi sumber dilepas; limitBonusPath (file JSON sumber) dilepas — hadiah limit kini masuk global.db.data.users[].limit lewat game-session.js.
// PERBAIKAN §6 (2026-11-29, fix-section6): file ini kini SATU-SATUNYA implementasi
// engine kuis (startGame). Perbaikan terbaik `plugins/game/_hitoshi-engine.js`
// (Batch C) digabung ke sini: teks soal dipangkas ke 600 karakter, teks soal
// khusus tebakjkt, dan caption menyebut cara jawab `.jawab <jawaban>`.
// `_hitoshi-engine.js` kini hanya shim delegasi tipis ke startGame ini, supaya
// 9 game Batch C tetap jalan tanpa diubah. Bentuk sesi yang ditulis ke
// `global.gameSessions` tidak berubah: {gameType, soal, jawaban, messageId,
// caption, startTime, timeout} — penangkap tunggal `game-session.js` yang menilai.
/**
 * © Kureza MD — Hitoshi MD V4
 * Created by Kureza
 */

const fs = require('fs');
const fetch = require('node-fetch');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data', 'game');


function getWIBTime() {
    const now = new Date();
    const utc = now.getTime() + now.getTimezoneOffset() * 60000;
    return new Date(utc + 7 * 60 * 60000);
}

function safeReadJSON(path, fallback) {
    try {
        return JSON.parse(fs.readFileSync(path));
    } catch {
        fs.writeFileSync(path, JSON.stringify(fallback, null, 2));
        return fallback;
    }
}

function trimText(s, max) {
    s = String(s || '');
    return s.length > max ? s.slice(0, max - 3) + '...' : s;
}

const gameConfig = {
    caklontong: { file: path.join(DATA_DIR, 'caklontong.json'), type: 'file' },
    family100: { file: path.join(DATA_DIR, 'family100.json'), type: 'file' },
    tebakgambar: { file: path.join(DATA_DIR, 'tebakgambar.json'), type: 'file' },
    tebaklogo: { file: path.join(DATA_DIR, 'tebaklogo.json'), type: 'file' },
    tebakhero: { file: path.join(DATA_DIR, 'tebakhero.json'), type: 'file' },
    tebakgenshin: { file: path.join(DATA_DIR, 'tebakgenshin.json'), type: 'file' },
    tebakgame: { file: path.join(DATA_DIR, 'tebakgame.json'), type: 'file' },
    tebakmakanan: { file: path.join(DATA_DIR, 'tebakmakanan.json'), type: 'file' },
    tebakbendera: { file: path.join(DATA_DIR, 'tebakbendera.json'), type: 'file' },
    tebaklagu: { file: path.join(DATA_DIR, 'tebaklagu.json'), type: 'file' },
    sambungkata: { file: path.join(DATA_DIR, 'sambungkata.json'), type: 'file' },
    tebakjkt: { api: "https://api.siputzx.my.id/api/games/tebakjkt", type: 'api' },
    tebaklirik: { file: path.join(DATA_DIR, 'tebaklirik.json'), type: 'file' },
    asahotak: { file: path.join(DATA_DIR, 'asahotak.json'), type: 'file' },
    lengkapikalimat: { file: path.join(DATA_DIR, 'lengkapikalimat.json'), type: 'file' },
    siapakahaku: { file: path.join(DATA_DIR, 'siapakahaku.json'), type: 'file' },
    susunkata: { file: path.join(DATA_DIR, 'susunkata.json'), type: 'file' },
    tebakkata: { file: path.join(DATA_DIR, 'tebakkata.json'), type: 'file' },
    tebakanime: { file: path.join(DATA_DIR, 'tebakanime.json'), type: 'file' },
    tebakkalimat: { file: path.join(DATA_DIR, 'tebakkalimat.json'), type: 'file' },
    tebakjorok: { file: path.join(DATA_DIR, 'tebakjorok.json'), type: 'file' },
    tebakinggris: { file: path.join(DATA_DIR, 'tebakinggris.json'), type: 'file' },
    tebakhewan: { file: path.join(DATA_DIR, 'tebakhewan.json'), type: 'file' },
    tebakff: { api: "https://api.siputzx.my.id/api/games/karakter-freefire", type: 'api' },
};

async function startGame(gameType, m, sock, Reply) {
    global.gameSessions = global.gameSessions || {};
    if (global.gameSessions[m.chat]) {
        return Reply('⚠️ Masih ada game yang berlangsung di chat ini! Selesaikan dulu atau ketik *.nyerah*');
    }

    const config = gameConfig[gameType];
    if (!config) return Reply("❌ Tipe game tidak valid.");

    try {
        let soalData;
        if (config.type === 'api') {
            const res = await fetch(config.api).then(res => res.json());
            if (!res || res.status !== true || !res.data) {
                throw new Error(`API response tidak valid atau gagal untuk game ${gameType}.`);
            }
            soalData = res.data;
        } else {
            const fileContent = fs.readFileSync(config.file, 'utf-8');
            const fileData = JSON.parse(fileContent);
            if (!Array.isArray(fileData) || fileData.length === 0) {
                throw new Error(`File ${config.file} kosong atau formatnya bukan array.`);
            }
            soalData = fileData[Math.floor(Math.random() * fileData.length)];
        }

        if (!soalData) {
            throw new Error("Gagal mendapatkan data soal (soalData is null/undefined).");
        }

        let questionText = soalData.soal || soalData.deskripsi || soalData.desk || "Tebak apakah ini?";
        if (gameType === 'tebakgenshin') {
            questionText = soalData.desk ? `Karakter: ${soalData.desk}` : "Tebak karakter Genshin Impact ini!";
        } else if (gameType === 'tebakff') {
            questionText = "Siapakah nama karakter Free Fire ini?";
        } else if (gameType === 'tebakjkt') {
            questionText = 'Siapakah member JKT48 ini?';
        }
        questionText = trimText(questionText, 600);
        const rawAnswer = soalData.jawaban || soalData.name || soalData.judul;

        let isAudio = false;
        if (questionText.includes('http') && (questionText.includes('mp3') || gameType === 'tebaklagu')) {
            isAudio = true;
            questionText = "Tebak judul lagu ini!";
        }

        if (!rawAnswer || (Array.isArray(rawAnswer) && rawAnswer.length === 0)) {
            throw new Error("Data soal yang diambil tidak memiliki jawaban yang valid.");
        }

        const jawaban = Array.isArray(rawAnswer)
            ? rawAnswer.map(j => String(j).toLowerCase().trim())
            : String(rawAnswer).toLowerCase().trim();

        const finalCaption = `🎮 *${gameType.toUpperCase()}*\n\n${questionText}\n\n⏳ Jawab dalam 60 detik!\n*📌 CARA JAWAB: Balas/Reply pesan ini dengan jawabanmu, atau ketik .jawab <jawaban>*\n> gunakan .nyerah untuk menyerah.`;
        const imageUrl = soalData.gambar || soalData.img;
        const audioUrl = soalData.soal;

        let sentMsg;
        if (imageUrl && typeof imageUrl === 'string' && imageUrl.trim() !== '') {
            sentMsg = await sock.sendMessage(m.chat, {
                image: { url: imageUrl },
                caption: finalCaption
            }, { quoted: m });
        } else if (isAudio) {
            try {
                await sock.sendMessage(m.chat, {
                    audio: { url: audioUrl },
                    mimetype: 'audio/mpeg',
                    ptt: false
                }, { quoted: m });
                sentMsg = await Reply(finalCaption);
            } catch (sendError) {
                console.error("Gagal mengirim audio:", sendError);
                sentMsg = await Reply(finalCaption);
            }
        } else {
            sentMsg = await Reply(finalCaption);
        }

        const sentId = (sentMsg && sentMsg.key && sentMsg.key.id) ? sentMsg.key.id : null;
        global.gameSessions[m.chat] = {
            gameType: gameType,
            soal: questionText,
            jawaban: jawaban,
            messageId: sentId,
            caption: finalCaption,
            startTime: Date.now(),
            timeout: setTimeout(() => {
                if (global.gameSessions[m.chat]) {
                    let jawabanTampil = Array.isArray(jawaban) ? jawaban.join(" / ") : jawaban;
                    Reply(`⏰ Waktu habis! Jawaban yang benar adalah *${jawabanTampil}*`);
                    delete global.gameSessions[m.chat];
                }
            }, 60000)
        };

    } catch (e) {
        console.error(`[GAME ERROR] Gagal memulai game ${gameType}:`, e.message);
        Reply(`❌ Terjadi kesalahan saat memulai game *${gameType}*. Coba lagi nanti.`);
    }
}

module.exports = {
    startGame,
    getWIBTime,
    safeReadJSON,
    gameConfig
};
