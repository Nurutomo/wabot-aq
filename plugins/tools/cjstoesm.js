// plugins/tools/cjstoesm.js — Port xorizn-bot cjstoesm.js (ISC).
// Perintah: cjstoesm, cjs2esm, cjsconvert. Convert CommonJS ke ESM (regex).
// Adaptasi target: fungsi convert disalin verbatim; impor config/error xorizn
// dihapus; handler CJS biasa (teks dari ctx text / quoted, hasil dikirim
// sebagai blok kode via m.reply); error handler xorizn dihapus.
'use strict'

function convertCjsToEsm(code) {
    let result = code

    result = result.replace(/(?:const|let|var)\s*\{\s*([^}]+)\s*\}\s*=\s*require\s*\(\s*['"]([^'"]+)['"]\s*\)\s*;?/g, (match, imports, path) => {
        const items = imports.split(',').map(i => {
            const parts = i.trim().split(/\s*:\s*/)
            if (parts.length === 2) return `${parts[0].trim()} as ${parts[1].trim()}`
            return parts[0].trim()
        })
        return `import { ${items.join(', ')} } from '${path}';`
    })

    result = result.replace(/(?:const|let|var)\s+(\w+)\s*=\s*require\s*\(\s*['"]([^'"]+)['"]\s*\)\.(\w+)\s*;?/g, (match, name, path, prop) => {
        if (name === prop) return `import { ${prop} } from '${path}';`
        return `import { ${prop} as ${name} } from '${path}';`
    })

    result = result.replace(/(?:const|let|var)\s+(\w+)\s*=\s*require\s*\(\s*['"]([^'"]+)['"]\s*\)\.default\s*;?/g, (match, name, path) => {
        return `import ${name} from '${path}';`
    })

    result = result.replace(/(?:const|let|var)\s+(\w+)\s*=\s*require\s*\(\s*['"]([^'"]+)['"]\s*\)\s*;?/g, (match, name, path) => {
        return `import ${name} from '${path}';`
    })

    result = result.replace(/^require\s*\(\s*['"]([^'"]+)['"]\s*\)\s*;?$/gm, (match, path) => {
        return `import '${path}';`
    })

    result = result.replace(/module\.exports\s*=\s*\{([^}]+)\}\s*;?/g, (match, exports) => {
        const items = exports.split(',').map(i => {
            const parts = i.trim().split(/\s*:\s*/)
            if (parts.length === 2) return `${parts[1].trim()} as ${parts[0].trim()}`
            return parts[0].trim()
        })
        return `export { ${items.join(', ')} };`
    })

    result = result.replace(/module\.exports\s*=\s*(async\s+)?(function|class)\s*(\w*)\s*(\([^)]*\))?\s*\{/g, (match, async, type, name, params) => {
        if (name) return `export default ${async || ''}${type} ${name}${params || ''} {`
        return `export default ${async || ''}${type}${params || ''} {`
    })

    result = result.replace(/module\.exports\s*=\s*(async\s+)?\(([^)]*)\)\s*=>/g, (match, async, params) => {
        return `export default ${async || ''}(${params}) =>`
    })

    result = result.replace(/module\.exports\s*=\s*([^;\n]+)\s*;?/g, (match, value) => {
        return `export default ${value};`
    })

    result = result.replace(/exports\.(\w+)\s*=\s*(async\s+)?function\s*(\w*)\s*(\([^)]*\))?\s*\{/g, (match, exportName, async, name, params) => {
        return `export ${async || ''}function ${exportName}${params || ''} {`
    })

    result = result.replace(/exports\.(\w+)\s*=\s*(async\s+)?\(([^)]*)\)\s*=>\s*\{/g, (match, exportName, async, params) => {
        return `export const ${exportName} = ${async || ''}(${params}) => {`
    })

    result = result.replace(/exports\.(\w+)\s*=\s*(\w+)\s*;?/g, (match, key, value) => {
        if (key === value) return `export { ${key} };`
        return `export { ${value} as ${key} };`
    })

    result = result.replace(/exports\.(\w+)\s*=\s*([^;\n]+)\s*;?/g, (match, key, value) => {
        if (/^(async|function|\(|class)/.test(value.trim())) return match
        return `export const ${key} = ${value};`
    })

    result = result.replace(/module\.exports\.(\w+)\s*=\s*(\w+)\s*;?/g, (match, key, value) => {
        if (key === value) return `export { ${key} };`
        return `export { ${value} as ${key} };`
    })

    result = result.replace(/Object\.assign\s*\(\s*module\.exports\s*,\s*require\s*\(\s*['"]([^'"]+)['"]\s*\)\s*\)\s*;?/g, (match, path) => {
        return `export * from '${path}';`
    })

    if ((result.includes('__dirname') || result.includes('__filename')) && !result.includes('fileURLToPath')) {
        const helperCode = `import { fileURLToPath } from 'url';\nimport { dirname } from 'path';\nconst __filename = fileURLToPath(import.meta.url);\nconst __dirname = dirname(__filename);\n\n`
        result = helperCode + result
    }

    result = result.replace(/\n{3,}/g, '\n\n')

    return result.trim()
}


const handler = async (m, { text, usedPrefix }) => {
  let code = (m.quoted && m.quoted.text ? m.quoted.text.trim() : '') || (text || '').trim()

  if (!code) {
    return m.reply(
      '🔄 *ᴄᴊs ᴛᴏ ᴇsᴍ ᴄᴏɴᴠᴇʀᴛᴇʀ*\n\n' +
      '> Convert CommonJS ke ES Modules\n\n' +
      '> *Cara pakai:*\n' +
      `> Reply kode CJS dengan ${usedPrefix}cjstoesm\n\n` +
      '> *Contoh CJS:*\n' +
      "> `const axios = require('axios')`\n" +
      '> `module.exports = handler`'
    )
  }

  try {
    const converted = convertCjsToEsm(code)
    return m.reply('```\n' + converted + '\n```')
  } catch (error) {
    return m.reply(`❌ Gagal convert: ${error.message || error}`)
  }
}

handler.help = ['cjstoesm (reply kode CJS)']
handler.tags = ['tools']
handler.command = ['cjstoesm', 'cjs2esm', 'cjsconvert', 'cjs', 'cjs2', 'cjsc']
handler.limit = true

module.exports = handler
