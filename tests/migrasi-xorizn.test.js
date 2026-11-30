// tests/migrasi-xorizn.test.js — migrasi xorizn-bot (523 file ESM -> CJS).
// 487 plugin -> plugins/<kategori>/ (pluginConfig via wrapRichbot dari
// lib/richbot-wrap.js — verbatim normalizeRichbotModule adapter; handler.command
// dikonversi langsung) + 36 lib bersama -> lib/xorizn/. Per file: require OK,
// handler fungsi, command + tags sama seperti sumber. + tes perilaku mock
// (tanpa jaringan / WA live) + tes folder foreign kosong dari .js aktif.
'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

// shim database minimal untuk plugin xorizn (global.db target)
global.db = global.db || { data: { users: {}, chats: {} } }
global.db.data.users = global.db.data.users || {}
global.db.data.chats = global.db.data.chats || {}

// [relatif thd plugins/, tags, punya command, daftar perintah (pluginConfig: name+alias;
//  handler.command regex: [] bila pola regex kompleks — cukup cek handler.command ada)]
const FILES = [
  ["ai/ai-leaderboard.js", ["ai"], true, ["ai-leaderboard", "aibd", "aiboard", "ailb", "aileaderboard", "ard", "ldrb", "lm", "lmarena"]],
  ["ai/aijavascript.js", ["ai"], true, ["aihtml", "aij", "aijavascript", "aijs"]],
  ["ai/luffy_ai.js", ["ai"], true, ["luf", "luffy", "luffyai", "monk", "monkeydluffy", "mug", "mugiwara"]],
  ["ai/muslimai.js", ["ai"], true, ["isi", "islamai", "musl", "muslimai", "qai", "quranai"]],
  ["ai/orbit-ai.js", ["ai"], true, ["orb", "orbi", "orbit", "orbit-ai", "orbitai"]],
  ["ai/sologo.js", ["ai"], true, ["ailogo", "bikinlogo", "bkn", "sologo"]],
  ["ai/xorizn-ai.js", ["ai"], true, ["xa", "xo", "xorizn", "xorizn-ai", "xoriznai"]],
  ["ai/zenith-ai.js", ["ai"], true, ["zen", "zeni", "zenith", "zenith-ai", "zenithai"]],
  ["anime/anime-bacakomik.js", ["anime"], true, ["bacakomik", "bck", "kmk", "komi", "komik", "komikpopuler", "komiksearch"]],
  ["anime/anime-bluearchive.js", ["anime"], true, []],
  ["anime/anime-ongoing.js", ["anime"], true, ["ong", "ongoing"]],
  ["anime/animedl.js", ["anime"], true, ["and", "anime-download", "animedl", "animedownload", "dla", "dlanime", "nmdl", "nmdw"]],
  ["anime/animenotif.js", ["anime"], true, ["anf", "animenotif"]],
  ["anime/anischedule.js", ["anime"], true, ["animeday", "animejadwal", "anis", "anischedule", "jadwalanime", "jae", "nmdy", "nmjd"]],
  ["anime/konachan.js", ["anime"], true, ["knch", "knm", "knsr", "kona", "konachan", "konaimg", "konasearch"]],
  ["anime/kusonime.js", ["anime"], true, ["anh", "animebatch", "animeku", "aniu", "kus", "kusonime", "nimeku"]],
  ["anime/rekomanime.js", ["anime"], true, ["anime-rekom", "nmrk", "reka", "rekanime", "reko", "rekom-anime"]],
  ["anime/tokusatsu.js", ["anime"], true, ["tks", "toku", "tokusatsu"]],
  ["anime/topanime.js", ["anime"], true, ["top-anime", "topanime", "tpn", "tpnm", "waif", "waifutop"]],
  ["anime/wuwa.js", ["anime"], true, ["ws", "wu", "wut", "wutheringwaves", "wuwa", "wuwa-sheets", "wuwasheet"]],
  ["audio/apulsator.js", ["audio"], true, ["apu", "apulsator"]],
  ["audio/audio.js", ["audio"], true, ["arev", "areverse", "audioinfo", "dnf", "infoaudio", "kara", "karaoke", "mp3", "nfd", "novo", "novocal", "potongaudio", "ptn", "trimaudio", "trmd"]],
  ["audio/audio8d.js", ["audio"], true, ["audio8d", "d8"]],
  ["audio/chorus.js", ["audio"], true, ["chorus"]],
  ["audio/cut.js", ["audio"], true, ["cuta", "cutaudio"]],
  ["audio/distortion.js", ["audio"], true, ["distortion", "dst"]],
  ["audio/echo.js", ["audio"], true, ["echo"]],
  ["audio/flanger.js", ["audio"], true, ["flan", "flanger"]],
  ["audio/pitch.js", ["audio"], true, ["pitch"]],
  ["audio/reverb.js", ["audio"], true, ["reverb"]],
  ["audio/tremolo.js", ["audio"], true, ["trem", "tremolo"]],
  ["audio/ttsanime.js", ["audio", "anime"], true, ["animetts", "nmtt", "tts-anime", "ttsa", "ttsanime", "ttsn", "voic", "voiceanime"]],
  ["canvas/afinitasml2.js", ["canvas"], true, ["afin", "afinitasml2"]],
  ["canvas/angelnick.js", ["canvas"], true, ["ange", "angelnick"]],
  ["canvas/basket.js", ["canvas"], true, ["basket"]],
  ["canvas/buatquotes.js", ["canvas"], true, ["animequote", "bq", "btq", "buatquotes", "nmqt", "qtn", "quoteanime"]],
  ["canvas/cyberspider.js", ["canvas"], true, ["cy", "cyberspider"]],
  ["canvas/darkangel.js", ["canvas"], true, ["darkangel", "drkn"]],
  ["canvas/darkness.js", ["canvas"], true, ["darkness", "drak", "drakness", "dss"]],
  ["canvas/dymc.js", ["canvas"], true, ["dy", "dymc", "dynamiccircular"]],
  ["canvas/fakebankjago.js", ["canvas"], true, ["fakebankjago", "fkb"]],
  ["canvas/fakedev2.js", ["canvas"], true, ["fa2", "fakedev2"]],
  ["canvas/fakedev3.js", ["canvas"], true, ["fa3", "fakedev3"]],
  ["canvas/fakedev4.js", ["canvas"], true, ["fa4", "fakedev4"]],
  ["canvas/fakedev7.js", ["canvas"], true, ["fa7", "fakedev7"]],
  ["canvas/fakefbkomen.js", ["canvas"], true, ["fakefbkomen", "fbk", "fbkomen", "fkfb", "kome", "komenfb"]],
  ["canvas/fakeff2.js", ["canvas"], true, ["fakeff2", "fkff"]],
  ["canvas/fakestory2.js", ["canvas"], true, ["fakestory2", "fst", "fstory2", "fy2", "igstory2", "iy2"]],
  ["canvas/fakestory3.js", ["canvas"], true, ["fakestory3", "fsto", "fstory3", "fy3", "ig3", "igstory3", "qtst", "quotestory"]],
  ["canvas/fakestory4.js", ["canvas"], true, ["alb", "albumstory", "fakestory4", "fstory4", "fstr", "fy4", "ig4", "igstory4"]],
  ["canvas/fakewa.js", ["canvas"], true, ["fakewa"]],
  ["canvas/gura.js", ["canvas"], true, ["grc", "gura", "guracanvas"]],
  ["canvas/igstoryimg.js", ["canvas"], true, ["igg", "igse", "igstoryimage", "igstoryimg"]],
  ["canvas/img2ios.js", ["canvas"], true, ["img2ios", "mg2", "toios"]],
  ["canvas/jmk48.js", ["canvas"], true, ["jmk48"]],
  ["canvas/juaraml.js", ["canvas"], true, ["jua", "juaraml"]],
  ["canvas/kalender.js", ["canvas"], true, ["tanggalan", "tngg"]],
  ["canvas/mvp.js", ["canvas"], true, ["mvp", "serp", "sertifikatmvp"]],
  ["canvas/nokia.js", ["canvas"], true, ["nokia"]],
  ["canvas/p302.js", ["canvas"], true, ["p302"]],
  ["canvas/profileff.js", ["canvas"], true, ["pff", "profileff", "profilff"]],
  ["canvas/profileig.js", ["canvas"], true, ["prg", "profileig"]],
  ["canvas/sroast.js", ["canvas"], true, ["sroast", "stickerroast", "stit"]],
  ["canvas/topixel.js", ["canvas"], true, ["pixe", "pixelart", "pixelate", "px", "topi", "topixel"]],
  ["canvas/vos.js", ["canvas"], true, ["qtv", "quotevos", "vos"]],
  ["cek/cekcupu.js", ["cek"], true, ["cekcupu", "ckcp", "cupu", "noob"]],
  ["cek/cekgila.js", ["cek"], true, ["cekgila", "crazy", "gila"]],
  ["cek/cekjomblo.js", ["cek"], true, ["jomblo", "single"]],
  ["cek/cekmesum.js", ["cek"], true, ["cekmesum", "mesum"]],
  ["cek/cekpatience.js", ["cek"], true, ["pati", "patience"]],
  ["cek/cekpro.js", ["cek"], true, ["pro"]],
  ["cek/cekpsikopat.js", ["cek"], true, ["cekpsikopat", "psi", "psikopat", "psycho"]],
  ["cek/ceksexy.js", ["cek"], true, ["ceksexy", "cksx", "hot", "sexy"]],
  ["cek/ceksmart.js", ["cek"], true, ["smart"]],
  ["clan/clanbank.js", ["clan"], true, ["clanbalance", "clanbank", "clnb", "kas", "kasclan"]],
  ["clan/clanboss.js", ["clan"], true, ["bossclan", "bssc", "clanboss", "clanraidboss", "cls"]],
  ["clan/clanceckin.js", ["clan"], true, ["checkin", "chen", "clancheckin", "dailyclan", "dlyc"]],
  ["clan/clancreate.js", ["clan"], true, ["clancreate", "createclan", "crtc", "cte", "gldc", "guildcreate"]],
  ["clan/clandemote.js", ["clan"], true, ["clandemote", "clnd", "demo", "demoteclan", "removerole", "rmvr"]],
  ["clan/clandesc.js", ["clan"], true, ["clac", "clandesc", "clandescription", "dtd", "editdesc"]],
  ["clan/claninfo.js", ["clan"], true, ["claninfo", "clnn", "gldn", "guildinfo", "infoclan", "myclan", "nfc"]],
  ["clan/claninvite.js", ["clan"], true, ["clae", "claninvite", "invi", "inviteclan"]],
  ["clan/clanjoin.js", ["clan"], true, ["clanjoin", "clnj", "gldj", "guildjoin", "joi", "joinclan"]],
  ["clan/clanjoinraid.js", ["clan"], true, ["clanraidjoin", "raidjoin", "raidkill", "rdj", "rdk"]],
  ["clan/clankick.js", ["clan"], true, ["clankick", "clnk", "kckc", "kickclan"]],
  ["clan/clanleaderboard.js", ["clan"], true, ["clanlb", "clanleaderboard", "clnl", "gldr", "guildrank", "ton", "topclan"]],
  ["clan/clanleave.js", ["clan"], true, ["clanleave", "gldl", "guildleave", "leaveclan", "lvcl"]],
  ["clan/clanlevel.js", ["clan"], true, ["clal", "clanlevel", "clanlvl", "cvl", "levelclan", "levn"]],
  ["clan/clanmembers.js", ["clan"], true, ["clanmember", "clanmembers", "clar", "clnm", "gldm", "guildmembers"]],
  ["clan/clanpromote.js", ["clan"], true, ["clanpromote", "clnp", "prmt", "promoteclan", "setcoleader"]],
  ["clan/clanraid.js", ["clan"], true, ["clad", "clanevent", "clanraid", "clnv", "raid"]],
  ["clan/clanrank.js", ["clan"], true, ["clanrank", "clk", "peringkatclan", "prng", "rankclan", "rnkc"]],
  ["clan/clanraport.js", ["clan"], true, ["aktivitasclan", "clanreport", "ktv", "lapo", "laporanclan", "repo", "reportclan"]],
  ["clan/clanrename.js", ["clan"], true, ["clanrename", "gme", "guildrename", "renameclan", "rnmc"]],
  ["clan/clanupgrade.js", ["clan"], true, ["cde", "clanupgrade", "levelupclan", "pgr", "upgradeclan"]],
  ["clan/clanwar.js", ["clan"], true, ["clanwar", "clnw", "gldw", "guildwar", "war"]],
  ["clan/clanwaraccept.js", ["clan"], true, ["acce", "acceptwar", "clanwaraccept", "terimawar", "trm", "wara", "waraccept"]],
  ["clan/clanwarhistory.js", ["clan"], true, ["clanwarhistory", "cly", "hist", "historywar", "riwayatwar", "rw", "warh", "warhistory"]],
  ["clan/clanwarscore.js", ["clan"], true, ["clanwarscore", "scor", "scorewar", "skorwar", "skrw", "wars", "warscores"]],
  ["clan/clanxp.js", ["clan"], true, ["clanexp", "clanxp", "clnx", "xpclan"]],
  ["clan/logoclan.js", ["clan"], true, ["cgo", "clanicon", "clanlogo", "setlogo", "stlg"]],
  ["colorgrade/cc1.js", ["colorgrade"], true, ["cc1", "darkcinematic", "drkc", "moody1"]],
  ["colorgrade/cc2.js", ["colorgrade"], true, ["cc2", "vint", "vintage90s", "warm", "warmflash"]],
  ["colorgrade/cc3.js", ["colorgrade"], true, ["cc3", "cyb", "cyberpunk", "neon", "neoncity"]],
  ["convert/toimg.js", [], true, ["toi", "toimage", "topng"]],
  ["download/cocofundl.js", ["download"], true, ["cc", "ccf", "cfdl", "cocofun", "cocofundl"]],
  ["download/douyindl.js", ["download"], true, ["douyin", "douyindl", "dydl", "dyn"]],
  ["download/krakenfiles.js", ["download"], true, ["kfdl", "kra", "kraken"]],
  ["download/likeedl.js", ["download"], true, ["like", "likee", "likeedl", "lk", "lkdl"]],
  ["download/snackvideodl.js", ["download"], true, ["snac", "snackvideo", "snackvideodl", "snc", "svdl"]],
  ["download/threaddl.js", ["download"], true, ["tdl", "threaddl", "threadsdl", "thrl"]],
  ["download/ytpost.js", ["download"], true, ["ytco", "ytcommunity", "ytpost", "ytu", "ytupdate"]],
  ["downloader/down-yt.js", ["downloader"], true, []],
  ["downloader/downloader-blibili.js", ["downloader"], true, []],
  ["downloader/downloader-terabox.js", ["downloader"], true, ["tb", "terabox", "teradl", "trb"]],
  ["downloader/ig2.js", ["downloader"], true, []],
  ["downloader/play2.js", ["downloader"], true, ["carimusik", "crms", "player"]],
  ["economy/leaderboardorkay.js", ["economy"], true, ["lbkaya", "leaderboard-orang-kaya", "leaderboardkaya", "lok", "lya", "ora", "orangkaya", "toprich", "tprc"]],
  ["economy/leaderboardorkismin.js", ["economy"], true, ["lbm", "lbmiskin", "leaderboard-orang-miskin", "lom", "oran", "orangmiskin", "poo", "poorest", "topm", "topmiskin", "toppoor", "tpp"]],
  ["economy/riyal.js", ["economy"], true, ["arab", "knv", "konversiriyal", "krsr", "kursriyal", "riyal", "sar", "saudi"]],
  ["fun/affirmation.js", ["fun"], true, ["aff", "affirmation", "afir", "afirmasi"]],
  ["fun/artinama2.js", ["fun"], true, ["artinama2", "rtnm"]],
  ["fun/aura.js", ["fun"], true, ["aura", "auracheck", "cekaura", "rchc"]],
  ["fun/burik.js", ["fun"], true, ["burik", "jelek", "rusak"]],
  ["fun/cekbodoh.js", ["fun"], true, ["cekbodoh", "cektolol", "ckbd", "tolo", "tololcek"]],
  ["fun/cekdosa.js", ["fun"], true, ["cekdosa", "ckds", "dos", "dosacheck"]],
  ["fun/cekgay.js", ["fun"], true, ["cekgay", "gayc", "gaycheck"]],
  ["fun/cekkontol.js", ["fun"], true, ["cekkontol", "ckkn", "kntl", "kontolcheck"]],
  ["fun/ceklesbi.js", ["fun"], true, ["ceklesbi", "ckls", "lesb", "lesbicheck"]],
  ["fun/cekmusuh.js", ["fun"], true, ["cekmusuh", "cuh", "musuh", "riv", "rivalcheck"]],
  ["fun/cekotot.js", ["fun"], true, ["cekmuscle", "cekotot", "cktt", "oto", "ototcheck"]],
  ["fun/cekpacar.js", ["fun"], true, ["cekpacar", "geb", "gebetan", "pacar", "pasangan", "psng"]],
  ["fun/cekpaha.js", ["fun"], true, ["cekpaha"]],
  ["fun/cekperfoma.js", ["fun"], true, ["cef", "cekperf", "cekperforma", "cma", "perf", "performa"]],
  ["fun/ceksange.js", ["fun"], true, ["ceksange", "cksn", "sangecheck", "sngc"]],
  ["fun/ceksetan.js", ["fun"], true, ["ceksetan", "setancheck", "stnc"]],
  ["fun/cekstalker.js", ["fun"], true, ["cekstalker", "stae", "stalkerrate"]],
  ["fun/cekwatak.js", ["fun"], true, ["watak"]],
  ["fun/compliment.js", ["fun"], true, ["compliment", "cot", "puji"]],
  ["fun/dadjoke.js", ["fun"], true, ["dadj", "dadjoke", "jokes"]],
  ["fun/fun-cekalim.js", ["fun"], true, ["cekalim", "cim"]],
  ["fun/fun-cekbego.js", ["fun"], true, ["cekbego", "ckbg"]],
  ["fun/fun-cekharam.js", ["fun"], true, ["cekharam", "ckhr"]],
  ["fun/fun-cekstres.js", ["fun"], true, ["cekstres"]],
  ["fun/fun-cekwatak.js", ["fun"], true, []],
  ["fun/gachabini.js", ["fun"], true, ["gachabini", "gch"]],
  ["fun/gachanasip.js", ["fun"], true, ["gachanasip", "gchn"]],
  ["fun/gachatomboy.js", ["fun"], true, ["gachatomboy", "gcht"]],
  ["fun/gachfemboy.js", ["fun"], true, ["gachafemboy", "gchf"]],
  ["fun/gay.js", ["fun"], true, ["howgay"]],
  ["fun/gojo-extra.js", ["fun"], true, ["gj", "gjp", "gjt", "goj", "gojo", "gojofact", "gojohype", "gojopower", "gojoquote", "gojotech"]],
  ["fun/gombal.js", ["fun"], true, ["gmb", "gombalan"]],
  ["fun/guesshilo.js", ["fun"], true, ["gssh", "guesshilo", "hilo", "tebakhilo", "tlo"]],
  ["fun/halah.js", ["fun"], true, ["halah", "hilih"]],
  ["fun/konspirasi.js", ["fun"], true, ["cons", "conspiracy", "kons", "konspirasi"]],
  ["fun/luckynumber.js", ["fun"], true, ["angk", "angkehoki", "luc", "luckynumber"]],
  ["fun/magic8ball.js", ["fun"], true, ["mag", "magic8ball"]],
  ["fun/motivasi.js", ["fun"], true, ["sema", "semangat"]],
  ["fun/pacarcheck.js", ["fun"], true, ["paca", "pacaranrate", "pacarcheck", "pc"]],
  ["fun/putus.js", ["fun"], true, ["breakup", "brkp", "cerai", "putus"]],
  ["fun/randomemoji.js", ["fun"], true, ["randomemoji", "rndm"]],
  ["fun/ratemyday.js", ["fun"], true, ["ratemyday", "rtmy"]],
  ["fun/secretadmirer.js", ["fun"], true, ["secr", "secretadmirer"]],
  ["fun/tembak.js", ["fun"], true, ["nembak", "prop", "propose", "tembak"]],
  ["fun/terima.js", ["fun"], true, ["accept", "terima", "yes"]],
  ["fun/thisorthat.js", ["fun"], true, ["pilihmana", "plhm", "thi", "thisorthat"]],
  ["fun/tod.js", ["fun"], true, ["ptrb", "todg", "todgame"]],
  ["fun/tolak.js", ["fun"], true, ["gaktau", "no", "reject", "tolak"]],
  ["fun/trivia.js", ["fun"], true, ["jaw", "jawabtrivia", "trivia"]],
  ["fun/wa-canvas.js", ["fun"], true, ["fakewaprofile", "fkw", "wa-canvas", "waca"]],
  ["fun/wordofday.js", ["fun"], true, ["wordofday", "woy"]],
  ["fun/wordscramble.js", ["fun"], true, ["jawa", "jawabscramble", "scramble", "scrm", "wordscramble", "wrds"]],
  ["game/battleshipmp.js", ["game"], true, ["battleshipmp", "bsmp", "btt"]],
  ["game/blockade.js", ["game"], true, ["bade", "bloc", "blockade", "gembok"]],
  ["game/checkerszerotwo.js", ["game"], true, ["catu", "caturdam", "checkers", "chs", "dam", "zer", "zerocheckers"]],
  ["game/genshinprofile.js", ["game"], true, ["gee", "genshinprofile"]],
  ["game/kyubigame.js", ["game"], true, ["kyub", "kyubi", "kyubigame", "naruto", "shin", "shinobi"]],
  ["game/mlbb.js", ["game"], true, ["mlb", "mlbb", "mlbbcounter", "mlm", "mlmatchup", "mls", "mlsynergy", "mltier"]],
  ["game/quoridormp.js", ["game"], true, ["maz", "mazeracemp", "qmp", "qrd", "quor", "quoridor", "quoridormp"]],
  ["game/sos.js", ["game"], true, ["main", "mainsos", "sos", "sosg", "sosgame"]],
  ["game/werewolf.js", ["game"], true, ["wer", "werewolf", "ww", "wwgc"]],
  ["game/wwkill.js", ["game"], true, ["wk", "wol", "wolfkill", "wwkill"]],
  ["game/wwprotect.js", ["game"], true, ["gua", "guardian", "protect", "prtc", "wpr", "wwp", "wwprotect"]],
  ["game/wwsee.js", ["game"], true, ["seer", "vision", "wse", "wwsee"]],
  ["game/wwsorcerer.js", ["game"], true, ["sorc", "sorcerer", "wws", "wwso", "wwsorcerer"]],
  ["github/clone.js", ["github"], true, ["downloadrepo", "dwn", "ghc", "ghclone"]],
  ["github/raw.js", ["github"], true, ["ghfile", "ghraw", "raw", "rawgithub"]],
  ["github/repos.js", ["github"], true, ["ghr", "ghrepos", "gis", "githubrepos", "srr", "userrepos"]],
  ["github/search.js", ["github"], true, ["seao", "searchrepo"]],
  ["group/autosholat.js", [], true, []],
  ["group/cekabsen.js", ["group"], true, ["daftarabsen", "den", "len", "lh", "lihathadir", "listabsen"]],
  ["group/cekidgc.js", ["group"], true, ["grod", "groupid", "idgc", "idgrup"]],
  ["group/cidukdelmsg.js", ["group"], true, ["cid", "ciduk", "cidukdelmsg"]],
  ["group/delppgc.js", ["group"], true, ["delppgc", "delppgroup", "delprofilegc", "dgc", "dlpp", "dup", "hac", "hapusppgc"]],
  ["group/delswgc.js", [], true, ["delswgc", "dlsw"]],
  ["group/goodbye.js", ["group"], true, ["bye", "good", "goodbye"]],
  ["group/hidetag2.js", ["group"], true, ["h2", "hi2", "hidetag2", "ht2"]],
  ["group/intro.js", ["group"], true, ["perk", "perkenalan", "sela", "selamatdatang"]],
  ["group/listadmin.js", ["group"], true, ["admins", "listadmin"]],
  ["group/pinchat.js", ["group"], true, ["pinc", "pinchat", "pinmsg"]],
  ["group/totag.js", ["group"], true, ["mentionall", "mntn", "tagall2", "tgll", "totag"]],
  ["group/upsw.js", ["group"], true, ["stoc", "storygc", "upst", "upstory"]],
  ["group/welcome.js", ["group"], true, ["wc", "wel", "welcome"]],
  ["image/iqcv3.js", ["image"], true, ["btg", "buatgambar", "iqc-v3", "iqcv3"]],
  ["info/birthdaylist.js", ["info", "xp"], true, []],
  ["info/callingcode.js", ["info"], true, ["call", "callingcode"]],
  ["info/gag.js", ["info"], true, ["gag", "gagi", "gaginfo", "growagarden", "grwg"]],
  ["info/gag2.js", ["info"], true, ["gag2", "gr2", "growagarden2"]],
  ["info/gagwatch.js", ["info"], true, ["gag2-watch", "gag2watch", "gg2", "gw"]],
  ["info/harilibur.js", ["info"], true, ["harilibur", "harinasional", "harl", "hrl", "libur"]],
  ["info/info-listprem.js", ["info"], true, ["lism", "listpremium", "listpremiums", "lms"]],
  ["info/info-speed.js", ["info"], true, ["os"]],
  ["info/info-totaluser.js", ["info"], true, ["pengguna", "pngg"]],
  ["info/infotourney.js", ["info"], true, ["infotourney", "mlt", "mltourney", "nft", "tour", "tourney", "turn", "turnamen"]],
  ["info/landsat.js", ["info"], true, ["bumiku", "land", "landsat", "namabumi", "namasatelit", "namt", "nas", "nasabanner", "nasaname", "nmbm", "nsb", "sate", "satelit"]],
  ["info/listheroml.js", ["info"], true, ["heroml", "listhero", "lsth"]],
  ["info/livescore.js", ["info"], true, ["livebola", "livescore", "lvb", "lvs", "skor", "skorbola", "skrb"]],
  ["internet/dongeng.js", ["internet"], true, ["cerita", "don", "dong", "dongeng", "dongengku"]],
  ["internet/fdroid.js", ["internet"], true, ["fdr", "fdrd", "fdro", "fdroid", "fdroidapp", "fdroiddl", "fdroidsearch"]],
  ["internet/internet-jadwalpuasa.js", ["internet"], true, []],
  ["main/Group-menuam.js", ["main"], true, ["ammenu", "menuam"]],
  ["main/creator2.js", ["main"], true, ["creator2", "crtr", "owner2"]],
  ["main/credit.js", ["main"], true, ["credit"]],
  ["main/gamenew.js", ["main"], true, ["gamenew", "gmn", "newgame", "nwg", "youh", "youhugame"]],
  ["main/gbbot.js", ["main"], true, ["botgb", "gbbot", "gcbot", "grpb", "grupbot", "of", "officialgb", "setgbbot", "stgb"]],
  ["main/hargabot.js", ["main"], true, ["hargabot", "hrgb", "sethargabot", "sthr"]],
  ["main/order2.js", ["main"], true, ["pr2", "premium2", "sewa2"]],
  ["main/tqto2.js", ["main"], true, ["cred", "credits2", "kred", "kredit2", "tha", "thanksto2", "tqto2"]],
  ["maker/1917style.js", ["maker", "ephoto"], true, ["19", "1917style"]],
  ["maker/amongustext.js", ["maker", "ephoto"], true, ["amo", "amongustext"]],
  ["maker/bgapi.js", ["maker"], true, ["bgapi"]],
  ["maker/blackpinklogo.js", ["maker", "ephoto"], true, ["bgo", "blackpinklogo"]],
  ["maker/blackpinkstyle.js", ["maker", "ephoto"], true, ["blackpinkstyle", "blae"]],
  ["maker/brandcrowd.js", ["maker", "internet"], true, ["bcrowd", "bran", "brandcrowd", "logo", "logomaker"]],
  ["maker/bratblack.js", [], true, ["brak", "bratblack"]],
  ["maker/bratpink.js", [], true, ["bratpink"]],
  ["maker/bratv2.js", [], true, ["bratv2"]],
  ["maker/bratvermeil.js", [], true, ["bral", "bratvermail", "bratvermeil"]],
  ["maker/cartoonstyle.js", ["maker", "ephoto"], true, ["care", "cartoonstyle"]],
  ["maker/cinematic.js", ["maker"], true, ["cine", "cinematic", "darktone", "drkt", "filt", "filterdark", "flas", "flashmood", "moody", "nigh", "nighttone"]],
  ["maker/effectclouds.js", ["maker", "ephoto"], true, ["ef", "effectclouds"]],
  ["maker/fakebca.js", ["maker"], true, ["bca", "fakebca", "fbca", "fkbc"]],
  ["maker/flag3dtext.js", ["maker", "ephoto"], true, ["flag", "flag3dtext"]],
  ["maker/flagtext.js", ["maker", "ephoto"], true, ["flagtext", "flg"]],
  ["maker/freecreate.js", ["maker", "ephoto"], true, ["frcr", "freecreate"]],
  ["maker/galaxywallpaper.js", ["maker", "ephoto"], true, ["galaxywallpaper", "glx"]],
  ["maker/glitchtext.js", ["maker", "ephoto"], true, ["gli", "glitchtext"]],
  ["maker/glowingtext.js", ["maker", "ephoto"], true, ["glow", "glowingtext"]],
  ["maker/gradienttext.js", ["maker", "ephoto"], true, ["grad", "gradienttext"]],
  ["maker/hangingpolaroid.js", ["maker"], true, ["bing", "bingkai", "frame", "hangingpolaroid", "hng", "plrd", "pola", "polaroid2"]],
  ["maker/jail.js", ["maker"], true, ["jail", "prison"]],
  ["maker/lighteffects.js", ["maker", "ephoto"], true, ["ligh", "lighteffects"]],
  ["maker/logo3d.js", ["maker"], true, ["3dlogo", "3dtext", "l3", "logo-3d", "logo3d"]],
  ["maker/logoglow.js", ["maker"], true, ["glowlogo", "glw", "lgg", "lggl", "logo-glow", "logoglow", "neonlogo", "nnl"]],
  ["maker/logogold.js", ["maker"], true, ["emastulisan", "gol", "gold", "goldlogo", "goldtext", "lod", "logd", "logo-gold", "logogold", "mstl"]],
  ["maker/logometal.js", ["maker"], true, ["lgm", "lgmt", "logo-metal", "logometal", "meta", "metallogo", "metaltext", "mtl", "stee", "steellogo"]],
  ["maker/maker-fakecallandro.js", ["maker"], true, ["fakecal", "fal"]],
  ["maker/maker-fakegopay.js", ["maker"], true, []],
  ["maker/maker-fakestory.js", ["maker"], true, []],
  ["maker/maker-faketele.js", ["maker"], true, ["faketele", "faketelegram", "fakm", "fktl"]],
  ["maker/maker-quote.js", ["maker"], true, []],
  ["maker/maker-wacall.js", ["maker"], true, ["wacall"]],
  ["maker/maker-wq.js", ["maker"], true, ["wq"]],
  ["maker/makingneon.js", ["maker", "ephoto"], true, ["maki", "makingneon"]],
  ["maker/musiccard.js", ["maker"], true, ["mcard", "musi", "musiccard"]],
  ["maker/musicmaker.js", ["maker"], true, ["biki", "bikinlagu", "mus", "musicmaker", "suno"]],
  ["maker/neonglitch.js", ["maker", "ephoto"], true, ["neo", "neonglitch"]],
  ["maker/papercutstyle.js", ["maker", "ephoto"], true, ["pape", "papercutstyle"]],
  ["maker/pinkgreen.js", ["maker"], true, ["pinkgreen", "pnk"]],
  ["maker/rainytext.js", ["maker", "ephoto"], true, ["rainytext", "rny"]],
  ["maker/royaltext.js", ["maker", "ephoto"], true, ["roy", "royaltext"]],
  ["maker/sandsummer.js", ["maker", "ephoto"], true, ["sandsummer", "snds"]],
  ["maker/sticker-lumenbrat.js", ["maker"], true, []],
  ["maker/summerbeach.js", ["maker", "ephoto"], true, ["summ", "summerbeach"]],
  ["maker/underwatertext.js", ["maker", "ephoto"], true, ["underwatertext", "unt"]],
  ["maker/writetext.js", ["maker", "ephoto"], true, ["writ", "writetext"]],
  ["owner/addenergi.js", ["owner"], true, ["adde", "addenergi", "addenergy", "ddn", "give", "giveenergi", "tai", "tambahenergi"]],
  ["owner/addgacha.js", ["owner"], true, ["add-gacha", "adddarling", "addg", "addgacha", "ddd", "ddg", "taa", "tambahgacha"]],
  ["owner/addkoin.js", ["owner"], true, ["addcoin", "addd", "adddcoin", "addk", "addkoin", "ddcn", "givekoin", "gvk", "tambahkoin", "tamn"]],
  ["owner/addlimitall.js", ["owner"], true, ["addenergiall", "addenergianall", "adl", "bonu", "bonusenergiall", "ddnr"]],
  ["owner/addpartner.js", ["owner"], true, ["addpartner", "adr", "delpartner", "delr", "lisr", "listpartner"]],
  ["owner/addpasangan.js", ["owner"], true, []],
  ["owner/ambilfile.js", ["owner"], true, ["ambi", "ambilfile", "downloadfile", "dw", "getf", "getfile"]],
  ["owner/bcpc.js", ["owner"], true, ["bcp", "bcpc", "bcprivate", "bpc", "broadcastpc"]],
  ["owner/channel-tools.js", ["owner"], true, ["foll", "followch", "seh", "setnamech", "unfo", "unfollowch"]],
  ["owner/colongpp.js", ["owner"], true, ["amb", "ambilpp", "clng", "colongpp", "mali", "malingpp", "stea", "stealpp"]],
  ["owner/delenergi.js", ["owner"], true, ["delenergi", "delenergy", "dln", "dlnr", "hapusenergi", "hpsn", "kura", "kurangenergi", "removeenergi", "rmv"]],
  ["owner/delkoin.js", ["owner"], true, ["delcoin", "delk", "delkoin", "dlcn", "krn", "kurangkoin", "removekoin", "rmvk"]],
  ["owner/dellevel.js", ["owner"], true, ["dellevel", "dellvl", "dllv", "krng", "kuranglevel", "removelevel", "rmvl"]],
  ["owner/deploy.js", ["owner"], true, ["deploy", "vercel"]],
  ["owner/dmsg.js", ["owner"], true, []],
  ["owner/isbot.js", ["owner"], true, []],
  ["owner/joingc.js", ["owner"], true, ["jn", "joingc", "joingroup"]],
  ["owner/jpmslide.js", ["owner"], true, ["jpms", "jpmslide"]],
  ["owner/map.js", ["owner"], true, ["file", "filemap", "map", "stru", "struktur", "tree", "treemap"]],
  ["owner/owner-addlimit.js", ["owner"], true, []],
  ["owner/owner-fakemsg.js", ["owner"], true, []],
  ["owner/owner-swgc.js", ["owner"], true, ["swgc2", "swgr", "swgroup"]],
  ["owner/ptvch.js", ["owner"], true, ["ptvc", "ptvch", "ptvchanel", "ptvs", "ptvstory"]],
  ["owner/putuspasangan.js", ["owner"], true, []],
  ["owner/remoteleave.js", ["owner"], true, ["leavegroupbot", "lvg", "remoteleave", "rmt"]],
  ["owner/runcrm.js", ["owner"], true, []],
  ["owner/setbio.js", [], true, ["setbio", "setbiobot", "setstatus", "setstatusbot", "stbb", "stst"]],
  ["owner/setpp.js", [], true, ["setppfull", "setpppanjang"]],
  ["owner/setppch.js", [], true, ["seticonch", "setppch", "setppsaluran", "stcn"]],
  ["owner/swgcv2all.js", ["owner"], true, ["statusgrupv2all", "swgcv2all", "swgl"]],
  ["owner/templateplugin.js", ["owner"], true, ["plugin-template", "pte", "templateplugin", "tmpl", "tplp", "tplplugin"]],
  ["owner/testplugin.js", ["owner"], true, ["dryrun", "simu", "simulateplugin", "testplugin", "tstp"]],
  ["owner/welcomeall.js", ["owner"], true, ["glob", "globalwelcome", "wcall", "welc", "welcomeall"]],
  ["panel/addseller.js", ["panel"], true, ["addreseller", "addseller", "ddr", "ddsl", "delreseller", "delseller", "dlr", "dlsl", "listreseller", "listseller", "lstr"]],
  ["premium/swhdv2.js", ["Premium"], true, ["swhd2", "swhdv2"]],
  ["primbon/artinama.js", ["primbon"], true, ["artinamaku", "namameaning", "nmmn", "rtn"]],
  ["primbon/kecocokannamapasangan.js", ["primbon"], true, ["cckn", "cocoknama", "kcck", "kecocokannamapasangan", "matc", "matchname"]],
  ["primbon/nomerhoki.js", ["primbon"], true, ["ceknomor", "cknm", "nmrh", "nome", "nomerhoki", "nomorhoki"]],
  ["primbon/potensipenyakit.js", ["primbon"], true, ["cekpenyakit", "peny", "penyakit", "pote", "potensipenyakit"]],
  ["primbon/ramalanjodoh.js", ["primbon"], true, ["rah", "ramalanjodoh"]],
  ["primbon/sifatusahabisnis.js", ["primbon"], true, ["sif", "sifa", "sifatbisnis", "sifatusahabisnis", "usah", "usahabisnis"]],
  ["primbon/tafsirmimpi.js", ["primbon"], true, ["artimimpi", "rtm", "tafs", "tafsirmimpi"]],
  ["quotes/quotesbacot.js", ["quotes"], true, []],
  ["quotes/quotesbijak.js", ["quotes"], true, []],
  ["quotes/quotesbucin.js", ["quotes"], true, []],
  ["quotes/quotesgalau.js", ["quotes"], true, []],
  ["quotes/quotesgombal.js", ["quotes"], true, []],
  ["quotes/quotesheker.js", ["quotes"], true, []],
  ["quotes/quotesislam.js", ["quotes"], true, []],
  ["quotes/quotesmotivasi.js", ["quotes"], true, []],
  ["quran/quran.js", ["quran"], true, ["surah"]],
  ["religi/ayat.js", ["religi"], true, ["ayat", "ayatpilihan", "srtp", "suratpilihan", "ytp"]],
  ["religi/islami-doa.js", ["religi"], true, ["berdoa", "doa", "gislam", "islami"]],
  ["religi/istighfar.js", ["religi"], true, ["istighfar", "sayy", "sayyidul", "sayyidulistighfar", "stgh", "syy"]],
  ["religi/istikharah.js", ["religi"], true, ["ioh", "isth", "istikharah", "istikharoh", "istikhoroh", "shlt", "sholatistikharah", "stkh"]],
  ["religi/mandiwajib.js", ["religi"], true, ["caramandiwajib", "crmn", "mand", "mandi-wajib", "mandiwajib", "mw"]],
  ["religi/nisfusyaban.js", ["religi"], true, ["malamnisfu", "mlmn", "nisf", "nisfu", "nisfusyaban", "syaban"]],
  ["religi/puasa.js", ["religi"], true, ["psd", "psk", "pua", "puas", "puasa", "puasadawud", "puasakamis", "puasasenin", "puasasunnah"]],
  ["religi/rajab.js", ["religi"], true, ["blnr", "bulanrajab", "rajab"]],
  ["religi/ramadhan2027.js", ["religi"], true, ["hi7", "hitungramadhan2027", "ramadan2027", "ramadhan2027", "rmdh", "rmdn"]],
  ["religi/sholawat.js", ["religi"], true, ["sbi", "selawat", "shal", "shalawat", "shlw", "sholawat", "sholawatnabi", "slw"]],
  ["religi/tahlil.js", ["religi"], true, ["doat", "doatahlil", "tah", "tahlil", "tahlilan"]],
  ["religi/taubat.js", ["religi"], true, ["doataubat", "dtb", "tau", "taub", "taubat", "taubat-nasuha", "taubatnasuha"]],
  ["religi/zikir.js", ["religi"], true, ["dzikir", "wirid", "zi", "zik", "zikir", "zikirpagi", "zikirpetang"]],
  ["rpg/addmoney.js", ["rpg"], true, ["addrpg"]],
  ["rpg/alchemy.js", ["rpg"], true, ["alch", "alchemy", "brew", "potion", "ramuan"]],
  ["rpg/arena-pvp.js", ["rpg"], true, ["arena", "battle", "pvp"]],
  ["rpg/beg.js", ["rpg"], true, ["beg", "minta", "ngemis"]],
  ["rpg/berladang.js", ["rpg"], true, ["berkebun", "berladang", "bern", "brl", "farm", "tanam"]],
  ["rpg/blacksmith.js", ["rpg"], true, ["blacksmith", "blh", "forge", "pandai", "tempa"]],
  ["rpg/boss.js", ["rpg"], true, ["bigb", "bigboss", "boss", "raidboss", "rdbs"]],
  ["rpg/breeding.js", ["rpg"], true, ["bree", "breed", "breeding", "kawin", "petbreed", "ptb"]],
  ["rpg/buykoin.js", ["rpg"], true, ["belicoin", "belikoin", "blcn", "blk", "buyk", "buykoin", "expt", "exptocoin", "exptokoin", "xpt"]],
  ["rpg/casino.js", ["rpg"], true, ["gamble"]],
  ["rpg/cook.js", ["rpg"], true, ["cook"]],
  ["rpg/cooking.js", ["rpg"], true, ["chef", "coog", "cooking"]],
  ["rpg/crime.js", ["rpg"], true, ["crime"]],
  ["rpg/dice.js", ["rpg"], true, ["dice", "roll"]],
  ["rpg/divorce.js", ["rpg"], true, ["div", "divorce", "pisah"]],
  ["rpg/enchant.js", ["rpg"], true, ["enchant", "nch", "tingkatkan", "tngk"]],
  ["rpg/expedition.js", ["rpg"], true, ["ekspedisi", "expedition", "expl", "explore", "ks", "xpd"]],
  ["rpg/freelance.js", ["rpg"], true, ["desain", "freelance", "frln", "koding"]],
  ["rpg/garden.js", ["rpg"], true, ["garden"]],
  ["rpg/gift.js", ["rpg"], true, ["gift", "kasih"]],
  ["rpg/guild.js", ["rpg"], true, ["clan", "guild", "kelo", "kelompok", "team"]],
  ["rpg/heal.js", ["rpg"], true, ["rcv", "recover", "sembuh"]],
  ["rpg/inventory.js", ["rpg"], true, ["bag"]],
  ["rpg/jadian2.js", ["rpg"], true, ["pa2", "pasangan2", "putus2", "temb", "tembak2", "terima2", "tolak2", "trm2"]],
  ["rpg/jualan.js", ["rpg"], true, ["dagang", "jualan", "ped", "pedagang"]],
  ["rpg/kurir.js", ["rpg"], true, ["antar", "kurir", "paket"]],
  ["rpg/leveluprpg.js", ["rpg"], true, ["leveluprpg", "lpg", "lvlu", "lvluprpg", "rpgl", "rpglevelup"]],
  ["rpg/marry.js", ["rpg"], true, ["marry", "nikah", "wed", "wedding"]],
  ["rpg/meditation.js", ["rpg"], true, ["isti", "istirahat", "mdtt", "meditation", "rest", "sleep", "tidur"]],
  ["rpg/merchant.js", ["rpg"], true, ["merc", "merchant", "npc", "tokoku"]],
  ["rpg/mining.js", ["rpg"], true, ["mine", "mining", "tambang", "tmbn"]],
  ["rpg/mulung.js", ["rpg"], true, ["kum", "kumpulsampah", "scavenge", "scv"]],
  ["rpg/nambalban.js", ["rpg"], true, ["beng", "bengkel", "nambalban", "namn", "tambal"]],
  ["rpg/ngamen.js", ["rpg"], true, ["konser", "ngamen", "nyanyi"]],
  ["rpg/ngojek.js", ["rpg"], true, ["gojek", "ngojek", "ojek", "ojol"]],
  ["rpg/nulis.js", ["rpg"], true, ["author", "watt", "wattpad"]],
  ["rpg/nyapu.js", ["rpg"], true, ["bersih", "cleaning", "clg", "nyapu"]],
  ["rpg/parkir.js", ["rpg"], true, ["kang", "kangparkir", "markir", "parkir"]],
  ["rpg/pet.js", ["rpg"], true, ["hew", "hewanku", "mypet", "peli", "peliharaan", "pet"]],
  ["rpg/petshop.js", ["rpg"], true, ["belipet", "blpt", "buypet", "petshop", "ptsh", "tkp", "tokopet"]],
  ["rpg/quest.js", ["rpg"], true, ["bounty", "misi", "miss", "mission", "quest"]],
  ["rpg/rpg-buyatm.js", ["rpg"], true, ["buyatm"]],
  ["rpg/rpg-endorse.js", ["rpg"], true, []],
  ["rpg/rpg-liveig.js", ["rpg"], true, []],
  ["rpg/rpg-livetiktok.js", ["rpg"], true, []],
  ["rpg/rpg-liveyt.js", ["rpg"], true, []],
  ["rpg/rpg-ngocok.js", ["rpg"], true, []],
  ["rpg/rpg-setrpg.js", ["rpg"], true, []],
  ["rpg/sellall.js", ["rpg"], true, ["jl", "jualsemua", "quic", "quicksell", "sellall", "slll"]],
  ["rpg/stamina.js", ["rpg"], true, ["cekstamina", "cna", "energy", "staa", "stamina"]],
  ["rpg/steal.js", ["rpg"], true, ["curi", "menc", "mencuri", "steal"]],
  ["rpg/streamer.js", ["rpg"], true, ["live", "streamer", "strr", "vtuber"]],
  ["rpg/training.js", ["rpg"], true, ["lati", "latihan", "trai", "train", "training", "workout", "wrkt"]],
  ["rpg/treasure.js", ["rpg"], true, ["chest", "openbox", "peti", "pnb", "treasure"]],
  ["rpg/woodcut.js", ["rpg"], true, ["chop", "kayu", "nebang", "woo", "woodcut"]],
  ["search/animeapaini.js", ["search"], true, ["anii", "anime-checker", "animeapaini", "animechecker", "animesearch", "anir", "nmch", "nmsr", "sau", "sauceanime", "seae", "searchanime", "whatanime", "wht"]],
  ["search/carisinyal.js", ["search"], true, ["spek", "spekhp", "spes", "spesifikasi"]],
  ["search/clip.js", ["search"], true, ["clip"]],
  ["search/lyrics.js", ["search"], true, ["liriklagu", "lrkl"]],
  ["search/mangga-pop.js", ["search"], true, ["mang", "mangalist"]],
  ["search/mcaddons.js", ["search"], true, ["mca", "mcaddons", "mcmap"]],
  ["search/migen.js", ["search"], true, ["mei", "meigen", "meigens"]],
  ["search/mltour.js", ["search"], true, ["mltour"]],
  ["search/nerdfont-ambil.js", ["search"], true, ["dafo", "dafont-ambil", "fnt", "fontambil", "ner", "nerdfont-ambil"]],
  ["search/nerdfont.js", ["search"], true, ["dafont", "nerd", "nerdfont"]],
  ["search/npm.js", ["search"], true, ["npmf", "npmfind"]],
  ["search/pins.js", ["search"], true, ["pih", "pins", "pinsearch", "pinterestsearch", "pns"]],
  ["search/pinsrich.js", ["search"], true, ["pch", "pinr", "pinrich", "pinsr", "pinsrich", "pinterestrich", "pinz", "pnsr"]],
  ["search/promptsearch.js", ["search"], true, ["cariprompt", "cart", "prmp", "proi", "promptcari", "prompthero", "promptsearch", "proo", "searchprompt"]],
  ["search/putar-play2.js", ["search"], true, ["ptrp", "putar-play2"]],
  ["search/search-pinlive.js", ["search"], true, ["pinl", "pinlive", "pinlive2", "pnlv"]],
  ["search/searchthatsong.js", ["search"], true, ["carilagu", "crlg", "searchthatsong", "seg", "sts"]],
  ["search/soundcloud.js", ["search"], true, ["scs", "scse", "scsearch"]],
  ["sound/sound-sad.js", ["sound"], true, []],
  ["stalker/daftartt.js", ["stalker"], true, ["dafk", "daftartiktok", "daftartt", "dtt", "regtt"]],
  ["stalker/genshinstalk.js", ["stalker"], true, ["gens", "genshin", "genshinstalk", "gi", "gnsh", "stalkgenshin", "stan"]],
  ["stalker/pintereststalk.js", ["stalker"], true, ["pid", "pink", "pinterestid", "pintereststalk", "stalkpin", "stalkpinterest"]],
  ["sticker/megami.js", ["sticker"], true, ["ryo"]],
  ["sticker/pinpack.js", ["sticker"], true, ["pck", "pinpack", "pinsearchpack", "pinsticker", "pnp", "pnst", "ppack"]],
  ["sticker/smemevid.js", ["sticker"], true, ["memevid", "mmv", "smemevid", "smemevideo", "smmv", "smo"]],
  ["sticker/sticker-reaksi.js", ["sticker"], true, ["reaksi"]],
  ["sticker/sticker-stikwiki.js", ["sticker"], true, []],
  ["sticker/stickerpack.js", ["sticker"], true, ["sck", "searchsticker", "stickerpack", "stickersearch", "stih"]],
  ["sticker/swm.js", ["sticker"], true, ["colong", "srk", "stickermark"]],
  ["sticker/tekss.js", ["sticker"], true, ["sks", "stikerteks", "teks", "tekss", "tekssticker"]],
  ["sticker/toai.js", ["sticker"], true, ["aer", "aisticker", "sai", "stickerai", "toai", "tstc"]],
  ["store/addstok.js", ["store"], true, ["addstock", "addstok", "adk", "ddst", "imp", "impo", "importstock", "importstok"]],
  ["store/cancelproses.js", ["store"], true, ["batalproses", "btl", "canc", "cancelproses", "canceltrx", "cnc"]],
  ["store/done.js", ["store"], true, ["cnfr", "confirm", "done", "selesai"]],
  ["store/editlist.js", ["store"], true, ["dtl", "dtn", "editinfo", "editlist"]],
  ["store/editstok.js", ["store"], true, ["dts", "dtst", "editstock", "editstok"]],
  ["store/hapusstok.js", ["store"], true, ["dek", "deletestok", "delstock", "delstok", "dlst", "hapusstok", "hok"]],
  ["store/liststok.js", ["store"], true, ["lisk", "liststock", "liststok", "stock", "stok"]],
  ["store/proses.js", ["store"], true, ["prcs", "process", "proses", "prs"]],
  ["store/setdone.js", ["store"], true, ["cnfg", "configdone", "dnc", "doneconfig", "setdone", "stdn"]],
  ["store/setproses.js", ["store"], true, ["configproses", "cos", "pros", "prosesconfig", "setproses", "stpr"]],
  ["store/store-payment.js", ["store"], true, []],
  ["store_autoorder/beli.js", ["store_autoorder"], true, ["autobeli", "autobuy", "autoorder", "tbl", "tby", "trdr"]],
  ["store_autoorder/cekstok.js", ["store_autoorder"], true, ["autocekstok", "autoliststok", "autostok", "tck", "tls", "tstk"]],
  ["store_autoorder/hapusproduk.js", ["store_autoorder"], true, ["autodelproduk", "autohapusproduk", "tdlp", "thp"]],
  ["store_autoorder/kurangisaldo.js", ["store_autoorder"], true, ["delsaldo", "deo", "kuo", "kurangisaldo", "minu", "minussaldo"]],
  ["store_autoorder/listproduk.js", ["store_autoorder"], true, ["autk", "autolistproduk", "autoproduk", "autostore", "tlst", "tstr"]],
  ["store_autoorder/tambahproduk.js", ["store_autoorder"], true, ["autoaddproduk", "autotambahproduk", "tdd", "ttmb"]],
  ["store_autoorder/tambahsaldo.js", ["store_autoorder"], true, ["addsaldo", "ado", "tambahsaldo", "tao"]],
  ["tools/dbinary.js", ["tools"], true, ["binary2text", "bnry", "dbi", "dbinary", "deco", "decodebinary"]],
  ["tools/debiner.js", ["tools"], true, ["bin2", "bin2teks", "bint", "bintotext", "dcdb", "debi", "debiner", "decodebiner"]],
  ["tools/ebinary.js", ["tools"], true, ["eb", "ebinary", "enco", "encodebinary", "text2binary", "tey"]],
  ["tools/fliptext.js", ["tools"], true, ["baliktext", "blkt", "fli", "fliptext"]],
  ["tools/getpaste.js", ["tools"], true, ["getpaste", "getpb", "gtps", "past", "pastebin"]],
  ["tools/grammary.js", ["tools"], true, ["aidetector", "aor", "cai", "checkai", "gram", "grammarly", "grammarlyai", "grm"]],
  ["tools/hd2.js", ["tools"], true, []],
  ["tools/hitungwrmlbb.js", ["tools"], true, ["hib", "hitungwrmlbb", "win", "winrate", "wrml", "wrmlbb"]],
  ["tools/hostmedia.js", ["tools"], true, ["host", "hostmed", "hostmedia", "hs", "serverhostmedia", "srv"]],
  ["tools/imgtoprompt.js", ["tools"], true, ["i2p", "imagetoprompt", "img2prompt", "imgtoprompt", "ipt", "mg2p", "mgtp"]],
  ["tools/ipwho.js", ["tools"], true, ["ipinfo", "ipl", "iplookup", "ipwho"]],
  ["tools/izen.js", ["tools"], true, ["izen", "skip", "skiplink"]],
  ["tools/jadwal.js", ["tools"], true, ["jadwalku", "jau", "sche", "schedule"]],
  ["tools/kalkulatormbg.js", ["tools"], true, ["kag", "kalkulatormbg", "kkmbg"]],
  ["tools/kirimpesangc.js", ["tools"], true, ["kirimpesangc", "krm", "pec", "pesangc", "sendgc"]],
  ["tools/linkid.js", ["tools"], true, ["geti", "getidlink", "idlink", "linkid"]],
  ["tools/lookup.js", ["tools"], true, ["dns", "dnsl", "dnslookup", "lookup", "whois"]],
  ["tools/mcstatus.js", ["tools"], true, ["mcs", "mcstat", "mcstatus"]],
  ["tools/myip.js", ["tools"], true, ["botip", "myip", "publ", "publicip"]],
  ["tools/npmdl.js", ["tools"], true, ["npmd", "npmdl", "npmdownload"]],
  ["tools/preset.js", ["tools"], true, ["preset", "prst"]],
  ["tools/ptv.js", ["tools"], true, ["cir", "circlevideo", "pvideo"]],
  ["tools/q.js", ["tools"], true, ["quoted"]],
  ["tools/qrcodefile.js", ["tools"], true, ["fileqr", "filetoqr", "flt", "qrco", "qrcodefile", "qrfile", "qruguu"]],
  ["tools/rch-2.js", ["tools"], true, ["reactchannel", "rel"]],
  ["tools/rch2.js", ["tools"], true, ["rch2", "rctc", "re2", "reactch2", "reactchannel2"]],
  ["tools/scanrepo.js", ["tools"], true, ["scanrepo", "scanrepodev", "scn", "scnr"]],
  ["tools/setname.js", ["tools"], true, ["setbotnama", "setnamebot"]],
  ["tools/struk.js", ["tools"], true, ["buak", "buatstruk", "pdfstruk", "pdk", "prin", "printstruk", "struk"]],
  ["tools/svo.js", [], true, ["send", "sendviewonce", "sendvo", "svo"]],
  ["tools/tebalteks.js", ["tools"], true, ["bldt", "boldtext", "tblt", "tebalteks"]],
  ["tools/tes.js", [], true, ["tes"]],
  ["tools/tidur.js", ["tools"], true, ["jamt", "jamtidur", "sleepcalc", "slp"]],
  ["tools/tocodeqr.js", ["tools"], true, ["linktoqr", "lnkt", "qrurl", "toco", "tocodeqr"]],
  ["tools/tools-barcode.js", ["tools"], true, []],
  ["tools/tools-source.js", ["tools"], true, []],
  ["tools/tools-ssweb.js", ["tools"], true, []],
  ["tools/tools-tofile.js", ["tools"], true, []],
  ["tools/tools-togif.js", ["tools"], true, ["sp4", "st4", "sticker2mp4", "stickertomp4", "tomp4", "wbp", "webp2mp4"]],
  ["tools/tweetss.js", ["tools"], true, ["orshot", "twee", "tweetimage", "tweetimg", "tweetss", "twg", "twtm"]],
  ["tools/usernamegen.js", ["tools"], true, ["genu", "genuser", "genusername", "gnsr", "srn", "srnm", "username", "usernamegen"]],
  ["tools/voice.js", ["tools"], true, ["ptt", "vn", "voice"]],
  ["tools/web2zip.js", ["tools"], true, ["saveweb2zip", "svw", "web2", "web2zip"]],
]

