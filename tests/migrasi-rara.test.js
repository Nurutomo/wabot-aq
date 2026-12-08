// tests/migrasi-rara.test.js — migrasi rara-rewrite (batch 474 file, Fase 7 rewrite).
// 470 file pindah utuh ESM -> CJS ke plugins/<kategori>/ + 3 file hasil GABUNG
// (aturan gabung-duplikat user 2026-11-30): ai/aiset.js (.aiset + .ai-set + .ai,
// basis rara-aiA2-aiset.js), downloader/gdrive.js (lokal + .gddl + fallback unduhan
// langsung), tools/styletext.js (implementasi rara offline + perintah lokal 'style').
// Per file: require OK, handler fungsi, command + tags/help sama seperti sumber.
// + smoke invoke tiap handler dengan mock m/ctx (teks kosong -> jalur usage) dan
// tes perilaku mock untuk gabungan + konflik yang dihapus + aturan Jaky.
//
// Perbaikan kompatibilitas saat migrasi (lihat laporan migrasi-rara):
//  - 25 file: `sock` dari adapter asing tidak ada di dispatcher lokal (hanya `conn`)
//    -> `sock = _sock || conn`.
//  - 38 file: legacy `m` tidak membawa isOwner/isROwner/isAdmin/isBotAdmin/isImage/
//    isVideo/isAudio (bukti: plugins/rpg/ramadhan.js:18) -> disalin dari ctx/mtype
//    di awal handler.
//  - .safemode/.saf dihapus dari owner/toggles.js (bentrok plugins/owner/safemode.js C2).
//  - .bugreport/.bugr dihapus dari search/info.js (bentrok plugins/owner/bugreport.js).
//  - NSFW tetap premium-only (nsfw/nsfw.js); tidak ada file lain dijadikan premium;
//    tidak ada handler.limit baru (aturan limit=2 hanya bila gabung downloader Jaky —
//    tidak ada gabungan semacam itu; gdrive.js memakai limit=true bawaan lokal).
'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')

