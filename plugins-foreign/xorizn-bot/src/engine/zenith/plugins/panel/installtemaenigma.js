// [Stage 15 Batch E 2026-11-29] adapter ESM dari xorizn-bot
// src/engine/zenith/plugins/panel/installtemaenigma.js (ISC, atribusi dipertahankan).
// Perubahan dari sumber:
// - te() diimpor NAMED dari shim zenith-error (default shim berupa objek {te},
//   bukan fungsi).
// - m.react tidak ada di target -> m.react?.(...); m.command tidak ada di m
//   target -> command dari ctx dispatcher.
// KEAMANAN (diperiksa 2026-11-29): owner-only (isOwner: true di config ->
// dispatcher menegakkan owner-only). Perintah yang dijalankan di server remote
// adalah PERINTAH TETAP dari file ini (install Node/Yarn/Blueprint/tema),
// BUKAN perintah arbitrer dari chat. Password SSH root yang ditempel owner di
// chat hanya dipakai in-memory untuk koneksi ssh2 dan TIDAK PERNAH ditulis ke
// file/log. Installer tema dijalankan dari raw.githubusercontent.com/veryLinh/Theme-Autoinstaller (skrip remote, perintah tetap); token akses 'skyzodev' adalah token publik tema itu. Link wa.me/t.me yang ditempel owner HANYA diteruskan sebagai jawaban prompt installer, bukan dieksekusi shell.
//
import { Client } from 'ssh2'
import { te } from '../../src/lib/zenith-error.js'
const pluginConfig = {
    name: 'installtemaenigma',
    alias: ['installthemaenigma', 'temaenigma', 'ina', 'insa', 'tmn'],
    category: 'panel',
    description: 'Install tema Enigma untuk panel Pterodactyl via SSH',
    usage: '.installtemaenigma <ip>|<password>|<link_wa>|<link_group>|<link_channel>',
    example: '.installtemaenigma 192.168.1.1|secretpass|https://wa.me/628xxx|https://t.me/group|https://t.me/channel',
    isOwner: true,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 60,
    energi: 0,
    isEnabled: true
}

const DEPS_CMD = 'apt-get update -y && apt-get install -y curl git && curl -fsSL https://deb.nodesource.com/setup_18.x | bash - && apt-get install -y nodejs && npm i -g yarn && apt-get install -y composer'
const THEME_CMD = 'bash <(curl -s https://raw.githubusercontent.com/veryLinh/Theme-Autoinstaller/main/install.sh)'
const BUILD_CMD = 'cd /var/www/pterodactyl && composer install --no-dev --optimize-autoloader && yarn install && export NODE_OPTIONS=--openssl-legacy-provider && yarn build:production && php artisan view:clear && php artisan config:clear'

function execSSHInteractive(conn, cmd, inputs) {
    return new Promise((resolve, reject) => {
        conn.exec(cmd, { pty: true }, (err, stream) => {
            if (err) return reject(err)
            let buffer = ''
            let inputState = 0

            stream.on('close', () => resolve(buffer))
            stream.on('data', (data) => {
                const output = data.toString()
                buffer += output

                if (inputs[inputState]) {
                    const { trigger, value } = inputs[inputState]
                    if (buffer.includes(trigger)) {
                        stream.write(value + '\n')
                        inputState++
                        buffer = ''
                    }
                }
            })
            stream.stderr.on('data', (data) => {
                buffer += data.toString()
            })
        })
    })
}

function execSSH(conn, cmd) {
    return new Promise((resolve, reject) => {
        conn.exec(cmd, { pty: true }, (err, stream) => {
            if (err) return reject(err)
            let output = ''
            stream.on('close', () => resolve(output))
            stream.on('data', d => { output += d.toString() })
            stream.stderr.on('data', d => { output += d.toString() })
        })
    })
}

function handler(m, { command } = {}) {
    const text = m.text?.trim()

    if (!text) {
        return m.reply(
            `╭┈┈⬡「 🎨 *ɪɴsᴛᴀʟʟ ᴛᴇᴍᴀ ᴇɴɪɢᴍᴀ* 」\n┃ ㊗ ᴜsᴀɢᴇ: \`${m.prefix}installtemaenigma <ip>|<password>|<link_wa>|<link_group>|<link_channel>\`\n╰┈┈⬡\n\n> Contoh:\n> \`${m.prefix}installtemaenigma 192.168.1.1|pass|https://wa.me/628xxx|https://t.me/group|https://t.me/channel\``
        )
    }

    const parts = text.split('|')
    if (parts.length < 5) {
        return m.reply(`❌ Format salah!\n\n> Gunakan: \`ip|password|link_wa|link_group|link_channel\``)
    }

    const ipvps = parts[0].trim()
    const passwd = parts[1].trim()
    const linkWa = parts[2].trim()
    const linkGroup = parts[3].trim()
    const linkChannel = parts[4].trim()

    const connSettings = {
        host: ipvps,
        port: 22,
        username: 'root',
        password: passwd,
        readyTimeout: 30000
    }

    const conn = new Client()

    m.react?.('🕕')

    conn.on('ready', async () => {
        try {
            await m.reply(`🕕 *[1/3] ɪɴsᴛᴀʟʟ ᴅᴇᴘᴇɴᴅᴇɴᴄɪᴇs...*\n\n> Menginstall Node.js, Yarn, Composer...`)
            await execSSH(conn, DEPS_CMD)

            await m.reply(`🕕 *[2/3] ɪɴsᴛᴀʟʟ ᴛᴇᴍᴀ...*\n\n> Mendownload & install tema Enigma...`)
            await execSSHInteractive(conn, THEME_CMD, [
                { trigger: 'AKSES TOKEN', value: 'skyzodev' },
                { trigger: 'Masukkan pilihan', value: '1' },
                { trigger: 'Masukkan pilihan', value: '3' },
                { trigger: 'WhatsApp', value: linkWa },
                { trigger: 'group', value: linkGroup },
                { trigger: 'channel', value: linkChannel }
            ])

            await m.reply(`🕕 *[3/3] ʙᴜɪʟᴅ ᴀssᴇᴛs...*\n\n> Compiling panel assets...`)
            await execSSH(conn, BUILD_CMD)

            m.react?.('✅')
            await m.reply(
                `╭┈┈⬡「 ✅ *ᴛᴇᴍᴀ ᴇɴɪɢᴍᴀ* 」\n┃ ㊗ sᴛᴀᴛᴜs: *Terinstall*\n┃ ㊗ ɪᴘ: ${ipvps}\n╰┈┈⬡\n\n> _Tema Enigma + dependencies berhasil diinstall!_`
            )
        } catch (err) {
            m.react?.('☢')
            m.reply(te(m.prefix, command, m.pushName))
        } finally {
            conn.end()
        }
    }).on('error', (err) => {
        m.react?.('❌')
        m.reply(`❌ Koneksi gagal!\n\n> IP atau Password tidak valid.`)
    }).connect(connSettings)
}

export { pluginConfig as config, handler }