function expandRegexWords(src) {
  const m = /^\/(.+)\/([a-z]*)$/.exec(src)
  if (!m) return []
  let body = m[1].trim()
  body = body.replace(/^\^/, '').replace(/\$$/, '')
  if (body.startsWith('(')) {
    let d = 0, end = -1
    for (let k = 0; k < body.length; k++) {
      if (body[k] === '(') d++
      if (body[k] === ')') { d--; if (d === 0) { end = k; break } }
    }
    if (end === body.length - 1) body = body.slice(1, -1)
  }
  const parts = []
  let depth = 0, cur = ''
  for (const ch of body) {
    if (ch === '(' || ch === '[') depth++
    if (ch === ')' || ch === ']') depth--
    if (ch === '|' && depth === 0) { parts.push(cur); cur = '' } else cur += ch
  }
  parts.push(cur)
  const out = new Set()
  const expandAlt = (alt) => {
    alt = alt.trim().replace(/^\^/, '').replace(/\$$/, '')
    let variants = ['']
    let i = 0
    while (i < alt.length) {
      if (alt[i] === '(') {
        let j = i, d = 0
        while (j < alt.length) { if (alt[j] === '(') d++; if (alt[j] === ')') { d--; if (!d) break } j++ }
        const inner = alt.slice(i + 1, j)
        const optional = alt[j + 1] === '?'
        const opts = inner.split('|').map(s => s.trim())
        const next = []
        for (const v of variants) for (const o of opts) next.push(v + o)
        if (optional) next.push(...variants)
        variants = next
        i = j + (optional ? 2 : 1)
      } else {
        variants = variants.map(v => v + alt[i])
        i++
      }
    }
    return variants.filter(v => /^[A-Za-z0-9_\-\.]+$/.test(v))
  }
  for (const p of parts) for (const w of expandAlt(p)) out.add(w.toLowerCase())
  return [...out]
}
function commandKeys(plugin) {
  const cmd = plugin && plugin.command
  const keys = []
  const add = c => {
    if (typeof c === 'string') keys.push(c.toLowerCase())
    else if (c instanceof RegExp) keys.push(...expandRegexWords(String(c)))
  }
  if (Array.isArray(cmd)) cmd.forEach(add)
  else if (cmd !== undefined && cmd !== null) add(cmd)
  return keys
}

