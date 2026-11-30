// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage 13 Batch C 2026-11-29] Alias morse dipangkas (bentrok command morse target, baris 252 target-commands); demorse murni JS tanpa dependensi.
/*
Jangan Hapus Wm Bang 

*Morse,Demorse Kode  Plugins Esm*

Mungkin Anak Pramuka Butuh Entahlah 

*[Sumber]*
https://whatsapp.com/channel/0029Vb3u2awADTOCXVsvia28

*[Original Source]*

https://whatsapp.com/channel/0029ValggF79mrGXnImOmk1F/121
*/

const morseDict = {
    'a': '•–', 'b': '–•••', 'c': '–•–•', 'd': '–••', 'e': '•',
    'f': '••–•', 'g': '––•', 'h': '••••', 'i': '••', 'j': '•–––',
    'k': '–•–', 'l': '•–••', 'm': '––', 'n': '–•', 'o': '–––',
    'p': '•––•', 'q': '––•–', 'r': '•–•', 's': '•••', 't': '–',
    'u': '••–', 'v': '•••–', 'w': '•––', 'x': '–••–', 'y': '–•––',
    'z': '––••', '1': '•––––', '2': '••–––', '3': '•••––', '4': '••••–',
    '5': '•••••', '6': '–••••', '7': '––•••', '8': '–––••', '9': '––––•',
    '0': '–––––', ' ': '/'
};

const reverseMorseDict = Object.fromEntries(
    Object.entries(morseDict).map(([key, value]) => [value, key])
);

const textToMorse = (text) => {
    return text.toLowerCase().split('').map(char => {
        return morseDict[char] || char;
    }).join(' ');
};

const morseToText = (morse) => {
    return morse.split(/\/|\s/).map(word => {
        return word.split(' ').map(char => reverseMorseDict[char] || char).join('');
    }).join(' ');
};

let handler = async (m, { text, command, usedPrefix }) => {
    // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
    const _ALIASMAP = { 'dem': 'demorse' };
    command = _ALIASMAP[command] || command;
    const isEncode = command === 'morse';
    const inputText = text || (m.quoted && m.quoted.text) || '';
    
    if (!inputText) {
        const example = isEncode ? 'hello world' : '•– / –••• / –•–• / –•• / •';
        return m.reply(`Masukkan ${isEncode ? 'teks' : 'kode morse'}!\n\nContoh:\n${usedPrefix}${command} ${example}`);
    }

    try {
        const result = isEncode ? textToMorse(inputText) : morseToText(inputText);
        m.reply(result);
    } catch (e) {
        m.reply('Terjadi kesalahan dalam konversi');
    }
};

handler.help = ['morse', 'demorse'];
handler.tags = ['fun', 'tools'];
handler.command = /^(demorse)$|^dem$/i;
handler.limit = false;

module.exports = handler