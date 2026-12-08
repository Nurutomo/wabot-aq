// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/ai/muslimai.js -> plugins/ai/muslimai.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Adaptasi Stage 12 Batch A (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Dipasang via adapter ESM (lib/plugin-compat.js).
// Patch lokal: impor xorizn-http dihapus (tidak dipakai handler + file shim tidak
// ada di target); distinctId tetap sumber diganti crypto.randomUUID() per panggilan
// (bukan kredensial, hanya id anonim); m.react dijaga; te() pakai nama 'muslimai'.
// Endpoint https://www.muslimai.io/api/chat live (POST {query} -> HTTP 200).
const crypto = require('node:crypto');
const te = require('../../lib/xorizn/xorizn-error.js');
const pluginConfig = {
    name: 'muslimai',
    alias: ['islamai', 'quranai', 'musl', 'isi', 'qai'],
    category: 'ai',
    description: 'AI untuk bertanya tentang Islam dan Al-Quran',
    usage: '.muslimai <pertanyaan>',
    example: '.muslimai Apa itu sholat?',
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

class MuslimAI {
    constructor() {
        this.url = "https://www.muslimai.io/api/chat";
        this.headers = { "Content-Type": "application/json" };
    }

    _id() {
        return crypto.randomUUID();
    }

    _body(q) {
        return JSON.stringify({
            query: q,
            distinctId: this._id()
        });
    }

    _opts(q) {
        return {
            method: "POST",
            headers: this.headers,
            body: this._body(q)
        };
    }

    _parse(res) {
        let txt = "";
        for (const l of res.split("\n")) {
            try {
                const p = JSON.parse(l);
                if (p.type === "text") txt += p.data;
            } catch {}
        }
        return txt || res;
    }

    async chat(q) {
        const req = await fetch(this.url, this._opts(q));
        const res = await req.text();
        return this._parse(res);
    }
}

async function handler(m, { sock }) {
    const text = m.args.join(' ')
    if (!text) {
        return m.reply(`☪️ *ᴍᴜsʟɪᴍ ᴀɪ*\n\n> Masukkan pertanyaan tentang Islam\n\n\`Contoh: ${m.prefix}muslimai Apa itu sholat?\``)
    }

    m.react?.('🕕')

    try {
        const data = await new MuslimAI().chat(`${text}`)
        let response = `${data}`

        m.react?.('✅')
        await m.reply(response)

    } catch (error) { globalThis.__xoriznCatch?.(error);
        m.react?.('☢')
        m.reply(te(m.prefix, 'muslimai', m.pushName))
    }
}

module.exports = wrapRichbot(pluginConfig, handler);