// [relatif thd plugins/, tags sumber, punya command, punya help]
const FILES = [
  ['ai/agentloop.js', ['ai'], true, true],
  ['ai/ai4chat.js', ['ai'], true, true],
  ['ai/aicard.js', ['ai'], true, true],
  ['ai/aichathistory.js', ['ai'], true, true],
  ['ai/aichatimg.js', ['ai'], true, true],
  ['ai/aiimage.js', ['ai'], true, true],
  ['ai/aiimggen.js', ['ai'], true, true],
  ['ai/aimathv2.js', ['ai'], true, true],
  ['ai/aipr.js', ['ai'], true, true],
  ['ai/airich.js', ['ai'], true, true],
  ['ai/airichgame.js', ['ai'], true, true],
  ['ai/aiset.js', ['ai'], true, true],
  ['ai/aivision.js', ['ai'], true, true],
  ['ai/aivoice.js', ['ai'], true, true],
  ['ai/alyamind.js', ['ai'], true, true],
  ['ai/animetoreal.js', ['ai'], true, true],
  ['ai/autotask.js', ['ai'], true, true],
  ['ai/chatmisc.js', ['ai'], true, true],
  ['ai/chatv2.js', ['ai'], true, true],
  ['ai/claude.js', ['ai'], true, true],
  ['ai/clotheschanger.js', ['ai'], true, true],
  ['ai/coach.js', ['ai'], true, true],
  ['ai/codetools.js', ['ai'], true, true],
  ['ai/dalleai.js', ['ai'], true, true],
  ['ai/debate.js', ['ai'], true, true],
  ['ai/debateai.js', ['ai'], true, true],
  ['ai/dompet.js', ['ai'], true, true],
  ['ai/editimg.js', ['ai'], true, true],
  ['ai/enhance.js', ['ai'], true, true],
  ['ai/faktaai.js', ['ai'], true, true],
  ['ai/freeai.js', ['ai'], true, true],
  ['ai/g4f.js', ['ai'], true, true],
  ['ai/gemvision.js', ['ai'], true, true],
  ['ai/gombal.js', ['ai'], true, true],
  ['ai/googleaimode.js', ['ai'], true, true],
  ['ai/gpt4.js', ['ai'], true, true],
  ['ai/hashtag.js', ['ai'], true, true],
  ['ai/image.js', ['ai'], true, true],
  ['ai/img2style.js', ['ai'], true, true],
  ['ai/imgedit.js', ['ai'], true, true],
  ['ai/interview.js', ['ai'], true, true],
  ['ai/kalori.js', ['ai'], true, true],
  ['ai/kamus.js', ['ai'], true, true],
  ['ai/kuis.js', ['ai'], true, true],
  ['ai/kuroai.js', ['ai'], true, true],
  ['ai/kyio.js', ['ai'], true, true],
  ['ai/leaderboard.js', ['ai'], true, true],
  ['ai/lirik.js', ['ai'], true, true],
  ['ai/local.js', ['ai'], true, true],
  ['ai/mbti.js', ['ai'], true, true],
  ['ai/mercury.js', ['ai'], true, true],
  ['ai/mimpi.js', ['ai'], true, true],
  ['ai/multiai.js', ['ai'], true, true],
  ['ai/nama.js', ['ai'], true, true],
  ['ai/naya.js', ['ai'], true, true],
  ['ai/omnioutfit.js', ['ai'], true, true],
  ['ai/personas.js', ['ai'], true, true],
  ['ai/pollination.js', ['ai'], true, true],
  ['ai/praiseai.js', ['ai'], true, true],
  ['ai/predictionai.js', ['ai'], true, true],
  ['ai/rag.js', ['ai'], true, true],
  ['ai/raraagent.js', ['ai'], true, true],
  ['ai/rarabanana2.js', ['ai'], true, true],
  ['ai/reasonai.js', ['ai'], true, true],
  ['ai/recipeai.js', ['ai'], true, true],
  ['ai/roast.js', ['ai'], true, true],
  ['ai/salaamai.js', ['ai'], true, true],
  ['ai/sarkasai.js', ['ai'], true, true],
  ['ai/sdxl.js', ['ai'], true, true],
  ['ai/spybelanja.js', ['ai'], true, true],
  ['ai/timewarp.js', ['ai'], true, true],
  ['ai/travelai.js', ['ai'], true, true],
  ['ai/tutorai.js', ['ai'], true, true],
  ['ai/txt2img.js', ['ai'], true, true],
  ['ai/workoutai.js', ['ai'], true, true],
  ['ai/writetools.js', ['ai'], true, true],
  ['ai/xemoz.js', ['ai'], true, true],
  ['ai/youtubeairich.js', ['ai'], true, true],
  ['ai/zel1.js', ['ai'], true, true],
  ['ai/zel2.js', ['ai'], true, true],
  ['ai/zel3.js', ['ai'], true, true],
  ['ai/zelhub.js', ['ai'], true, true],
  ['anime/animeInfo.js', ['anime'], true, true],
  ['anime/animeReact.js', ['anime'], true, true],
  ['anime/kyioAnime.js', ['anime', 'kyio'], true, true],
  ['downloader/alldl.js', ['downloader'], true, true],
  ['downloader/alldownloader.js', ['downloader'], true, true],
  ['downloader/an1.js', ['downloader'], true, true],
  ['downloader/downloader.js', ['downloader'], true, true],
  ['downloader/dramabox.js', ['downloader'], true, true],
  ['downloader/gdrive.js', ['downloader'], true, true],
  ['downloader/googlesearch.js', ['downloader'], true, true],
  ['downloader/igv2.js', ['downloader'], true, true],
  ['downloader/instagram.js', ['downloader'], true, true],
  ['downloader/kyio.js', ['downloader'], true, true],
  ['downloader/lahelu.js', ['downloader'], true, true],
  ['downloader/mori.js', ['downloader'], true, true],
  ['downloader/mp4.js', ['downloader'], true, true],
  ['downloader/songs.js', ['downloader'], true, true],
  ['downloader/spotifyplay.js', ['downloader'], true, true],
  ['downloader/terabox.js', ['downloader'], true, true],
  ['downloader/tiktokv2.js', ['downloader'], true, true],
  ['downloader/tiktokv3.js', ['downloader'], true, true],
  ['downloader/tiktokv4.js', ['downloader'], true, true],
  ['econ/beli2.js', ['market'], true, true],
  ['econ/store.js', ['store'], true, true],
  ['econ/storefront.js', ['store'], true, true],
  ['fun/anon.js', ['fun'], true, true],
  ['fun/cek.js', ['fun'], true, true],
  ['fun/confess.js', ['fun'], true, true],
  ['fun/couple.js', ['fun'], true, true],
  ['fun/food.js', ['food'], true, true],
  ['fun/funtextA.js', ['fun'], true, true],
  ['fun/funtextB.js', ['fun'], true, true],
  ['fun/kyiofun.js', ['fun'], true, true],
  ['fun/meme.js', ['fun'], true, true],
  ['fun/misc.js', ['fun'], true, true],
  ['game/games-kyio.js', ['game'], true, true],
  ['game/games-mini.js', ['fun', 'game'], true, true],
  ['group/admin.js', ['group'], true, true],
  ['group/anti.js', ['group'], true, true],
  ['group/auto.js', ['group'], true, true],
  ['group/automeme.js', ['group'], true, true],
  ['group/games.js', ['group'], true, true],
  ['group/member.js', ['group'], true, true],
  ['group/social.js', ['group'], true, true],
  ['info/case.js', ['info'], true, true],
  ['internet/mapss.js', ['browser'], true, true],
  ['internet/web.js', ['browser'], true, true],
  ['main/about.js', ['main'], true, true],
  ['main/autocleancache.js', ['bot'], true, true],
  ['main/bataldaftar.js', ['user'], true, true],
  ['main/bootdoctor.js', ['bot'], true, true],
  ['main/botdoctor.js', ['bot'], true, true],
  ['main/buycash.js', ['main'], true, true],
  ['main/buycinta.js', ['main'], true, true],
  ['main/buydiamond.js', ['main'], true, true],
  ['main/buygems.js', ['main'], true, true],
  ['main/buyharta.js', ['main'], true, true],
  ['main/buytokens.js', ['main'], true, true],
  ['main/doctor.js', ['bot'], true, true],
  ['main/index.js', ['bot'], true, true],
  ['main/info.js', ['main'], true, true],
  ['main/koinuser.js', ['user'], true, true],
  ['maker/kyioimage.js', ['maker'], true, true],
  ['maker/kyiomaker.js', ['maker'], true, true],
  ['maker/maker.js', ['maker'], true, true],
  ['nsfw/nsfw.js', ['nsfw'], true, true],
  ['owner/access.js', ['owner'], true, true],
  ['owner/alwaysonline.js', ['owner'], true, true],
  ['owner/assets.js', ['owner'], true, true],
  ['owner/audiomenu.js', ['owner'], true, true],
  ['owner/autoapicheck.js', ['owner'], true, true],
  ['owner/autobc.js', ['owner'], true, true],
  ['owner/autochurn.js', ['owner'], true, true],
  ['owner/autoconflict.js', ['owner'], true, true],
  ['owner/autocontent.js', ['owner'], true, true],
  ['owner/autofailover.js', ['owner'], true, true],
  ['owner/autohealth.js', ['owner'], true, true],
  ['owner/autojoin.js', ['owner'], true, true],
  ['owner/autolang.js', ['owner'], true, true],
  ['owner/autoplugin.js', ['owner'], true, true],
  ['owner/autopredict.js', ['owner'], true, true],
  ['owner/autoreact.js', ['owner'], true, true],
  ['owner/autoreengage.js', ['owner'], true, true],
  ['owner/autorefill.js', ['owner'], true, true],
  ['owner/autorenewal.js', ['owner'], true, true],
  ['owner/autoreport.js', ['owner'], true, true],
  ['owner/autoresource.js', ['owner'], true, true],
  ['owner/autosmartmod.js', ['owner'], true, true],
  ['owner/autosmartwelcome.js', ['owner'], true, true],
  ['owner/autostatus.js', ['owner'], true, true],
  ['owner/autosummary.js', ['owner'], true, true],
  ['owner/autoulah.js', ['owner'], true, true],
  ['owner/autoweeklyreport.js', ['owner'], true, true],
  ['owner/blacklist.js', ['owner'], true, true],
  ['owner/block2.js', ['owner'], true, true],
  ['owner/channelhub.js', ['owner'], true, true],
  ['owner/channelid.js', ['owner'], true, true],
  ['owner/cheatrpg.js', ['owner'], true, true],
  ['owner/connlog.js', ['owner'], true, true],
  ['owner/lab.js', ['owner'], true, true],
  ['owner/loker.js', ['owner'], true, true],
  ['owner/memwatch.js', ['owner'], true, true],
  ['owner/menu.js', ['owner'], true, true],
  ['owner/monitor.js', ['owner'], true, true],
  ['owner/panel.js', ['panel'], true, true],
  ['owner/rentauto.js', ['owner'], true, true],
  ['owner/setchannel.js', ['owner'], true, true],
  ['owner/setnotfound.js', ['owner'], true, true],
  ['owner/setujugabung.js', ['owner'], true, true],
  ['owner/sewa.js', ['owner'], true, true],
  ['owner/statuspost.js', ['owner'], true, true],
  ['owner/statussave.js', ['owner'], true, true],
  ['owner/store-orders.js', ['owner'], true, true],
  ['owner/switch.js', ['owner'], true, true],
  ['owner/thumbset.js', ['owner'], true, true],
  ['owner/toggles.js', ['owner'], true, true],
  ['owner/topup.js', ['owner'], true, true],
  ['owner/weather.js', ['owner'], true, true],
  ['owner/webpanel.js', ['owner'], true, true],
  ['owner/whois.js', ['owner'], true, true],
  ['random/anniversary.js', ['couple'], true, true],
  ['random/bucinv2.js', ['couple'], true, true],
  ['random/primbon-fengshui.js', ['primbon'], true, true],
  ['random/primbon.js', ['primbon'], true, true],
  ['religi/doa.js', ['islami'], true, true],
  ['religi/hadith.js', ['islami'], true, true],
  ['religi/islami.js', ['islami'], true, true],
  ['religi/kyioislamic.js', ['islami'], true, true],
  ['religi/quran.js', ['islami'], true, true],
  ['religi/sholat.js', ['islami'], true, true],
  ['rpg/adventure-activities.js', ['rpg'], true, true],
  ['rpg/arena.js', ['rpg'], true, true],
  ['rpg/arenav3.js', ['rpg'], true, true],
  ['rpg/blackinvest.js', ['rpg'], true, true],
  ['rpg/blessnpc.js', ['rpg'], true, true],
  ['rpg/buff.js', ['rpg'], true, true],
  ['rpg/buyrpg.js', ['rpg'], true, true],
  ['rpg/cintainfo.js', ['rpg'], true, true],
  ['rpg/codex.js', ['rpg'], true, true],
  ['rpg/codexitem.js', ['rpg'], true, true],
  ['rpg/combat.js', ['rpg'], true, true],
  ['rpg/combatmod.js', ['rpg'], true, true],
  ['rpg/combo.js', ['rpg'], true, true],
  ['rpg/cookrpg.js', ['rpg'], true, true],
  ['rpg/core.js', ['rpg'], true, true],
  ['rpg/couplewar.js', ['rpg'], true, true],
  ['rpg/cowboyduel.js', ['rpg'], true, true],
  ['rpg/craft.js', ['rpg'], true, true],
  ['rpg/darkmode.js', ['rpg'], true, true],
  ['rpg/debuff.js', ['rpg'], true, true],
  ['rpg/dibalikdapur.js', ['rpg'], true, true],
  ['rpg/diceroll.js', ['rpg'], true, true],
  ['rpg/distortion.js', ['rpg'], true, true],
  ['rpg/economy.js', ['rpg'], true, true],
  ['rpg/finaltrial.js', ['rpg'], true, true],
  ['rpg/fortify.js', ['rpg'], true, true],
  ['rpg/fortune.js', ['rpg'], true, true],
  ['rpg/gbank.js', ['rpg'], true, true],
  ['rpg/huntwild.js', ['rpg'], true, true],
  ['rpg/itemuse.js', ['rpg'], true, true],
  ['rpg/levelinfo.js', ['rpg'], true, true],
  ['rpg/lore.js', ['rpg'], true, true],
  ['rpg/maprpg.js', ['rpg'], true, true],
  ['rpg/market.js', ['rpg'], true, true],
  ['rpg/medal.js', ['rpg'], true, true],
  ['rpg/mutate.js', ['rpg'], true, true],
  ['rpg/narrator.js', ['rpg'], true, true],
  ['rpg/npc.js', ['rpg'], true, true],
  ['rpg/party.js', ['rpg'], true, true],
  ['rpg/passive.js', ['rpg'], true, true],
  ['rpg/patrol.js', ['rpg'], true, true],
  ['rpg/putusmatch.js', ['rpg'], true, true],
  ['rpg/questmap.js', ['rpg'], true, true],
  ['rpg/rebirth.js', ['rpg'], true, true],
  ['rpg/reincarnate.js', ['rpg'], true, true],
  ['rpg/resetlevel.js', ['rpg'], true, true],
  ['rpg/riddlerpg.js', ['rpg'], true, true],
  ['rpg/rift.js', ['rpg'], true, true],
  ['rpg/roleplay.js', ['rpg'], true, true],
  ['rpg/rpgcouple.js', ['rpg'], true, true],
  ['rpg/rpgkencan.js', ['rpg'], true, true],
  ['rpg/rpgnikah.js', ['rpg'], true, true],
  ['rpg/savepoint.js', ['rpg'], true, true],
  ['rpg/scout.js', ['rpg'], true, true],
  ['rpg/selectskill.js', ['rpg'], true, true],
  ['rpg/shoprpg.js', ['rpg'], true, true],
  ['rpg/slotmachine.js', ['rpg'], true, true],
  ['rpg/soulmatematch.js', ['rpg'], true, true],
  ['rpg/spirit.js', ['rpg'], true, true],
  ['rpg/stashall.js', ['rpg'], true, true],
  ['rpg/stat.js', ['rpg'], true, true],
  ['rpg/talent.js', ['rpg'], true, true],
  ['rpg/timetravel.js', ['rpg'], true, true],
  ['rpg/trading.js', ['rpg'], true, true],
  ['rpg/transfergold.js', ['rpg'], true, true],
  ['rpg/travel.js', ['rpg'], true, true],
  ['rpg/truthordarev2.js', ['rpg'], true, true],
  ['rpg/typingrace.js', ['rpg'], true, true],
  ['rpg/ward.js', ['rpg'], true, true],
  ['rpg/weathersystem.js', ['rpg'], true, true],
  ['rpg/working.js', ['rpg'], true, true],
  ['rpg/worldevent.js', ['rpg'], true, true],
  ['rpg/zombieevent.js', ['rpg'], true, true],
  ['search/bola.js', ['search'], true, true],
  ['search/info.js', ['search'], true, true],
  ['search/kyioSearch.js', ['search', 'info', 'kyio'], true, true],
  ['search/media.js', ['search'], true, true],
  ['search/news.js', ['search'], true, true],
  ['search/sapi.js', ['search'], true, true],
  ['search/search.js', ['search'], true, true],
  ['search/stalk.js', ['search'], true, true],
  ['search/weather.js', ['search'], true, true],
  ['search/zelDetail.js', ['search'], true, true],
  ['search/zelInfo.js', ['search'], true, true],
  ['search/zelSearch.js', ['search'], true, true],
  ['search/zlokal.js', ['search'], true, true],
  ['sticker/brat.js', ['sticker'], true, true],
  ['sticker/stickergen.js', ['sticker'], true, true],
  ['tools/aianchor.js', ['smart'], true, true],
  ['tools/aiarisan.js', ['smart'], true, true],
  ['tools/aicode.js', ['smart'], true, true],
  ['tools/aidoc.js', ['smart'], true, true],
  ['tools/aiexpense.js', ['smart'], true, true],
  ['tools/aifatwa.js', ['smart'], true, true],
  ['tools/aigift.js', ['smart'], true, true],
  ['tools/aihabit.js', ['smart'], true, true],
  ['tools/aihadith.js', ['smart'], true, true],
  ['tools/ailearn.js', ['smart'], true, true],
  ['tools/aimeeting.js', ['smart'], true, true],
  ['tools/aimentor.js', ['smart'], true, true],
  ['tools/aipoll.js', ['smart'], true, true],
  ['tools/aiquran.js', ['smart'], true, true],
  ['tools/aiwrite.js', ['other'], true, true],
  ['tools/aksi.js', ['smart'], true, true],
  ['tools/alarm.js', ['utility'], true, true],
  ['tools/animeimg.js', ['tools'], true, true],
  ['tools/animevoice.js', ['tools'], true, true],
  ['tools/antispam.js', ['tools'], true, true],
  ['tools/antispamdm.js', ['tools'], true, true],
  ['tools/antispamfitur.js', ['tools'], true, true],
  ['tools/arsipfile.js', ['tools'], true, true],
  ['tools/astrologi.js', ['smart'], true, true],
  ['tools/asupan-ai.js', ['asupan'], true, true],
  ['tools/audioconvert.js', ['tools'], true, true],
  ['tools/audioeq.js', ['tools'], true, true],
  ['tools/audiofade.js', ['tools'], true, true],
  ['tools/audiofun.js', ['tools'], true, true],
  ['tools/audioloop.js', ['tools'], true, true],
  ['tools/audiomerge.js', ['tools'], true, true],
  ['tools/audionormalize.js', ['tools'], true, true],
  ['tools/audiopitch.js', ['tools'], true, true],
  ['tools/audiospeed.js', ['tools'], true, true],
  ['tools/audiosplit.js', ['tools'], true, true],
  ['tools/audiovol.js', ['tools'], true, true],
  ['tools/autoabsen.js', ['smart'], true, true],
  ['tools/autobirthday.js', ['smart'], true, true],
  ['tools/autocountdown.js', ['smart'], true, true],
  ['tools/autodigest.js', ['smart'], true, true],
  ['tools/autoevent.js', ['smart'], true, true],
  ['tools/autofactcheck.js', ['smart'], true, true],
  ['tools/autoholiday.js', ['smart'], true, true],
  ['tools/autolanguage.js', ['smart'], true, true],
  ['tools/automilestone.js', ['smart'], true, true],
  ['tools/autopulse.js', ['smart'], true, true],
  ['tools/autoquote.js', ['smart'], true, true],
  ['tools/autorekap.js', ['smart'], true, true],
  ['tools/autostreak.js', ['smart'], true, true],
  ['tools/autosurvey.js', ['smart'], true, true],
  ['tools/autotodo.js', ['smart'], true, true],
  ['tools/barista.js', ['smart'], true, true],
  ['tools/beasiswa.js', ['education'], true, true],
  ['tools/blinddate.js', ['smart'], true, true],
  ['tools/bookclub.js', ['smart'], true, true],
  ['tools/botmood.js', ['smart'], true, true],
  ['tools/bratvideo.js', ['tools'], true, true],
  ['tools/breachcheck.js', ['tools'], true, true],
  ['tools/breathing.js', ['smart'], true, true],
  ['tools/briefing.js', ['other'], true, true],
  ['tools/bucketlist.js', ['smart'], true, true],
  ['tools/carijurnal.js', ['education'], true, true],
  ['tools/certcompare.js', ['tools'], true, true],
  ['tools/chart.js', ['tools'], true, true],
  ['tools/confess2.js', ['confess menfess'], true, true],
  ['tools/couple.js', ['other'], true, true],
  ['tools/cron.js', ['tools'], true, true],
  ['tools/crowdfund.js', ['smart'], true, true],
  ['tools/cryptoalert.js', ['tools'], true, true],
  ['tools/css.js', ['tools'], true, true],
  ['tools/define.js', ['tools'], true, true],
  ['tools/diff.js', ['tools'], true, true],
  ['tools/digipulsa.js', ['tools'], true, true],
  ['tools/direction.js', ['tools'], true, true],
  ['tools/doggo.js', ['misc'], true, true],
  ['tools/doh.js', ['tools'], true, true],
  ['tools/domaincheck.js', ['tools'], true, true],
  ['tools/edu-siswa.js', ['education'], true, true],
  ['tools/edu-tulis.js', ['other'], true, true],
  ['tools/edulb.js', ['education'], true, true],
  ['tools/emailguard.js', ['tools'], true, true],
  ['tools/emergency.js', ['smart'], true, true],
  ['tools/essay.js', ['education'], true, true],
  ['tools/extracttext.js', ['tools'], true, true],
  ['tools/fixupx.js', ['tools'], true, true],
  ['tools/fmpulsa.js', ['tools'], true, true],
  ['tools/fontstyle.js', ['tools'], true, true],
  ['tools/ftoolascii.js', ['tools'], true, true],
  ['tools/ftoolbase32.js', ['tools'], true, true],
  ['tools/ftoolcount.js', ['tools'], true, true],
  ['tools/ftooldedup.js', ['tools'], true, true],
  ['tools/ftooldurasi.js', ['tools'], true, true],
  ['tools/ftoolemoji.js', ['tools'], true, true],
  ['tools/ftooljwt.js', ['tools'], true, true],
  ['tools/ftoolnato.js', ['tools'], true, true],
  ['tools/ftoolnumberwords.js', ['tools'], true, true],
  ['tools/ftoolreplace.js', ['tools'], true, true],
  ['tools/ftoolreverse.js', ['tools'], true, true],
  ['tools/ftoolrot13.js', ['tools'], true, true],
  ['tools/ftoolslugify.js', ['tools'], true, true],
  ['tools/ftoolsortlines.js', ['tools'], true, true],
  ['tools/ftoolstriptags.js', ['tools'], true, true],
  ['tools/ftooltextfreq.js', ['tools'], true, true],
  ['tools/ftooltexthex.js', ['tools'], true, true],
  ['tools/ftooltextrepeat.js', ['tools'], true, true],
  ['tools/ftoolurlcode.js', ['tools'], true, true],
  ['tools/ftooluuid.js', ['tools'], true, true],
  ['tools/gameprice.js', ['tools'], true, true],
  ['tools/ganalytics.js', ['smart'], true, true],
  ['tools/geocode.js', ['tools'], true, true],
  ['tools/gradient.js', ['tools'], true, true],
  ['tools/grouppet.js', ['smart'], true, true],
  ['tools/headerscan.js', ['tools'], true, true],
  ['tools/htmlgames.js', ['html'], true, true],
  ['tools/imagetext.js', ['tools'], true, true],
  ['tools/imgcompress.js', ['tools'], true, true],
  ['tools/imgmotion.js', ['tools'], true, true],
  ['tools/imgupscale.js', ['tools'], true, true],
  ['tools/kalkulatur.js', ['tools'], true, true],
  ['tools/kamus.js', ['education'], true, true],
  ['tools/kontrak.js', ['tools'], true, true],
  ['tools/konversi.js', ['education'], true, true],
  ['tools/kop.js', ['tools'], true, true],
  ['tools/kyio.js', ['tools'], true, true],
  ['tools/life.js', ['utility'], true, true],
  ['tools/linkscanner.js', ['tools'], true, true],
  ['tools/location.js', ['tools'], true, true],
  ['tools/media.js', ['tools'], true, true],
  ['tools/memegen.js', ['tools'], true, true],
  ['tools/metatag.js', ['tools'], true, true],
  ['tools/mlhero.js', ['misc'], true, true],
  ['tools/msgschedule.js', ['tools'], true, true],
  ['tools/nikparser2.js', ['tools'], true, true],
  ['tools/nokossmm.js', ['tools'], true, true],
  ['tools/obfuscate.js', ['tools'], true, true],
  ['tools/pdftoimg.js', ['tools'], true, true],
  ['tools/photoA.js', ['tools'], true, true],
  ['tools/photoB.js', ['tools'], true, true],
  ['tools/provsmm.js', ['tools'], true, true],
  ['tools/qrgen.js', ['tools'], true, true],
  ['tools/secretmsg.js', ['other'], true, true],
  ['tools/smartfun.js', ['other'], true, true],
  ['tools/smarttext.js', ['smart'], true, true],
  ['tools/smmmenu.js', ['tools'], true, true],
  ['tools/soal.js', ['education'], true, true],
  ['tools/spell.js', ['tools'], true, true],
  ['tools/styletext.js', ['tools'], true, true],
  ['tools/surat.js', ['tools'], true, true],
  ['tools/text.js', ['tools'], true, true],
  ['tools/text2image.js', ['tools'], true, true],
  ['tools/tgid.js', ['telegram'], true, true],
  ['tools/timemachine.js', ['smart'], true, true],
  ['tools/toko.js', ['other'], true, true],
  ['tools/totp.js', ['tools'], true, true],
  ['tools/transdoc.js', ['tools'], true, true],
  ['tools/transfoto.js', ['tools'], true, true],
  ['tools/tribe.js', ['other'], true, true],
  ['tools/ua.js', ['tools'], true, true],
  ['tools/ukt.js', ['education'], true, true],
  ['tools/undrsmm.js', ['tools'], true, true],
  ['tools/upload-tmpfiles.js', ['tools'], true, true],
  ['tools/user.js', ['other'], true, true],
  ['tools/voicechanger-rvc.js', ['tools'], true, true],
  ['tools/volume.js', ['misc'], true, true],
  ['tools/wallhaven.js', ['tools'], true, true],
  ['tools/web.js', ['other'], true, true],
  ['tools/webwatch.js', ['tools'], true, true],
  ['tools/wheel.js', ['other'], true, true],
  ['tools/wordchain.js', ['other'], true, true],
  ['tools/ztools.js', ['tools'], true, true],
  ['tools/ztools2.js', ['tools'], true, true],
  ['voice/kyiotts.js', ['tts'], true, true],
  ['voice/tts.js', ['tts'], true, true],
]


