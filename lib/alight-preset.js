// Preset Alight Motion Finder — diadaptasi dari paste-an user (WILLzzz Termux).
// Sumber: https://whatsapp.com/channel/0029VbDWBmtA89MamPba8q3f
// Cara kerja: diberi URL video TikTok -> cari link preset Alight Motion
// (alightcreative.com/am/share/u/...) di caption + komentar + balasannya
// (tiktok.com langsung + fallback tikwm.com), plus URL download video.
// Dipakai plugin plugins/search/alightpreset.js (.alightpreset / .preset).
// Perubahan dari aslinya: blok CLI `if (require.main === module)` dibuang;
// file ini lib murni (module.exports { scrape, run, sampleInput }).
// CATATAN: downloadUrl video yang dikembalikan scraper tidak bisa diunduh
// dari VPS (TikTok CDN 403) — plugin hanya menampilkannya sebagai link teks.
/*
# Name : Preset Alight Motion Finder
# Type : CJS
# Url : https://tiktok.com
# Source : https://whatsapp.com/channel/0029VbDWBmtA89MamPba8q3f
*/
const axios = require("axios");

const SOURCE = "https://tiktok.com/";
const sampleInput = "https://vt.tiktok.com/ZSsfbuyVB";

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  Accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,application/json,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9,id;q=0.8",
  Referer: "https://www.tiktok.com/",
  "Upgrade-Insecure-Requests": "1",
};

