// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/tools/npmdl.js -> plugins/tools/npmdl.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 13 Batch D 2026-11-29] Adaptasi xorizn-bot zenith tools/npmdl.js — m.reply({document}) (bukan teks) -> conn.sendFile; m.react diguard; file temp dihapus via finally. registry.npmjs.org live (probe 200).
/*
  Fitur tambahan hasil audit FURINA V17 → xorizn-bot.
*/

const axios = require('axios');
const { createWriteStream, existsSync, mkdirSync, unlinkSync } = require('node:fs');
const { resolve } = require('node:path');

const pluginConfig = {
    name: 'npmdl',
    alias: ['npmdownload', 'npmd'],
    category: 'tools',
    description: 'Download package NPM dalam format tarball .tgz',
    usage: '.npmdl <package atau URL NPM>',
    example: '.npmdl axios',
    cooldown: 15,
    energi: 1,
    isEnabled: true
}

const REGISTRY = 'https://registry.npmjs.org'

async function handler(m, { conn }) {
    let packageName = m.text?.trim()
    if (!packageName) return m.reply(`Contoh: ${m.prefix}npmdl axios`)

    const match = packageName.match(/npmjs\.com\/package\/([^/?#]+)/i)
    if (match) packageName = match[1]
    packageName = packageName.replace(/^@/, '@').trim().toLowerCase()

    try {
        m.react?.('⌛')
        const { data } = await axios.get(`${REGISTRY}/${packageName.split('/').map(encodeURIComponent).join('/')}`, {
            headers: { 'User-Agent': 'wabot-aq NPM Downloader' },
            timeout: 20000
        })

        const version = data?.['dist-tags']?.latest
        const pkg = version ? data.versions?.[version] : null
        const tarball = pkg?.dist?.tarball
        if (!version || !tarball) throw new Error('Package atau tarball tidak ditemukan')

        const safeName = packageName.replace(/[^a-zA-Z0-9._-]/g, '_')
        const fileName = `${safeName}-${version}.tgz`
        const tempDir = resolve('./temp')
        const filePath = resolve(tempDir, fileName)
        mkdirSync(tempDir, { recursive: true })

        const response = await axios.get(tarball, {
            responseType: 'stream',
            timeout: 60000,
            maxContentLength: 100 * 1024 * 1024,
            headers: { 'User-Agent': 'wabot-aq NPM Downloader' }
        })

        const writer = createWriteStream(filePath)
        response.data.pipe(writer)
        await new Promise((resolvePromise, rejectPromise) => {
            writer.on('finish', resolvePromise)
            writer.on('error', rejectPromise)
            response.data.on('error', rejectPromise)
        })

        const caption = [
            '📦 *NPM PACKAGE DOWNLOADER*',
            '',
            `🏷️ Nama: *${packageName}*`,
            `📌 Versi: *v${version}*`,
            `👤 Author: *${pkg.author?.name || pkg.maintainers?.[0]?.name || '-'}*`,
            `📜 Lisensi: *${typeof pkg.license === 'string' ? pkg.license : pkg.license?.type || '-'}*`,
            `📝 Deskripsi: ${pkg.description || '-'}`
        ].join('\n')

        try {
            await conn.sendFile(m.chat, filePath, fileName, caption, m)
            m.react?.('✅')
        } finally {
            if (existsSync(filePath)) unlinkSync(filePath)
        }
    } catch (error) {
        console.error('[npmdl]', error)
        m.react?.('❌')
        return m.reply('❌ Gagal mendownload package NPM. Cek nama package atau coba lagi nanti.')
    }
}

module.exports = wrapRichbot(pluginConfig, handler);