global.db = {
  data: {
    users: {
      '6280000000000@s.whatsapp.net': {
        exp: 0, level: 1, money: 10000, limit: 10, name: 'Tes',
        registered: true, premium: false,
      },
    },
    chats: { '6280000000000@s.whatsapp.net': {}, '120363000000000000@g.us': {} },
    settings: {},
  },
}
global.owner = [['6280000000000']]
global.multiplier = 1

function mockConn() {
  const sent = []
  const conn = {
    sent,
    sendMessage: async (...a) => { sent.push(['sendMessage', ...a]); return {} },
    sendFile: async (...a) => { sent.push(['sendFile', ...a]); return {} },
    reply: async (...a) => { sent.push(['reply', ...a]); return {} },
    downloadMedia: async () => Buffer.from('fake-media'),
    getName: () => 'Tes',
    user: { jid: '6280000000000@s.whatsapp.net' },
    sock: null,
  }
  return conn
}

function mockM(cmd) {
  const replies = []
  const m = {
    chat: '6280000000000@s.whatsapp.net',
    sender: '6280000000000@s.whatsapp.net',
    key: { id: 'test-key', remoteJid: '6280000000000@s.whatsapp.net', fromMe: false },
    text: '',
    body: '',
    mtype: 'conversation',
    msg: {},
    isGroup: false,
    fromMe: false,
    pushName: 'Tes',
    mentionedJid: [],
    quoted: null,
    _replies: replies,
    reply: async (text) => { replies.push(text); return {} },
    download: async () => Buffer.from('fake-media'),
  }
  return m
}