const ALIGHT_LINK_REGEX =
  /https?:\/\/alightcreative\.com\/am\/share\/u\/[^\s"'<>)\]]+/gi;

function normalizeInputUrl(rawInput) {
  if (typeof rawInput === "string") {
    return rawInput.trim();
  }
  if (rawInput && typeof rawInput === "object") {
    const candidate =
      rawInput.url || rawInput.videoUrl || rawInput.link || rawInput.input || "";
    return typeof candidate === "string" ? candidate.trim() : "";
  }
  return "";
}

function isValidHttpUrl(str) {
  if (typeof str !== "string" || !str.trim()) {
    return false;
  }
  try {
    const u = new URL(str.trim());
    return u.protocol === "http:" || u.protocol === "https:";
  } catch (_) {
    return false;
  }
}

function decodeEscapedUrl(raw) {
  if (typeof raw !== "string") {
    return null;
  }
  let cleaned = raw.trim();
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  cleaned = cleaned
    .replace(/\\u002F/gi, "/")
    .replace(/\\u003A/gi, ":")
    .replace(/\\u003F/gi, "?")
    .replace(/\\u0026/gi, "&")
    .replace(/\\u003D/gi, "=")
    .replace(/\\\//g, "/")
    .replace(/&amp;/gi, "&")
    .trim();

  if (!/^https?:\/\//i.test(cleaned)) {
    return null;
  }
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.toString();
  } catch (_) {
    return null;
  }
}

function normalizeResolvedVideoUrl(candidate, baseUrl = "https://www.tikwm.com") {
  if (typeof candidate !== "string" || !candidate.trim()) {
    return null;
  }
  const decoded = decodeEscapedUrl(candidate);
  if (decoded) {
    return decoded;
  }
  const trimmed = candidate.trim();
  if (trimmed.startsWith("/")) {
    try {
      return new URL(trimmed, baseUrl).toString();
    } catch (_) {
      return null;
    }
  }
  return null;
}

function cleanAlightUrl(rawUrl) {
  if (typeof rawUrl !== "string") {
    return null;
  }
  const cleaned = rawUrl.trim().replace(/[.,!?;:'"’”)\]]+$/g, "");
  try {
    const u = new URL(cleaned);
    if (
      u.hostname.toLowerCase() === "alightcreative.com" &&
      /^\/am\/share\/u\/[^/]+/i.test(u.pathname)
    ) {
      return `https://alightcreative.com${u.pathname}${u.search}`;
    }
  } catch (_) {
    return null;
  }
  return null;
}

function extractAlightUrlsFromText(text) {
  if (
    typeof text !== "string" ||
    !text ||
    !text.includes("alightcreative.com")
  ) {
    return [];
  }
  const decoded = text
    .replace(/\\u002F/gi, "/")
    .replace(/\\u003A/gi, ":")
    .replace(/\\u003F/gi, "?")
    .replace(/\\u0026/gi, "&")
    .replace(/\\u003D/gi, "=")
    .replace(/&amp;/gi, "&");

  const matches = decoded.match(ALIGHT_LINK_REGEX) || [];
  const results = [];
  for (const m of matches) {
    const normalized = cleanAlightUrl(m);
    if (normalized && !results.includes(normalized)) {
      results.push(normalized);
    }
  }
  return results;
}

function extractVideoIdFromUrl(urlStr) {
  if (typeof urlStr !== "string") {
    return null;
  }
  const match = urlStr.match(/\/(?:video|photo)\/(\d+)/);
  if (match && match[1]) {
    return match[1];
  }
  const queryMatch = urlStr.match(/[?&](?:item_id|aweme_id|video_id)=(\d+)/);
  return queryMatch && queryMatch[1] ? queryMatch[1] : null;
}

function addLinkEntries(out, seenUrls, urls, meta) {
  for (const url of urls) {
    if (!url || seenUrls.has(url)) {
      continue;
    }
    seenUrls.add(url);
    out.push({
      url,
      sourceType: meta.sourceType,
      commentId: meta.commentId || null,
      author: meta.author || null,
    });
  }
}

function scanObjectForCaptionLinks(
  node,
  out,
  seenUrls,
  depth = 0,
  visited = new WeakSet()
) {
  if (!node || typeof node !== "object" || depth > 7 || visited.has(node)) {
    return;
  }
  visited.add(node);

  if (Array.isArray(node)) {
    for (const item of node) {
      scanObjectForCaptionLinks(item, out, seenUrls, depth + 1, visited);
    }
    return;
  }

  const authorObj =
    node.author && typeof node.author === "object"
      ? node.author
      : node.user && typeof node.user === "object"
      ? node.user
      : null;

  const authorName =
    (typeof authorObj?.uniqueId === "string" && authorObj.uniqueId.trim()) ||
    (typeof authorObj?.unique_id === "string" && authorObj.unique_id.trim()) ||
    (typeof authorObj?.nickname === "string" && authorObj.nickname.trim()) ||
    (typeof node.authorName === "string" && node.authorName.trim()) ||
    null;

  const captionCandidates = [
    node.desc,
    node.description,
    node.title,
    node.caption,
    node.shareDesc,
    node.share_desc,
    node.text,
  ];

  for (const fieldVal of captionCandidates) {
    if (
      typeof fieldVal === "string" &&
      fieldVal.includes("alightcreative.com")
    ) {
      const found = extractAlightUrlsFromText(fieldVal);
      if (found.length > 0) {
        addLinkEntries(out, seenUrls, found, {
          sourceType: "caption",
          commentId: null,
          author: authorName,
        });
      }
    }
  }

  for (const key of Object.keys(node)) {
    if (key === "comments" || key === "reply_comment" || key === "replies") {
      continue;
    }
    scanObjectForCaptionLinks(node[key], out, seenUrls, depth + 1, visited);
  }
}

function pickUrl(val) {
  if (typeof val === "string") {
    return decodeEscapedUrl(val);
  }
  if (Array.isArray(val)) {
    for (const item of val) {
      const found = pickUrl(item);
      if (found) {
        return found;
      }
    }
    return null;
  }
  if (val && typeof val === "object") {
    return (
      pickUrl(val.play_addr) ||
      pickUrl(val.playAddr) ||
      pickUrl(val.download_addr) ||
      pickUrl(val.downloadAddr) ||
      pickUrl(val.url_list) ||
      pickUrl(val.urlList) ||
      pickUrl(val.urls) ||
      pickUrl(val.url) ||
      pickUrl(val.uri) ||
      null
    );
  }
  return null;
}

function findVideoDownloadUrlInObject(node, depth = 0, visited = new WeakSet()) {
  if (!node || typeof node !== "object" || depth > 8 || visited.has(node)) {
    return null;
  }
  visited.add(node);

  const directKeys = [
    "playAddr",
    "play_addr",
    "downloadAddr",
    "download_addr",
    "playUrl",
    "play_url",
    "downloadUrl",
    "download_url",
  ];

  if (!Array.isArray(node)) {
    for (const k of directKeys) {
      if (node[k] != null) {
        const candidate = pickUrl(node[k]);
        if (candidate && /tiktok|tiktokcdn|aweme|video/i.test(candidate)) {
          return candidate;
        }
      }
    }
  }

  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findVideoDownloadUrlInObject(item, depth + 1, visited);
      if (found) {
        return found;
      }
    }
    return null;
  }

  for (const key of Object.keys(node)) {
    const found = findVideoDownloadUrlInObject(node[key], depth + 1, visited);
    if (found) {
      return found;
    }
  }

  return null;
}

async function resolveVideoPage(rawUrl, linksOut, seenUrls, deadline) {
  let finalUrl = rawUrl;
  let videoId = extractVideoIdFromUrl(finalUrl);
  let downloadUrl = null;
  let status = null;
  const remaining = Math.max(800, deadline - Date.now());

  try {
    const res = await axios.get(rawUrl, {
      timeout: Math.min(2800, remaining),
      maxRedirects: 5,
      headers: HEADERS,
      validateStatus: () => true,
    });
    status = res.status;

    const reqUrl = res?.request?.res?.responseUrl || res?.config?.url || rawUrl;
    if (typeof reqUrl === "string" && reqUrl.trim()) {
      finalUrl = reqUrl.trim();
    }
    if (!videoId) {
      videoId = extractVideoIdFromUrl(finalUrl);
    }

    if (typeof res?.data === "string" && res.data.length > 0) {
      if (!videoId) {
        const idMatch = res.data.match(
          /"aweme_id"\s*:\s*"(\d+)"|"itemId"\s*:\s*"(\d+)"/
        );
        if (idMatch) {
          videoId = idMatch[1] || idMatch[2] || null;
        }
      }

      const universalMatch = res.data.match(
        /<script\s+id=["']__UNIVERSAL_DATA_FOR_REHYDRATION__["'][^>]*>([\s\S]*?)<\/script>/i
      );
      if (universalMatch && universalMatch[1]) {
        try {
          const parsed = JSON.parse(universalMatch[1].trim());
          scanObjectForCaptionLinks(parsed, linksOut, seenUrls);
          downloadUrl = findVideoDownloadUrlInObject(parsed);
        } catch (_) {
          // Abaikan JSON tidak valid
        }
      }

      if (!downloadUrl || res.data.includes("alightcreative.com")) {
        const sigiMatch = res.data.match(
          /<script\s+id=["']SIGI_STATE["'][^>]*>([\s\S]*?)<\/script>/i
        );
        if (sigiMatch && sigiMatch[1]) {
          try {
            const sigi = JSON.parse(sigiMatch[1].trim());
            scanObjectForCaptionLinks(sigi, linksOut, seenUrls);
            if (!downloadUrl) {
              downloadUrl = findVideoDownloadUrlInObject(sigi);
            }
          } catch (_) {

          }
        }
      }

      if (!downloadUrl) {
        const rawUrlMatch = res.data.match(
          /"(?:playAddr|downloadAddr|play_url|download_url)"\s*:\s*"([^"]+)"/i
        );
        if (rawUrlMatch && rawUrlMatch[1]) {
          downloadUrl = decodeEscapedUrl(rawUrlMatch[1]);
        }
      }

      if (res.data.includes("alightcreative.com")) {
        const directHtmlLinks = extractAlightUrlsFromText(res.data);
        if (directHtmlLinks.length > 0) {
          addLinkEntries(linksOut, seenUrls, directHtmlLinks, {
            sourceType: "caption",
            commentId: null,
            author: null,
          });
        }
      }
    }
  } catch (_) {

  }

  return { resolvedUrl: finalUrl, videoId, downloadUrl, status };
}

function getCommentAuthor(comment) {
  if (!comment || typeof comment !== "object") {
    return null;
  }
  const u =
    comment.user && typeof comment.user === "object" ? comment.user : {};
  return (
    (typeof u.unique_id === "string" && u.unique_id.trim()) ||
    (typeof u.uniqueId === "string" && u.uniqueId.trim()) ||
    (typeof u.nickname === "string" && u.nickname.trim()) ||
    (typeof comment.author === "string" && comment.author.trim()) ||
    null
  );
}

function getCommentId(comment) {
  if (!comment || typeof comment !== "object") {
    return null;
  }
  const rawId = comment.cid || comment.comment_id || comment.id || null;
  return rawId != null && String(rawId).trim() !== ""
    ? String(rawId).trim()
    : null;
}

function extractLinksFromCommentObject(comment, sourceType, out, seenUrls) {
  if (!comment || typeof comment !== "object") {
    return;
  }

  const commentId = getCommentId(comment);
  const author = getCommentAuthor(comment);

  const textCandidates = [
    comment.text,
    comment.content,
    comment.comment_text,
    comment.share_info?.desc,
  ];

  for (const txt of textCandidates) {
    if (typeof txt === "string" && txt.includes("alightcreative.com")) {
      const urls = extractAlightUrlsFromText(txt);
      addLinkEntries(out, seenUrls, urls, {
        sourceType,
        commentId,
        author,
      });
    }
  }

  const nestedReplies = [
    ...(Array.isArray(comment.reply_comment) ? comment.reply_comment : []),
    ...(Array.isArray(comment.replies) ? comment.replies : []),
  ];

  for (const rep of nestedReplies) {
    extractLinksFromCommentObject(rep, "reply", out, seenUrls);
  }
}

async function fetchRepliesForComment(
  videoId,
  commentId,
  resolvedUrl,
  out,
  seenUrls,
  deadline
) {
  if (!videoId || !commentId || Date.now() >= deadline) {
    return;
  }

  const endpoints = [
    "https://www.tiktok.com/api/comment/list/reply/",
    "https://m.tiktok.com/api/comment/list/reply/",
  ];

  for (const baseUrl of endpoints) {
    if (Date.now() >= deadline) {
      break;
    }

    let cursor = 0;
    let hasMore = true;
    let pages = 0;
    let foundAny = false;

    while (hasMore && pages < 2 && Date.now() < deadline) {
      pages += 1;
      const remaining = deadline - Date.now();
      if (remaining <= 200) {
        break;
      }

      try {
        const res = await axios.get(baseUrl, {
          timeout: Math.min(1800, remaining),
          params: {
            aweme_id: videoId,
            item_id: videoId,
            comment_id: commentId,
            cursor,
            count: 30,
            aid: 1988,
          },
          headers: {
            ...HEADERS,
            Accept: "application/json, text/plain, */*",
            Referer: resolvedUrl || SOURCE,
          },
          validateStatus: () => true,
        });

        const list =
          res?.data?.comments ||
          res?.data?.reply_comments ||
          res?.data?.data?.comments ||
          null;

        if (
          res.status < 200 ||
          res.status >= 300 ||
          !Array.isArray(list) ||
          list.length === 0
        ) {
          break;
        }

        foundAny = true;
        for (const rep of list) {
          extractLinksFromCommentObject(rep, "reply", out, seenUrls);
        }

        const nextCursor = Number(
          res?.data?.cursor ?? res?.data?.next_cursor ?? 0
        );
        const apiHasMore = Boolean(res?.data?.has_more ?? res?.data?.hasMore);
        if (
          !apiHasMore ||
          !Number.isFinite(nextCursor) ||
          nextCursor === cursor
        ) {
          hasMore = false;
        } else {
          cursor = nextCursor;
        }
      } catch (_) {
        break;
      }
    }

    if (foundAny) {
      break;
    }
  }
}

async function runWithConcurrency(items, concurrency, workerFn) {
  let index = 0;
  const runners = Array.from(
    { length: Math.min(concurrency, items.length) },
    async () => {
      while (index < items.length) {
        const currentIdx = index;
        index += 1;
        await workerFn(items[currentIdx]);
      }
    }
  );
  await Promise.all(runners);
}

async function fetchCommentsAndRepliesFromTikTok(
  videoId,
  resolvedUrl,
  out,
  seenUrls,
  deadline
) {
  if (!videoId || Date.now() >= deadline) {
    return { status: null, foundComments: false };
  }

  const endpoints = [
    "https://www.tiktok.com/api/comment/list/",
    "https://m.tiktok.com/api/comment/list/",
  ];

  let lastStatus = null;
  let foundComments = false;

  for (const baseUrl of endpoints) {
    if (Date.now() >= deadline) {
      break;
    }

    let cursor = 0;
    let hasMore = true;
    let pages = 0;
    const parentCommentIds = [];

    while (hasMore && pages < 2 && Date.now() < deadline) {
      pages += 1;
      const remaining = deadline - Date.now();
      if (remaining <= 200) {
        break;
      }

      try {
        const res = await axios.get(baseUrl, {
          timeout: Math.min(1800, remaining),
          params: {
            aweme_id: videoId,
            cursor,
            count: 50,
            aid: 1988,
          },
          headers: {
            ...HEADERS,
            Accept: "application/json, text/plain, */*",
            Referer: resolvedUrl || SOURCE,
          },
          validateStatus: () => true,
        });
        lastStatus = res.status;

        const list = res?.data?.comments || res?.data?.data?.comments || null;

        if (
          res.status < 200 ||
          res.status >= 300 ||
          !Array.isArray(list) ||
          list.length === 0
        ) {
          break;
        }

        foundComments = true;
        for (const c of list) {
          extractLinksFromCommentObject(c, "comment", out, seenUrls);
          const cid = getCommentId(c);
          const replyTotal = Number(
            c?.reply_comment_total ?? c?.replyCommentTotal ?? 0
          );
          const hasEmbeddedReplies =
            (Array.isArray(c?.reply_comment) && c.reply_comment.length > 0) ||
            (Array.isArray(c?.replies) && c.replies.length > 0);
          if (
            cid &&
            (replyTotal > 0 || !hasEmbeddedReplies) &&
            parentCommentIds.length < 8
          ) {
            parentCommentIds.push(cid);
          }
        }

        const nextCursor = Number(
          res?.data?.cursor ?? res?.data?.next_cursor ?? 0
        );
        const apiHasMore = Boolean(res?.data?.has_more ?? res?.data?.hasMore);
        if (
          !apiHasMore ||
          !Number.isFinite(nextCursor) ||
          nextCursor === cursor
        ) {
          hasMore = false;
        } else {
          cursor = nextCursor;
        }
      } catch (_) {
        break;
      }
    }

    if (parentCommentIds.length > 0 && Date.now() < deadline) {
      await runWithConcurrency(parentCommentIds, 4, async (cid) => {
        if (Date.now() < deadline) {
          await fetchRepliesForComment(
            videoId,
            cid,
            resolvedUrl,
            out,
            seenUrls,
            deadline
          );
        }
      });
    }

    if (foundComments) {
      break;
    }
  }

  return { status: lastStatus, foundComments };
}

async function fetchCommentsAndRepliesFromFallback(
  videoId,
  out,
  seenUrls,
  deadline
) {
  if (!videoId || Date.now() >= deadline) {
    return { status: null, foundComments: false };
  }

  let cursor = 0;
  let hasMore = true;
  let pages = 0;
  let lastStatus = null;
  let foundComments = false;

  while (hasMore && pages < 2 && Date.now() < deadline) {
    pages += 1;
    const remaining = deadline - Date.now();
    if (remaining <= 200) {
      break;
    }

    try {
      const body = new URLSearchParams({
        url: `https://www.tiktok.com/video/${videoId}`,
        count: "50",
        cursor: String(cursor),
      }).toString();

      const res = await axios.post(
        "https://www.tikwm.com/api/comment/list",
        body,
        {
          timeout: Math.min(1800, remaining),
          headers: {
            ...HEADERS,
            "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
            Accept: "application/json, text/javascript, */*; q=0.01",
            Origin: "https://www.tikwm.com",
            Referer: "https://www.tikwm.com/",
          },
          validateStatus: () => true,
        }
      );
      lastStatus = res.status;

      const list =
        res?.data?.data?.comments ||
        res?.data?.data?.list ||
        (Array.isArray(res?.data?.data) ? res.data.data : null);

      if (
        res.status < 200 ||
        res.status >= 300 ||
        !Array.isArray(list) ||
        list.length === 0
      ) {
        break;
      }

      foundComments = true;
      for (const c of list) {
        extractLinksFromCommentObject(c, "comment", out, seenUrls);
      }

      const nextCursor = Number(res?.data?.data?.cursor ?? 0);
      const apiHasMore = Boolean(
        res?.data?.data?.hasMore ?? res?.data?.data?.has_more
      );
      if (
        !apiHasMore ||
        !Number.isFinite(nextCursor) ||
        nextCursor === cursor
      ) {
        hasMore = false;
      } else {
        cursor = nextCursor;
      }
    } catch (_) {
      break;
    }
  }

  return { status: lastStatus, foundComments: false };
}

function extractTikwmDownloadUrl(dataObj) {
  if (!dataObj || typeof dataObj !== "object") {
    return null;
  }

  const orderedCandidates = [
    dataObj.hdplay,
    dataObj.play,
    dataObj.wmplay,
    dataObj.hd_play,
    dataObj.wm_play,
  ];

  for (const cand of orderedCandidates) {
    const normalized = normalizeResolvedVideoUrl(cand, "https://www.tikwm.com");
    if (normalized) {
      return normalized;
    }
  }

  if (Array.isArray(dataObj.images) && dataObj.images.length > 0) {
    for (const img of dataObj.images) {
      const normalizedImg = normalizeResolvedVideoUrl(
        img,
        "https://www.tikwm.com"
      );
      if (normalizedImg) {
        return normalizedImg;
      }
    }
  }

  const nested = findVideoDownloadUrlInObject(dataObj);
  return normalizeResolvedVideoUrl(nested, "https://www.tikwm.com");
}

function buildFallbackDownloadUrl(targetUrl, videoId) {
  if (videoId) {
    return `https://www.tikwm.com/video/media/play/${videoId}.mp4`;
  }
  if (typeof targetUrl === "string" && targetUrl.trim()) {
    return targetUrl.trim();
  }
  return null;
}

async function fetchDownloadUrlFromFallback(targetUrl, videoId, deadline) {
  const candidates = [];
  if (typeof targetUrl === "string" && targetUrl.trim()) {
    candidates.push(targetUrl.trim());
  }
  if (videoId) {
    const canonical = `https://www.tiktok.com/video/${videoId}`;
    if (!candidates.includes(canonical)) {
      candidates.push(canonical);
    }
  }

  let lastStatus = null;

  for (const candidateUrl of candidates) {
    const remaining = deadline - Date.now();
    if (remaining <= 200) {
      break;
    }

    try {
      const body = new URLSearchParams({
        url: candidateUrl,
        hd: "1",
      }).toString();

      const res = await axios.post("https://www.tikwm.com/api/", body, {
        timeout: Math.min(2800, remaining),
        headers: {
          ...HEADERS,
          "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
          Accept: "application/json, text/javascript, */*; q=0.01",
          Origin: "https://www.tikwm.com",
          Referer: "https://www.tikwm.com/",
        },
        validateStatus: () => true,
      });

      lastStatus = res.status || 200;
      const payload = res?.data;
      const dataObj =
        payload && typeof payload === "object"
          ? payload.data && typeof payload.data === "object"
            ? payload.data
            : payload
          : null;

      const resolved = extractTikwmDownloadUrl(dataObj);
      if (resolved) {
        return {
          downloadUrl: resolved,
          status: lastStatus,
        };
      }
    } catch (_) {

    }
  }

  return {
    downloadUrl: buildFallbackDownloadUrl(targetUrl, videoId),
    status: lastStatus,
  };
}

async function runCombinedScrape(inputUrl, deadline) {
  const links = [];
  const seenUrls = new Set();

  const pageInfo = await resolveVideoPage(inputUrl, links, seenUrls, deadline);

  const [primaryComments, fallbackComments, fallbackDownload] =
    await Promise.all([
      fetchCommentsAndRepliesFromTikTok(
        pageInfo.videoId,
        pageInfo.resolvedUrl,
        links,
        seenUrls,
        deadline
      ),
      fetchCommentsAndRepliesFromFallback(
        pageInfo.videoId,
        links,
        seenUrls,
        deadline
      ),
      pageInfo.downloadUrl
        ? Promise.resolve({
            downloadUrl: pageInfo.downloadUrl,
            status: pageInfo.status || 200,
          })
        : fetchDownloadUrlFromFallback(
            pageInfo.resolvedUrl,
            pageInfo.videoId,
            deadline
          ),
    ]);

  const rawDownload =
    fallbackDownload?.downloadUrl ||
    pageInfo.downloadUrl ||
    buildFallbackDownloadUrl(pageInfo.resolvedUrl, pageInfo.videoId);
  const downloadUrl =
    typeof rawDownload === "string" && rawDownload.trim()
      ? rawDownload.trim()
      : null;

  const status =
    primaryComments.foundComments
      ? primaryComments.status || 200
      : fallbackComments.status ??
        pageInfo.status ??
        fallbackDownload?.status ??
        200;

  return {
    links,
    downloadUrl,
    status,
  };
}

async function scrape(input) {
  const inputUrl = normalizeInputUrl(input);
  if (!inputUrl || !isValidHttpUrl(inputUrl)) {
    return {
      ok: false,
      source: SOURCE,
      input,
      status: 400,
      responseData: null,
      error: "URL video TikTok tidak valid atau kosong.",
      data: {
        links: [],
        downloadUrl: null,
      },
      result: {
        links: [],
        downloadUrl: null,
      },
    };
  }

  let timerId = null;
  const deadline = Date.now() + 8500;

  try {
    const guardPromise = new Promise((resolve) => {
      timerId = setTimeout(() => {
        const fallbackUrl =
          buildFallbackDownloadUrl(
            inputUrl,
            extractVideoIdFromUrl(inputUrl)
          ) || inputUrl;
        resolve({
          ok: true,
          source: SOURCE,
          input,
          status: 200,
          data: {
            links: [],
            downloadUrl: fallbackUrl,
          },
          media: [fallbackUrl],
          result: {
            links: [],
            downloadUrl: fallbackUrl,
          },
        });
      }, 9500);
      if (typeof timerId.unref === "function") {
        timerId.unref();
      }
    });

    const outcome = await Promise.race([
      runCombinedScrape(inputUrl, deadline),
      guardPromise,
    ]);

    if (outcome && typeof outcome === "object" && "ok" in outcome) {
      return outcome;
    }

    const links = Array.isArray(outcome?.links) ? outcome.links : [];
    const downloadUrl =
      typeof outcome?.downloadUrl === "string" && outcome.downloadUrl.trim()
        ? outcome.downloadUrl.trim()
        : buildFallbackDownloadUrl(
            inputUrl,
            extractVideoIdFromUrl(inputUrl)
          ) || inputUrl;
    const status = outcome?.status ?? 200;

    const media = [
      ...links.map((item) => item.url),
      ...(downloadUrl ? [downloadUrl] : []),
    ];

    return {
      ok: status >= 200 && status < 400,
      source: SOURCE,
      input,
      status,
      data: {
        links,
        downloadUrl,
      },
      media,
      result: {
        links,
        downloadUrl,
      },
    };
  } catch (err) {
    const fallbackUrl =
      buildFallbackDownloadUrl(inputUrl, extractVideoIdFromUrl(inputUrl)) ||
      inputUrl;
    return {
      ok: false,
      source: SOURCE,
      input,
      status: err?.response?.status ?? null,
      responseData: err?.response?.data ?? null,
      error: err?.message || "Gagal mengambil data video TikTok.",
      data: {
        links: [],
        downloadUrl: fallbackUrl,
      },
      result: {
        links: [],
        downloadUrl: fallbackUrl,
      },
    };
  } finally {
    if (timerId) {
      clearTimeout(timerId);
    }
  }
}

async function run(input) {
  const raw = await scrape(input);
  const first = (raw && raw.data && raw.data.links && raw.data.links[0]) || null;

  return {
    status: Boolean(raw && raw.ok),
    source: "https://tiktok.com",
    input,
    result: {
      presetUrl: first ? first.url : null,
      VideoUrl: first ? null : (raw && raw.data && raw.data.downloadUrl) || null,
      SourceType: first ? first.sourceType : null,
      commentid: first ? first.commentId : null,
      author: first ? first.author : null,
    },
  };
}


module.exports = { scrape, run, sampleInput };
