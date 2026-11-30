// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/src/scraper/img2prompt.js -> lib/xorizn/img2prompt.js.
// Format sumber: export-other; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const axios = require('axios');
const fs = require('fs');
async function imgtoprompt(media){
  try{
    const base64 = fs.readFileSync(media).toString('base64')

    const r = await axios.post(
      'https://imageprompt.org/api/ai/prompts/image',
      {
        base64Url: `data:image/webp;base64,${base64}`,
        imageModelId: 0,
        language: 'en'
      },
      {
        headers:{
          'User-Agent':'Mozilla/5.0 (Linux; Android 10)',
          'Content-Type':'application/json',
          origin:'https://imageprompt.org',
          referer:'https://imageprompt.org/image-to-prompt'
        }
      }
    )

    return {
      prompt: r.data.prompt,
      generatedAt: r.data.generatedAt
    }

  }catch(e){
    return { status:'eror', msg: e.message }
  }
}

module.exports = imgtoprompt;