function mockCtx(conn, cmd) {
  return {
    conn, sock: conn,
    text: '', command: cmd, usedPrefix: '.',
    args: [], _args: [], noPrefix: '',
    isOwner: true, isROwner: false, isAdmin: false, isBotAdmin: false,
    isPrems: false, isStaff: false,
    user: {}, bot: {}, participants: [], groupMetadata: {},
    chatUpdate: {},
  }
}

function firstCommand(h) {
  if (Array.isArray(h.command)) return h.command.find((c) => typeof c === 'string') || ''
  if (typeof h.command === 'string') return h.command
  return ''
}

function load(rel) {
  return require(path.join(__dirname, '..', 'plugins', ...rel.split('/')))
}

test('rara: semua file termuat + metadata handler valid', () => {
  const bad = []
  for (const [rel, tags, hasCmd, hasHelp] of FILES) {
    let h
    try {
      h = load(rel)
    } catch (e) {
      bad.push(`${rel}: require gagal: ${e.message}`)
      continue
    }
    if (typeof h !== 'function') { bad.push(`${rel}: handler bukan fungsi`); continue }
    const cmd = h.command
    const cmdOk = (Array.isArray(cmd) && cmd.length > 0 && cmd.every((c) => typeof c === 'string' || c instanceof RegExp))
      || cmd instanceof RegExp || typeof cmd === 'string'
    if (hasCmd && !cmdOk) bad.push(`${rel}: handler.command tidak valid: ${String(cmd)}`)
    if (!Array.isArray(h.tags) || !h.tags.length) bad.push(`${rel}: handler.tags kosong`)
    else if (JSON.stringify([...h.tags].sort()) !== JSON.stringify([...tags].sort())) bad.push(`${rel}: tags berubah (${JSON.stringify(h.tags)} != ${JSON.stringify(tags)})`)
    if (hasHelp && !Array.isArray(h.help)) bad.push(`${rel}: handler.help bukan array`)
  }
  assert.deepEqual(bad, [], `metadata gagal (${bad.length}):\n` + bad.slice(0, 20).join('\n'))
})