for (const [rel, tags, hasCmd, expected] of FILES) {
  test(`xorizn ${rel}: require + metadata`, () => {
    const plugin = require(path.join(__dirname, '..', 'plugins', rel))
    assert.equal(typeof plugin, 'function', 'handler harus fungsi')
    if (hasCmd) assert.ok(plugin.command !== undefined && plugin.command !== null, 'harus punya command')
    if (expected.length) {
      const keys = commandKeys(plugin)
      for (const c of expected) assert.ok(keys.includes(c), `command '${c}' hilang (ada: ${keys.join(',')})`)
    }
    if (tags.length) assert.ok((plugin.tags || []).includes(tags[0]), `tags harus memuat '${tags[0]}' (ada: ${(plugin.tags || []).join(',')})`)
  })
  test(`xorizn ${rel}: hasil konversi CJS`, () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'plugins', rel), 'utf8')
    const nocmt = src.split('\n').filter(l => !l.trim().startsWith('//')).join('\n')
    assert.ok(!/^\s*import\s/m.test(nocmt), 'masih ada import ESM')
    assert.ok(!/^\s*export\s/m.test(nocmt), 'masih ada export ESM')
    assert.ok(!nocmt.includes('import.meta'), 'masih ada import.meta')
    if (rel !== 'owner/addgacha.js') assert.ok(!nocmt.includes('plugins-foreign/'), 'masih require ke plugins-foreign')
    assert.ok(!/require\([^)]*plugins-foreign/.test(nocmt), 'masih require ke plugins-foreign')
  })
}

