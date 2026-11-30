// plugins/tools/esmtocjs.js — Port xorizn-bot esmtocjs.js (ISC).
// Perintah: esmtocjs, esm2cjs, esmconvert. Convert ESM ke CommonJS (regex).
// Adaptasi target: fungsi convert disalin verbatim; impor config/error xorizn
// dihapus; handler CJS biasa (teks dari ctx text / quoted, hasil dikirim
// sebagai blok kode via m.reply); error handler xorizn dihapus.
'use strict'

function convertEsmToCjs(code) {
    let result = code
    const exportedItems = []
    let hasDefaultExport = false
    let defaultExportValue = null

    result = result.replace(/import\s+(\w+)\s*,\s*\{\s*([^}]+)\s*\}\s*from\s+['"]([^'"]+)['"]\s*;?/g, (m, def, named, path) => {
        const items = named.split(',').map(i => i.trim()).join(', ')
        return `const ${def} = require('${path}')\nconst { ${items} } = require('${path}')`
    })

    result = result.replace(/import\s+(\w+)\s+from\s+['"]([^'"]+)['"]\s*;?/g, (m, name, path) => {
        return `const ${name} = require('${path}')`
    })

    result = result.replace(/import\s*\{\s*([^}]+)\s*\}\s*from\s+['"]([^'"]+)['"]\s*;?/g, (m, imports, path) => {
        const items = imports.split(',').map(i => {
            const parts = i.trim().split(/\s+as\s+/)
            if (parts.length === 2) return `${parts[0]}: ${parts[1]}`
            return parts[0]
        })
        return `const { ${items.join(', ')} } = require('${path}')`
    })

    result = result.replace(/import\s*\*\s*as\s+(\w+)\s+from\s+['"]([^'"]+)['"]\s*;?/g, (m, name, path) => {
        return `const ${name} = require('${path}')`
    })

    result = result.replace(/import\s+['"]([^'"]+)['"]\s*;?/g, (m, path) => {
        return `require('${path}')`
    })

    result = result.replace(/export\s+default\s+(\w+)\s*;?/g, (m, name) => {
        hasDefaultExport = true
        defaultExportValue = name
        return ''
    })

    result = result.replace(/export\s+default\s+(function|class|async\s+function)\s*(\w*)\s*(\([^)]*\))?\s*\{/g, (m, type, name, params) => {
        hasDefaultExport = true
        if (name) {
            defaultExportValue = name
            return `${type} ${name}${params || ''} {`
        }
        defaultExportValue = '__default__'
        return `const __default__ = ${type}${params || ''} {`
    })

    result = result.replace(/export\s+default\s+(\{[\s\S]*?\})\s*;?/g, (m, obj) => {
        hasDefaultExport = true
        defaultExportValue = obj
        return ''
    })

    result = result.replace(/export\s*\{\s*([^}]+)\s*\}\s*;?/g, (m, exports) => {
        exports.split(',').forEach(i => {
            const parts = i.trim().split(/\s+as\s+/)
            if (parts.length === 2) {
                exportedItems.push({ name: parts[0], alias: parts[1] })
            } else {
                exportedItems.push({ name: parts[0], alias: null })
            }
        })
        return ''
    })

    result = result.replace(/export\s+(const|let|var)\s+(\w+)\s*=/g, (m, type, name) => {
        exportedItems.push({ name, alias: null })
        return `${type} ${name} =`
    })

    result = result.replace(/export\s+(async\s+)?function\s+(\w+)/g, (m, async, name) => {
        exportedItems.push({ name, alias: null })
        return `${async || ''}function ${name}`
    })

    result = result.replace(/export\s+class\s+(\w+)/g, (m, name) => {
        exportedItems.push({ name, alias: null })
        return `class ${name}`
    })

    result = result.replace(/export\s*\*\s*from\s+['"]([^'"]+)['"]\s*;?/g, (m, path) => {
        return `Object.assign(module.exports, require('${path}'))`
    })

    let exportCode = ''

    if (hasDefaultExport) {
        exportCode += `\nmodule.exports = ${defaultExportValue}`
    }

    if (exportedItems.length > 0) {
        const items = exportedItems.map(e => e.alias ? `${e.alias}: ${e.name}` : e.name).join(', ')
        exportCode += hasDefaultExport
            ? `\nmodule.exports = { ...module.exports, ${items} }`
            : `\nmodule.exports = { ${items} }`
    }

    result = result.trim() + exportCode
    result = result.replace(/\n{3,}/g, '\n\n')

    return result
}


const handler = async (m, { text, usedPrefix }) => {
  let code = (m.quoted && m.quoted.text ? m.quoted.text.trim() : '') || (text || '').trim()

  if (!code) {
    return m.reply(
      '🔄 *ᴇsᴍ ᴛᴏ ᴄᴊs ᴄᴏɴᴠᴇʀᴛᴇʀ*\n\n' +
      '> Convert ES Modules ke CommonJS\n\n' +
      '> *Cara pakai:*\n' +
      `> Reply kode ESM dengan ${usedPrefix}esmtocjs\n\n` +
      '> *Contoh ESM:*\n' +
      "> `import axios from 'axios'`\n" +
      '> `export default function() {}`'
    )
  }

  try {
    const converted = convertEsmToCjs(code)
    return m.reply('```\n' + converted + '\n```')
  } catch (error) {
    return m.reply(`❌ Gagal convert: ${error.message || error}`)
  }
}

handler.help = ['esmtocjs (reply kode ESM)']
handler.tags = ['tools']
handler.command = ['esmtocjs', 'esm2cjs', 'esmconvert', 'es', 'esm', 'esmc']
handler.limit = true

module.exports = handler