test('rara: smoke invoke tiap handler (teks kosong, mock m/ctx)', async () => {
  // Handler yang SELALU memanggil jaringan tanpa jalur usage (by design):
  //  - tools/aksi.js: .aksi langsung minta cerita ke AI (Pollinations, timeout 90 dtk).
  //  - tools/asupan-ai.js: tiap command langsung generate gambar (Pollinations).
  //  - main/bootdoctor.js: tanpa argumen langsung mem-probe 8 endpoint (timeout 20 dtk/probe).
  //  - tools/gameprice.js: command tanpa argumen, langsung ambil deal CheapShark + thumbnail.
  //  - tools/beasiswa.js: tanpa argumen langsung cari "beasiswa Indonesia terbaru"
  //    (API beasiswaindonesia + DuckDuckGo HTML, timeout 20-25 dtk).
  // Keempatnya tidak di-smoke-invoke (panggilan jaringannya menahan event loop sampai
  // timeout puluhan detik dan memperlambat suite); cakupan mereka: require + metadata
  // di tes pertama. Timeout file lain tetap menggagalkan tes.
  // [Audit 2026-12-05] search/bola.js ditambahkan: handler langsung menembak
  // ESPN (site.api.espn.com) tanpa jalur usage, sama seperti bootdoctor/gameprice/beasiswa.
  // Tanpa dikecualikan, smoke 3 dtk gagal acak saat respons ESPN lambat.
  // [Audit 2026-12-05] search/news.js ditambahkan: tanpa argumen langsung
  // mengambil RSS Google News, sama seperti search/bola.js — smoke 3 dtk bisa
  // timeout acak saat jaringan lambat (bukan crash plugin).
  const SKIP_SMOKE = new Set(['tools/aksi.js', 'tools/asupan-ai.js', 'main/bootdoctor.js', 'tools/gameprice.js', 'tools/beasiswa.js', 'search/bola.js', 'search/news.js'])
  const crashed = []
  const timedOut = []
  const errored = []
  for (const [rel] of FILES) {
    if (SKIP_SMOKE.has(rel)) continue
    let h
    try {
      h = load(rel)
    } catch {
      continue // sudah dilaporkan tes metadata
    }
    const cmd = firstCommand(h)
    const m = mockM(cmd)
    const conn = mockConn()
    const ctx = mockCtx(conn, cmd)
    let timer
    try {
      await Promise.race([
        Promise.resolve().then(() => h(m, ctx)),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('__SMOKE_TIMEOUT__')), 3000) }),
      ])
    } catch (e) {
      if (e && e.message === '__SMOKE_TIMEOUT__') timedOut.push(rel)
      else if (e instanceof TypeError || e instanceof ReferenceError) crashed.push(`${rel}: ${e.constructor.name}: ${e.message}`)
      else errored.push(`${rel}: ${typeof e === 'string' ? e : (e && e.message) || String(e)}`.slice(0, 160))
    } finally {
      clearTimeout(timer)
    }
  }
  if (timedOut.length) console.warn(`[migrasi-rara] smoke timeout (${timedOut.length}): ${timedOut.slice(0, 20).join(', ')}`)
  if (errored.length) console.warn(`[migrasi-rara] smoke berakhir error non-kritis (${errored.length}) — cth: ${errored.slice(0, 5).join(' | ')}`)
  assert.deepEqual(crashed, [], `smoke crash (${crashed.length}):\n` + crashed.slice(0, 20).join('\n'))
  assert.equal(timedOut.length, 0, `smoke timeout (${timedOut.length}): ${timedOut.slice(0, 20).join(', ')}`)
})