test('xorizn lib: require + exports', () => {
  const db = require('../lib/xorizn/xorizn-database.js')
  assert.equal(typeof db, 'function', 'xorizn-database default = getDatabase fn')
  assert.equal(typeof db.getDatabase, 'function')
  assert.equal(typeof db.Database, 'function')
  const inst = db.getDatabase()
  assert.equal(typeof inst.getUser, 'function')
  const u = inst.getUser('628123456789@s.whatsapp.net')
  assert.equal(typeof u.koin, 'number')
  const te = require('../lib/xorizn/xorizn-error.js')
  assert.equal(typeof te, 'function')
  assert.ok(String(te('.', 'pro', 'Budi')).includes('pro'))
  const lvl = require('../lib/xorizn/xorizn-level.js')
  assert.equal(typeof lvl.calculateLevel, 'function')
  assert.equal(typeof lvl.addExpWithLevelCheck, 'function')
  const zdb = require('../lib/xorizn/zenith-database.js')
  assert.equal(typeof zdb.getDatabase, 'function')
  const adb = require('../lib/xorizn/aurora-database.js')
  assert.equal(typeof adb.getDatabase, 'function')
  const odb = require('../lib/xorizn/orbit-database.js')
  assert.equal(typeof odb.getDatabase, 'function')
  const ctx = require('../lib/xorizn/xorizn-context.js')
  assert.ok(ctx && typeof ctx === 'object')
  const cfg = require('../lib/xorizn/nimbus-config.js')
  assert.ok(cfg && typeof cfg === 'object')
  const zcfg = require('../lib/xorizn/zenith-config.js')
  assert.ok(zcfg && typeof zcfg === 'object')
  const ephoto = require('../lib/xorizn/ephoto.js')
  assert.equal(typeof ephoto.ephoto, 'function')
  const yt = require('../lib/xorizn/youtube.js')
  assert.equal(typeof yt.search, 'function')
  const media = require('../lib/xorizn/media.js')
  assert.equal(typeof media.kindOf, 'function')
  const bc = require('../lib/xorizn/baileys-compat.js')
  assert.equal(typeof bc.generateWAMessage, 'function')
  const unl = require('../lib/xorizn/unlimitedai-nimbus.js')
  assert.ok(unl && typeof unl === 'object')
})

