// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/pulse/plugins/fun/ceksange.js -> plugins/fun/ceksange.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { generateFunCard } = require('../../lib/xorizn/pulse-canvas-fun.js');

const getCleanTag = (jid) => {
	if (!jid) return '';
	return String(jid).split('@')[0].split(':')[0];
};

const getTarget = async (m, text, user, getUser) => {
	let targetJid = null;
	let targetName = '';

	if (m.mentionedJid && m.mentionedJid.length > 0) {
		targetJid = m.mentionedJid[0];
	} else if (m.quoted && m.quoted.sender) {
		targetJid = m.quoted.sender;
	} else if (text && text.trim().length > 0) {
		const cleanNum = text.replace(/[^0-9]/g, '');
		if (cleanNum.length >= 7 && cleanNum.length <= 15) {
			targetJid = cleanNum + '@s.whatsapp.net';
		} else {
			targetName = text.trim();
		}
	} else {
		targetJid = m.sender;
	}

	let cardName = targetName;
	let captionTag = targetName;

	if (targetJid) {
		const cleanTag = getCleanTag(targetJid);
		captionTag = `@${cleanTag}`;

		if (!cardName) {
			let uData = null;
			if (targetJid === m.sender && user) {
				uData = user;
			} else if (typeof getUser === 'function') {
				try { uData = await getUser(targetJid); } catch (_) {}
			}
			
			const foundName = uData?.name || uData?.nama || (m.quoted?.sender === targetJid ? m.quoted?.pushName : null);
			if (foundName && foundName !== 'User' && !/^\d+$/.test(foundName)) {
				cardName = foundName;
			} else if (targetJid === m.sender && m.pushName) {
				cardName = m.pushName;
			} else {
				cardName = `@${cleanTag}`;
			}
		}
	}

	return { targetJid, targetName: cardName, captionTag: captionTag || cardName };
};

const getPercentage = () => Math.floor(Math.random() * 101);

const getAnalysis = (pct) => {
	let comment = '', categoryVal = '';
	if (pct > 85) { comment = 'Pikiran kotor 24/7! Liat knalpot motor aja ngeres!'; categoryVal = 'Sange Akut 🥵'; }
	else if (pct > 60) { comment = 'Sering mikir ngeres pas lagi ngelamun sendirian.'; categoryVal = 'Agak Liar 🫣'; }
	else if (pct > 30) { comment = 'Normal, masih punya rasa malu dan iman.'; categoryVal = 'Terkendali 😌'; }
	else { comment = 'Pikiran suci murni, hatinya sebersih kain kafan!'; categoryVal = 'Suci Polos 👼'; }
	return { comment, categoryVal };
};

const handler = async (m, { conn: sock, text, user, getUser }) => {
	const { targetJid, targetName, captionTag } = await getTarget(m, text, user, getUser);
	const percentage = getPercentage();
	const { comment, categoryVal } = getAnalysis(percentage);

	let ppUrl = null;
	if (targetJid && sock?.getProfilePicture) {
		try { 
			ppUrl = await sock.getProfilePicture(targetJid).catch(() => null); 
		} catch (_) {}
	}

	const cardBuffer = await generateFunCard({
		title: '🌶️ CEK TINGKAT SANGE',
		badgeText: `🔥 ${percentage}% SANGE`,
		titleBg: '#ea580c',
		badgeBg: '#ffea00',
		name: targetName,
		rate: percentage,
		categoryLabel: 'Level Kesangean',
		categoryValue: categoryVal,
		descLabel: 'Catatan Analisis',
		descValue: comment,
		footerText: 'Istighfar & bersihkan pikiranmu ya guys!',
		barColor: '#fb923c',
		ppUrl
	}).catch(() => null);

	const caption = `🎯 *ʜᴀsɪʟ ᴄʜᴇᴄᴋ* 🎯\n\n` +
		`• 👤 *ᴛᴀʀɢᴇᴛ:* ${captionTag}\n` +
		`• 📊 *ᴘᴇʀsᴇɴᴛᴀsᴇ:* *${percentage}%*\n` +
		`• 🏷️ *sᴛᴀᴛᴜs:* ${categoryVal}\n` +
		`• 💬 *ᴄᴀᴛᴀᴛᴀɴ:* _"${comment}"_\n\n` +
		`© wabot-aq`;


	const mentions = targetJid ? [targetJid] : [];
	if (cardBuffer) {
		return sock.sendMessage(m.chat, {
			image: cardBuffer,
			caption,
			mentions
		}, { quoted: m });
	} else {
		return sock.sendMessage(m.chat, {
			text: caption,
			mentions
		}, { quoted: m });
	}
};

handler.help = ["ceksange"];
handler.tags = ["fun"];
handler.command = ["ceksange", "sangecheck", "cksn", "sngc"];
handler.limit = true

module.exports = handler;