test('rara gabung: ai/aiset.js berisi ketiga perintah + owner', async () => {
  const h = load('ai/aiset.js')
  assert.ok(h.command.includes('aiset'))
  assert.ok(h.command.includes('ai-set'))
  assert.ok(h.command.includes('ai'))
  assert.equal(h.owner, true)
  const m = mockM('aiset')
  await h(m, mockCtx(mockConn(), 'aiset'))
  assert.equal(m._replies.length, 1)
  assert.match(String(m._replies[0]), /Pengaturan AI/)
})

test('rara konflik: owner/toggles.js tidak lagi punya safemode', () => {
  const h = load('owner/toggles.js')
  assert.ok(!h.command.includes('safemode'))
  assert.ok(!h.command.includes('saf'))
})

test('rara konflik: search/info.js tidak lagi punya bugreport', () => {
  const h = load('search/info.js')
  assert.ok(!h.command.includes('bugreport'))
  assert.ok(!h.command.includes('bugr'))
})

test('rara gabung: downloader/gdrive.js menjawab gddl + perintah lokal', async () => {
  const h = load('downloader/gdrive.js')
  assert.match('gddl', h.command)
  assert.match('gdrive', h.command)
  const m = mockM('gddl')
  await h(m, { conn: mockConn(), text: 'bukan-link', usedPrefix: '.', command: 'gddl' })
  assert.equal(m._replies.length, 1)
  assert.match(String(m._replies[0]), /drive\.google\.com/)
})