test('xorizn lib/rich-bridge.js: 2 require sudah ke lib/xorizn (bukan plugins-foreign)', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'lib', 'rich-bridge.js'), 'utf8')
  assert.ok(!src.includes('plugins-foreign/xorizn-bot'), 'masih ada require ke plugins-foreign/xorizn-bot')
  assert.ok(src.includes("xorizn/nimbus-config"), 'require nimbus-config lokal hilang')
  assert.ok(src.includes('xorizn/xorizn-database'), 'require xorizn-database lokal hilang')
  const { ElysiaRuntime } = require('../lib/rich-bridge.js')
  assert.ok(ElysiaRuntime && typeof ElysiaRuntime === 'object')
  assert.equal(typeof ElysiaRuntime.getDatabase, 'function')
  assert.ok(ElysiaRuntime.config && typeof ElysiaRuntime.config === 'object')
})

function mockM(over = {}) {
  const replies = []
  const m = {
    sender: '628123456789@s.whatsapp.net', chat: '628123456789@s.whatsapp.net',
    key: { id: 'x' }, body: '.pro Budi', text: 'Budi', args: ['Budi'], prefix: '.',
    command: 'pro', pushName: 'Budi', mentionedJid: [],
    reply: async (t) => { replies.push(String(t)); return t },
    ...over,
  }
  m._replies = replies
  return m
}
const mockConn = { sock: { sendMessage: async () => ({}) }, sendMessage: async () => ({}) }

