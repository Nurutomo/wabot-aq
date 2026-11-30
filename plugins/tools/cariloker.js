// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/tools/cariloker.js -> plugins/tools/cariloker.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// [Stage 13 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage13-batchE.md).
// - sock/jid (tak ada di ctx) -> conn/m.chat; impor bridge tak terpakai dihapus.
/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
const axios = require('axios')

const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
    name: "cariloker",
    alias: ["crlk"],
    category: "tools",
    description: "cariloker <keyword>",
    usage: ".cariloker <keyword>",
    example: ".cariloker <keyword>",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

  const API = 'https://himalayas.app/jobs/api/search'

  async function handler(m, { conn, text }) {
      if (!text?.trim()) {
          return conn.sendMessage(m.chat, {
              text:
  `╭─「 CARI LOKER 」
│
│ Cari lowongan kerja remote
│
│ Contoh:
│ .cariloker programmer
│ .cariloker javascript
│ .cariloker web developer
│ .cariloker graphic designer
│ .cariloker customer service
│
╰──────────────`
          }, { quoted: m })
      }

      const keyword = text.trim()

      await conn.sendMessage(m.chat, {
          text: `🔎 Mencari loker remote untuk *${keyword}*...`
      }, { quoted: m })

      try {
          const { data } = await axios.get(API, {
              params: {
                  q: keyword,
                  sort: 'recent',
                  page: 1
              },
              timeout: 20000,
              headers: {
                  'User-Agent': 'Arthazy/1.0'
              }
          })

          const jobs = Array.isArray(data?.jobs)
              ? data.jobs
              : []

          if (!jobs.length) {
              return conn.sendMessage(m.chat, {
                  text:
  `❌ Tidak ditemukan lowongan untuk:

🔎 ${keyword}

Coba keyword lain:
• programmer
• javascript
• frontend
• backend
• designer
• customer service`
              }, { quoted: m })
          }

          const hasil = jobs.slice(0, 10)

          let textOut =
  `╭─「 CARI LOKER 」
│ 🔎 ${keyword}
│ 🌐 Remote / Work From Home
│ 📋 ${hasil.length} hasil
╰──────────────

`

          for (let i = 0; i < hasil.length; i++) {
              const job = hasil[i]

              const title =
                  job.title ||
                  job.name ||
                  'Tanpa judul'

              const company =
                  job.companyName ||
                  job.company?.name ||
                  'Tidak diketahui'

              const location =
                  job.location ||
                  job.locationRestrictions?.join(', ') ||
                  'Remote'

              let salary = ''

              if (job.salary) {
                  salary = `\n│ 💰 ${job.salary}`
              } else if (
                  job.minSalary != null ||
                  job.maxSalary != null
              ) {
                  const min = job.minSalary
                      ? Number(job.minSalary).toLocaleString('id-ID')
                      : '?'

                  const max = job.maxSalary
                      ? Number(job.maxSalary).toLocaleString('id-ID')
                      : '?'

                  salary = `\n│ 💰 ${min} - ${max}`
              }

              const link =
                  job.applicationLink ||
                  job.url ||
                  job.guid ||
                  job.slug

              const url = link
                  ? String(link).startsWith('http')
                      ? link
                      : `https://himalayas.app/jobs/${link}`
                  : '-'

              textOut +=
  `╭─「 ${i + 1} 」
│ 💼 *${title}*
│ 🏢 ${company}
│ 📍 ${location}${salary}
│
│ 🔗 ${url}
╰──────────────

`
          }

          textOut +=
  `> Sumber: Himalayas
> Lowongan remote / work-from-home`

          await conn.sendMessage(m.chat, {
              text: textOut
          }, { quoted: m })
      } catch (err) {
          console.error('[CARILOKER]', err?.response?.status || err)

          await conn.sendMessage(m.chat, {
              text:
  `❌ Gagal mengambil data loker.

Server sumber sedang tidak dapat diakses.
Coba lagi beberapa saat kemudian.`
          }, { quoted: m })
      }
  }
module.exports = wrapRichbot(pluginConfig, handler)