test('rara gabung: tools/styletext.js menjawab style + styletext', async () => {
  const h = load('tools/styletext.js')
  assert.ok(h.command.includes('style'))
  assert.ok(h.command.includes('styletext'))
  assert.ok(h.command.includes('styl'))
  const m = mockM('style')
  await h(m, { conn: mockConn(), text: 'halo', usedPrefix: '.', command: 'style' })
  assert.equal(m._replies.length, 1)
  assert.match(String(m._replies[0]), /bold:/)
})

test('rara jaky: NSFW tetap premium, tidak ada file lain dijadikan premium', () => {
  const bad = []
  for (const [rel] of FILES) {
    const h = load(rel)
    if (h.premium && rel !== 'nsfw/nsfw.js') bad.push(`${rel}: premium=true (bukan NSFW)`)
  }
  assert.deepEqual(bad, [], bad.join('\n'))
  const nsfw = load('nsfw/nsfw.js')
  assert.equal(nsfw.premium, true)
  assert.deepEqual([...nsfw.command].sort(), ['animespank', 'gasm', 'nms'])
})

test('rara jaky: tidak ada handler.limit baru di batch ini', () => {
  const bad = []
  for (const [rel] of FILES) {
    const h = load(rel)
    // pengecualian: downloader/gdrive.js memakai handler.limit=true bawaan lokal (pra-migrasi)
    if (h.limit !== undefined && rel !== 'downloader/gdrive.js') bad.push(`${rel}: handler.limit=${h.limit}`)
  }
  assert.deepEqual(bad, [], bad.join('\n'))
})