test('xorizn perilaku: cek/pro balas persen gamer', async () => {
  const plugin = require('../plugins/cek/cekpro.js')
  assert.deepEqual([...plugin.command].sort(), ['pro'])
  const m = mockM()
  await plugin(m, { conn: mockConn, text: 'Budi', args: ['Budi'], usedPrefix: '.', command: 'pro' })
  assert.ok(m._replies.length === 1, 'harus 1 balasan')
  assert.match(m._replies[0], /Tingkat kegameran/i)
})

test('xorizn gabung/rename: casino xorizn hidup sebagai .gamble, .casino tetap lokal', () => {
  const xz = require('../plugins/rpg/casino.js')
  const keys = commandKeys(xz)
  assert.ok(keys.includes('gamble'), '.gamble harus ada')
  assert.ok(!keys.includes('casino'), '.casino harus dilepas (milik lokal rpg-casino.js)')
  const lokal = require('../plugins/rpg/rpg-casino.js')
  assert.ok(commandKeys(lokal).includes('casino'), 'lokal .casino harus tetap ada')
})

test('xorizn temuan: snackvideodl DINONAKTIFKAN (duplikat plugin Jaky nonaktif)', () => {
  const p = require('../plugins/download/snackvideodl.js')
  assert.equal(p.disabled, true, 'harus disabled sampai user memutuskan')
  assert.ok(commandKeys(p).includes('snackvideo'))
})