test('rara aset: tools/htmlgames.js mengirim dokumen Dino dari subfolder lokal', async () => {
  const h = load('tools/htmlgames.js')
  const m = mockM('htmldino')
  const conn = mockConn()
  await h(m, mockCtx(conn, 'htmldino'))
  const doc = conn.sent.find((s) => s[0] === 'sendMessage' && s[2] && s[2].document)
  assert.ok(doc, 'htmldino harus mengirim document via sock.sendMessage')
  assert.equal(doc[2].fileName, 'rara-otherA-dino.html')
  assert.ok(Buffer.isBuffer(doc[2].document) && doc[2].document.length > 500)
})

test('rara sock: freeai jalan tanpa sock di ctx (hanya conn)', async () => {
  const h = load('ai/freeai.js')
  const m = mockM('freeai')
  const ctx = mockCtx(mockConn(), 'freeai')
  delete ctx.sock // dispatcher lokal tidak menyediakan sock
  await h(m, ctx)
  assert.equal(m._replies.length, 1)
  assert.match(String(m._replies[0]), /Contoh:/)
})

test('rara msync: aiset lolos gate owner via ctx.isOwner', async () => {
  const h = load('ai/aiset.js')
  const m = mockM('aiset') // m tanpa isOwner (legacy m tidak membawanya)
  const ctx = mockCtx(mockConn(), 'aiset') // ctx.isOwner = true
  await h(m, ctx)
  assert.equal(m._replies.length, 1)
  assert.match(String(m._replies[0]), /Pengaturan AI/)
})