test('xorizn werewolf: extras + wwkill impor nightActionHandler', () => {
  const ww = require('../plugins/game/werewolf.js')
  assert.equal(typeof ww, 'function')
  assert.equal(typeof ww.nightActionHandler, 'function')
  assert.ok(ww.ROLES && typeof ww.ROLES === 'object')
  assert.equal(typeof ww.sendWW, 'function')
  const kill = require('../plugins/game/wwkill.js')
  assert.equal(typeof kill, 'function')
})

test('xorizn Jaky: tidak ada NSFW baru jadi premium; swhdv2 tetap premium sumber', () => {
  const swhd = require('../plugins/premium/swhdv2.js')
  assert.equal(swhd.premium, true)
  for (const [rel] of FILES) {
    const p = require(path.join(__dirname, '..', 'plugins', rel))
    if (rel === 'premium/swhdv2.js') continue
    assert.notEqual(p.premium, true, `${rel} tidak boleh premium (bukan NSFW sumber)`)
  }
})

test('xorizn foreign kosong: tidak ada .js aktif tersisa', () => {
  const dir = path.join(__dirname, '..', 'plugins-foreign', 'xorizn-bot')
  const left = []
  const walk = d => {
    if (!fs.existsSync(d)) return
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, e.name)
      if (e.isDirectory()) walk(full)
      else if (e.isFile() && e.name.endsWith('.js') && !e.name.includes('.bak.')) left.push(full)
    }
  }
  walk(dir)
  assert.deepEqual(left, [], `masih ada .js aktif: ${left.slice(0, 10).join(', ')}`)
})
