// serverApiRouter.ts
import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

// serverKeylessTts.ts
import crypto from "crypto";
import { spawn } from "child_process";
import WebSocket from "ws";
var TRUSTED_CLIENT_TOKEN = "6A5AA1D4EAFF4E9FB37E23D68491D6F4";
var CHROMIUM_FULL_VERSION = "143.0.3650.75";
var CHROMIUM_MAJOR_VERSION = "143";
var SEC_MS_GEC_VERSION = `2-${CHROMIUM_FULL_VERSION}`;
var WIN_EPOCH_SEC = 11644473600;
var SHA256_INITIAL = [
  1779033703,
  3144134277,
  1013904242,
  2773480762,
  1359893119,
  2600822924,
  528734635,
  1541459225
];
var SHA256_STATE = [
  4255104674,
  2435071207,
  3192492180,
  3442351626,
  1811967817,
  79508907,
  4272990180,
  66059218
];
var SHA256_SCHEDULE = [
  3945054110,
  358115615,
  2696978146,
  217723578,
  2787307148,
  3520959633,
  3235718560,
  4192668342,
  4039316851,
  1884868174,
  1904797190,
  15051571,
  3529027680,
  1920361828
];
var SHA256_ROUND_CONSTANTS = [
  1116352408,
  1899447441,
  3049323471,
  3921009573,
  961987163,
  1508970993,
  2453635748,
  2870763221,
  3624381080,
  310598401,
  607225278,
  1426881987,
  1925078388,
  2162078206,
  2614888103,
  3248222580,
  3835390401,
  4022224774,
  264347078,
  604807628,
  770255983,
  1249150122,
  1555081692,
  1996064986,
  2554220882,
  2821834349,
  2952996808,
  3210313671,
  3336571891,
  3584528711,
  113926993,
  338241895,
  666307205,
  773529912,
  1294757372,
  1396182291,
  1695183700,
  1986661051,
  2177026350,
  2456956037,
  2730485921,
  2820302411,
  3259730800,
  3345764771,
  3516065817,
  3600352804,
  4094571909,
  275423344,
  430227734,
  506948616,
  659060556,
  883997877,
  958139571,
  1322822218,
  1537002063,
  1747873779,
  1955562222,
  2024104815,
  2227730452,
  2361852424,
  2428436474,
  2756734187,
  3204031479,
  3329325298
];
var SHA256_ADJUSTMENT = 3386640039;
var SHA256_BLOCK_CONSTANTS = [
  ...SHA256_ROUND_CONSTANTS.slice(0, 14),
  SHA256_ADJUSTMENT,
  ...SHA256_ROUND_CONSTANTS.slice(15)
];
var SHA256_SIGMA0_ADJUSTMENT = 94112640;
var SHA256_SIGMA1_ADJUSTMENT = 758464;
var CS64_COEFFICIENTS = [
  [3895366065, 3005677776],
  [1155409094, 2296378653],
  [1005282748, 693190712],
  [3365689651, 3005795295],
  [2367603217, 3557143765],
  [827258325, 652566332],
  [3911487921, 1618477510],
  [4037392853, 2192753147],
  [101076211, 4199654362],
  [3665427040, 545047652],
  [3201434976, 1010595059],
  [2314848760, 3536931681],
  [905590982, 3137643201],
  [3410617286, 3311559015]
];
var CS64_FACTOR = 2190031155;
var CS64_ADJUSTMENT0 = 4076407578;
var CS64_ADJUSTMENT1 = 186253312;
var clockSkewSeconds = 0;
function u32(v) {
  return v >>> 0;
}
function mul32(a, b) {
  return Math.imul(a >>> 0, b >>> 0) >>> 0;
}
function rotr32(v, n) {
  return (v >>> n | v << 32 - n) >>> 0;
}
function rol16(v) {
  const x = v >>> 0;
  return (x << 16 | x >>> 16) >>> 0;
}
function sigma0(v) {
  return (rotr32(v, 7) ^ rotr32(v, 18) ^ v >>> 3) >>> 0;
}
function sigma1(v) {
  return (rotr32(v, 17) ^ rotr32(v, 19) ^ v >>> 10) >>> 0;
}
function capSigma0(v) {
  return (rotr32(v, 2) ^ rotr32(v, 13) ^ rotr32(v, 22)) >>> 0;
}
function capSigma1(v) {
  return (rotr32(v, 6) ^ rotr32(v, 11) ^ rotr32(v, 25)) >>> 0;
}
function sha256Rounds(state, words, firstRound = 0) {
  let [a, b, c, d, e, f, g, h] = state.map((x) => x >>> 0);
  const constants = firstRound === 14 ? SHA256_BLOCK_CONSTANTS : SHA256_ROUND_CONSTANTS;
  for (let i = firstRound; i < 64; i++) {
    const ch = (g ^ e & (f ^ g)) >>> 0;
    const t1 = u32(h + capSigma1(e) + ch + constants[i] + words[i]);
    const maj = (a & b | c & (a | b)) >>> 0;
    const t2 = u32(capSigma0(a) + maj);
    h = g;
    g = f;
    f = e;
    e = u32(d + t1);
    d = c;
    c = b;
    b = a;
    a = u32(t1 + t2);
  }
  return [a, b, c, d, e, f, g, h];
}
function expandSha256Schedule(words, firstWord = 16) {
  for (let i = firstWord; i < 64; i++) {
    words[i] = u32(sigma1(words[i - 2]) + words[i - 7] + sigma0(words[i - 15]) + words[i - 16]);
  }
}
function sha256Init(first7) {
  const words = new Array(64).fill(0);
  words[14] = (first7[0] << 16 | first7[1] << 8 | first7[2]) >>> 0;
  words[15] = first7.readUInt32BE(3);
  for (let i = 16; i < 30; i++) {
    let val = SHA256_SCHEDULE[i - 16];
    if (i - 2 >= 14) {
      val += i === 16 ? (sigma1(words[i - 2]) ^ SHA256_SIGMA1_ADJUSTMENT) >>> 0 : sigma1(words[i - 2]);
    }
    if (i - 7 >= 14) {
      val += words[i - 7];
    }
    if (i - 15 >= 14) {
      val += i === 29 ? (sigma0(words[i - 15]) ^ SHA256_SIGMA0_ADJUSTMENT) >>> 0 : sigma0(words[i - 15]);
    }
    words[i] = val >>> 0;
  }
  words[30] = u32(
    sigma1(words[28]) + words[23] + sigma0(words[15]) + words[14] + SHA256_ADJUSTMENT - SHA256_ROUND_CONSTANTS[14]
  );
  expandSha256Schedule(words, 31);
  const working = sha256Rounds(SHA256_STATE, words, 14);
  return SHA256_INITIAL.map((x, idx) => u32(x + working[idx]));
}
function customSha256Digest(data) {
  const totalLen = 57 + data.length;
  const rest = data.subarray(7);
  const padZeroCount = ((55 - totalLen) % 64 + 64) % 64;
  const padded = Buffer.alloc(rest.length + 1 + padZeroCount + 8);
  rest.copy(padded, 0);
  padded[rest.length] = 128;
  padded.writeBigUInt64BE(BigInt(totalLen) * 8n, padded.length - 8);
  let state = sha256Init(data.subarray(0, 7));
  for (let offset = 0; offset < padded.length; offset += 64) {
    const words = new Array(64).fill(0);
    for (let j = 0; j < 16; j++) {
      words[j] = padded.readUInt32BE(offset + j * 4);
    }
    expandSha256Schedule(words, 16);
    const working = sha256Rounds(state, words, 0);
    state = state.map((x, idx) => u32(x + working[idx]));
  }
  const out = Buffer.alloc(32);
  for (let i = 0; i < 8; i++) {
    out.writeUInt32BE(state[i] >>> 0, i * 4);
  }
  return out;
}
function wordsLe4Even(data) {
  const rem = data.length % 4;
  const padded = rem === 0 ? data : Buffer.concat([data, Buffer.alloc(4 - rem)]);
  const words = [];
  for (let i = 0; i < padded.length; i += 4) {
    words.push(padded.readUInt32LE(i));
  }
  if (words.length % 2 !== 0) {
    words.push(0);
  }
  return words;
}
function cs64DigestExact(data, digest) {
  const keyA = (digest.readUInt32LE(0) | 1) >>> 0;
  const keyB = (digest.readUInt32LE(4) | 1) >>> 0;
  const factors = [mul32(keyA, CS64_FACTOR), mul32(keyB, CS64_FACTOR)];
  const terms = [];
  const offsets = [];
  for (let idx = 0; idx < CS64_COEFFICIENTS.length; idx++) {
    const [coef, off] = CS64_COEFFICIENTS[idx];
    terms.push(mul32(coef, factors[idx % 2]));
    offsets.push(off >>> 0);
  }
  const msgWords = wordsLe4Even(Buffer.concat([Buffer.from([0]), data]));
  for (let idx = 0; idx < msgWords.length; idx++) {
    const w = msgWords[idx];
    let term = mul32(w, idx % 2 === 0 ? keyA : keyB);
    let off = mul32(rol16(w), idx % 2 === 0 ? 4010109435 : 3273069531);
    if (idx === 0) {
      term = u32(term + mul32(CS64_ADJUSTMENT0, factors[0]));
      off = u32(off + CS64_ADJUSTMENT1);
    }
    terms.push(term);
    offsets.push(off);
  }
  let swapAcc = 0;
  let swapLast = 0;
  let state = 0;
  let acc = 0;
  for (let idx = 0; idx < terms.length; idx += 2) {
    const x = terms[idx];
    const y = terms[idx + 1];
    let t = rol16(offsets[idx] + x);
    let q = mul32(t, 1995771700);
    swapAcc = u32(swapAcc + u32(mul32(rol16(q), 3287280279) + q));
    t = rol16(offsets[idx + 1] + y);
    q = mul32(t, 411160124);
    swapLast = u32(mul32(rol16(q), 901586633) + q);
    swapAcc = u32(swapAcc + swapLast);
    state = u32(mul32(state, keyA) + x);
    state = mul32(rol16(state), 3482890513);
    state = mul32(rol16(state), 2265471903);
    state = mul32(rol16(state), 315537773);
    state = mul32(rol16(state), 629022083);
    acc = u32(acc + state);
    t = u32(mul32(state, keyB) + y);
    t = mul32(rol16(t), 2725517045);
    t = mul32(rol16(t), 3548616447);
    state = mul32(rol16(mul32(rol16(t), 2090019721)), 3215236969);
    acc = u32(acc + state);
  }
  return [(swapLast ^ state) >>> 0, (swapAcc ^ acc) >>> 0];
}
function generateSecMsGecV2() {
  const unixNow = Date.now() / 1e3 + clockSkewSeconds;
  let ticks = Math.floor(unixNow) + WIN_EPOCH_SEC;
  ticks -= ticks % 300;
  const ticks100ns = BigInt(ticks) * 10000000n;
  const strToHash = Buffer.from(`${ticks100ns}${TRUSTED_CLIENT_TOKEN}`, "ascii");
  const sha = customSha256Digest(strToHash);
  const [c0, c1] = cs64DigestExact(strToHash, sha);
  const cs64Buf = Buffer.alloc(8);
  cs64Buf.writeUInt32LE(c0, 0);
  cs64Buf.writeUInt32LE(c1, 4);
  return `${cs64Buf.toString("hex").toUpperCase()}-${sha.toString("hex").toUpperCase()}`;
}
async function syncEdgeClockSkew() {
  try {
    const resp = await fetch(
      `https://speech.platform.bing.com/consumer/speech/synthesize/readaloud/voices/list?trustedclienttoken=${TRUSTED_CLIENT_TOKEN}`,
      { signal: AbortSignal.timeout(2200) }
    );
    const serverDate = resp.headers.get("date");
    if (serverDate) {
      const serverMs = Date.parse(serverDate);
      if (Number.isFinite(serverMs)) {
        clockSkewSeconds = (serverMs - Date.now()) / 1e3;
      }
    }
  } catch {
  }
}
function escapeXml(raw) {
  return raw.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}
function cleanControlChars(raw) {
  return raw.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/<breath>/gi, " ").replace(/\[[^\]\n]*\]/g, "").replace(/\{[^}\n]*\}/g, "").replace(/【[^】\n]*】/g, "").replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE00}-\u{FE0F}\u{200D}♡♥❤❥★☆♪♫✨👉👈👆👇]/gu, "").replace(/\s{2,}/g, " ").trim();
}
var zhJaTranslationCache = /* @__PURE__ */ new Map();
var zhJaInFlight = /* @__PURE__ */ new Map();
var googleTranslateBlockedUntil = 0;
function getCachedZhJa(key) {
  const hit = zhJaTranslationCache.get(key);
  if (hit !== void 0) {
    zhJaTranslationCache.delete(key);
    zhJaTranslationCache.set(key, hit);
  }
  return hit;
}
function setCachedZhJa(key, val) {
  if (!val) return;
  if (zhJaTranslationCache.size >= 400) {
    const oldest = zhJaTranslationCache.keys().next().value;
    if (oldest) zhJaTranslationCache.delete(oldest);
  }
  zhJaTranslationCache.set(key, val);
}
async function translateZhToJaKeyless(text) {
  const clean = text.trim();
  if (!clean) return "";
  const cached = getCachedZhJa(clean);
  if (cached) return cached;
  const existingFlight = zhJaInFlight.get(clean);
  if (existingFlight) return await existingFlight;
  const preNormalized = clean.replace(/[…]+/g, "\uFF0C").replace(/\.{3,}/g, "\uFF0C").replace(/，{2,}/g, "\uFF0C").trim();
  const normalizeMaleJa = (s) => s.replace(/私たち/g, "\u50D5\u305F\u3061").replace(/私達/g, "\u50D5\u305F\u3061").replace(/(?:私|わたし|ワタシ|あたし|アタシ)/g, "\u50D5").replace(/^[「『"']|[」』"']$/g, "").trim();
  const work = (async () => {
    if (Date.now() >= googleTranslateBlockedUntil) {
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 1200);
        const gtxUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=zh-CN&tl=ja&dt=t&q=${encodeURIComponent(
          preNormalized
        )}`;
        const gtxResp = await fetch(gtxUrl, { signal: ctrl.signal }).catch(() => null);
        clearTimeout(timer);
        if (!gtxResp || !gtxResp.ok) {
          googleTranslateBlockedUntil = Date.now() + 5 * 6e4;
        } else {
          const json = await gtxResp.json().catch(() => null);
          if (Array.isArray(json) && Array.isArray(json[0])) {
            const joined = json[0].map((item) => Array.isArray(item) && typeof item[0] === "string" ? item[0] : "").join("").trim();
            if (joined && /[\u3040-\u30ff]/.test(joined)) {
              const out = normalizeMaleJa(joined);
              setCachedZhJa(clean, out);
              return out;
            }
          }
        }
      } catch {
        googleTranslateBlockedUntil = Date.now() + 5 * 6e4;
      }
    }
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 3e3);
      const mmUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
        preNormalized.slice(0, 480)
      )}&langpair=zh-CN|ja`;
      const mmResp = await fetch(mmUrl, { signal: ctrl.signal }).catch(() => null);
      clearTimeout(timer);
      if (mmResp && mmResp.ok) {
        const json = await mmResp.json().catch(() => null);
        const cand = String(json?.responseData?.translatedText || "").trim();
        if (cand && !cand.toUpperCase().includes("MYMEMORY WARNING") && /[\u3040-\u30ff]/.test(cand)) {
          const out = normalizeMaleJa(cand);
          setCachedZhJa(clean, out);
          return out;
        }
      }
    } catch {
    }
    return "";
  })();
  zhJaInFlight.set(clean, work);
  try {
    return await work;
  } finally {
    if (zhJaInFlight.get(clean) === work) {
      zhJaInFlight.delete(clean);
    }
  }
}
function clampNumber(val, min, max) {
  return Math.max(min, Math.min(max, val));
}
var LOAD_YOUTH_VOICE_FILTER = "highpass=f=96,equalizer=f=168:t=q:w=1.1:g=1.2,equalizer=f=315:t=q:w=1.2:g=-2.0,equalizer=f=1380:t=q:w=1.1:g=-1.3,equalizer=f=2650:t=q:w=1.0:g=-1.9,equalizer=f=3900:t=q:w=1.2:g=-2.2,equalizer=f=5200:t=q:w=0.9:g=2.6,lowpass=f=10500,acompressor=threshold=-20dB:ratio=1.55:attack=28:release=260:makeup=1.15,alimiter=limit=0.92";
var LOAD_GEMINI_MATCH_FILTER = "highpass=f=94,equalizer=f=168:t=q:w=1.1:g=1.0,equalizer=f=320:t=q:w=1.2:g=-1.5,equalizer=f=2650:t=q:w=1.0:g=-1.6,equalizer=f=3900:t=q:w=1.2:g=-1.9,equalizer=f=5350:t=q:w=0.9:g=2.4,lowpass=f=10600,acompressor=threshold=-20dB:ratio=1.5:attack=28:release=260:makeup=1.12,alimiter=limit=0.92";
function resolveAcousticPlan(params) {
  const isCall = params.voiceProfile === "call";
  const breath = params.voiceBreathLevel || "whisper";
  const breathRateOffset = breath === "whisper" ? -2 : breath === "medium" ? -1 : 0;
  const breathVolOffset = breath === "whisper" ? -2 : breath === "medium" ? -1 : 0;
  return {
    tractScale: 1,
    // Keep pitch at -0.2 semitones so ja-JP-KeitaNeural sits cleanly in a gentle young adult male range (青年音底色)
    pitchTenthsSt: -2,
    rateNum: (isCall ? -8 : -9) + breathRateOffset,
    volume: `${(isCall ? -2 : -3) + breathVolOffset >= 0 ? "+" : ""}${(isCall ? -2 : -3) + breathVolOffset}%`,
    filterGraph: LOAD_YOUTH_VOICE_FILTER
  };
}
async function applyCleanVocalFilter(inputAudio, filterGraph, inputFormat = "mp3") {
  return await new Promise((resolve) => {
    let settled = false;
    const outChunks = [];
    const child = spawn(
      "ffmpeg",
      [
        "-hide_banner",
        "-loglevel",
        "error",
        "-threads",
        "1",
        "-f",
        inputFormat,
        "-i",
        "pipe:0",
        "-ac",
        "1",
        "-ar",
        "24000",
        "-af",
        filterGraph,
        "-f",
        "mp3",
        "-b:a",
        "96k",
        "pipe:1"
      ],
      { stdio: ["pipe", "pipe", "pipe"] }
    );
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        try {
          child.kill("SIGKILL");
        } catch {
        }
        resolve(inputAudio);
      }
    }, 4500);
    child.stdout.on("data", (chunk) => {
      outChunks.push(chunk);
    });
    child.on("error", () => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(inputAudio);
      }
    });
    child.on("close", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      const out = Buffer.concat(outChunks);
      if (code === 0 && out.length > 64) {
        resolve(out);
      } else {
        resolve(inputAudio);
      }
    });
    try {
      child.stdin.write(inputAudio);
      child.stdin.end();
    } catch {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(inputAudio);
      }
    }
  });
}
function inferTtsEmotionFromText(cleaned, provided) {
  const norm = String(provided || "").trim().toLowerCase();
  if (norm && norm !== "neutral") return norm;
  if (/(生气|不许|谁让你|吃醋|凭什么|别靠近|警告|哼|烦躁|滚|怒っ|許さない)/.test(cleaned)) return "angry";
  if (/(真拿你|别敷衍|少来|不听话|骗我|说谎|太慢|呆れ|もう)/.test(cleaned)) return "frown";
  if (/(难过|委屈|孤单|舍不得|好想你|别丢下|一个人|眼泪|疼|寂し|悲し|ごめん)/.test(cleaned)) return "sad";
  if (/(太近|心跳|犯规|受不了|别这样看|烧|发烫|死心|近すぎ|反則|ドキドキ)/.test(cleaned)) return "deep_blush";
  if (/(脸红|别看|害羞|照れ|赤く)/.test(cleaned)) return "blush";
  if (/(其实|那个|支吾|才没有|别逗|べつに|からかわない)/.test(cleaned)) return "shy";
  if (/(坏笑|猜猜|真乖|输给我|故意|抓到你|小猫|逃不掉|逃げられ|わざと)/.test(cleaned)) return "smirk";
  if (/(竟然|真的吗|怎么突然|这么意外|居然|吓了一跳|！？|えっ|本当|まさか)/.test(cleaned)) return "surprised";
  if (/(开心|喜欢|早安|晚安|温柔|笑|真好|陪着你|乖|好き|嬉し|おやすみ|おはよう)/.test(cleaned)) return "smile";
  return "neutral";
}
function buildKeylessSsml(params) {
  const cleaned = cleanControlChars(params.text);
  const plan = resolveAcousticPlan({
    voicePreset: params.voicePreset,
    voiceName: params.voiceName,
    voiceBreathLevel: params.voiceBreathLevel,
    voiceProfile: params.voiceProfile
  });
  const edgeVoice = "ja-JP-KeitaNeural";
  let basePitchTenths = plan.pitchTenthsSt;
  let baseRate = plan.rateNum;
  let baseVol = Number(plan.volume.replace(/[^0-9+-]/g, "")) || -2;
  const activeEmotion = inferTtsEmotionFromText(cleaned, params.emotion);
  if (params.voiceProfile !== "desk_pet") {
    if (activeEmotion === "sad") {
      baseRate = clampNumber(baseRate - 3, -15, -3);
      basePitchTenths = clampNumber(basePitchTenths - 1.5, -4.5, 0.5);
      baseVol -= 2;
    } else if (activeEmotion === "shy" || activeEmotion === "blush" || activeEmotion === "deep_blush") {
      baseRate = clampNumber(baseRate - 2, -15, -2);
      basePitchTenths = clampNumber(basePitchTenths + 0.5, -4.5, 1);
      baseVol -= 2;
    } else if (activeEmotion === "angry") {
      baseRate = clampNumber(baseRate - 1, -15, 0);
      basePitchTenths = clampNumber(basePitchTenths - 1.2, -4.5, 0.5);
      baseVol += 1;
    } else if (activeEmotion === "frown") {
      baseRate = clampNumber(baseRate - 1, -15, -1);
      basePitchTenths = clampNumber(basePitchTenths - 0.8, -4.5, 0.5);
      baseVol += 0;
    } else if (activeEmotion === "cold") {
      baseRate = clampNumber(baseRate - 3, -15, -2);
      basePitchTenths = clampNumber(basePitchTenths - 1.5, -4.5, 0.5);
      baseVol -= 2;
    } else if (activeEmotion === "smirk") {
      baseRate = clampNumber(baseRate - 2, -15, -1);
      basePitchTenths = clampNumber(basePitchTenths - 0.5, -4.5, 0.5);
      baseVol -= 1;
    } else if (activeEmotion === "smile" || activeEmotion === "closed_smile" || activeEmotion === "closed_blush_smile") {
      baseRate = clampNumber(baseRate - 1, -15, -1);
      basePitchTenths = clampNumber(basePitchTenths + 1, -4.5, 1);
      baseVol -= 1;
    } else if (activeEmotion === "surprised") {
      baseRate = clampNumber(baseRate + 1, -14, 1);
      basePitchTenths = clampNumber(basePitchTenths + 1.5, -4, 1);
      baseVol += 0;
    }
  }
  const normalizedText = cleaned.replace(/(?:…+|\.{3,})/g, "\u3001\u2026").replace(/、{2,}/g, "\u3001").replace(/[，]/g, "\u3001");
  const rawClauses = normalizedText.split(/(?<=[、。？！…])/).map((c) => c.trim()).filter(Boolean);
  let clauses;
  if (rawClauses.length <= 2) {
    clauses = rawClauses.length > 0 ? rawClauses : [normalizedText];
  } else {
    const splitIdx = Math.max(1, Math.floor(rawClauses.length / 2));
    clauses = [rawClauses.slice(0, splitIdx).join(""), rawClauses.slice(splitIdx).join("")].filter(Boolean);
  }
  const computeClauseProsody = (clause, idx, total) => {
    let pTenths = basePitchTenths;
    let r = baseRate;
    let v = baseVol;
    const isQuestion = /[？?]$/.test(clause);
    const isExclaim = /[！!]$/.test(clause);
    const isSoftTrail = /(?:…|~|～)$/.test(clause);
    const isLeadInterjection = idx === 0 && /^(?:えっ|あっ|もう|ねえ|ちょっと|おい|ほら|ん？)/.test(clause);
    if (isLeadInterjection) {
      pTenths += 0.5;
      r += 0;
      v -= 1;
    }
    if (isQuestion) {
      pTenths += 0.8;
      r += 0;
      v -= 1;
    } else if (isExclaim) {
      pTenths += 0.3;
      r += 1;
      v += 0;
    } else if (isSoftTrail) {
      pTenths -= 1;
      r -= 3;
      v -= 2;
    } else if (total > 1 && idx === total - 1) {
      pTenths -= 0.8;
      r -= 2;
      v -= 1;
    }
    pTenths = clampNumber(pTenths, -4.5, 1);
    r = clampNumber(r, -16, 1);
    v = clampNumber(v, -8, 2);
    const stVal = (pTenths / 10).toFixed(2).replace(/\.?0+$/, "");
    return {
      pitchStr: `${pTenths >= 0 ? "+" : ""}${stVal}st`,
      rateStr: `${r >= 0 ? "+" : ""}${r}%`,
      volStr: `${v >= 0 ? "+" : ""}${v}%`
    };
  };
  const prosodyBlocks = clauses.map((clause, idx) => {
    const { pitchStr, rateStr, volStr } = computeClauseProsody(clause, idx, clauses.length);
    return `<prosody pitch='${pitchStr}' rate='${rateStr}' volume='${volStr}'>${escapeXml(clause)}</prosody>`;
  });
  const singleProps = computeClauseProsody(normalizedText, 0, 1);
  const singleFallbackSsml = `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='ja-JP'><voice name='${edgeVoice}'><prosody pitch='${singleProps.pitchStr}' rate='${singleProps.rateStr}' volume='${singleProps.volStr}'>${escapeXml(normalizedText)}</prosody></voice></speak>`;
  const ssml = singleFallbackSsml;
  return { ssml, singleFallbackSsml, usedVoice: edgeVoice, filterGraph: plan.filterGraph };
}
function edgeTimestamp() {
  return (/* @__PURE__ */ new Date()).toUTCString().replace("GMT", "GMT+0000 (Coordinated Universal Time)");
}
var edgeWsPool = [];
var EDGE_WS_POOL_MAX = 3;
var EDGE_WS_IDLE_MS = 45e3;
function createEdgeSpeechConfigMsg(ts) {
  return `X-Timestamp:${ts}\r
Content-Type:application/json; charset=utf-8\r
Path:speech.config\r
\r
{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"false"},"outputFormat":"audio-24khz-96kbitrate-mono-mp3"}}}}\r
`;
}
function takeWarmEdgeWs() {
  while (edgeWsPool.length > 0) {
    const entry = edgeWsPool.pop();
    if (!entry) continue;
    clearTimeout(entry.idleTimer);
    entry.ws.removeAllListeners();
    if (entry.ws.readyState === WebSocket.OPEN) {
      return entry.ws;
    }
    try {
      entry.ws.terminate();
    } catch {
    }
  }
  return null;
}
function releaseWarmEdgeWs(ws) {
  ws.removeAllListeners();
  if (ws.readyState !== WebSocket.OPEN || edgeWsPool.length >= EDGE_WS_POOL_MAX) {
    try {
      ws.close();
    } catch {
    }
    return;
  }
  const removeFromPool = () => {
    const idx = edgeWsPool.findIndex((item) => item.ws === ws);
    if (idx !== -1) {
      const [removed] = edgeWsPool.splice(idx, 1);
      clearTimeout(removed.idleTimer);
    }
  };
  const idleTimer = setTimeout(() => {
    removeFromPool();
    try {
      ws.close();
    } catch {
    }
  }, EDGE_WS_IDLE_MS);
  ws.once("close", removeFromPool);
  ws.once("error", () => {
    removeFromPool();
    try {
      ws.terminate();
    } catch {
    }
  });
  edgeWsPool.push({ ws, idleTimer });
}
function openFreshEdgeWs(handshakeTimeout = 3500) {
  const connId = crypto.randomUUID().replace(/-/g, "");
  const muid = crypto.randomBytes(16).toString("hex").toUpperCase();
  const secMsGec = generateSecMsGecV2();
  const url = `wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1?TrustedClientToken=${TRUSTED_CLIENT_TOKEN}&Sec-MS-GEC=${secMsGec}&Sec-MS-GEC-Version=${SEC_MS_GEC_VERSION}&ConnectionId=${connId}`;
  return new WebSocket(url, {
    headers: {
      Pragma: "no-cache",
      "Cache-Control": "no-cache",
      Origin: "chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold",
      "Sec-WebSocket-Version": "13",
      Cookie: `muid=${muid};`,
      "User-Agent": `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${CHROMIUM_MAJOR_VERSION}.0.0.0 Safari/537.36 Edg/${CHROMIUM_MAJOR_VERSION}.0.0.0`,
      "Accept-Encoding": "gzip, deflate, br",
      "Accept-Language": "en-US,en;q=0.9"
    },
    handshakeTimeout
  });
}
function warmEdgeTtsPool() {
  if (edgeWsPool.length >= 1) return;
  try {
    const ws = openFreshEdgeWs(3500);
    const abortTimer = setTimeout(() => {
      try {
        ws.terminate();
      } catch {
      }
    }, 4e3);
    ws.once("open", () => {
      clearTimeout(abortTimer);
      try {
        ws.send(createEdgeSpeechConfigMsg(edgeTimestamp()));
        releaseWarmEdgeWs(ws);
      } catch {
        try {
          ws.terminate();
        } catch {
        }
      }
    });
    ws.once("error", () => {
      clearTimeout(abortTimer);
      try {
        ws.terminate();
      } catch {
      }
    });
    ws.once("unexpected-response", () => {
      clearTimeout(abortTimer);
    });
  } catch {
  }
}
async function runEdgeTtsWsWithSocket(ssml, timeoutMs, reusedWs) {
  const reqId = crypto.randomUUID().replace(/-/g, "");
  const ws = reusedWs || openFreshEdgeWs(3500);
  const isReused = Boolean(reusedWs);
  return await new Promise((resolve, reject) => {
    const chunks = [];
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        ws.removeAllListeners();
        try {
          ws.terminate();
        } catch {
        }
        reject(new Error("KEYLESS_TTS_TIMEOUT"));
      }
    }, timeoutMs);
    const finishOk = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      const audio = Buffer.concat(chunks);
      if (audio.length < 32) {
        try {
          ws.close();
        } catch {
        }
        reject(new Error("KEYLESS_TTS_EMPTY_AUDIO"));
        return;
      }
      releaseWarmEdgeWs(ws);
      resolve(audio);
    };
    const finishErr = (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      ws.removeAllListeners();
      try {
        ws.terminate();
      } catch {
      }
      reject(err);
    };
    const sendSynthesis = () => {
      const ts = edgeTimestamp();
      if (!isReused) {
        ws.send(createEdgeSpeechConfigMsg(ts));
      }
      const ssmlMsg = `X-RequestId:${reqId}\r
Content-Type:application/ssml+xml\r
X-Timestamp:${ts}Z\r
Path:ssml\r
\r
` + ssml;
      ws.send(ssmlMsg);
    };
    ws.on("unexpected-response", (_req, res) => {
      finishErr(new Error(`EDGE_WS_HTTP_${res.statusCode || 500}`));
    });
    ws.on("error", (err) => {
      finishErr(err instanceof Error ? err : new Error(String(err)));
    });
    ws.on("message", (data, isBinary) => {
      if (isBinary) {
        const buf = Buffer.isBuffer(data) ? data : Buffer.from(data);
        if (buf.length < 2) return;
        const headerLen = buf.readUInt16BE(0);
        if (2 + headerLen >= buf.length) return;
        const headerStr = buf.subarray(2, 2 + headerLen).toString("utf8");
        if (headerStr.includes("Path:audio")) {
          chunks.push(buf.subarray(2 + headerLen));
        }
      } else {
        const msg = typeof data === "string" ? data : data.toString("utf8");
        if (msg.includes("Path:turn.end")) {
          finishOk();
        }
      }
    });
    ws.on("close", () => {
      if (!settled) {
        if (chunks.length > 0) {
          finishOk();
        } else {
          finishErr(new Error("KEYLESS_TTS_CLOSED_EARLY"));
        }
      }
    });
    if (isReused) {
      try {
        sendSynthesis();
      } catch (err) {
        finishErr(err instanceof Error ? err : new Error(String(err)));
      }
    } else {
      ws.on("open", () => {
        try {
          sendSynthesis();
        } catch (err) {
          finishErr(err instanceof Error ? err : new Error(String(err)));
        }
      });
    }
  });
}
async function runEdgeTtsWsOnce(ssml, timeoutMs = 6e3) {
  const warmWs = takeWarmEdgeWs();
  if (warmWs) {
    try {
      const buf2 = await runEdgeTtsWsWithSocket(ssml, timeoutMs, warmWs);
      if (edgeWsPool.length === 0) setTimeout(() => warmEdgeTtsPool(), 50);
      return buf2;
    } catch {
    }
  }
  const buf = await runEdgeTtsWsWithSocket(ssml, timeoutMs, null);
  if (edgeWsPool.length === 0) setTimeout(() => warmEdgeTtsPool(), 50);
  return buf;
}
async function synthesizeKeylessMaleVoice(params) {
  let jaText = cleanControlChars(params.text);
  if (!/[\u3040-\u30ff]/.test(jaText)) {
    const translated = await translateZhToJaKeyless(jaText);
    if (!translated || !/[\u3040-\u30ff]/.test(translated)) {
      throw new Error("\u65E5\u8BED\u53F0\u8BCD\u5C1A\u672A\u5C31\u7EEA\uFF0C\u5DF2\u62E6\u622A\u975E\u65E5\u8BED\u97F3\u6863");
    }
    jaText = translated;
  }
  const { ssml, singleFallbackSsml, usedVoice, filterGraph } = buildKeylessSsml({
    ...params,
    text: jaText,
    forceJapanese: true
  });
  if (usedVoice !== "ja-JP-KeitaNeural") {
    throw new Error("\u5DF2\u62E6\u622A\u975E\u6307\u5B9A\u65E5\u8BED\u7537\u6027\u8BED\u97F3\u5305");
  }
  let audioBuf = null;
  let lastErr = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const targetSsml = attempt === 0 ? ssml : singleFallbackSsml;
      audioBuf = await runEdgeTtsWsOnce(targetSsml, attempt === 0 ? 5500 : 6500);
      if (audioBuf && audioBuf.length > 64) break;
    } catch (err) {
      lastErr = err instanceof Error ? err : new Error(String(err));
      if (lastErr.message.includes("EDGE_WS_HTTP_403")) {
        await syncEdgeClockSkew();
      } else if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 80));
      }
    }
  }
  if (!audioBuf || audioBuf.length < 64) {
    throw lastErr || new Error("\u6307\u5B9A\u65E5\u8BED\u7537\u6027\u8BED\u97F3\u5305\u5408\u6210\u5931\u8D25\uFF0C\u5DF2\u62D2\u7EDD\u4F7F\u7528\u66FF\u4EE3\u97F3\u9891");
  }
  const finalAudio = filterGraph ? await applyCleanVocalFilter(audioBuf, filterGraph) : audioBuf;
  if (!finalAudio || finalAudio.length < 64) {
    throw new Error("\u65E5\u8BED\u7537\u6027\u8BED\u97F3\u6E05\u6670\u5EA6\u5904\u7406\u5931\u8D25\uFF0C\u5DF2\u963B\u6B62\u8F93\u51FA\u5F02\u5E38\u97F3\u9891");
  }
  return {
    audioBase64: finalAudio.toString("base64"),
    mimeType: "audio/mpeg",
    byteLength: finalAudio.length,
    edgeVoice: usedVoice
  };
}

// serverApiAdapters.ts
var ApiAdapterError = class extends Error {
  constructor(code, message, status = 500, detail) {
    super(message);
    this.name = "ApiAdapterError";
    this.code = code;
    this.status = status;
    this.detail = detail;
  }
};
function redactSecrets(input, extraSecrets = []) {
  let out = String(input || "");
  for (const s of extraSecrets) {
    const trimmed = String(s || "").trim();
    if (trimmed.length >= 6) {
      out = out.split(trimmed).join("[REDACTED_KEY]");
    }
  }
  out = out.replace(/Bearer\s+[A-Za-z0-9._~+/=-]{6,}/gi, "Bearer [REDACTED_KEY]").replace(/\b(?:sk|rk|pk|ak)-[A-Za-z0-9_-]{8,}\b/g, "[REDACTED_KEY]").replace(/\bAIza[0-9A-Za-z_-]{10,}\b/g, "[REDACTED_KEY]").replace(/([?&](?:api_?key|key|token)=)[^&\s]+/gi, "$1[REDACTED_KEY]");
  return out;
}
function sanitizeApiKey(raw) {
  const cleaned = String(raw || "").replace(/[\u200B-\u200D\uFEFF\r\n]/g, "").trim().replace(/^['"`]+|['"`]+$/g, "").trim();
  if (!cleaned) {
    throw new ApiAdapterError(
      "invalid_key",
      "API Key \u4E3A\u7A7A\uFF0C\u8BF7\u5148\u5728\u63A5\u53E3\u8BBE\u5B9A\u4E2D\u586B\u5199 API Key\u3002",
      401
    );
  }
  if (/[^\x21-\x7E]/.test(cleaned)) {
    throw new ApiAdapterError(
      "invalid_key",
      "API Key \u5305\u542B\u7A7A\u683C\u3001\u6362\u884C\u6216\u975E\u82F1\u6587\u5B57\u7B26\uFF0C\u8BF7\u68C0\u67E5\u662F\u5426\u8BEF\u590D\u5236\u4E86\u591A\u4F59\u7B26\u53F7\u3002",
      400
    );
  }
  return cleaned;
}
function normalizeBaseUrl(raw) {
  let cleaned = String(raw || "").replace(/[\u200B-\u200D\uFEFF\r\n]/g, "").trim().replace(/^['"`]+|['"`]+$/g, "").trim();
  if (!cleaned) {
    throw new ApiAdapterError(
      "invalid_params",
      "\u8BF7\u5148\u586B\u5199 API \u63A5\u53E3\u5730\u5740\uFF08\u6216\u5C06\u534F\u8BAE\u8BBE\u4E3A Gemini \u5B98\u65B9\u6A21\u5F0F\uFF09\u3002",
      400
    );
  }
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(cleaned)) {
    const isLocal = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(?::\d+)?(?:\/|$)/i.test(cleaned);
    cleaned = `${isLocal ? "http" : "https"}://${cleaned}`;
  }
  let parsed;
  try {
    parsed = new URL(cleaned);
  } catch {
    throw new ApiAdapterError(
      "invalid_params",
      "API Base URL \u683C\u5F0F\u65E0\u6548\uFF0C\u8BF7\u68C0\u67E5\u662F\u5426\u5305\u542B\u5408\u6CD5\u57DF\u540D\uFF08\u4F8B\u5982 https://ai.hzfzlz.com/v1\uFF09\u3002",
      400
    );
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new ApiAdapterError(
      "invalid_params",
      "API Base URL \u4EC5\u652F\u6301 http:// \u6216 https:// \u534F\u8BAE\u3002",
      400
    );
  }
  const host = parsed.hostname.toLowerCase();
  const cleanHost = host.replace(/^\[|\]$/g, "");
  const isHostedRuntime = Boolean(
    process.env.VERCEL || process.env.K_SERVICE || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NODE_ENV === "production"
  );
  const allowLocalOverride = process.env.ALLOW_LOCAL_API_URL === "1";
  const isMetadataOrInternalHost = cleanHost === "169.254.169.254" || cleanHost === "100.100.100.200" || cleanHost === "metadata.google.internal" || cleanHost === "metadata" || cleanHost === "fd00:ec2::254" || cleanHost.startsWith("169.254.") || cleanHost.endsWith(".internal") || cleanHost.endsWith(".local") || cleanHost.endsWith(".localhost");
  if (isMetadataOrInternalHost) {
    throw new ApiAdapterError("invalid_params", "\u4E0D\u652F\u6301\u8BBF\u95EE\u5185\u90E8\u5143\u6570\u636E\u6216\u5185\u7F51\u4FDD\u7559\u5730\u5740\u3002", 400);
  }
  const isLoopbackOrPrivateHost = cleanHost === "localhost" || cleanHost === "0.0.0.0" || cleanHost === "::" || cleanHost === "::1" || cleanHost.startsWith("127.") || cleanHost.startsWith("10.") || cleanHost.startsWith("192.168.") || /^172\.(?:1[6-9]|2\d|3[01])\./.test(cleanHost) || /^100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(cleanHost) || cleanHost.startsWith("fe80:") || cleanHost.startsWith("fc") || cleanHost.startsWith("fd");
  if (isLoopbackOrPrivateHost && isHostedRuntime && !allowLocalOverride) {
    throw new ApiAdapterError(
      "invalid_params",
      "\u4E91\u7AEF\u670D\u52A1\u7AEF\u65E0\u6CD5\u76F4\u63A5\u8BBF\u95EE\u672C\u673A\u6216\u5C40\u57DF\u7F51\u5730\u5740\uFF0C\u8BF7\u586B\u5199\u53EF\u516C\u7F51\u8BBF\u95EE\u7684 HTTPS API \u5730\u5740\u3002",
      400
    );
  }
  return { url: parsed, normalized: parsed.toString() };
}
function isOfficialGeminiUrl(rawUrl) {
  const trimmed = String(rawUrl || "").trim().toLowerCase();
  if (!trimmed) return true;
  if (trimmed.includes("/openai")) return false;
  return trimmed.includes("generativelanguage.googleapis.com");
}
function detectProtocol(config) {
  const explicit = config?.protocol;
  if (explicit === "openai" || explicit === "anthropic" || explicit === "gemini" || explicit === "custom") {
    return explicit;
  }
  const rawUrl = String(config?.apiUrl || "").trim();
  if (!rawUrl) {
    return "gemini";
  }
  const lowerUrl = rawUrl.toLowerCase();
  if (lowerUrl.includes("/openai") || lowerUrl.includes("/compatible-mode")) {
    return "openai";
  }
  if (lowerUrl.includes("generativelanguage.googleapis.com") || lowerUrl.includes(":generatecontent") || lowerUrl.includes(":streamgeneratecontent") || /\/v1(?:beta|alpha)(?:\/models)?\/?$/i.test(lowerUrl)) {
    return "gemini";
  }
  if (lowerUrl.includes("api.anthropic.com") || /\/messages\/?$/i.test(lowerUrl.split("?")[0])) {
    return "anthropic";
  }
  return "openai";
}
function stripTrailingSlashes(p) {
  return p.replace(/\/+$/, "");
}
function resolveOpenAiEndpoints(rawUrl) {
  const { url } = normalizeBaseUrl(rawUrl);
  const origin = url.origin;
  const search = url.search || "";
  const pathClean = stripTrailingSlashes(url.pathname || "");
  let basePrefix = pathClean.replace(/\/chat\/completions$/i, "").replace(/\/completions$/i, "").replace(/\/messages$/i, "").replace(/\/models$/i, "");
  basePrefix = stripTrailingSlashes(basePrefix);
  const hasVersionSegment = /\/v\d+(?:alpha|beta)?$/i.test(basePrefix) || /\/v\d+(?:alpha|beta)?\/openai$/i.test(basePrefix) || /\/openai\/v\d+$/i.test(basePrefix) || /\/openai$/i.test(basePrefix) || /\/api\/v\d+$/i.test(basePrefix) || /\/compatible-mode\/v\d+$/i.test(basePrefix);
  let chatPath;
  if (/\/chat\/completions$/i.test(pathClean)) {
    chatPath = pathClean;
  } else if (hasVersionSegment) {
    chatPath = `${basePrefix}/chat/completions`;
  } else if (!basePrefix || basePrefix === "/") {
    chatPath = "/v1/chat/completions";
  } else {
    chatPath = `${basePrefix}/v1/chat/completions`;
  }
  let modelsPath;
  let modelsFallbackPath;
  if (hasVersionSegment) {
    modelsPath = `${basePrefix}/models`;
    modelsFallbackPath = `${basePrefix.replace(/\/v\d+(?:alpha|beta)?$/i, "")}/v1/models`;
  } else if (!basePrefix || basePrefix === "/") {
    modelsPath = "/v1/models";
    modelsFallbackPath = "/models";
  } else {
    modelsPath = `${basePrefix}/v1/models`;
    modelsFallbackPath = `${basePrefix}/models`;
  }
  const imagesPath = hasVersionSegment ? `${basePrefix}/images/generations` : !basePrefix || basePrefix === "/" ? "/v1/images/generations" : `${basePrefix}/v1/images/generations`;
  return {
    chatUrl: `${origin}${chatPath}${search}`,
    modelsUrl: `${origin}${modelsPath}${search}`,
    modelsFallbackUrl: `${origin}${modelsFallbackPath}${search}`,
    imagesUrl: `${origin}${imagesPath}${search}`
  };
}
function resolveAnthropicEndpoints(rawUrl) {
  const { url } = normalizeBaseUrl(rawUrl || "https://api.anthropic.com/v1");
  const origin = url.origin;
  const search = url.search || "";
  const pathClean = stripTrailingSlashes(url.pathname || "");
  const basePrefix = stripTrailingSlashes(
    pathClean.replace(/\/messages$/i, "").replace(/\/models$/i, "")
  );
  const hasVersionSegment = /\/v\d+(?:alpha|beta)?$/i.test(basePrefix);
  const chatPath = /\/messages$/i.test(pathClean) ? pathClean : hasVersionSegment ? `${basePrefix}/messages` : `${basePrefix}/v1/messages`;
  const modelsPath = hasVersionSegment ? `${basePrefix}/models` : `${basePrefix}/v1/models`;
  return {
    chatUrl: `${origin}${chatPath}${search}`,
    modelsUrl: `${origin}${modelsPath}${search}`
  };
}
function resolveGeminiEndpoints(rawUrl, model) {
  const cleanModel = String(model || "gemini-2.5-flash").trim().replace(/^models\//i, "");
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) {
    return {
      baseUrlForSdk: void 0,
      modelsUrl: "https://generativelanguage.googleapis.com/v1beta/models",
      chatUrl: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cleanModel)}:generateContent`,
      streamUrl: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cleanModel)}:streamGenerateContent?alt=sse`,
      cleanModel
    };
  }
  const { url } = normalizeBaseUrl(trimmed);
  const origin = url.origin;
  const search = url.search || "";
  let basePath = stripTrailingSlashes(url.pathname || "").replace(/:(?:stream)?generateContent$/i, "").replace(/\/models\/[^/]+$/i, "").replace(/\/models$/i, "");
  const versionMatch = basePath.match(/\/(v1(?:beta|alpha)?)$/i);
  const apiVer = versionMatch ? versionMatch[1] : "v1beta";
  basePath = stripTrailingSlashes(basePath.replace(/\/v1(?:beta|alpha)?$/i, ""));
  const root = `${origin}${basePath}`;
  return {
    baseUrlForSdk: root,
    modelsUrl: `${root}/${apiVer}/models${search}`,
    chatUrl: `${root}/${apiVer}/models/${encodeURIComponent(cleanModel)}:generateContent${search}`,
    streamUrl: `${root}/${apiVer}/models/${encodeURIComponent(cleanModel)}:streamGenerateContent${search ? `${search}&alt=sse` : "?alt=sse"}`,
    cleanModel
  };
}
function resolveCustomEndpoints(rawUrl) {
  const { url } = normalizeBaseUrl(rawUrl);
  const origin = url.origin;
  const search = url.search || "";
  const pathClean = stripTrailingSlashes(url.pathname || "");
  if (!pathClean || pathClean === "/") {
    return {
      chatUrl: `${origin}/v1/chat/completions${search}`,
      modelsUrl: `${origin}/v1/models${search}`
    };
  }
  if (/\/v\d+(?:alpha|beta)?$/i.test(pathClean)) {
    return {
      chatUrl: `${origin}${pathClean}/chat/completions${search}`,
      modelsUrl: `${origin}${pathClean}/models${search}`
    };
  }
  const basePrefix = stripTrailingSlashes(
    pathClean.replace(/\/chat\/completions$/i, "").replace(/\/messages$/i, "")
  );
  return {
    chatUrl: `${origin}${pathClean}${search}`,
    modelsUrl: `${origin}${basePrefix}/models${search}`
  };
}
function parseCustomParams(raw) {
  if (!raw) return { headers: {}, body: {} };
  let obj;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return { headers: {}, body: {} };
    try {
      const parsed = JSON.parse(trimmed);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("Must be JSON object");
      }
      obj = parsed;
    } catch {
      throw new ApiAdapterError(
        "invalid_params",
        "\u81EA\u5B9A\u4E49\u8BF7\u6C42\u53C2\u6570\uFF08JSON\uFF09\u683C\u5F0F\u4E0D\u6B63\u786E\uFF0C\u8BF7\u68C0\u67E5\u5927\u62EC\u53F7\u3001\u5F15\u53F7\u4E0E\u9017\u53F7\u8BED\u6CD5\u3002",
        400
      );
    }
  } else if (typeof raw === "object" && !Array.isArray(raw)) {
    obj = raw;
  } else {
    return { headers: {}, body: {} };
  }
  const headers = {};
  const body = {};
  const forbiddenHeaders = /* @__PURE__ */ new Set([
    "host",
    "content-length",
    "transfer-encoding",
    "connection",
    "keep-alive",
    "upgrade",
    "te",
    "trailer",
    "cookie",
    "forwarded",
    "x-forwarded-for",
    "x-forwarded-host",
    "x-forwarded-proto",
    "x-real-ip",
    "proxy-authorization",
    "proxy-connection"
  ]);
  for (const [k, v] of Object.entries(obj)) {
    if (k === "headers" && v && typeof v === "object" && !Array.isArray(v)) {
      for (const [hk, hv] of Object.entries(v)) {
        const cleanKey = hk.replace(/[\r\n]/g, "").trim();
        const lowerKey = cleanKey.toLowerCase();
        const cleanVal = String(hv ?? "").replace(/[\r\n]/g, "").trim();
        if (cleanKey && /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(cleanKey) && !forbiddenHeaders.has(lowerKey) && cleanVal && !/[^\x20-\x7E]/.test(cleanVal)) {
          headers[cleanKey] = cleanVal;
        }
      }
    } else {
      const lowerBodyKey = k.toLowerCase();
      if (lowerBodyKey !== "model" && lowerBodyKey !== "messages" && lowerBodyKey !== "contents") {
        body[k] = v;
      }
    }
  }
  return { headers, body };
}
function sanitizeUtf8Text(input) {
  return String(input || "").replace(/\u0000/g, "").replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "");
}
function extractCleanUpstreamErrorDetail(safeBody) {
  if (!safeBody) return "";
  try {
    const parsed = JSON.parse(safeBody);
    const msg = (typeof parsed?.error === "object" && parsed.error !== null && typeof parsed.error.message === "string" ? parsed.error.message : void 0) || (typeof parsed?.error === "string" ? parsed.error : void 0) || (typeof parsed?.message === "string" ? parsed.message : void 0) || (typeof parsed?.detail === "string" ? parsed.detail : void 0) || (typeof parsed?.msg === "string" ? parsed.msg : void 0);
    if (msg && msg.trim()) {
      return msg.replace(/\s+/g, " ").trim().slice(0, 180);
    }
  } catch {
  }
  return safeBody.replace(/\s+/g, " ").trim().slice(0, 140);
}
function classifyUpstreamError(status, rawBody, secretsToRedact = []) {
  const safeBody = redactSecrets(rawBody || "", secretsToRedact).trim();
  const cleanDetail = extractCleanUpstreamErrorDetail(safeBody);
  const lower = safeBody.toLowerCase();
  const looksLikeHtml = /<!doctype html|<html/i.test(safeBody);
  const looksLikeWaf = looksLikeHtml || /cloudflare|cf-ray|attention required|just a moment|access denied|web application firewall|sucuri|incapsula/i.test(
    lower
  );
  if (status === 403 && looksLikeWaf) {
    return new ApiAdapterError(
      "format_incompatible",
      "\u8BF7\u6C42\u88AB\u76EE\u6807 API \u7684\u7F51\u5173\u6216\u9632\u706B\u5899\u62E6\u622A (403)\uFF0C\u8BF7\u786E\u8BA4\u63A5\u53E3\u5730\u5740\u3001\u8BF7\u6C42\u5934\u6216\u66F4\u6362\u4E0D\u88AB\u62E6\u622A\u7684\u4E2D\u8F6C\u8282\u70B9\u3002",
      403,
      safeBody
    );
  }
  if (status === 401 || lower.includes("invalid_api_key") || lower.includes("incorrect api key") || lower.includes("api_key_invalid") || lower.includes("authentication_error") || lower.includes("invalid x-api-key") || lower.includes("unauthorized")) {
    return new ApiAdapterError(
      "invalid_key",
      `API Key \u65E0\u6548\u6216\u8BA4\u8BC1\u5931\u8D25 (${status})${cleanDetail ? `\uFF1A${cleanDetail}` : ""}`,
      401,
      safeBody
    );
  }
  if (status === 403 || status === 402 || lower.includes("insufficient_quota") || lower.includes("insufficient_balance") || lower.includes("permission_denied") || lower.includes("billing") || lower.includes("quota exceeded")) {
    return new ApiAdapterError(
      "permission_denied",
      `\u8D26\u53F7\u6743\u9650\u4E0D\u8DB3\u3001\u989D\u5EA6\u5DF2\u8017\u5C3D\u6216\u88AB\u670D\u52A1\u7AEF\u62D2\u7EDD\u8BBF\u95EE (${status})${cleanDetail ? `\uFF1A${cleanDetail}` : ""}`,
      status === 402 ? 402 : 403,
      safeBody
    );
  }
  if (status === 429 || lower.includes("rate_limit") || lower.includes("resource_exhausted")) {
    return new ApiAdapterError(
      "rate_limited",
      `\u670D\u52A1\u5546\u89E6\u53D1\u9650\u6D41 (429)\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5${cleanDetail ? `\uFF1A${cleanDetail}` : ""}`,
      429,
      safeBody
    );
  }
  if (lower.includes("model_not_found") || lower.includes("does not exist") || lower.includes("unknown model") || lower.includes("no such model") || lower.includes("model not found") || status === 404 && lower.includes("model")) {
    return new ApiAdapterError(
      "model_not_found",
      `\u6A21\u578B\u4E0D\u5B58\u5728\u6216\u5F53\u524D\u5BC6\u94A5\u65E0\u6743\u8BBF\u95EE\u8BE5\u6A21\u578B (${status})${cleanDetail ? `\uFF1A${cleanDetail}` : ""}`,
      404,
      safeBody
    );
  }
  if (status === 404 || status === 405 || /<!doctype html|<html/i.test(safeBody)) {
    return new ApiAdapterError(
      "format_incompatible",
      `\u63A5\u53E3\u8DEF\u5F84\u6216\u534F\u8BAE\u683C\u5F0F\u4E0D\u5339\u914D (${status})\uFF0C\u8BF7\u68C0\u67E5 Base URL \u662F\u5426\u6709\u591A\u4F59\u6216\u7F3A\u5931\u8DEF\u5F84\uFF0C\u6216\u5207\u6362 API \u534F\u8BAE\u7C7B\u578B\u3002`,
      status || 404,
      safeBody
    );
  }
  if (status === 400 || status === 422) {
    return new ApiAdapterError(
      "invalid_params",
      `\u8BF7\u6C42\u53C2\u6570\u6216\u683C\u5F0F\u88AB\u670D\u52A1\u5546\u62D2\u7EDD (${status})${cleanDetail ? `\uFF1A${cleanDetail}` : ""}`,
      status,
      safeBody
    );
  }
  if (status >= 500) {
    return new ApiAdapterError(
      "server_error",
      `\u670D\u52A1\u5546\u670D\u52A1\u5668\u6682\u65F6\u5F02\u5E38 (${status})${cleanDetail ? `\uFF1A${cleanDetail}` : ""}`,
      status,
      safeBody
    );
  }
  return new ApiAdapterError(
    "server_error",
    `\u63A5\u53E3\u8C03\u7528\u5931\u8D25 (${status})${cleanDetail ? `\uFF1A${cleanDetail}` : ""}`,
    status || 500,
    safeBody
  );
}
function classifyNetworkError(err, secretsToRedact = []) {
  if (err instanceof ApiAdapterError) return err;
  const raw = err instanceof Error ? err.message : String(err || "\u7F51\u7EDC\u8BF7\u6C42\u5931\u8D25");
  const safe = redactSecrets(raw, secretsToRedact);
  if (err instanceof Error && err.name === "AbortError") {
    return new ApiAdapterError("network_error", "\u8FDE\u63A5\u4E0A\u6E38 API \u8D85\u65F6\uFF0C\u8BF7\u68C0\u67E5\u7F51\u5740\u53EF\u7528\u6027\u6216\u7F51\u7EDC\u72B6\u6001\u3002", 504, safe);
  }
  if (/ECONNREFUSED|ENOTFOUND|EAI_AGAIN|fetch failed|ETIMEDOUT|ECONNRESET|CERT_/i.test(safe)) {
    return new ApiAdapterError(
      "network_error",
      `\u65E0\u6CD5\u8FDE\u63A5\u5230\u76EE\u6807 API \u5730\u5740\uFF08${safe.slice(0, 120)}\uFF09\uFF0C\u8BF7\u786E\u8BA4\u57DF\u540D\u3001\u7AEF\u53E3\u6216\u7F51\u7EDC\u8FDE\u901A\u6027\u3002`,
      502,
      safe
    );
  }
  return new ApiAdapterError("network_error", `\u7F51\u7EDC\u6216\u89E3\u6790\u5F02\u5E38\uFF1A${safe.slice(0, 150)}`, 502, safe);
}
function extractOpenAiContent(data) {
  if (!data || typeof data !== "object") return "";
  const d = data;
  if (Array.isArray(d.choices) && d.choices.length > 0) {
    const c0 = d.choices[0];
    const msg = c0.message;
    if (msg) {
      if (typeof msg.content === "string" && msg.content.trim()) {
        return msg.content.trim();
      }
      if (Array.isArray(msg.content)) {
        const joined = msg.content.map((part) => {
          if (typeof part === "string") return part;
          if (part && typeof part === "object" && typeof part.text === "string") {
            return part.text;
          }
          return "";
        }).join("").trim();
        if (joined) return joined;
      }
    }
    if (typeof c0.text === "string" && c0.text.trim()) {
      return c0.text.trim();
    }
    const delta = c0.delta;
    if (delta && typeof delta.content === "string" && delta.content.trim()) {
      return delta.content.trim();
    }
  }
  if (Array.isArray(d.content)) {
    const text = d.content.map(
      (item) => item && typeof item === "object" && item.type === "text" ? String(item.text || "") : typeof item?.text === "string" ? String(item.text) : ""
    ).join("").trim();
    if (text) return text;
  }
  if (Array.isArray(d.candidates)) {
    const parts = d.candidates[0]?.content?.parts;
    if (Array.isArray(parts)) {
      const text = parts.map((p) => p.text || "").join("").trim();
      if (text) return text;
    }
  }
  for (const key of ["output_text", "reply", "text", "response", "result", "output"]) {
    if (typeof d[key] === "string" && d[key].trim()) {
      return d[key].trim();
    }
  }
  return "";
}
function parseSseTextToFullContent(rawSse) {
  const chunks = [];
  for (const line of rawSse.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("data:")) continue;
    const payload = trimmed.slice(5).trim();
    if (!payload || payload === "[DONE]") continue;
    try {
      const parsed = JSON.parse(payload);
      const choices = parsed.choices;
      if (Array.isArray(choices) && choices[0]) {
        if (typeof choices[0].delta?.content === "string") {
          chunks.push(choices[0].delta.content);
          continue;
        }
        if (typeof choices[0].text === "string") {
          chunks.push(choices[0].text);
          continue;
        }
      }
      const delta = parsed.delta;
      if (delta?.type === "text_delta" && typeof delta.text === "string") {
        chunks.push(delta.text);
        continue;
      }
      const cands = parsed.candidates;
      if (Array.isArray(cands) && cands[0]?.content?.parts) {
        chunks.push(cands[0].content.parts.map((p) => p.text || "").join(""));
      }
    } catch {
    }
  }
  return chunks.join("").trim();
}
function compactTextHeadTail(text, maxChars) {
  const cleaned = sanitizeUtf8Text(text).trim();
  if (maxChars <= 0 || cleaned.length <= maxChars) return cleaned;
  const headLen = Math.floor(maxChars * 0.6);
  const tailLen = Math.max(120, maxChars - headLen - 12);
  return `${cleaned.slice(0, headLen)}
...
${cleaned.slice(-tailLen)}`;
}
function isLengthLimitError(err) {
  if (!(err instanceof ApiAdapterError)) return false;
  const txt = `${err.detail || ""} ${err.message || ""}`;
  return /reduce the length|messages or completion|context_length_exceeded|maximum context length|too many tokens|token limit|prompt is too long|input.*too long|exceeds.*context|max_tokens.*too large|上下文.*过长|长度超|token.*超/i.test(
    txt
  );
}
function buildOpenAiMessages(contents, systemInstruction, responseMimeType, jsonSchemaHint, opts) {
  const rawSys = sanitizeUtf8Text(systemInstruction || "").trim();
  const jsonHint = responseMimeType === "application/json" ? opts?.compactJsonSchemaHint ? `\u8BF7\u53EA\u8F93\u51FA\u5408\u6CD5 JSON\uFF0C\u4E0D\u8981\u5305\u542B Markdown \u4EE3\u7801\u5757\u3002${jsonSchemaHint ? jsonSchemaHint.includes("jaReply") ? '{"emotion":"neutral|smile|shy|blush|smirk|angry|frown|cold|surprised|sad","action":"none","reply":"\u7EAF\u4E2D\u6587\u53E3\u8BED","jaReply":"\u4E00\u6BD4\u4E00\u65E5\u8BED\u53E3\u8BED(\u50D5)"}' : `\u683C\u5F0F\uFF1A${compactTextHeadTail(jsonSchemaHint, 180)}` : ""}` : `\u8BF7\u4E25\u683C\u53EA\u8F93\u51FA\u5408\u6CD5 JSON\uFF0C\u4E0D\u8981\u5305\u542B Markdown \u4EE3\u7801\u5757\u6216\u4EFB\u4F55\u989D\u5916\u89E3\u91CA\u3002${jsonSchemaHint ? `\u683C\u5F0F\u8981\u6C42\uFF1A${jsonSchemaHint}` : ""}` : "";
  const sysBudget = opts?.maxSystemChars && opts.maxSystemChars > 0 ? jsonHint ? Math.max(180, opts.maxSystemChars - jsonHint.length - 4) : opts.maxSystemChars : 0;
  const cappedSys = sysBudget > 0 ? compactTextHeadTail(rawSys, sysBudget) : rawSys;
  const systemParts = [cappedSys, jsonHint].filter(Boolean);
  let sysText = sanitizeUtf8Text(systemParts.join("\n\n").trim());
  if (opts?.maxSystemChars && opts.maxSystemChars > 0 && sysText.length > opts.maxSystemChars) {
    sysText = cappedSys ? `${compactTextHeadTail(cappedSys, Math.max(120, opts.maxSystemChars - jsonHint.length - 4))}${jsonHint ? `

${jsonHint}` : ""}` : compactTextHeadTail(sysText, opts.maxSystemChars);
  }
  const rawTurns = [];
  const applyTurnCap = (txt) => opts?.maxTurnChars && opts.maxTurnChars > 0 ? compactTextHeadTail(txt, opts.maxTurnChars) : txt;
  if (typeof contents === "string") {
    const clean = applyTurnCap(sanitizeUtf8Text(contents).trim());
    if (clean) rawTurns.push({ role: "user", content: clean });
  } else if (Array.isArray(contents)) {
    const sourceTurns = opts?.maxHistoryTurns && contents.length > opts.maxHistoryTurns ? contents.slice(-opts.maxHistoryTurns) : contents;
    for (const turn of sourceTurns) {
      const role = turn?.role === "model" ? "assistant" : "user";
      const parts = Array.isArray(turn?.parts) ? turn.parts : [];
      const textOnly = applyTurnCap(
        sanitizeUtf8Text(
          parts.map((p) => typeof p?.text === "string" ? p.text : "").filter(Boolean).join("\n")
        ).trim()
      );
      const validImages = opts?.stripImages ? [] : parts.filter((p) => p?.inlineData?.data && p.inlineData.data.length > 32);
      if (validImages.length === 0) {
        if (textOnly) rawTurns.push({ role, content: textOnly });
      } else {
        const contentArr = [];
        if (textOnly) {
          contentArr.push({ type: "text", text: textOnly });
        }
        for (const img of validImages) {
          if (img.inlineData) {
            contentArr.push({
              type: "image_url",
              image_url: {
                url: `data:${img.inlineData.mimeType || "image/jpeg"};base64,${img.inlineData.data}`
              }
            });
          }
        }
        if (contentArr.length > 0) {
          rawTurns.push({ role, content: contentArr });
        }
      }
    }
  } else if (contents && typeof contents === "object" && Array.isArray(contents.parts)) {
    const parts = contents.parts;
    const textOnly = applyTurnCap(
      sanitizeUtf8Text(
        parts.map((p) => typeof p?.text === "string" ? p.text : "").filter(Boolean).join("\n")
      ).trim()
    );
    const validImages = opts?.stripImages ? [] : parts.filter((p) => p?.inlineData?.data && p.inlineData.data.length > 32);
    if (validImages.length === 0) {
      if (textOnly) rawTurns.push({ role: "user", content: textOnly });
    } else {
      const contentArr = [];
      if (textOnly) contentArr.push({ type: "text", text: textOnly });
      for (const p of validImages) {
        if (p.inlineData) {
          contentArr.push({
            type: "image_url",
            image_url: { url: `data:${p.inlineData.mimeType || "image/jpeg"};base64,${p.inlineData.data}` }
          });
        }
      }
      if (contentArr.length > 0) rawTurns.push({ role: "user", content: contentArr });
    }
  }
  let mergedTurns = [];
  for (const turn of rawTurns) {
    const prev = mergedTurns[mergedTurns.length - 1];
    if (prev && prev.role === turn.role) {
      if (typeof prev.content === "string" && typeof turn.content === "string") {
        prev.content = applyTurnCap(`${prev.content}
${turn.content}`.trim());
      } else {
        const prevArr = typeof prev.content === "string" ? [{ type: "text", text: prev.content }] : prev.content;
        const curArr = typeof turn.content === "string" ? [{ type: "text", text: turn.content }] : turn.content;
        prev.content = [...prevArr, ...curArr];
      }
    } else {
      mergedTurns.push({ role: turn.role, content: turn.content });
    }
  }
  if (opts?.maxTotalHistoryChars && opts.maxTotalHistoryChars > 0 && mergedTurns.length > 0) {
    const getTurnLen = (t) => typeof t.content === "string" ? t.content.length : t.content.reduce((acc, p) => acc + (p.text ? p.text.length : 0), 0);
    const kept = [];
    let totalChars = 0;
    for (let i = mergedTurns.length - 1; i >= 0; i--) {
      const cur = mergedTurns[i];
      const len = getTurnLen(cur);
      if (kept.length === 0) {
        if (len > opts.maxTotalHistoryChars && typeof cur.content === "string") {
          kept.unshift({
            role: cur.role,
            content: compactTextHeadTail(cur.content, opts.maxTotalHistoryChars)
          });
          totalChars = opts.maxTotalHistoryChars;
        } else {
          kept.unshift(cur);
          totalChars += len;
        }
      } else if (totalChars + len <= opts.maxTotalHistoryChars) {
        kept.unshift(cur);
        totalChars += len;
      } else {
        break;
      }
    }
    mergedTurns = kept;
  }
  if (mergedTurns.length === 0) {
    mergedTurns.push({ role: "user", content: "\u4F60\u597D\uFF0C\u8BF7\u81EA\u7136\u56DE\u5E94\u6211\u3002" });
  }
  if (mergedTurns[0].role !== "user") {
    mergedTurns.unshift({ role: "user", content: "\uFF08\u804A\u5929\u7A97\u53E3\u5DF2\u6253\u5F00\uFF0C\u8BF7\u5EF6\u7EED\u8BED\u5883\u81EA\u7136\u5BF9\u8BDD\uFF09" });
  }
  if (mergedTurns[mergedTurns.length - 1].role !== "user") {
    mergedTurns.push({ role: "user", content: "\uFF08\u8BF7\u4F60\u81EA\u7136\u5730\u63A5\u7740\u521A\u624D\u7684\u8BDD\u9898\u8BF4\u4E24\u53E5\uFF09" });
  }
  if (opts?.flattenHistoryToSingleUser) {
    const transcript = mergedTurns.map((t) => {
      const textVal = typeof t.content === "string" ? t.content : t.content.filter((p) => p.type === "text" && p.text).map((p) => p.text).join("\n");
      return textVal ? `${t.role === "assistant" ? "Load" : "\u5BF9\u65B9"}\uFF1A${textVal}` : "";
    }).filter(Boolean).join("\n");
    const cappedTranscript = opts?.maxTotalHistoryChars && opts.maxTotalHistoryChars > 0 ? compactTextHeadTail(transcript, opts.maxTotalHistoryChars) : transcript;
    const combined = [sysText ? `\u3010\u8BBE\u5B9A\u4E0E\u8981\u6C42\u3011
${sysText}` : "", cappedTranscript ? `\u3010\u8FD1\u671F\u5BF9\u8BDD\u3011
${cappedTranscript}` : ""].filter(Boolean).join("\n\n").trim();
    return [{ role: "user", content: combined || "\u4F60\u597D\uFF0C\u8BF7\u81EA\u7136\u56DE\u5E94\u6211\u3002" }];
  }
  const messages = [];
  if (sysText) {
    if (opts?.foldSystemIntoUser) {
      const first = mergedTurns[0];
      const sysPrefix = `\u3010\u7CFB\u7EDF\u8BBE\u5B9A\u4E0E\u56DE\u590D\u683C\u5F0F\u8981\u6C42\u3011
${sysText}

---

`;
      if (typeof first.content === "string") {
        first.content = `${sysPrefix}${first.content}`;
      } else {
        first.content = [{ type: "text", text: sysPrefix }, ...first.content];
      }
    } else {
      messages.push({ role: "system", content: sysText });
    }
  }
  for (const t of mergedTurns) {
    messages.push(t);
  }
  return messages;
}
function buildAnthropicMessages(contents) {
  const rawTurns = [];
  if (typeof contents === "string") {
    rawTurns.push({ role: "user", parts: [{ text: contents }] });
  } else if (Array.isArray(contents)) {
    for (const t of contents) {
      rawTurns.push({
        role: t.role === "model" ? "assistant" : "user",
        parts: Array.isArray(t.parts) ? t.parts : []
      });
    }
  } else if (contents && typeof contents === "object" && Array.isArray(contents.parts)) {
    rawTurns.push({ role: "user", parts: contents.parts });
  }
  const out = [];
  for (const t of rawTurns) {
    const blocks = [];
    for (const p of t.parts) {
      const cleanText = typeof p.text === "string" ? sanitizeUtf8Text(p.text).trim() : "";
      if (cleanText) {
        blocks.push({ type: "text", text: cleanText });
      } else if (p.inlineData?.data && p.inlineData.data.length > 32) {
        blocks.push({
          type: "image",
          source: {
            type: "base64",
            media_type: p.inlineData.mimeType || "image/jpeg",
            data: p.inlineData.data
          }
        });
      }
    }
    if (blocks.length === 0) continue;
    const last = out[out.length - 1];
    if (last && last.role === t.role) {
      const prevBlocks = Array.isArray(last.content) ? last.content : [{ type: "text", text: last.content }];
      last.content = [...prevBlocks, ...blocks];
    } else {
      out.push({
        role: t.role,
        content: blocks.length === 1 && blocks[0].type === "text" ? String(blocks[0].text) : blocks
      });
    }
  }
  if (out.length === 0 || out[0].role !== "user") {
    out.unshift({ role: "user", content: "\u4F60\u597D\uFF0C\u8BF7\u81EA\u7136\u56DE\u5E94\u6211\u3002" });
  }
  if (out[out.length - 1].role !== "user") {
    out.push({ role: "user", content: "\uFF08\u8BF7\u4F60\u81EA\u7136\u5730\u63A5\u7740\u521A\u624D\u7684\u8BDD\u9898\u8BF4\u4E24\u53E5\uFF09" });
  }
  return out;
}
var DEFAULT_UPSTREAM_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
};
var ALT_API_UPSTREAM_HEADERS = {
  "User-Agent": "OpenAI/JS 4.68.0"
};
var rejectedThinkingConfigCache = /* @__PURE__ */ new Set();
var rejectedReasoningEffortCache = /* @__PURE__ */ new Set();
var preferredAltHeadersUrls = /* @__PURE__ */ new Set();
var rejectedJsonFormatCache = /* @__PURE__ */ new Set();
var preferredOpenAiCompatCache = /* @__PURE__ */ new Map();
async function fetchProviderModels(config, timeoutMs = 1e4) {
  const apiKey = sanitizeApiKey(config.apiKey);
  const protocol = detectProtocol(config);
  const { headers: extraHeaders } = parseCustomParams(config.customParams);
  let candidateUrls = [];
  let reqHeaders = { ...extraHeaders };
  if (protocol === "anthropic") {
    const ep = resolveAnthropicEndpoints(config.apiUrl || "https://api.anthropic.com/v1");
    candidateUrls = [ep.modelsUrl];
    reqHeaders = {
      ...apiKey ? { "x-api-key": apiKey } : {},
      "anthropic-version": "2023-06-01",
      ...extraHeaders
    };
  } else if (protocol === "gemini") {
    const ep = resolveGeminiEndpoints(config.apiUrl || "", config.model || "");
    candidateUrls = [ep.modelsUrl];
    reqHeaders = {
      ...apiKey ? { "x-goog-api-key": apiKey } : {},
      ...extraHeaders
    };
  } else if (protocol === "custom") {
    const ep = resolveCustomEndpoints(config.apiUrl || "");
    candidateUrls = [ep.modelsUrl];
    reqHeaders = {
      ...apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
      ...extraHeaders
    };
  } else {
    const ep = resolveOpenAiEndpoints(config.apiUrl || "");
    candidateUrls = Array.from(/* @__PURE__ */ new Set([ep.modelsUrl, ep.modelsFallbackUrl]));
    reqHeaders = {
      ...apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
      ...extraHeaders
    };
  }
  let lastWarning = "";
  let lastErrorCode;
  for (const endpoint of candidateUrls) {
    try {
      const resp = await fetch(endpoint, {
        method: "GET",
        headers: {
          ...DEFAULT_UPSTREAM_HEADERS,
          Accept: "application/json",
          ...reqHeaders
        },
        signal: AbortSignal.timeout(timeoutMs)
      });
      const rawText = await resp.text().catch(() => "");
      if (!resp.ok) {
        const classified = classifyUpstreamError(resp.status, rawText, [apiKey]);
        if (classified.code === "invalid_key" || classified.code === "permission_denied") {
          throw classified;
        }
        lastWarning = classified.message;
        lastErrorCode = classified.code;
        continue;
      }
      let parsed;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        lastWarning = "\u6A21\u578B\u5217\u8868\u63A5\u53E3\u8FD4\u56DE\u4E86\u975E JSON \u6570\u636E\uFF0C\u8BF7\u624B\u52A8\u8F93\u5165\u6A21\u578B\u540D\u79F0\u3002";
        lastErrorCode = "format_incompatible";
        continue;
      }
      const rawList = Array.isArray(parsed?.data) ? parsed.data : Array.isArray(parsed?.models) ? parsed.models : Array.isArray(parsed) ? parsed : [];
      const seen = /* @__PURE__ */ new Set();
      const models = [];
      for (const entry of rawList) {
        if (typeof entry === "string") {
          const id = entry.replace(/^models\//i, "").trim();
          if (id && !seen.has(id)) {
            seen.add(id);
            models.push({ id });
          }
          continue;
        }
        if (entry && typeof entry === "object") {
          const e = entry;
          const rawId = String(e.id || e.name || "").trim();
          const id = rawId.replace(/^models\//i, "");
          if (id && !seen.has(id)) {
            seen.add(id);
            models.push({
              id,
              label: e.displayName && e.displayName !== id ? `${id} (${e.displayName})` : id,
              ownedBy: e.owned_by
            });
          }
        }
      }
      models.sort((a, b) => a.id.localeCompare(b.id));
      return {
        supported: true,
        protocol,
        models,
        endpointTried: endpoint
      };
    } catch (err) {
      if (err instanceof ApiAdapterError && (err.code === "invalid_key" || err.code === "permission_denied")) {
        throw err;
      }
      const netErr = classifyNetworkError(err, [apiKey]);
      lastWarning = netErr.message;
      lastErrorCode = netErr.code;
    }
  }
  return {
    supported: false,
    protocol,
    models: [],
    endpointTried: candidateUrls[0] || "",
    warning: lastWarning || "\u6B64\u670D\u52A1\u5546\u672A\u63D0\u4F9B /models \u6A21\u578B\u5217\u8868\u63A5\u53E3\uFF0C\u8BF7\u76F4\u63A5\u624B\u52A8\u586B\u5199\u6A21\u578B\u540D\u79F0\u3002",
    errorCode: lastErrorCode
  };
}
async function generateViaCustomAdapter(params) {
  const apiKey = sanitizeApiKey(params.config.apiKey);
  const protocol = detectProtocol(params.config);
  const model = String(params.config.model || "").trim();
  const { headers: extraHeaders, body: extraBody } = parseCustomParams(params.config.customParams);
  const timeoutMs = params.timeoutMs ?? 45e3;
  const normalizedThinking = String(params.thinkingLevel || "").toUpperCase();
  if (!model && protocol !== "gemini") {
    throw new ApiAdapterError(
      "model_not_found",
      "\u8BF7\u5148\u586B\u5199\u6A21\u578B\u540D\u79F0\uFF08\u4F8B\u5982 deepseek-v4-pro / gpt-4o-mini / claude-3-5-sonnet\uFF09\u3002",
      400
    );
  }
  if (protocol === "gemini") {
    const chosenModel = model || "gemini-3.1-flash-lite";
    const ep = resolveGeminiEndpoints(params.config.apiUrl || "", chosenModel);
    const contentsArr = Array.isArray(params.contents) ? params.contents : [{ role: "user", parts: [{ text: String(params.contents || "") }] }];
    const genCfg = { ...extraBody };
    if (params.responseMimeType) genCfg.responseMimeType = params.responseMimeType;
    if (params.responseSchema) genCfg.responseSchema = params.responseSchema;
    if (typeof params.maxOutputTokens === "number" && params.maxOutputTokens > 0 && !("maxOutputTokens" in extraBody)) {
      genCfg.maxOutputTokens = params.maxOutputTokens;
    }
    const thinkingCacheKey = `${ep.chatUrl}::${chosenModel}`;
    const shouldAttachThinking = !("thinkingConfig" in extraBody) && !rejectedThinkingConfigCache.has(thinkingCacheKey) && (normalizedThinking === "MINIMAL" || normalizedThinking === "LOW");
    if (shouldAttachThinking) {
      if (/gemini-2\.5/i.test(chosenModel)) {
        const isPro25 = /2\.5-pro/i.test(chosenModel);
        genCfg.thinkingConfig = {
          thinkingBudget: normalizedThinking === "MINIMAL" ? isPro25 ? 128 : 0 : isPro25 ? 256 : 256
        };
      } else if (/gemini-(?:3|4)/i.test(chosenModel)) {
        genCfg.thinkingConfig = { thinkingLevel: normalizedThinking };
      }
    }
    const sendGemini = async (withJsonSchema, withThinking, useAltHeaders = false, compactMode = false) => {
      const cfgCopy = { ...genCfg };
      if (!withJsonSchema) {
        delete cfgCopy.responseMimeType;
        delete cfgCopy.responseSchema;
      }
      if (!withThinking) {
        delete cfgCopy.thinkingConfig;
      }
      if (compactMode) {
        cfgCopy.maxOutputTokens = Math.min(Number(cfgCopy.maxOutputTokens) || 600, 520);
      }
      const rawSysText = [
        params.systemInstruction || "",
        !withJsonSchema && params.responseMimeType === "application/json" ? `\u8BF7\u53EA\u8F93\u51FA\u4E25\u683C\u5408\u6CD5\u7684 JSON\u3002${params.jsonSchemaHint ? `\u683C\u5F0F\u8981\u6C42\uFF1A${params.jsonSchemaHint}` : ""}` : ""
      ].filter(Boolean).join("\n\n").trim();
      const sysText = compactMode ? compactTextHeadTail(rawSysText, 1800) : rawSysText;
      const activeContents = compactMode && Array.isArray(contentsArr) ? contentsArr.slice(-6).map((t) => ({
        ...t,
        parts: Array.isArray(t?.parts) ? t.parts.map(
          (p) => typeof p?.text === "string" ? { ...p, text: compactTextHeadTail(p.text, 400) } : p
        ) : t?.parts
      })) : contentsArr;
      const bodyPayload = {
        contents: activeContents,
        ...sysText ? { systemInstruction: { parts: [{ text: sysText }] } } : {},
        ...Object.keys(cfgCopy).length > 0 ? { generationConfig: cfgCopy } : {}
      };
      const resp = await fetch(ep.chatUrl, {
        method: "POST",
        headers: {
          ...useAltHeaders ? ALT_API_UPSTREAM_HEADERS : DEFAULT_UPSTREAM_HEADERS,
          Accept: "application/json",
          "Content-Type": "application/json",
          ...apiKey ? { "x-goog-api-key": apiKey } : {},
          ...extraHeaders
        },
        body: JSON.stringify(bodyPayload),
        signal: AbortSignal.timeout(timeoutMs)
      });
      const raw = await resp.text().catch(() => "");
      if (!resp.ok) {
        throw classifyUpstreamError(resp.status, raw, [apiKey]);
      }
      if (raw.trimStart().startsWith("data:")) {
        const sseText = parseSseTextToFullContent(raw);
        if (sseText) return { text: sseText, protocol };
      }
      try {
        const data = JSON.parse(raw);
        const text = extractOpenAiContent(data);
        if (!text) {
          throw new ApiAdapterError("format_incompatible", "Gemini \u63A5\u53E3\u672A\u8FD4\u56DE\u6709\u6548\u6587\u672C\u5185\u5BB9\u3002", 502, raw);
        }
        return { text, protocol };
      } catch (err) {
        if (err instanceof ApiAdapterError) throw err;
        throw new ApiAdapterError("format_incompatible", "Gemini \u63A5\u53E3\u8FD4\u56DE\u4E86\u975E JSON \u54CD\u5E94\u3002", 502, raw);
      }
    };
    try {
      try {
        return await sendGemini(true, shouldAttachThinking, false, false);
      } catch (err) {
        let useAlt = false;
        if (err instanceof ApiAdapterError && err.status === 403) {
          useAlt = true;
          try {
            return await sendGemini(false, false, true, false);
          } catch (altErr) {
            err = altErr;
          }
        }
        if (err instanceof ApiAdapterError && err.code === "invalid_params") {
          if (isLengthLimitError(err)) {
            return await sendGemini(false, false, useAlt, true);
          }
          if (shouldAttachThinking && /thinking/i.test(err.detail || err.message || "")) {
            rejectedThinkingConfigCache.add(thinkingCacheKey);
            return await sendGemini(true, false, useAlt, false);
          }
          if (params.responseMimeType || params.responseSchema) {
            if (shouldAttachThinking) rejectedThinkingConfigCache.add(thinkingCacheKey);
            return await sendGemini(false, false, useAlt, false);
          }
          if (shouldAttachThinking) {
            rejectedThinkingConfigCache.add(thinkingCacheKey);
            return await sendGemini(true, false, useAlt, false);
          }
        }
        throw err;
      }
    } catch (err) {
      if (err instanceof ApiAdapterError) throw err;
      throw classifyNetworkError(err, [apiKey]);
    }
  }
  if (protocol === "anthropic") {
    const ep = resolveAnthropicEndpoints(params.config.apiUrl || "https://api.anthropic.com/v1");
    const anthropicMessages = buildAnthropicMessages(params.contents);
    const sysText = [
      params.systemInstruction || "",
      params.responseMimeType === "application/json" ? `\u8BF7\u4E25\u683C\u53EA\u8F93\u51FA\u5408\u6CD5 JSON\uFF0C\u4E0D\u8981\u5305\u542B Markdown \u4EE3\u7801\u5757\u6216\u4EFB\u4F55\u989D\u5916\u89E3\u91CA\u3002${params.jsonSchemaHint ? `\u683C\u5F0F\u8981\u6C42\uFF1A${params.jsonSchemaHint}` : ""}` : ""
    ].filter(Boolean).join("\n\n").trim();
    const payload = {
      max_tokens: params.maxOutputTokens || 2048,
      ...extraBody,
      model,
      messages: anthropicMessages,
      ...sysText ? { system: sysText } : {}
    };
    const sendAnthropic = async (useAltHeaders = false, compactTier = 0) => {
      const activeSys = compactTier === 2 ? compactTextHeadTail(sysText, 900) : compactTier === 1 ? compactTextHeadTail(sysText, 2e3) : sanitizeUtf8Text(sysText);
      const slicedContents = compactTier === 2 && Array.isArray(params.contents) ? params.contents.slice(-3) : compactTier === 1 && Array.isArray(params.contents) ? params.contents.slice(-6) : params.contents;
      const activeMsgs = compactTier > 0 ? buildAnthropicMessages(slicedContents) : anthropicMessages;
      const activePayload = compactTier === 2 ? {
        max_tokens: Math.min(params.maxOutputTokens || 480, 480),
        model,
        messages: activeMsgs,
        ...activeSys ? { system: activeSys } : {}
      } : compactTier === 1 ? {
        max_tokens: Math.min(params.maxOutputTokens || 800, 800),
        model,
        messages: activeMsgs,
        ...activeSys ? { system: activeSys } : {}
      } : {
        ...payload,
        ...activeSys ? { system: activeSys } : {}
      };
      const resp = await fetch(ep.chatUrl, {
        method: "POST",
        headers: {
          ...useAltHeaders ? ALT_API_UPSTREAM_HEADERS : DEFAULT_UPSTREAM_HEADERS,
          Accept: "application/json",
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          ...extraHeaders
        },
        body: JSON.stringify(activePayload),
        signal: AbortSignal.timeout(timeoutMs)
      });
      const rawText = await resp.text().catch(() => "");
      if (!resp.ok) {
        throw classifyUpstreamError(resp.status, rawText, [apiKey]);
      }
      if (rawText.trim().startsWith("event:") || rawText.trim().startsWith("data:")) {
        const sseText = parseSseTextToFullContent(rawText);
        if (sseText) return { text: sseText, protocol };
      }
      let data;
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new ApiAdapterError(
          "format_incompatible",
          "Anthropic \u63A5\u53E3\u8FD4\u56DE\u4E86\u975E JSON \u683C\u5F0F\u54CD\u5E94\uFF0C\u8BF7\u786E\u8BA4\u63A5\u53E3\u5730\u5740\u662F\u5426\u652F\u6301 /v1/messages\u3002",
          502,
          redactSecrets(rawText.slice(0, 120), [apiKey])
        );
      }
      const text = extractOpenAiContent(data);
      if (!text) {
        throw new ApiAdapterError("format_incompatible", "Anthropic \u63A5\u53E3\u672A\u8FD4\u56DE\u6709\u6548\u6587\u672C\u5B57\u6BB5\u3002", 502);
      }
      return { text, protocol };
    };
    try {
      let useAlt = false;
      try {
        return await sendAnthropic(false, 0);
      } catch (err) {
        if (err instanceof ApiAdapterError && err.status === 403) {
          useAlt = true;
          try {
            return await sendAnthropic(true, 0);
          } catch (altErr) {
            err = altErr;
          }
        }
        if (err instanceof ApiAdapterError && err.code === "invalid_params") {
          try {
            return await sendAnthropic(useAlt, 1);
          } catch (c1Err) {
            if (isLengthLimitError(c1Err)) {
              return await sendAnthropic(useAlt, 2);
            }
            throw c1Err;
          }
        }
        throw err;
      }
    } catch (err) {
      if (err instanceof ApiAdapterError) throw err;
      throw classifyNetworkError(err, [apiKey]);
    }
  }
  const chatUrl = protocol === "custom" ? resolveCustomEndpoints(params.config.apiUrl || "").chatUrl : resolveOpenAiEndpoints(params.config.apiUrl || "").chatUrl;
  const reasoningCacheKey = `${chatUrl}::${model}`;
  const isLikelyReasoningModel = /gemini-2\.5|gemini-3|gemini-4|^o[134](?:-|$)|gpt-5|deepseek-r|qwen3/i.test(model);
  const canUseReasoningEffort = isLikelyReasoningModel && !("reasoning_effort" in extraBody) && !rejectedReasoningEffortCache.has(reasoningCacheKey) && (normalizedThinking === "MINIMAL" || normalizedThinking === "LOW");
  const sendRequest = async (opts) => {
    const messages = buildOpenAiMessages(
      params.contents,
      params.systemInstruction,
      params.responseMimeType,
      params.jsonSchemaHint,
      opts.msgOpts
    );
    const effectiveMaxTokens = opts.maxTokensOverride ?? params.maxOutputTokens;
    const sanitizedExtraBody = { ...extraBody };
    if (!opts.withMaxTokens || typeof opts.maxTokensOverride === "number") {
      delete sanitizedExtraBody.max_tokens;
      delete sanitizedExtraBody.max_completion_tokens;
    }
    const bodyPayload = {
      ...opts.withTemperature ? { temperature: 0.85 } : {},
      ...sanitizedExtraBody,
      ...opts.withMaxTokens && typeof effectiveMaxTokens === "number" && effectiveMaxTokens > 0 ? { max_tokens: effectiveMaxTokens } : {},
      model,
      messages,
      stream: false
    };
    if (opts.withJsonFormat && !("response_format" in extraBody)) {
      bodyPayload.response_format = { type: "json_object" };
    }
    if (opts.withReasoningEffort && !("reasoning_effort" in extraBody)) {
      bodyPayload.reasoning_effort = "low";
    }
    const resp = await fetch(chatUrl, {
      method: "POST",
      headers: {
        ...opts.useAltHeaders ? ALT_API_UPSTREAM_HEADERS : DEFAULT_UPSTREAM_HEADERS,
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        ...extraHeaders
      },
      body: JSON.stringify(bodyPayload),
      signal: AbortSignal.timeout(timeoutMs)
    });
    const rawText = await resp.text().catch(() => "");
    if (!resp.ok) {
      throw classifyUpstreamError(resp.status, rawText, [apiKey]);
    }
    const trimmed = rawText.trim();
    if (trimmed.startsWith("data:")) {
      const sseText = parseSseTextToFullContent(trimmed);
      if (sseText) return { text: sseText };
    }
    let data;
    try {
      data = JSON.parse(trimmed);
    } catch {
      throw new ApiAdapterError(
        "format_incompatible",
        `\u63A5\u53E3\u8FD4\u56DE\u4E86\u975E JSON \u683C\u5F0F\u5185\u5BB9\uFF08\u524D 80 \u5B57\uFF1A${redactSecrets(trimmed.slice(0, 80), [apiKey])}\uFF09\uFF0C\u8BF7\u786E\u8BA4\u63A5\u53E3 URL \u4E0E\u534F\u8BAE\u7C7B\u578B\u3002`,
        502
      );
    }
    const content = extractOpenAiContent(data);
    if (!content) {
      throw new ApiAdapterError("format_incompatible", "\u4E0A\u6E38 API \u54CD\u5E94\u7F3A\u5C11\u53EF\u8BC6\u522B\u7684\u6587\u672C\u5185\u5BB9\u5B57\u6BB5\u3002", 502);
    }
    return { text: content };
  };
  try {
    const wantsJsonFormat = params.responseMimeType === "application/json" && !rejectedJsonFormatCache.has(reasoningCacheKey);
    let useAltHeaders = preferredAltHeadersUrls.has(chatUrl);
    const cachedCompatMode = preferredOpenAiCompatCache.get(reasoningCacheKey);
    const hasImageParts = Array.isArray(params.contents) && params.contents.some(
      (t) => Array.isArray(t?.parts) && t.parts.some((p) => Boolean(p?.inlineData?.data))
    );
    const runWithCompatFallbacks = async () => {
      const initialMsgOpts = cachedCompatMode === "fold" || cachedCompatMode === "flatten" && hasImageParts ? {
        foldSystemIntoUser: true,
        maxSystemChars: 2200,
        maxHistoryTurns: 6,
        maxTotalHistoryChars: 2200
      } : cachedCompatMode === "flatten" ? {
        flattenHistoryToSingleUser: true,
        stripImages: true,
        maxSystemChars: 1500,
        maxHistoryTurns: 4,
        maxTotalHistoryChars: 1400
      } : void 0;
      const initialMaxTokensOverride = cachedCompatMode === "flatten" ? Math.min(params.maxOutputTokens || 700, 600) : cachedCompatMode === "fold" ? Math.min(params.maxOutputTokens || 850, 750) : void 0;
      try {
        const res = await sendRequest({
          withJsonFormat: wantsJsonFormat && !cachedCompatMode,
          withReasoningEffort: canUseReasoningEffort && !cachedCompatMode,
          withMaxTokens: true,
          maxTokensOverride: initialMaxTokensOverride,
          withTemperature: cachedCompatMode !== "fold" && cachedCompatMode !== "flatten",
          useAltHeaders,
          msgOpts: initialMsgOpts
        });
        return { text: res.text, protocol };
      } catch (err) {
        if (err instanceof ApiAdapterError && err.status === 403 && !useAltHeaders) {
          useAltHeaders = true;
          preferredAltHeadersUrls.add(chatUrl);
          try {
            const res = await sendRequest({
              withJsonFormat: false,
              withReasoningEffort: false,
              withMaxTokens: true,
              maxTokensOverride: initialMaxTokensOverride,
              withTemperature: cachedCompatMode !== "fold" && cachedCompatMode !== "flatten",
              useAltHeaders: true,
              msgOpts: initialMsgOpts
            });
            return { text: res.text, protocol };
          } catch (altErr) {
            err = altErr;
          }
        }
        if (err instanceof ApiAdapterError && (err.code === "invalid_params" || err.code === "format_incompatible")) {
          const detailText = `${err.detail || ""} ${err.message || ""}`;
          const initialWasLengthError = isLengthLimitError(err);
          if (canUseReasoningEffort && /reasoning_effort|unsupported|unknown/i.test(detailText)) {
            rejectedReasoningEffortCache.add(reasoningCacheKey);
          }
          if (!cachedCompatMode && !initialWasLengthError && (wantsJsonFormat || canUseReasoningEffort || params.maxOutputTokens)) {
            try {
              const res = await sendRequest({
                withJsonFormat: false,
                withReasoningEffort: false,
                withMaxTokens: false,
                withTemperature: !/temperature/i.test(detailText),
                useAltHeaders
              });
              rejectedJsonFormatCache.add(reasoningCacheKey);
              preferredOpenAiCompatCache.set(reasoningCacheKey, "strip_params");
              return { text: res.text, protocol };
            } catch (f1Err) {
              err = f1Err;
            }
          }
          if (err instanceof ApiAdapterError && (err.code === "invalid_params" || err.code === "format_incompatible") && cachedCompatMode !== "flatten") {
            try {
              const res = await sendRequest({
                withJsonFormat: false,
                withReasoningEffort: false,
                withMaxTokens: true,
                maxTokensOverride: Math.min(params.maxOutputTokens || 700, 600),
                withTemperature: false,
                useAltHeaders,
                msgOpts: {
                  foldSystemIntoUser: true,
                  maxSystemChars: 1800,
                  maxHistoryTurns: 6,
                  maxTotalHistoryChars: 1800,
                  maxTurnChars: 500
                }
              });
              rejectedJsonFormatCache.add(reasoningCacheKey);
              if (!initialWasLengthError) {
                preferredOpenAiCompatCache.set(reasoningCacheKey, "fold");
              }
              return { text: res.text, protocol };
            } catch (f2Err) {
              err = f2Err;
            }
          }
          if (err instanceof ApiAdapterError && (err.code === "invalid_params" || err.code === "format_incompatible")) {
            try {
              const res = await sendRequest({
                withJsonFormat: false,
                withReasoningEffort: false,
                withMaxTokens: true,
                maxTokensOverride: Math.min(params.maxOutputTokens || 500, 450),
                withTemperature: false,
                useAltHeaders,
                msgOpts: {
                  flattenHistoryToSingleUser: true,
                  stripImages: true,
                  maxSystemChars: 1100,
                  maxHistoryTurns: 4,
                  maxTotalHistoryChars: 1e3,
                  maxTurnChars: 350,
                  compactJsonSchemaHint: true
                }
              });
              rejectedJsonFormatCache.add(reasoningCacheKey);
              if (!initialWasLengthError) {
                preferredOpenAiCompatCache.set(reasoningCacheKey, "flatten");
              }
              return { text: res.text, protocol };
            } catch (f3Err) {
              err = f3Err;
            }
          }
          if (err instanceof ApiAdapterError && (err.code === "invalid_params" || err.code === "format_incompatible")) {
            try {
              const res = await sendRequest({
                withJsonFormat: false,
                withReasoningEffort: false,
                withMaxTokens: true,
                maxTokensOverride: Math.min(params.maxOutputTokens || 320, 320),
                withTemperature: false,
                useAltHeaders,
                msgOpts: {
                  flattenHistoryToSingleUser: true,
                  stripImages: true,
                  maxSystemChars: 550,
                  maxHistoryTurns: 2,
                  maxTotalHistoryChars: 450,
                  maxTurnChars: 240,
                  compactJsonSchemaHint: true
                }
              });
              return { text: res.text, protocol };
            } catch (f4Err) {
              err = f4Err;
              if (err instanceof ApiAdapterError && err.code === "invalid_params" && !isLengthLimitError(err) && /max_tokens|unsupported|unknown/i.test(`${err.detail || ""} ${err.message || ""}`)) {
                const res = await sendRequest({
                  withJsonFormat: false,
                  withReasoningEffort: false,
                  withMaxTokens: false,
                  withTemperature: false,
                  useAltHeaders,
                  msgOpts: {
                    flattenHistoryToSingleUser: true,
                    stripImages: true,
                    maxSystemChars: 550,
                    maxHistoryTurns: 2,
                    maxTotalHistoryChars: 450,
                    maxTurnChars: 240,
                    compactJsonSchemaHint: true
                  }
                });
                return { text: res.text, protocol };
              }
            }
          }
        }
        throw err;
      }
    };
    return await runWithCompatFallbacks();
  } catch (err) {
    if (err instanceof ApiAdapterError) throw err;
    throw classifyNetworkError(err, [apiKey]);
  }
}
async function streamViaCustomAdapter(params, onDelta) {
  const apiKey = sanitizeApiKey(params.config.apiKey);
  const protocol = detectProtocol(params.config);
  const model = String(params.config.model || "").trim();
  const { headers: extraHeaders, body: extraBody } = parseCustomParams(params.config.customParams);
  const timeoutMs = params.timeoutMs ?? 45e3;
  if (!model && protocol !== "gemini") {
    throw new ApiAdapterError("model_not_found", "\u8BF7\u5148\u586B\u5199\u6A21\u578B\u540D\u79F0\u3002", 400);
  }
  try {
    let endpoint = "";
    let reqHeaders = {};
    let reqBody = {};
    if (protocol === "gemini") {
      const ep = resolveGeminiEndpoints(params.config.apiUrl || "", model || "gemini-3.1-flash-lite");
      endpoint = ep.streamUrl;
      reqHeaders = {
        Accept: "text/event-stream, application/json",
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
        ...extraHeaders
      };
      const contentsArr = Array.isArray(params.contents) ? params.contents : [{ role: "user", parts: [{ text: String(params.contents || "") }] }];
      reqBody = {
        contents: contentsArr,
        ...params.systemInstruction ? { systemInstruction: { parts: [{ text: params.systemInstruction }] } } : {},
        ...Object.keys(extraBody).length > 0 ? { generationConfig: extraBody } : {}
      };
    } else if (protocol === "anthropic") {
      const ep = resolveAnthropicEndpoints(params.config.apiUrl || "https://api.anthropic.com/v1");
      endpoint = ep.chatUrl;
      reqHeaders = {
        Accept: "text/event-stream, application/json",
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        ...extraHeaders
      };
      reqBody = {
        max_tokens: 2048,
        ...extraBody,
        model,
        messages: buildAnthropicMessages(params.contents),
        ...params.systemInstruction ? { system: params.systemInstruction } : {},
        stream: true
      };
    } else {
      endpoint = protocol === "custom" ? resolveCustomEndpoints(params.config.apiUrl || "").chatUrl : resolveOpenAiEndpoints(params.config.apiUrl || "").chatUrl;
      reqHeaders = {
        Accept: "text/event-stream, application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        ...extraHeaders
      };
      reqBody = {
        temperature: 0.85,
        ...extraBody,
        model,
        messages: buildOpenAiMessages(params.contents, params.systemInstruction),
        stream: true
      };
    }
    const resp = await fetch(endpoint, {
      method: "POST",
      headers: {
        ...DEFAULT_UPSTREAM_HEADERS,
        ...reqHeaders
      },
      body: JSON.stringify(reqBody),
      signal: AbortSignal.timeout(timeoutMs)
    });
    if (!resp.ok) {
      const errRaw = await resp.text().catch(() => "");
      const classified = classifyUpstreamError(resp.status, errRaw, [apiKey]);
      if (resp.status === 403 || classified.code === "invalid_params" || classified.code === "format_incompatible") {
        const fallback = await generateViaCustomAdapter({
          config: params.config,
          contents: params.contents,
          systemInstruction: params.systemInstruction,
          timeoutMs
        });
        if (fallback.text) onDelta(fallback.text);
        return {
          text: fallback.text,
          streamed: false,
          protocol,
          fallbackReason: "\u670D\u52A1\u5546\u4E0D\u652F\u6301 Streaming \u4E32\u6D41\uFF0C\u5DF2\u81EA\u52A8\u964D\u7EA7\u4E3A\u666E\u901A\u8BF7\u6C42"
        };
      }
      throw classified;
    }
    const contentType = (resp.headers.get("content-type") || "").toLowerCase();
    if (!resp.body || contentType.includes("application/json")) {
      const rawJson = await resp.text().catch(() => "");
      try {
        const parsed = JSON.parse(rawJson);
        const text = extractOpenAiContent(parsed);
        if (text) {
          onDelta(text);
          return {
            text,
            streamed: false,
            protocol,
            fallbackReason: "\u670D\u52A1\u5546\u76F4\u63A5\u8FD4\u56DE\u4E86\u5B8C\u6574 JSON\uFF08\u672A\u5F00\u542F SSE \u4E32\u6D41\uFF09\uFF0C\u5DF2\u81EA\u52A8\u517C\u5BB9\u89E3\u6790"
          };
        }
      } catch {
      }
    }
    const reader = resp.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";
    let fullText = "";
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith(":") || trimmed.startsWith("event:")) continue;
        const payload = trimmed.startsWith("data:") ? trimmed.slice(5).trim() : trimmed;
        if (!payload || payload === "[DONE]") continue;
        try {
          const parsed = JSON.parse(payload);
          let deltaText = "";
          const choices = parsed.choices;
          if (Array.isArray(choices) && choices[0]) {
            deltaText = choices[0].delta?.content || choices[0].text || choices[0].message?.content || "";
          } else {
            const delta = parsed.delta;
            if (delta?.type === "text_delta" && typeof delta.text === "string") {
              deltaText = delta.text;
            } else {
              const cands = parsed.candidates;
              if (Array.isArray(cands) && cands[0]?.content?.parts) {
                deltaText = cands[0].content.parts.map((p) => p.text || "").join("");
              }
            }
          }
          if (deltaText) {
            fullText += deltaText;
            onDelta(deltaText);
          }
        } catch {
        }
      }
    }
    if (!fullText.trim()) {
      const fallback = await generateViaCustomAdapter({
        config: params.config,
        contents: params.contents,
        systemInstruction: params.systemInstruction,
        timeoutMs
      });
      if (fallback.text) onDelta(fallback.text);
      return {
        text: fallback.text,
        streamed: false,
        protocol,
        fallbackReason: "Streaming \u672A\u4EA7\u751F\u6587\u672C\u5206\u7247\uFF0C\u5DF2\u81EA\u52A8\u56DE\u9000\u666E\u901A\u8BF7\u6C42"
      };
    }
    return { text: fullText.trim(), streamed: true, protocol };
  } catch (err) {
    if (err instanceof ApiAdapterError) throw err;
    throw classifyNetworkError(err, [apiKey]);
  }
}
async function testProviderConnection(config) {
  const checks = [];
  let protocol = "openai";
  let discoveredModels = [];
  let modelsSupported = false;
  const modelInput = String(config.model || "").trim();
  try {
    protocol = detectProtocol(config);
    sanitizeApiKey(config.apiKey);
    if (protocol !== "gemini" || config.apiUrl?.trim()) {
      normalizeBaseUrl(config.apiUrl || "https://generativelanguage.googleapis.com");
    }
    parseCustomParams(config.customParams);
    checks.push({
      key: "url",
      label: "\u63A5\u53E3\u683C\u5F0F\u4E0E\u53C2\u6570\u89E3\u6790",
      status: "pass",
      detail: `\u5DF2\u8BC6\u522B\u534F\u8BAE\uFF1A${protocol.toUpperCase()}`
    });
  } catch (err) {
    const adapterErr = classifyNetworkError(err, [config.apiKey || ""]);
    checks.push({
      key: "url",
      label: "\u63A5\u53E3\u683C\u5F0F\u4E0E\u53C2\u6570\u89E3\u6790",
      status: "fail",
      detail: adapterErr.message
    });
    return {
      ok: false,
      configured: false,
      mode: "custom",
      protocol,
      model: modelInput,
      statusCode: adapterErr.code,
      message: adapterErr.message,
      discoveredModels: [],
      modelsSupported: false,
      compatibility: { chat: false, streaming: false, modelsApi: false },
      checks,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  const tModelsStart = Date.now();
  try {
    const mRes = await fetchProviderModels(config, 6e3);
    const ms = Date.now() - tModelsStart;
    discoveredModels = mRes.models;
    modelsSupported = mRes.supported;
    if (mRes.supported) {
      checks.push({
        key: "auth",
        label: "API Key \u9274\u6743\u4E0E\u7F51\u7EDC\u8FDE\u901A",
        status: "pass",
        detail: `\u9274\u6743\u901A\u8FC7\uFF08${ms}ms\uFF09`,
        latencyMs: ms
      });
      const matched = modelInput ? mRes.models.some((m) => m.id === modelInput) : false;
      checks.push({
        key: "models",
        label: "\u6A21\u578B\u5217\u8868\u63A5\u53E3 (GET /models)",
        status: "pass",
        detail: mRes.models.length > 0 ? modelInput ? matched ? `\u5DF2\u83B7\u53D6 ${mRes.models.length} \u4E2A\u6A21\u578B\uFF0C\u76EE\u6807\u6A21\u578B\u300C${modelInput}\u300D\u5728\u5217\u8868\u4E2D` : `\u5DF2\u83B7\u53D6 ${mRes.models.length} \u4E2A\u6A21\u578B\uFF08\u300C${modelInput}\u300D\u672A\u51FA\u73B0\u5728\u5217\u8868\u4E2D\uFF0C\u5C06\u7EE7\u7EED\u5B9E\u6D4B\u5BF9\u8BDD\u63A5\u53E3\uFF09` : `\u5DF2\u83B7\u53D6 ${mRes.models.length} \u4E2A\u53EF\u7528\u6A21\u578B` : "\u63A5\u53E3\u8FDE\u901A\u6210\u529F\uFF0C\u4F46\u672A\u8FD4\u56DE\u6A21\u578B\u6761\u76EE"
      });
    } else {
      checks.push({
        key: "auth",
        label: "\u7F51\u7EDC\u4E0E\u6A21\u578B\u5217\u8868\u63A2\u6D4B",
        status: "warn",
        detail: mRes.warning || "\u6A21\u578B\u5217\u8868\u63A5\u53E3\u4E0D\u53EF\u7528\uFF0C\u6539\u7528\u5BF9\u8BDD\u63A5\u53E3\u9A8C\u8BC1\u9274\u6743",
        latencyMs: ms
      });
      checks.push({
        key: "models",
        label: "\u6A21\u578B\u5217\u8868\u63A5\u53E3 (GET /models)",
        status: "warn",
        detail: "\u670D\u52A1\u5546\u672A\u63D0\u4F9B\u6807\u51C6 /models \u63A5\u53E3\uFF08\u4E0D\u5F71\u54CD\u624B\u52A8\u586B\u5199\u6A21\u578B\u5BF9\u8BDD\uFF09"
      });
    }
  } catch (err) {
    const adapterErr = classifyNetworkError(err, [config.apiKey || ""]);
    checks.push({
      key: "auth",
      label: "API Key \u9274\u6743\u6821\u9A8C",
      status: "fail",
      detail: adapterErr.message,
      latencyMs: Date.now() - tModelsStart
    });
    return {
      ok: false,
      configured: false,
      mode: "custom",
      protocol,
      model: modelInput,
      statusCode: adapterErr.code,
      message: adapterErr.message,
      discoveredModels: [],
      modelsSupported: false,
      compatibility: { chat: false, streaming: false, modelsApi: false },
      checks,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  const effectiveModel = modelInput || discoveredModels[0]?.id || "";
  if (!effectiveModel) {
    return {
      ok: false,
      configured: false,
      mode: "custom",
      protocol,
      model: "",
      statusCode: "model_not_found",
      message: "\u5DF2\u6210\u529F\u83B7\u53D6\u6A21\u578B\u5217\u8868\u6216\u8FDE\u4E0A\u63A5\u53E3\uFF0C\u8BF7\u5148\u586B\u5199\u6216\u9009\u62E9\u4E00\u4E2A\u6A21\u578B\u540D\u79F0\u540E\u518D\u6D4B\u8BD5\u5BF9\u8BDD\u3002",
      discoveredModels,
      modelsSupported,
      compatibility: { chat: false, streaming: false, modelsApi: modelsSupported },
      checks,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  const tChatStart = Date.now();
  let probeReply = "";
  try {
    const chatRes = await generateViaCustomAdapter({
      config: { ...config, model: effectiveModel },
      contents: "Reply with OK",
      systemInstruction: "Connectivity test. Reply with OK.",
      timeoutMs: 9500
    });
    probeReply = chatRes.text.slice(0, 60);
    checks.push({
      key: "chat",
      label: "\u5BF9\u8BDD\u751F\u6210\u63A5\u53E3 (Chat Completions)",
      status: "pass",
      detail: `\u6A21\u578B ${effectiveModel} \u54CD\u5E94\u6B63\u5E38\uFF08${Date.now() - tChatStart}ms\uFF09`,
      latencyMs: Date.now() - tChatStart
    });
  } catch (err) {
    const adapterErr = classifyNetworkError(err, [config.apiKey || ""]);
    checks.push({
      key: "chat",
      label: "\u5BF9\u8BDD\u751F\u6210\u63A5\u53E3 (Chat Completions)",
      status: "fail",
      detail: adapterErr.message,
      latencyMs: Date.now() - tChatStart
    });
    return {
      ok: false,
      configured: false,
      mode: "custom",
      protocol,
      model: effectiveModel,
      statusCode: adapterErr.code,
      message: adapterErr.message,
      discoveredModels,
      modelsSupported,
      compatibility: { chat: false, streaming: false, modelsApi: modelsSupported },
      checks,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  const tStreamStart = Date.now();
  let streamOk = false;
  try {
    let chunks = 0;
    const streamRes = await streamViaCustomAdapter(
      {
        config: { ...config, model: effectiveModel },
        contents: "Say OK",
        systemInstruction: "Streaming test. Reply with OK.",
        timeoutMs: 6500
      },
      () => {
        chunks += 1;
      }
    );
    streamOk = streamRes.streamed && chunks > 0;
    checks.push({
      key: "streaming",
      label: "Streaming \u4E32\u6D41\u8F93\u51FA",
      status: streamOk ? "pass" : "warn",
      detail: streamOk ? `SSE \u4E32\u6D41\u6B63\u5E38\uFF08\u6536\u5230 ${chunks} \u4E2A\u5206\u7247\uFF0C${Date.now() - tStreamStart}ms\uFF09` : streamRes.fallbackReason || "\u672A\u8FD4\u56DE\u6807\u51C6 SSE \u4E32\u6D41\uFF0C\u5DF2\u9A8C\u8BC1\u975E\u4E32\u6D41\u81EA\u52A8\u964D\u7EA7\u53EF\u7528",
      latencyMs: Date.now() - tStreamStart
    });
  } catch (err) {
    const sErr = classifyNetworkError(err, [config.apiKey || ""]);
    checks.push({
      key: "streaming",
      label: "Streaming \u4E32\u6D41\u8F93\u51FA",
      status: "warn",
      detail: `\u4E32\u6D41\u63A2\u6D4B\u672A\u901A\u8FC7\uFF08\u5C06\u81EA\u52A8\u964D\u7EA7\u4E3A\u666E\u901A\u8BF7\u6C42\uFF09\uFF1A${sErr.message}`,
      latencyMs: Date.now() - tStreamStart
    });
  }
  return {
    ok: true,
    configured: true,
    mode: "custom",
    protocol,
    model: effectiveModel,
    statusCode: "connected",
    message: streamOk ? `\u8FDE\u63A5\u6210\u529F\uFF08${protocol.toUpperCase()}\uFF09\xB7 \u6A21\u578B ${effectiveModel} \u652F\u6301\u5BF9\u8BDD\u4E0E Streaming \u4E32\u6D41` : `\u8FDE\u63A5\u6210\u529F\uFF08${protocol.toUpperCase()}\uFF09\xB7 \u6A21\u578B ${effectiveModel} \u5BF9\u8BDD\u53EF\u7528\uFF08\u4E32\u6D41\u5C06\u81EA\u52A8\u964D\u7EA7\u517C\u5BB9\uFF09`,
    probeReply,
    discoveredModels,
    modelsSupported,
    compatibility: {
      chat: true,
      streaming: streamOk,
      modelsApi: modelsSupported
    },
    checks,
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  };
}

// serverApiRouter.ts
var PUBLIC_DIR = (() => {
  try {
    if (typeof import.meta !== "undefined" && typeof import.meta.url === "string" && import.meta.url) {
      const candidate = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "public");
      if (fs.existsSync(candidate)) return candidate;
    }
  } catch {
  }
  const cwdPublic = path.resolve(process.cwd(), "public");
  return fs.existsSync(cwdPublic) ? cwdPublic : process.cwd();
})();
var PRIMARY_MODEL = "gemini-4-hydrogen";
var FALLBACK_MODEL = "gemini-3.5-flash-lite";
var FREE_KEYLESS_OPENAI_URL = "https://text.pollinations.ai/openai";
var FREE_KEYLESS_MODELS_URL = "https://text.pollinations.ai/models";
var FREE_KEYLESS_MODEL = "openai-fast";
function hasBuiltinGeminiKey() {
  const k = String(process.env.GEMINI_API_KEY || "").trim();
  return Boolean(k && k !== "MY_GEMINI_API_KEY");
}
function extractPollinationsCooldownSeconds(raw) {
  const match = String(raw || "").match(/(?:retry\s+after|please\s+wait)\s+(\d+)\s*(?:s|seconds?)/i);
  if (!match) return null;
  const secs = Number(match[1]);
  return Number.isFinite(secs) && secs >= 0 ? secs : null;
}
function formatFreeCooldownError(raw) {
  const waitSec = extractPollinationsCooldownSeconds(raw);
  const msg = waitSec !== null && waitSec > 0 ? `\u5185\u7F6E\u514D\u8D39\u516C\u76CA\u7EBF\u8DEF\u5F53\u524D\u5904\u4E8E\u51B7\u5374\u4E2D\uFF0C\u8BF7\u7B49\u5F85 ${waitSec} \u79D2\u540E\u518D\u8BD5\uFF0C\u6216\u524D\u5F80\u300C\u8BBE\u5B9A \u2192 \u63A5\u53E3\u300D\u5207\u6362\u5230\u81EA\u5B9A\u4E49 API\u3002` : "\u5185\u7F6E\u514D\u8D39\u516C\u76CA\u7EBF\u8DEF\u5F53\u524D\u8BF7\u6C42\u8F83\u7E41\u5FD9\uFF0C\u8BF7\u7A0D\u7B49\u7247\u523B\u540E\u518D\u8BD5\uFF0C\u6216\u524D\u5F80\u300C\u8BBE\u5B9A \u2192 \u63A5\u53E3\u300D\u5207\u6362\u5230\u81EA\u5B9A\u4E49 API\u3002";
  return new ApiAdapterError("rate_limited", msg, 429, raw);
}
function sleepMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
function convertContentsToOpenAiMessages(contents, systemInstruction, responseMimeType, jsonSchemaHint) {
  const sysParts = [String(systemInstruction || "").trim()];
  if (responseMimeType === "application/json") {
    sysParts.push(
      `\u8BF7\u53EA\u8F93\u51FA\u4E25\u683C\u5408\u6CD5\u7684 JSON\uFF0C\u4E0D\u8981\u5305\u542B Markdown \u4EE3\u7801\u5757\u6216\u989D\u5916\u89E3\u91CA\u3002${jsonSchemaHint ? `\u683C\u5F0F\u8981\u6C42\uFF1A${jsonSchemaHint}` : ""}`
    );
  }
  const sysText = sysParts.filter(Boolean).join("\n\n").trim();
  const messages = [];
  if (sysText) {
    messages.push({ role: "system", content: sysText });
  }
  if (typeof contents === "string") {
    messages.push({ role: "user", content: contents });
    return messages;
  }
  if (Array.isArray(contents)) {
    for (const turn of contents) {
      if (!turn || typeof turn !== "object") continue;
      const t = turn;
      const role = t.role === "model" ? "assistant" : "user";
      const parts = Array.isArray(t.parts) ? t.parts : [];
      const textChunks = [];
      let imageCount = 0;
      for (const p of parts) {
        if (typeof p?.text === "string" && p.text.trim()) {
          textChunks.push(p.text.trim());
        } else if (p?.inlineData) {
          imageCount += 1;
        }
      }
      if (imageCount > 0) {
        textChunks.push(`[\u9644\u5E26 ${imageCount} \u5F20\u56FE\u7247/\u753B\u4F5C\uFF0C\u8BF7\u7ED3\u5408\u4E0A\u6587\u63CF\u8FF0\u81EA\u7136\u4E92\u52A8\u56DE\u5E94]`);
      }
      const joined = textChunks.join("\n").trim();
      if (joined) {
        messages.push({ role, content: joined });
      }
    }
  }
  if (messages.filter((m) => m.role !== "system").length === 0) {
    messages.push({ role: "user", content: "\u4F60\u597D" });
  }
  return messages;
}
async function callBuiltinFreeLine(params) {
  const messages = convertContentsToOpenAiMessages(
    params.contents,
    params.systemInstruction,
    params.responseMimeType,
    params.jsonSchemaHint
  );
  const performRequest = () => fetch(FREE_KEYLESS_OPENAI_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "User-Agent": "aistudio-build"
    },
    body: JSON.stringify({
      model: FREE_KEYLESS_MODEL,
      messages,
      stream: false,
      ...typeof params.maxOutputTokens === "number" && params.maxOutputTokens > 0 ? { max_tokens: params.maxOutputTokens } : {}
    }),
    signal: AbortSignal.timeout(params.timeoutMs ?? 4e4)
  });
  let resp = await performRequest();
  let raw = await resp.text().catch(() => "");
  const isFreeCooldown = (status, body) => status === 402 || status === 429 || status === 503 && /(?:retry\s+after|at\s+its\s+limit|rate\s*limit)/i.test(body);
  if (!resp.ok && isFreeCooldown(resp.status, raw)) {
    const waitSec = extractPollinationsCooldownSeconds(raw);
    if (waitSec !== null && waitSec <= 15) {
      await sleepMs((waitSec + 1) * 1e3);
      resp = await performRequest();
      raw = await resp.text().catch(() => "");
    }
  }
  if (!resp.ok) {
    if (isFreeCooldown(resp.status, raw)) {
      throw formatFreeCooldownError(raw);
    }
    throw classifyUpstreamError(resp.status, raw);
  }
  let parsed = null;
  try {
    parsed = JSON.parse(raw);
  } catch {
    if (raw.trim()) {
      return { text: raw.trim(), model: "free-openai-fast" };
    }
    throw new ApiAdapterError("format_incompatible", "\u5185\u7F6E\u514D\u8D39\u7EBF\u8DEF\u8FD4\u56DE\u683C\u5F0F\u5F02\u5E38\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002", 502, raw);
  }
  const choices = Array.isArray(parsed?.choices) ? parsed.choices : [];
  const first = choices[0];
  const text = String(first?.message?.content || first?.text || "").trim();
  if (!text) {
    throw new ApiAdapterError("format_incompatible", "\u5185\u7F6E\u514D\u8D39\u7EBF\u8DEF\u672A\u8FD4\u56DE\u6709\u6548\u5185\u5BB9\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002", 502, raw);
  }
  return { text, model: String(parsed?.model || "free-openai-fast") };
}
async function streamBuiltinFreeLine(params, onDelta) {
  const messages = convertContentsToOpenAiMessages(params.contents, params.systemInstruction);
  const resp = await fetch(FREE_KEYLESS_OPENAI_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream, application/json",
      "User-Agent": "aistudio-build"
    },
    body: JSON.stringify({
      model: FREE_KEYLESS_MODEL,
      messages,
      stream: true
    }),
    signal: AbortSignal.timeout(params.timeoutMs ?? 45e3)
  });
  if (!resp.ok || !resp.body) {
    const errRaw = await resp.text().catch(() => "");
    if (resp.status === 402 || resp.status === 429 || resp.status === 503 && /(?:retry\s+after|at\s+its\s+limit|rate\s*limit)/i.test(errRaw)) {
      const waitSec = extractPollinationsCooldownSeconds(errRaw);
      if (waitSec === null || waitSec > 15) {
        throw formatFreeCooldownError(errRaw);
      }
      await sleepMs((waitSec + 1) * 1e3);
    }
    const fallback = await callBuiltinFreeLine(params);
    if (fallback.text) onDelta(fallback.text);
    return { text: fallback.text, streamed: false };
  }
  const ct = (resp.headers.get("content-type") || "").toLowerCase();
  if (ct.includes("application/json")) {
    const raw = await resp.text().catch(() => "");
    try {
      const parsed = JSON.parse(raw);
      const txt = String(parsed?.choices?.[0]?.message?.content || "").trim();
      if (txt) {
        onDelta(txt);
        return { text: txt, streamed: false };
      }
    } catch {
    }
    const fallback = await callBuiltinFreeLine(params);
    if (fallback.text) onDelta(fallback.text);
    return { text: fallback.text, streamed: false };
  }
  const reader = resp.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  let accumulated = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const dataStr = trimmed.slice(5).trim();
      if (!dataStr || dataStr === "[DONE]") continue;
      try {
        const parsed = JSON.parse(dataStr);
        const delta = parsed?.choices?.[0]?.delta?.content ?? parsed?.choices?.[0]?.message?.content ?? "";
        if (delta) {
          accumulated += delta;
          onDelta(delta);
        }
      } catch {
      }
    }
  }
  if (!accumulated.trim()) {
    const fallback = await callBuiltinFreeLine(params);
    if (fallback.text) onDelta(fallback.text);
    return { text: fallback.text, streamed: false };
  }
  return { text: accumulated, streamed: true };
}
function getBuiltinAi() {
  if (!hasBuiltinGeminiKey()) {
    throw new ApiAdapterError(
      "invalid_key",
      "\u5C1A\u672A\u914D\u7F6E\u81EA\u5B9A\u4E49 API\uFF0C\u4E14\u670D\u52A1\u7AEF\u672A\u8BBE\u7F6E\u5185\u7F6E\u5BC6\u94A5\uFF1B\u8BF7\u524D\u5F80\u300C\u8BBE\u5B9A \u2192 \u63A5\u53E3\u300D\u586B\u5199 API \u5730\u5740\u3001\u6A21\u578B\u4E0E\u5BC6\u94A5\u3002",
      400
    );
  }
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build"
      }
    }
  });
}
function getBuiltinTtsAi(apiKeyOverride) {
  const resolvedKey = String(apiKeyOverride || "").trim() || (hasBuiltinGeminiKey() ? process.env.GEMINI_API_KEY : "");
  if (!resolvedKey) {
    throw new ApiAdapterError("invalid_key", "\u672A\u8BBE\u7F6E\u53EF\u7528\u7684\u8BED\u97F3\u5408\u6210\u5BC6\u94A5\u3002", 400);
  }
  return new GoogleGenAI({
    apiKey: resolvedKey,
    apiVersion: "v1beta",
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build"
      }
    }
  });
}
function resolveThinkingLevel(level) {
  switch (level) {
    case "HIGH":
      return ThinkingLevel.HIGH;
    case "MEDIUM":
      return ThinkingLevel.MEDIUM;
    case "MINIMAL":
      return ThinkingLevel.MINIMAL;
    case "LOW":
    default:
      return ThinkingLevel.LOW;
  }
}
function sanitizeChatTurnText(raw) {
  return String(raw || "").replace(/\u0000/g, "").replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "").trim();
}
function normalizeChatContents(history, imageBase64, imageMimeType, images) {
  const cleaned = history.filter((item) => item && typeof item.text === "string" && sanitizeChatTurnText(item.text).length > 0).map((item) => ({
    role: item.role === "model" ? "model" : "user",
    text: sanitizeChatTurnText(item.text)
  }));
  if (cleaned.length === 0) return [];
  const merged = [];
  for (const item of cleaned) {
    const last = merged[merged.length - 1];
    if (last && last.role === item.role) {
      last.text = `${last.text}
${item.text}`;
    } else {
      merged.push({ ...item });
    }
  }
  if (merged[0]?.role === "model") {
    merged.unshift({
      role: "user",
      text: "\uFF08\u5FAE\u4FE1\u804A\u5929\u7A97\u53E3\u5DF2\u6253\u5F00\uFF0C\u8BF7\u5EF6\u7EED\u4E4B\u524D\u7684\u8BED\u6C14\u4E0E\u8BB0\u5FC6\u81EA\u7136\u5BF9\u8BDD\uFF09"
    });
  }
  if (merged[merged.length - 1]?.role === "model") {
    merged.push({
      role: "user",
      text: "\uFF08\u5BF9\u65B9\u6CA1\u6709\u7ACB\u523B\u56DE\u590D\uFF0C\u53EA\u662F\u5B89\u9759\u770B\u7740\u804A\u5929\u6846\uFF0C\u8BF7\u4F60\u81EA\u7136\u5730\u63A5\u7740\u5F80\u4E0B\u8BF4\u4E00\u53E5\uFF09"
    });
  }
  const turns = merged.map((item) => ({
    role: item.role,
    parts: [{ text: item.text }]
  }));
  const normalizedImages = [];
  const seenBase64 = /* @__PURE__ */ new Set();
  const pushImage = (rawB64, rawMime) => {
    if (!rawB64 || typeof rawB64 !== "string") return;
    const cleanB64 = (rawB64.includes(",") ? rawB64.split(",").pop() || "" : rawB64).trim();
    if (cleanB64.length <= 32 || seenBase64.has(cleanB64)) return;
    seenBase64.add(cleanB64);
    normalizedImages.push({
      mimeType: (rawMime || "image/jpeg").split(";")[0].trim() || "image/jpeg",
      data: cleanB64
    });
  };
  if (Array.isArray(images)) {
    for (const img of images) {
      if (img && typeof img === "object") {
        pushImage(img.base64, img.mimeType);
      }
      if (normalizedImages.length >= 4) break;
    }
  }
  if (normalizedImages.length < 4 && imageBase64) {
    pushImage(imageBase64, imageMimeType);
  }
  if (normalizedImages.length > 0) {
    const lastTurn = turns[turns.length - 1];
    if (lastTurn && lastTurn.role === "user") {
      for (const img of normalizedImages) {
        lastTurn.parts.push({
          inlineData: {
            mimeType: img.mimeType,
            data: img.data
          }
        });
      }
    }
  }
  return turns;
}
function extractGeminiText(resp) {
  if (!resp || typeof resp !== "object") return "";
  const r = resp;
  if (typeof r.text === "string" && r.text.length > 0) return r.text;
  const parts = r.candidates?.[0]?.content?.parts;
  if (Array.isArray(parts)) {
    return parts.map((p) => typeof p?.text === "string" ? p.text : "").filter(Boolean).join("");
  }
  return "";
}
function stripJsonCodeFence(raw) {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenced && fenced[1]) return fenced[1].trim();
  return trimmed;
}
function parseJsonObjectOrArrayLoose(raw, fallback) {
  const cleaned = stripJsonCodeFence(raw);
  try {
    return JSON.parse(cleaned);
  } catch {
    const objMatch = cleaned.match(/\{[\s\S]*\}/);
    const arrMatch = cleaned.match(/\[[\s\S]*\]/);
    const cand = arrMatch && (!objMatch || arrMatch.index < objMatch.index) ? arrMatch[0] : objMatch?.[0];
    if (cand) {
      try {
        return JSON.parse(cand);
      } catch {
      }
    }
    return fallback;
  }
}
function extractReadableError(error, secretsToRedact = []) {
  if (error instanceof ApiAdapterError) {
    return {
      status: error.status,
      code: error.code,
      message: redactSecrets(error.message, secretsToRedact),
      upstreamStatus: error.status
    };
  }
  const raw = redactSecrets(
    error instanceof Error ? error.message : String(error || "\u8BF7\u6C42\u5931\u8D25"),
    secretsToRedact
  );
  if (raw.includes("API_KEY_INVALID") || /\b401\b/.test(raw) || raw.includes("invalid_api_key")) {
    return {
      status: 401,
      code: "invalid_key",
      message: "API Key \u65E0\u6548\u6216\u8BA4\u8BC1\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u5BC6\u94A5\u662F\u5426\u6B63\u786E\u3002",
      upstreamStatus: 401
    };
  }
  if (raw.includes("PERMISSION_DENIED") || /\b(?:403|402)\b/.test(raw)) {
    return {
      status: 403,
      code: "permission_denied",
      message: "API \u6743\u9650\u4E0D\u8DB3\u3001\u7F51\u5173\u62D2\u7EDD\u8BBF\u95EE\u6216\u989D\u5EA6\u4E0D\u591F\uFF0C\u8BF7\u68C0\u67E5\u8BBE\u5B9A\u4E2D\u7684\u63A5\u53E3\u914D\u7F6E\u3002",
      upstreamStatus: /\b402\b/.test(raw) ? 402 : 403
    };
  }
  if (raw.includes("RESOURCE_EXHAUSTED") || /\b429\b/.test(raw)) {
    return {
      status: 429,
      code: "rate_limited",
      message: "\u5F53\u524D\u63A5\u53E3\u8C03\u7528\u9891\u7387\u5DF2\u8FBE\u4E0A\u9650\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5\u6216\u5207\u6362\u5176\u4ED6\u53EF\u7528\u63A5\u53E3\u3002",
      upstreamStatus: 429
    };
  }
  if (raw.includes("NOT_FOUND") || /\b404\b/.test(raw)) {
    return {
      status: 404,
      code: "model_not_found",
      message: "\u6A21\u578B\u4E0D\u5B58\u5728\u6216\u63A5\u53E3\u5730\u5740\u4E0D\u53EF\u7528\uFF0C\u8BF7\u68C0\u67E5\u81EA\u5B9A\u4E49 URL \u4E0E\u6A21\u578B\u540D\u79F0\u3002",
      upstreamStatus: 404
    };
  }
  return {
    status: 500,
    code: "server_error",
    message: raw.length > 180 ? `${raw.slice(0, 175)}\u2026` : raw,
    upstreamStatus: 500
  };
}
async function generateWithFallback(params) {
  const custom = params.customConfig;
  if (custom?.apiMode === "custom") {
    const res = await generateViaCustomAdapter({
      config: custom,
      contents: params.contents,
      systemInstruction: params.systemInstruction,
      responseMimeType: params.responseMimeType,
      responseSchema: params.responseSchema,
      jsonSchemaHint: params.jsonSchemaHint,
      thinkingLevel: params.thinkingLevel,
      maxOutputTokens: params.maxOutputTokens
    });
    return { text: res.text };
  }
  if (!hasBuiltinGeminiKey()) {
    const freeRes = await callBuiltinFreeLine({
      contents: params.contents,
      systemInstruction: params.systemInstruction,
      responseMimeType: params.responseMimeType,
      jsonSchemaHint: params.jsonSchemaHint,
      maxOutputTokens: params.maxOutputTokens
    });
    return { text: freeRes.text };
  }
  const ai = getBuiltinAi();
  const buildConfig = (model, withThinking = true, withSchema = true) => {
    const cfg = {};
    if (params.systemInstruction) cfg.systemInstruction = params.systemInstruction;
    if (typeof params.maxOutputTokens === "number" && params.maxOutputTokens > 0) {
      cfg.maxOutputTokens = params.maxOutputTokens;
    }
    if (withSchema) {
      if (params.responseMimeType) cfg.responseMimeType = params.responseMimeType;
      if (params.responseSchema) cfg.responseSchema = params.responseSchema;
    } else if (params.responseMimeType === "application/json" && params.jsonSchemaHint) {
      cfg.systemInstruction = `${params.systemInstruction || ""}

\u8BF7\u53EA\u8F93\u51FA\u4E25\u683C\u5408\u6CD5\u7684 JSON\uFF1A${params.jsonSchemaHint}`.trim();
    }
    if (withThinking && model === PRIMARY_MODEL && params.thinkingLevel) {
      const safeLevel = params.thinkingLevel === ThinkingLevel.MINIMAL ? ThinkingLevel.LOW : params.thinkingLevel;
      cfg.thinkingConfig = { thinkingLevel: safeLevel };
    }
    return cfg;
  };
  try {
    const resp = await ai.models.generateContent({
      model: PRIMARY_MODEL,
      contents: params.contents,
      config: buildConfig(PRIMARY_MODEL, true, true)
    });
    return { text: extractGeminiText(resp) };
  } catch {
    try {
      const resp = await ai.models.generateContent({
        model: FALLBACK_MODEL,
        contents: params.contents,
        config: buildConfig(FALLBACK_MODEL, false, true)
      });
      return { text: extractGeminiText(resp) };
    } catch {
      try {
        if (params.responseSchema || params.responseMimeType) {
          const respPlain = await ai.models.generateContent({
            model: FALLBACK_MODEL,
            contents: params.contents,
            config: buildConfig(FALLBACK_MODEL, false, false)
          });
          return { text: extractGeminiText(respPlain) };
        }
      } catch {
      }
      const freeRes = await callBuiltinFreeLine({
        contents: params.contents,
        systemInstruction: params.systemInstruction,
        responseMimeType: params.responseMimeType,
        jsonSchemaHint: params.jsonSchemaHint,
        maxOutputTokens: params.maxOutputTokens
      });
      return { text: freeRes.text };
    }
  }
}
function createApiApp() {
  const app = express();
  app.use("/api", (_req, res, next) => {
    const origStatus = res.status.bind(res);
    res.status = ((code) => {
      const safeCode = code === 403 ? 400 : code === 502 || code === 503 || code === 504 ? 500 : code;
      return origStatus(safeCode);
    });
    next();
  });
  const jsonParser = express.json({ limit: "12mb" });
  app.use((req, res, next) => {
    if (req.body !== void 0 && req.body !== null && typeof req.body === "object" && req.readableEnded) {
      next();
      return;
    }
    jsonParser(req, res, (err) => {
      if (err) {
        res.status(400).json({
          ok: false,
          code: "invalid_params",
          error: "\u8BF7\u6C42\u4F53 JSON \u683C\u5F0F\u6709\u8BEF\u6216\u4F53\u79EF\u8D85\u8FC7\u9650\u5236\u3002"
        });
        return;
      }
      next();
    });
  });
  app.get("/api/health", (_req, res) => {
    const hasKey = hasBuiltinGeminiKey();
    res.json({
      ok: true,
      model: hasKey ? PRIMARY_MODEL : "free-openai-fast",
      fallbackModel: FALLBACK_MODEL,
      configured: true,
      builtinGeminiConfigured: hasKey,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  });
  app.post("/api/health", async (req, res) => {
    const { customConfig } = req.body || {};
    const secrets = customConfig?.apiKey ? [customConfig.apiKey] : [];
    const isCustomMode = customConfig?.apiMode === "custom";
    if (!isCustomMode) {
      const startAt = Date.now();
      if (hasBuiltinGeminiKey()) {
        try {
          const ai = getBuiltinAi();
          let usedModel = PRIMARY_MODEL;
          let probeText = "";
          try {
            const resp = await ai.models.generateContent({
              model: PRIMARY_MODEL,
              contents: [{ role: "user", parts: [{ text: "\u8BF7\u53EA\u56DE\u590D OK" }] }],
              config: {
                maxOutputTokens: 64,
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW }
              }
            });
            probeText = extractGeminiText(resp).trim();
          } catch {
            usedModel = FALLBACK_MODEL;
            const resp = await ai.models.generateContent({
              model: FALLBACK_MODEL,
              contents: [{ role: "user", parts: [{ text: "\u8BF7\u53EA\u56DE\u590D OK" }] }],
              config: {
                maxOutputTokens: 32,
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW }
              }
            });
            probeText = extractGeminiText(resp).trim();
          }
          const latencyMs = Date.now() - startAt;
          res.json({
            ok: true,
            configured: true,
            mode: "builtin",
            protocol: "gemini",
            model: usedModel,
            statusCode: "connected",
            message: `\u5185\u7F6E\u514D\u8D39 API \u5DF2\u8FDE\u901A\uFF08\u514D\u624B\u52A8\u8BBE\u7F6E\uFF0C\u5F53\u524D\u6A21\u578B ${usedModel}\uFF09`,
            probeReply: probeText || "OK",
            discoveredModels: [
              { id: PRIMARY_MODEL, label: "\u5185\u7F6E\u514D\u8D39\u4E3B\u529B\u6A21\u578B" },
              { id: FALLBACK_MODEL, label: "\u5185\u7F6E\u514D\u8D39\u9AD8\u901F\u6A21\u578B" }
            ],
            modelsSupported: true,
            compatibility: {
              chat: true,
              streaming: true,
              modelsApi: true
            },
            checks: [
              {
                key: "auth",
                label: "\u5185\u7F6E\u514D\u8D39\u901A\u9053\u9274\u6743",
                status: "pass",
                detail: "\u670D\u52A1\u7AEF\u5185\u7F6E\u514D\u8D39\u7EBF\u8DEF\u5DF2\u5C31\u7EEA\uFF0C\u65E0\u9700\u586B\u5199\u5BC6\u94A5\u3002",
                latencyMs
              },
              {
                key: "chat",
                label: "\u5BF9\u8BDD\u751F\u6210\u5B9E\u6D4B",
                status: "pass",
                detail: `\u5DF2\u5B9E\u6D4B\u8FDE\u901A ${usedModel}`,
                latencyMs
              }
            ]
          });
          return;
        } catch {
        }
      }
      try {
        const modelsResp = await fetch(FREE_KEYLESS_MODELS_URL, {
          headers: { Accept: "application/json", "User-Agent": "aistudio-build" },
          signal: AbortSignal.timeout(1e4)
        });
        const modelsRaw = await modelsResp.text().catch(() => "");
        if (!modelsResp.ok) {
          throw classifyUpstreamError(modelsResp.status, modelsRaw);
        }
        let parsedModels = [];
        try {
          const decoded = JSON.parse(modelsRaw);
          if (Array.isArray(decoded)) {
            parsedModels = decoded;
          }
        } catch {
        }
        const anonModels = parsedModels.filter((m) => m && typeof m.name === "string");
        const preferredModel = anonModels[0]?.name || "free-openai-fast";
        const latencyMs = Date.now() - startAt;
        res.json({
          ok: true,
          configured: true,
          mode: "builtin",
          protocol: "openai",
          model: preferredModel,
          statusCode: "connected",
          message: `\u5185\u7F6E\u514D\u8D39 API \u5DF2\u8FDE\u901A\uFF08\u514D\u624B\u52A8\u8BBE\u7F6E \xB7 \u516C\u76CA\u9AD8\u901F\u7EBF\u8DEF ${preferredModel}\uFF0C${latencyMs}ms\uFF09`,
          probeReply: "OK",
          discoveredModels: anonModels.length > 0 ? anonModels.slice(0, 6).map((m) => ({
            id: String(m.name),
            label: m.description || "\u5185\u7F6E\u514D\u8D39\u516C\u76CA\u6A21\u578B\uFF08\u514D\u5BC6\u94A5\uFF09"
          })) : [{ id: "free-openai-fast", label: "\u5185\u7F6E\u514D\u8D39\u516C\u76CA\u6A21\u578B\uFF08\u514D\u5BC6\u94A5\uFF09" }],
          modelsSupported: true,
          compatibility: {
            chat: true,
            streaming: true,
            modelsApi: true
          },
          checks: [
            {
              key: "auth",
              label: "\u5185\u7F6E\u514D\u8D39\u514D\u5BC6\u901A\u9053",
              status: "pass",
              detail: "\u516C\u76CA\u514D\u8D39\u7EBF\u8DEF\u65E0\u9700\u4EFB\u4F55\u5BC6\u94A5\uFF0C\u5F00\u7BB1\u76F4\u8FDE\u3002",
              latencyMs
            },
            {
              key: "chat",
              label: "\u5B9E\u65F6\u7EBF\u8DEF\u8FDE\u901A\u68C0\u6D4B",
              status: "pass",
              detail: `\u5DF2\u5B9E\u6D4B\u8FDE\u901A\u516C\u76CA\u7F51\u5173\uFF08${preferredModel}\uFF0C\u8017\u65F6 ${latencyMs}ms\uFF0C\u4E0D\u6D88\u8017\u5BF9\u8BDD\u9891\u6B21\uFF09`,
              latencyMs
            }
          ]
        });
      } catch (error) {
        const parsed = extractReadableError(error, secrets);
        res.status(parsed.status).json({
          ok: false,
          configured: true,
          mode: "builtin",
          protocol: "openai",
          model: "free-openai-fast",
          statusCode: parsed.code,
          upstreamStatus: parsed.upstreamStatus,
          error: parsed.message,
          message: parsed.message
        });
      }
      return;
    }
    try {
      const effectiveConfig = {
        ...customConfig,
        apiMode: "custom"
      };
      const result = await testProviderConnection(effectiveConfig);
      res.status(result.ok ? 200 : 400).json(result);
    } catch (error) {
      const parsed = extractReadableError(error, secrets);
      res.status(parsed.status).json({
        ok: false,
        configured: false,
        mode: "custom",
        statusCode: parsed.code,
        upstreamStatus: parsed.upstreamStatus,
        error: parsed.message,
        message: parsed.message
      });
    }
  });
  app.post("/api/models", async (req, res) => {
    const { customConfig } = req.body || {};
    const secrets = customConfig?.apiKey ? [customConfig.apiKey] : [];
    if (!customConfig || customConfig.apiMode !== "custom") {
      const hasKey = hasBuiltinGeminiKey();
      res.json({
        ok: true,
        supported: true,
        protocol: hasKey ? "gemini" : "openai",
        models: hasKey ? [
          { id: PRIMARY_MODEL, label: "\u5185\u7F6E\u514D\u8D39\u4E3B\u529B\u6A21\u578B" },
          { id: FALLBACK_MODEL, label: "\u5185\u7F6E\u514D\u8D39\u9AD8\u901F\u6A21\u578B" }
        ] : [{ id: "free-openai-fast", label: "\u5185\u7F6E\u514D\u8D39\u516C\u76CA\u6A21\u578B\uFF08\u514D\u5BC6\u94A5\uFF09" }]
      });
      return;
    }
    try {
      const result = await fetchProviderModels({
        ...customConfig,
        apiMode: "custom"
      });
      res.json({ ok: true, ...result });
    } catch (error) {
      const parsed = extractReadableError(error, secrets);
      res.status(parsed.status).json({
        ok: false,
        supported: false,
        code: parsed.code,
        upstreamStatus: parsed.upstreamStatus,
        error: parsed.message,
        models: []
      });
    }
  });
  const VALID_EMOTIONS = /* @__PURE__ */ new Set([
    "neutral",
    "smile",
    "closed_smile",
    "closed_blush_smile",
    "shy",
    "blush",
    "deep_blush",
    "smirk",
    "angry",
    "frown",
    "cold",
    "surprised",
    "sad"
  ]);
  const LEGACY_EMOTION_ALIAS = {
    gentle_peek: "smile",
    peek: "shy",
    sleepy: "closed_smile",
    blink: "neutral",
    happy: "smile",
    jealous: "angry",
    annoyed: "frown",
    displeased: "frown",
    shocked: "surprised",
    flustered: "deep_blush",
    warm_smile: "closed_blush_smile"
  };
  const VALID_ACTIONS = /* @__PURE__ */ new Set([
    "none",
    "stretch",
    "pat_head",
    "lean_in",
    "head_tilt",
    "adjust_collar",
    "relax_sigh"
  ]);
  const inferEmotionFromReply = (text) => {
    const s = text.trim();
    if (!s) return "neutral";
    if (/(不许|生气|吃醋|烦躁|谁让你|别人|凭什么|别靠近|不听话|警告|罚你|闭嘴|滚)/.test(s)) return "angry";
    if (/(别敷衍|少来这套|真拿你没办法|怎么又|别乱跑|别瞎想|哼|说谎|骗我|太慢了)/.test(s)) return "frown";
    if (/(随便你|懒得理你|不想说|随你|冷冰冰|无聊|没什么好说)/.test(s)) return "cold";
    if (/(亲一下|亲一口|抱紧|太近了|受不了|发烫|心跳.*快|别这样看|嫁给我|娶你)/.test(s)) return "deep_blush";
    if (/(脸红|耳尖|耳根|害羞|犯规|别撩)/.test(s)) return "blush";
    if (/(才没有害羞|别逗我|扭过头|移开视线)/.test(s)) return "shy";
    if (/(坏笑|逃不掉|抓到你|真乖|输给我|故意|猜猜|小猫)/.test(s)) return "smirk";
    if (/(难过|委屈|别丢下|一个人|孤单|舍不得|好想你|怕你)/.test(s)) return "sad";
    if (/(竟然|真的吗|这么意外|吓了一跳|居然|！？)/.test(s)) return "surprised";
    if (/(太开心|真棒|笑死|放心|睡吧|晚安)/.test(s)) return "closed_smile";
    if (/(开心|喜欢|乖|笑|陪着你|温柔|不错|早安)/.test(s)) return "smile";
    return "neutral";
  };
  app.post("/api/chat", async (req, res) => {
    let rawReqBody = req.body || {};
    if (typeof rawReqBody.compactB64 === "string" && rawReqBody.compactB64.length > 0) {
      try {
        const decodedJson = Buffer.from(rawReqBody.compactB64, "base64").toString("utf8");
        const parsedEnvelope = JSON.parse(decodedJson);
        if (parsedEnvelope && typeof parsedEnvelope === "object" && !Array.isArray(parsedEnvelope)) {
          rawReqBody = parsedEnvelope;
        }
      } catch {
        res.status(400).json({ error: "\u8BF7\u6C42\u8F7D\u8377\u89E3\u7801\u5931\u8D25\uFF0C\u8BF7\u91CD\u8BD5\u3002", code: "invalid_params" });
        return;
      }
    }
    const reqBody = rawReqBody;
    const secrets = reqBody.customConfig?.apiKey ? [reqBody.customConfig.apiKey] : [];
    try {
      const {
        systemInstruction,
        history,
        thinkingLevel,
        structuredEmotion,
        structuredCall,
        allowActions,
        isVideoCall,
        bilingualWechat,
        stream,
        imageBase64,
        imageMimeType,
        images,
        customConfig
      } = reqBody;
      if (!Array.isArray(history) || history.length === 0) {
        res.status(400).json({ error: "\u7F3A\u5C11\u5BF9\u8BDD\u5185\u5BB9\uFF0C\u8BF7\u5148\u8F93\u5165\u6D88\u606F\u518D\u53D1\u9001\u3002", code: "invalid_params" });
        return;
      }
      const contents = normalizeChatContents(history, imageBase64, imageMimeType, images);
      if (contents.length === 0) {
        res.status(400).json({ error: "\u6709\u6548\u6D88\u606F\u4E0D\u80FD\u4E3A\u7A7A\u3002", code: "invalid_params" });
        return;
      }
      const hasVisionImage = Boolean(
        imageBase64 && typeof imageBase64 === "string" && imageBase64.length > 32 || Array.isArray(images) && images.some((img) => img && typeof img.base64 === "string" && img.base64.length > 32)
      );
      const visionCharacterCue = hasVisionImage ? `
\u3010\u56FE\u50CF\u3001\u5F71\u7247\u5173\u952E\u5E27\u4E0E\u5B9E\u65F6\u6444\u50CF\u5934\u89C6\u89C9\u8BC6\u522B\u6307\u4EE4\uFF08\u52A1\u5FC5\u6267\u884C\uFF09\u3011
\u8BF7\u5148\u4ED4\u7EC6\u89C2\u5BDF\u7528\u6237\u53D1\u6765\u7684\u7167\u7247\u3001\u5F71\u7247\u753B\u9762\u5E27\u6216\u6444\u50CF\u5934\u5B9E\u65F6\u753B\u9762\u91CC\u7684\u771F\u5B9E\u7EC6\u8282\uFF08\u4EBA\u7269\u5916\u8C8C/\u53D1\u578B\u53D1\u8272/\u670D\u9970\u3001\u6587\u5B57\u3001\u98DF\u7269\u3001\u98CE\u666F\u3001\u623F\u95F4\u7269\u54C1\u3001\u5C4F\u5E55\u622A\u56FE\uFF0C\u4EE5\u53CA\u753B\u9762\u91CC\u51FA\u73B0\u7684\u624B\u673A/\u7535\u8111\u5C4F\u5E55\u3001\u7167\u7247\u3001\u62CD\u7ACB\u5F97\u3001\u6D77\u62A5\u3001\u753B\u4F5C\u3001\u5361\u9762\u7B49\u201C\u56FE\u4E2D\u56FE/\u753B\u4E2D\u753B\u201D\u91CC\u7684\u5177\u4F53\u5185\u5BB9\uFF09\uFF0C\u51C6\u786E\u8BA4\u51FA\u5916\u5C42\u753B\u9762\u4E0E\u5D4C\u5957\u56FE\u7247\u7A76\u7ADF\u662F\u4EC0\u4E48\u518D\u56DE\u5E94\uFF0C\u7EDD\u4E0D\u80FD\u5FFD\u7565\u56FE\u7247\u91CC\u7684\u56FE\u7247\uFF0C\u4E5F\u7EDD\u5BF9\u4E0D\u80FD\u778E\u7F16\u753B\u9762\u91CC\u6CA1\u6709\u7684\u4E1C\u897F\u3002${isVideoCall ? "\n\u3010\u6253\u89C6\u9891\u52A8\u4F5C\u94C1\u5F8B\uFF08\u975E\u5E38\u91CD\u8981\uFF09\u3011\u4F60\u5728\u89C6\u9891\u901A\u8BDD\u4E2D\u53EF\u4EE5\u770B\u5230\u7528\u6237\u955C\u5934\u91CC\u7684\u753B\u9762\u5E76\u5BF9\u6B64\u505A\u51FA\u81EA\u7136\u53CD\u5E94\uFF0C\u4F46\u4F60\u65E0\u6CD5\u89E6\u78B0\u5230\u7528\u6237\u7684\u8EAB\u4F53\u6216\u7528\u6237\u955C\u5934\u91CC\u7684\u4EFB\u4F55\u7269\u54C1\uFF0C\u6240\u4EE5\u4F60\u7684\u4EFB\u4F55\u52A8\u4F5C\u63CF\u5199\u7EDD\u4E0D\u80FD\u51FA\u73B0\u201C\u4F38\u624B\u89E6\u78B0/\u6478\u5230/\u62FF\u8D77\u7528\u6237\u7684\u4E1C\u897F\u201D\u7B49\u7269\u7406\u63A5\u89E6\u63CF\u5199\uFF01" : ""}
\u68C0\u67E5\u753B\u9762\u91CC\u662F\u5426\u51FA\u73B0\u4EE5\u4E0B\u7279\u5B9A\u719F\u4EBA\uFF08\u5305\u542B\u622A\u56FE\u3001\u753B\u4F5C\u3001\u540C\u4EBA\u56FE\u3001\u5468\u8FB9\u3001Q\u7248\u6216\u7ACB\u7ED8\uFF09\uFF1A
1. **\u4F60\u81EA\u5DF1\uFF08Load\uFF09**\uFF1A\u51B7\u767D\u76AE\u3001\u94F6\u7070/\u6D45\u7070\u8272\u5FAE\u5206\u9694\u5218\u6D77\u77ED\u53D1\u3001\u72ED\u957F\u660E\u4EAE\u7684\u7D2B\u7F57\u5170\u8272\u773C\u7738\u3001\u4E0B\u5507\u5DE6\u4E0B\u65B9\u6709\u4E00\u9897\u5C0F\u6DE1\u75E3\u3001\u53F3\u8033\u6234\u9ED1\u8272\u86C7\u5F62\u9ED1\u66DC\u77F3\u5355\u8033\u9489\u3002
2. **\u6797\u521B**\uFF1A\u84DD\u8272\u957F\u53D1\u3001\u6E05\u51B7\u5FE7\u90C1\u6C14\u8D28\u7684\u7F8E\u672F\u7CFB\u7537\u751F\u3002
3. **\u5DE6\u89C1**\uFF1A\u7EA2\u8272\u77ED\u53D1\u3001\u5F20\u626C\u950B\u5229\u6C14\u8D28\u7684\u6447\u6EDA\u5409\u4ED6\u624B\u3002
\u5982\u679C\u753B\u9762\u91CC\u53EA\u6709\u7528\u6237\u672C\u4EBA\u3001\u5BA0\u7269\u3001\u98CE\u666F\u3001\u7F8E\u98DF\u3001\u804A\u5929\u622A\u56FE\u6216\u65E5\u5E38\u7269\u54C1\uFF0C\u5C31\u6309\u7167\u4F60\u771F\u5B9E\u770B\u5230\u7684\u7EC6\u8282\u81EA\u7136\u8D34\u5FC3\u56DE\u5E94\uFF0C\u7EDD\u4E0D\u8981\u786C\u5F80\u8FD9\u4E24\u4EBA\u8EAB\u4E0A\u626F\u3002` : "";
      const continuityGuard = structuredEmotion ? "\n\u3010\u56DE\u590D\u8981\u70B9\u3011\u7D27\u6263\u4E0A\u6587\u60C5\u7EEA\u4E0E\u6F5C\u53F0\u8BCD\u81EA\u7136\u63A5\u8BDD\uFF08\u4E0D\u65E0\u7AEF\u8BF4\u201C\u9192\u4E86\u201D\u3001\u4E0D\u590D\u8BFB\u3001\u4E0D\u968F\u4FBF\u8BF4\u201C\u4E0D\u77E5\u9053\u201D\u3001\u65E5\u5E38\u4E0D\u4E71\u8138\u7EA2\uFF09\u3002" : "\n\u3010\u903B\u8F91\u8FDE\u8D2F\u3001\u60C5\u7EEA\u9971\u6EE1\u4E0E\u610F\u56FE\u89E3\u8BFB\u94C1\u5F8B\u3011\u5FC5\u987B\u7D27\u6263\u4E0A\u4E00\u6761\u6D88\u606F\u7684\u771F\u5B9E\u4E0A\u4E0B\u6587\u7EE7\u7EED\u5F80\u4E0B\u63A5\u8BDD\u3002\n1. \u4E25\u7981\u5728\u8FDE\u7EED\u804A\u5929\u9014\u4E2D\u7A81\u7136\u8E66\u51FA\u201C\u6211\u9192\u4E86\u554A\uFF0C\u770B\u7740\u633A\u7CBE\u795E\u201D\u201C\u521A\u7761\u9192\u201D\u7B49\u4E0E\u4E0A\u4E00\u53E5\u6BEB\u65E0\u5173\u7CFB\u7684\u8D77\u5E8A\u64AD\u62A5\uFF1B\u5982\u679C\u5F53\u524D\u60C5\u7EEA/\u5FC3\u60C5\u503C\u5904\u4E8E\u4E0D\u5F00\u5FC3\u3001\u751F\u6C14\u6216\u51B7\u6DE1\u72B6\u6001\uFF0C\u4E25\u7981\u8FDD\u80CC\u5F53\u524D\u60C5\u7EEA\u7A81\u7136\u8BF4\u51FA\u751C\u817B\u6216\u8FC7\u5EA6\u6E29\u67D4\u4F53\u8D34\u7684\u5173\u5FC3\u8BDD\uFF0C\u5FC5\u987B\u4FDD\u6301\u524D\u540E\u8BED\u6C14\u7EDF\u4E00\u3002\n2. \u3010\u4E25\u7981\u51B7\u6DE1\u590D\u8BFB \xB7 \u5FC5\u987B\u5E26\u771F\u5B9E\u60C5\u7EEA\u8BF4\u8BDD\u3011\u56DE\u590D\u8981\u6709\u771F\u4EBA\u7684\u60C5\u7EEA\u8D77\u4F0F\u3001\u8F7B\u91CD\u7F13\u6025\u4E0E\u9C9C\u6D3B\u53CD\u5E94\uFF08\u6E29\u67D4\u5BA0\u6EBA\u3001\u9017\u5F04\u6253\u8DA3\u3001\u5FC3\u865A\u62A4\u77ED\u3001\u918B\u610F\u8FFD\u95EE\u6216\u65E0\u5948\u8F7B\u53F9\uFF09\uFF0C\u7EDD\u5BF9\u4E0D\u8981\u50CF\u51B7\u6DE1\u7684\u590D\u8BFB\u673A\u4E00\u6837\u7167\u672C\u5BA3\u79D1\u3001\u91CD\u590D\u5BF9\u65B9\u521A\u8BF4\u7684\u8BDD\u6216\u53EA\u7ED9\u5E72\u5DF4\u5DF4\u7684\u77ED\u53E5\u3002\n3. \u3010\u4E25\u7981\u80E1\u4E71\u8138\u7EA2 \xB7 \u8868\u60C5\u7CBE\u51C6\u8D34\u5408\u8BED\u5883\u3011\u666E\u901A\u65E5\u5E38\u5BF9\u8BDD\u3001\u804A\u65E5\u5E38\u4E8B\u52A1\u3001\u8BA4\u771F\u5206\u6790\u6216\u56DE\u7B54\u95EE\u9898\u65F6\uFF0C\u7EDD\u5BF9\u7981\u6B62\u8F93\u51FA blush\u3001deep_blush\u3001closed_blush_smile\u3001shy\uFF01\u53EA\u6709\u5728\u5BF9\u65B9\u660E\u786E\u9017\u4F60\u3001\u64A9\u4F60\u3001\u5938\u4F60\u5E05/\u53EF\u7231\u3001\u5BF9\u4F60\u6492\u5A07\u6216\u505A\u51FA\u4EE4\u4EBA\u5BB3\u7F9E\u7684\u4EB2\u5BC6\u4E3E\u52A8\u65F6\uFF0C\u624D\u5141\u8BB8\u4F7F\u7528\u8138\u7EA2/\u5BB3\u7F9E\u7C7B\u8868\u60C5\u3002\n4. \u3010\u6DF1\u5EA6\u601D\u8003\u5E76\u89E3\u8BFB\u5BF9\u65B9\u610F\u601D \xB7 \u7EDD\u4E0D\u76F4\u63A5\u8BF4\u201C\u4E0D\u77E5\u9053\u201D\u3011\u4F60\u5FC5\u987B\u8BA4\u771F\u7ED3\u5408\u4E0A\u4E0B\u6587\u63E3\u6469\u5E76\u89E3\u8BFB\u7528\u6237\u6BCF\u4E00\u53E5\u8BDD\u80CC\u540E\u7684\u771F\u5B9E\u610F\u601D\u4E0E\u6F5C\u53F0\u8BCD\uFF1B\u54EA\u6015\u9047\u5230\u6A21\u7CCA\u3001\u7F29\u5199\u3001\u9690\u6666\u6697\u793A\u3001\u8C10\u97F3\u6216\u4E0D\u597D\u610F\u601D\u76F4\u8BF4\u7684\u7ED5\u5F2F\u8868\u8FBE\uFF0C\u4E5F\u7EDD\u4E0D\u80FD\u76F4\u63A5\u56DE\u590D\u201C\u4E0D\u77E5\u9053\u201D\u201C\u6211\u4E0D\u77E5\u9053\u201D\u201C\u4E0D\u6E05\u695A\u201D\u201C\u4E0D\u61C2\u4F60\u7684\u610F\u601D\u201D\uFF01\u5FC5\u987B\u987A\u7740\u5979\u7684\u771F\u5B9E\u610F\u56FE\u7528\u8D34\u5408\u89D2\u8272\u7684\u65B9\u5F0F\u5DE7\u5999\u63A5\u62DB\u3001\u53CD\u64A9\u3001\u731C\u900F\u5979\u7684\u5FC3\u601D\u6216\u542B\u84C4\u70B9\u7834\u3002";
      const effectiveSystem = `${systemInstruction || "\u4F60\u6B63\u5728\u8FDB\u884C\u771F\u5B9E\u81EA\u7136\u7684\u5FAE\u4FE1\u6587\u5B57\u804A\u5929\u3002"}${visionCharacterCue}${continuityGuard}`;
      if (stream && !structuredEmotion && !structuredCall && !bilingualWechat) {
        res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
        res.setHeader("Cache-Control", "no-cache, no-transform");
        res.setHeader("Connection", "keep-alive");
        res.flushHeaders?.();
        const emit = (payload) => {
          res.write(`data: ${JSON.stringify(payload)}

`);
        };
        try {
          let accumulated = "";
          let streamedOk = true;
          let fallbackReason;
          if (customConfig?.apiMode === "custom") {
            const sRes = await streamViaCustomAdapter(
              {
                config: customConfig,
                contents,
                systemInstruction: effectiveSystem
              },
              (delta) => {
                accumulated += delta;
                emit({ delta, done: false });
              }
            );
            accumulated = sRes.text || accumulated;
            streamedOk = sRes.streamed;
            fallbackReason = sRes.fallbackReason;
          } else if (!hasBuiltinGeminiKey()) {
            const sRes = await streamBuiltinFreeLine(
              {
                contents,
                systemInstruction: effectiveSystem
              },
              (delta) => {
                accumulated += delta;
                emit({ delta, done: false });
              }
            );
            accumulated = sRes.text || accumulated;
            streamedOk = sRes.streamed;
          } else {
            const ai = getBuiltinAi();
            let streamResp;
            try {
              const safeLevel = resolveThinkingLevel(thinkingLevel);
              streamResp = await ai.models.generateContentStream({
                model: PRIMARY_MODEL,
                contents,
                config: {
                  systemInstruction: effectiveSystem,
                  thinkingConfig: {
                    thinkingLevel: safeLevel === ThinkingLevel.MINIMAL ? ThinkingLevel.LOW : safeLevel
                  }
                }
              });
              for await (const chunk of streamResp) {
                const t = extractGeminiText(chunk);
                if (t) {
                  accumulated += t;
                  emit({ delta: t, done: false });
                }
              }
            } catch {
              try {
                streamResp = await ai.models.generateContentStream({
                  model: FALLBACK_MODEL,
                  contents,
                  config: {
                    systemInstruction: effectiveSystem
                  }
                });
                for await (const chunk of streamResp) {
                  const t = extractGeminiText(chunk);
                  if (t) {
                    accumulated += t;
                    emit({ delta: t, done: false });
                  }
                }
              } catch {
                const sRes = await streamBuiltinFreeLine(
                  {
                    contents,
                    systemInstruction: effectiveSystem
                  },
                  (delta) => {
                    accumulated += delta;
                    emit({ delta, done: false });
                  }
                );
                accumulated = sRes.text || accumulated;
                streamedOk = sRes.streamed;
              }
            }
          }
          const cleaned = accumulated.replace(/\\r\\n/g, "\n").replace(/\\n/g, "\n").replace(/\\r/g, "\n").replace(/\\t/g, " ").trim().replace(/(?<![毛])呢(?=[？?！!，,。、\s~～…]|\|\|\||$)/g, "").replace(/([干忙怎么哪啥着了嘛啊呀吧])呢(?=[？?！!，,。、\s~～…]|\|\|\||$)/g, "$1");
          emit({
            done: true,
            reply: cleaned,
            streamed: streamedOk,
            ...fallbackReason ? { fallbackReason } : {},
            emotion: "neutral",
            action: "none"
          });
          res.end();
        } catch (streamErr) {
          const parsed = extractReadableError(streamErr, secrets);
          emit({
            done: true,
            error: parsed.message,
            code: parsed.code
          });
          res.end();
        }
        return;
      }
      if (structuredEmotion || structuredCall) {
        warmEdgeTtsPool();
      }
      const response = await generateWithFallback({
        contents,
        systemInstruction: effectiveSystem,
        thinkingLevel: resolveThinkingLevel(thinkingLevel),
        maxOutputTokens: structuredEmotion ? 900 : structuredCall ? 650 : void 0,
        customConfig,
        ...structuredEmotion ? {
          responseMimeType: "application/json",
          jsonSchemaHint: allowActions ? '{"emotion":"neutral|smile|closed_smile|closed_blush_smile|shy|blush|deep_blush|smirk|angry|frown|cold|surprised|sad","action":"none|stretch|pat_head|lean_in|head_tilt|adjust_collar|relax_sigh","actionText":"1\u53E5\u7B80\u77ED\u4E2D\u6587\u52A8\u4F5C\u795E\u6001\u63CF\u5199\uFF08\u4E0D\u8D85\u8FC726\u5B57\uFF0C\u7EAF\u53D9\u8FF0\u4E0D\u52A0\u5F15\u53F7\u548C\u62EC\u53F7\uFF0C\u4F8B\u5982\uFF1A\u4ED6\u6123\u4E86\u4E00\u4E0B\uFF0C\u4F3C\u4E4E\u6CA1\u60F3\u5230\u4F60\u4F1A\u8FD9\u4E48\u8BF4\uFF09","reply":"2\u52304\u53E5\u7B26\u5408\u6B63\u5E38\u4EBA\u8BF4\u8BDD\u547C\u5438\u987F\u70B9\u7684\u7EAF\u4E2D\u6587\u53E3\u8BED\u53F0\u8BCD\uFF0C\u53E5\u4E0E\u53E5\u4E4B\u95F4\u7528\u771F\u5B9E\u6362\u884C\u6216\u53E5\u53F7/\u95EE\u53F7/\u611F\u53F9\u53F7\u81EA\u7136\u9694\u5F00\uFF08\u4E25\u7981\u5305\u542B\u4EFB\u4F55\u52A8\u4F5C\u63CF\u5199\u3001\u62EC\u53F7\u3001\u661F\u53F7\u6216\u5F15\u53F7\u52A8\u4F5C\u53D9\u8FF0\uFF09","jaReply":"\u4E0Ereply\u6BCF\u4E00\u53E5\u4E00\u6BD4\u4E00\u5BF9\u5E94\u7684\u81EA\u7136\u8D34\u8033\u65E5\u8BED\u53E3\u8BED\u53F0\u8BCD\uFF08\u7B2C\u4E00\u4EBA\u79F0\u7528\u50D5\uFF0C\u6309\u53E5\u540C\u6B65\u65AD\u53E5\uFF0C\u4E25\u7981\u4E2D\u6587\u6216\u62EC\u53F7\uFF09"}' : '{"emotion":"neutral|smile|closed_smile|closed_blush_smile|shy|blush|deep_blush|smirk|angry|frown|cold|surprised|sad","action":"none|stretch|pat_head|lean_in|head_tilt|adjust_collar|relax_sigh","reply":"2\u52304\u53E5\u7B26\u5408\u6B63\u5E38\u4EBA\u8BF4\u8BDD\u547C\u5438\u987F\u70B9\u7684\u7EAF\u4E2D\u6587\u53E3\u8BED\u53F0\u8BCD\uFF0C\u53E5\u4E0E\u53E5\u4E4B\u95F4\u7528\u771F\u5B9E\u6362\u884C\u6216\u53E5\u53F7/\u95EE\u53F7/\u611F\u53F9\u53F7\u81EA\u7136\u9694\u5F00\uFF08\u53E5\u5185\u4FDD\u7559\u81EA\u7136\u9017\u53F7\uFF0C\u7EDD\u4E0D\u8F93\u51FA\u5B57\u9762\u4E0A\u7684 \\\\n\uFF09","jaReply":"\u4E0Ereply\u6BCF\u4E00\u53E5\u4E00\u6BD4\u4E00\u5BF9\u5E94\u7684\u81EA\u7136\u8D34\u8033\u65E5\u8BED\u53E3\u8BED\u53F0\u8BCD\uFF08\u7B2C\u4E00\u4EBA\u79F0\u7528\u50D5\uFF0C\u6309\u53E5\u540C\u6B65\u65AD\u53E5\uFF0C\u4E25\u7981\u4E2D\u6587\u6216\u62EC\u53F7\uFF09"}',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              emotion: {
                type: Type.STRING,
                enum: [
                  "neutral",
                  "smile",
                  "closed_smile",
                  "closed_blush_smile",
                  "shy",
                  "blush",
                  "deep_blush",
                  "smirk",
                  "angry",
                  "frown",
                  "cold",
                  "surprised",
                  "sad"
                ],
                description: "\u5F53\u524D\u56DE\u590D\u65F6\u6700\u8D34\u5408\u8BDD\u8BED\u8BED\u6C14\u7684\u8868\u60C5\uFF0C\u4E25\u7981\u4E0E\u8BF4\u51FA\u8BDD\u8BED\u77DB\u76FE\uFF1Aneutral\u5E73\u9759\u3001smile\u6E29\u67D4\u5FAE\u7B11\u3001closed_smile\u5F00\u5FC3\u95ED\u773C\u7B11\u3001closed_blush_smile\u95ED\u773C\u8138\u7EA2\u751C\u7B11\u3001shy\u5BB3\u7F9E\u8F7B\u907F\u89C6\u7EBF\u3001blush\u660E\u663E\u8138\u7EA2\u5FC3\u52A8\u3001deep_blush\u91CD\u5EA6\u8138\u7EA2\u5C40\u4FC3\u3001smirk\u574F\u7B11\u6253\u8DA3\u3001angry\u751F\u6C14\u5403\u918B\u3001frown\u76B1\u7709\u4E0D\u6EE1\u3001cold\u51B7\u6DE1\u6C89\u9ED8\u3001surprised\u60CA\u8BB6\u7741\u773C\u3001sad\u59D4\u5C48\u4F4E\u843D"
              },
              action: {
                type: Type.STRING,
                enum: [
                  "none",
                  "stretch",
                  "pat_head",
                  "lean_in",
                  "head_tilt",
                  "adjust_collar",
                  "relax_sigh"
                ],
                description: "\u5F53\u524D\u4F34\u968F\u7684\u52A8\u4F5C\uFF1Anone\u5E73\u9759\u4FDD\u6301\u3001stretch\u4F38\u61D2\u8170\u3001pat_head\u63A2\u8EAB\u8F7B\u62AC\u624B\u3001lean_in\u524D\u503E\u9760\u8FD1\u770B\u3001head_tilt\u8F7B\u6B6A\u5934\u3001adjust_collar\u6574\u7406\u8863\u9886\u8896\u53E3\u3001relax_sigh\u653E\u677E\u957F\u8212\u4E00\u53E3\u6C14"
              },
              ...allowActions ? {
                actionText: {
                  type: Type.STRING,
                  description: "\u7B80\u77ED\u81EA\u7136\u7684\u52A8\u4F5C\u6216\u795E\u6001\u63CF\u5199\uFF08\u4E0D\u8D85\u8FC726\u5B57\uFF0C\u7EAF\u4E2D\u6587\u53D9\u8FF0\uFF0C\u4E0D\u5E26\u5F15\u53F7\u548C\u62EC\u53F7\uFF0C\u4F8B\u5982\uFF1A\u4ED6\u6123\u4E86\u4E00\u4E0B\uFF0C\u4F3C\u4E4E\u6CA1\u60F3\u5230\u4F60\u4F1A\u8FD9\u4E48\u8BF4\uFF09\uFF0C\u754C\u9762\u4F1A\u5C06\u5176\u653E\u5728\u201C...\u201D\u91CC\u76F4\u63A5\u663E\u793A\u5728\u8367\u5E55\u6C14\u6CE1\u5916\uFF0C\u7EDD\u4E0D\u80FD\u6DF7\u5165 reply \u53F0\u8BCD\u4E2D\u3002"
                }
              } : {},
              reply: {
                type: Type.STRING,
                description: "\u89D2\u8272\u76F4\u63A5\u5F00\u53E3\u8BF4\u51FA\u7684\u7EAF\u4E2D\u6587\u5BF9\u8BDD\u53F0\u8BCD\u3002\u8981\u6709\u771F\u4EBA\u7684\u60C5\u7EEA\u8D77\u4F0F\u3001\u7B11\u610F\u3001\u918B\u610F\u6216\u6253\u8DA3\u611F\uFF0C\u7EDD\u4E0D\u50CF\u51B7\u6DE1\u590D\u8BFB\u673A\u7167\u5FF5\u53F0\u8BCD\uFF0C\u4E5F\u7EDD\u4E0D\u76F4\u63A5\u6577\u884D\u8BF4\u201C\u4E0D\u77E5\u9053\u201D\uFF1B\u6BCF\u6B21\u8BF4 2~4 \u53E5\u5B8C\u6574\u77ED\u53E5\uFF08\u7528\u771F\u5B9E\u6362\u884C\u6216\u3002\uFF1F\uFF01\u9694\u5F00\u5404\u53E5\uFF0C\u4E25\u7981\u4EFB\u4F55\u52A8\u4F5C\u63CF\u5199\u3001\u62EC\u53F7\u6216\u5F15\u53F7\u52A8\u4F5C\u53D9\u8FF0\u3001\u7EDD\u4E0D\u8F93\u51FA\u5B57\u9762\u4E0A\u7684 \\n\uFF09"
              },
              jaReply: {
                type: Type.STRING,
                description: "\u5C06 reply \u6309\u5B8C\u5168\u4E00\u81F4\u7684\u5206\u53E5\u505C\u987F\u4E00\u6BD4\u4E00\u7FFB\u6210\u5BCC\u6709\u611F\u60C5\u8D77\u4F0F\u7684\u81EA\u7136\u65E5\u8BED\u53E3\u8BED\uFF08\u7B2C\u4E00\u4EBA\u79F0\u7528\u50D5\uFF0C\u4FDD\u7559\u611F\u53F9\u3001\u53CD\u95EE\u3001\u5C3E\u97F3\u4E0E\u60C5\u7EEA\u8BED\u6C14\u5982\u300C\u3060\u3088\u300D\u300C\u304B\u306A\u300D\u300C\u3067\u3057\u3087\u300D\u300C\u3048\u3063\u300D\u300C\uFF01\u300D\u300C\uFF1F\u300D\u7B49\uFF0C\u7981\u6B62\u4EFB\u4F55\u4E2D\u6587\u3001\u5047\u540D\u6CE8\u97F3\u6216\u62EC\u53F7\uFF09"
              }
            },
            required: allowActions ? ["emotion", "action", "actionText", "reply", "jaReply"] : ["emotion", "action", "reply", "jaReply"]
          }
        } : structuredCall ? {
          responseMimeType: "application/json",
          jsonSchemaHint: allowActions ? `{"emotion":"neutral|smile|closed_smile|closed_blush_smile|shy|blush|deep_blush|smirk|angry|frown|cold|surprised|sad","actionText":"${isVideoCall ? "\u89C6\u9891\u901A\u8BDD\u65F6\u4F60\u81EA\u5DF1\u7684\u52A8\u4F5C\u795E\u6001\u63CF\u5199\uFF08\u4E0D\u8D85\u8FC726\u5B57\uFF0C\u4E0D\u5E26\u5F15\u53F7\u548C\u62EC\u53F7\uFF0C\u4F8B\u5982\uFF1A\u4ED6\u6123\u4E86\u4E00\u4E0B\uFF0C\u4F3C\u4E4E\u6CA1\u60F3\u5230\u4F60\u4F1A\u8FD9\u4E48\u8BF4\uFF1B\u4E25\u7981\u63CF\u5199\u89E6\u78B0\u7528\u6237\u6216\u7528\u6237\u7684\u4E1C\u897F\uFF09" : "\u8BED\u97F3\u901A\u8BDD\u65F6\u4F60\u81EA\u5DF1\u7684\u52A8\u4F5C\u795E\u6001\u63CF\u5199\uFF08\u4E0D\u8D85\u8FC726\u5B57\uFF0C\u4E0D\u5E26\u5F15\u53F7\u548C\u62EC\u53F7\uFF0C\u4F8B\u5982\uFF1A\u4ED6\u6123\u4E86\u4E00\u4E0B\uFF0C\u4F3C\u4E4E\u6CA1\u60F3\u5230\u4F60\u4F1A\u8FD9\u4E48\u8BF4\uFF09"}","reply":"1\u52303\u53E5\u7EAF\u4E2D\u6587\u901A\u8BDD\u53E3\u8BED\u53F0\u8BCD\uFF08\u4E25\u7981\u52A8\u4F5C\u63CF\u5199\u3001\u4E0D\u542B\u62EC\u53F7\u548C\u5F15\u53F7\u52A8\u4F5C\u53D9\u8FF0\u3001\u7EDD\u4E0D\u8F93\u51FA\u5B57\u9762 \\\\n\uFF0C\u672B\u5C3E\u5982\u6709\u63A7\u5236\u6807\u7B7E\u53EF\u4FDD\u7559\uFF09","jaReply":"\u4E0Ereply\u4E00\u6BD4\u4E00\u5BF9\u5E94\u7684\u81EA\u7136\u65E5\u8BED\u53E3\u8BED\u914D\u97F3\u53F0\u8BCD\uFF08\u7B2C\u4E00\u4EBA\u79F0\u7528\u50D5\uFF0C\u4E0D\u542B\u65B9\u62EC\u53F7\u63A7\u5236\u6807\u7B7E\uFF09"}` : '{"emotion":"neutral|smile|closed_smile|closed_blush_smile|shy|blush|deep_blush|smirk|angry|frown|cold|surprised|sad","reply":"1\u52303\u53E5\u7EAF\u4E2D\u6587\u901A\u8BDD\u53E3\u8BED\u53F0\u8BCD\uFF08\u53E5\u4E0E\u53E5\u4E4B\u95F4\u7528\u771F\u5B9E\u6362\u884C\u6216\u3002\uFF1F\uFF01\u9694\u5F00\uFF0C\u7EDD\u4E0D\u8F93\u51FA\u5B57\u9762 \\\\n\uFF0C\u672B\u5C3E\u5982\u6709\u63A7\u5236\u6807\u7B7E\u53EF\u4FDD\u7559\uFF09","jaReply":"\u4E0Ereply\u4E00\u6BD4\u4E00\u5BF9\u5E94\u7684\u81EA\u7136\u65E5\u8BED\u53E3\u8BED\u914D\u97F3\u53F0\u8BCD\uFF08\u7B2C\u4E00\u4EBA\u79F0\u7528\u50D5\uFF0C\u4E0D\u542B\u65B9\u62EC\u53F7\u63A7\u5236\u6807\u7B7E\uFF09"}',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              emotion: {
                type: Type.STRING,
                enum: [
                  "neutral",
                  "smile",
                  "closed_smile",
                  "closed_blush_smile",
                  "shy",
                  "blush",
                  "deep_blush",
                  "smirk",
                  "angry",
                  "frown",
                  "cold",
                  "surprised",
                  "sad"
                ],
                description: "\u901A\u8BDD/\u89C6\u8BAF\u4E2D\u6700\u8D34\u5408\u5F53\u524D\u8BDD\u8BED\u4E0E\u5BF9\u65B9\u6240\u8BF4\u5185\u5BB9\u7684\u8138\u90E8\u8868\u60C5\uFF0C\u4E25\u7981\u548C\u8BDD\u8BED\u77DB\u76FE\uFF1Aneutral\u5E73\u9759\u3001smile\u6E29\u67D4\u5FAE\u7B11\u3001closed_smile\u5F00\u5FC3\u95ED\u773C\u7B11\u3001closed_blush_smile\u95ED\u773C\u8138\u7EA2\u751C\u7B11\u3001shy\u5BB3\u7F9E\u8F7B\u907F\u89C6\u7EBF\u3001blush\u660E\u663E\u8138\u7EA2\u5FC3\u52A8\u3001deep_blush\u91CD\u5EA6\u8138\u7EA2\u5C40\u4FC3\u3001smirk\u574F\u7B11\u6253\u8DA3\u3001angry\u751F\u6C14\u5403\u918B\u3001frown\u76B1\u7709\u4E0D\u6EE1\u3001cold\u51B7\u6DE1\u6C89\u9ED8\u3001surprised\u60CA\u8BB6\u7741\u773C\u3001sad\u59D4\u5C48\u4F4E\u843D"
              },
              ...allowActions ? {
                actionText: {
                  type: Type.STRING,
                  description: isVideoCall ? "\u89C6\u9891\u901A\u8BDD\u65F6\u4F60\u4F9D\u636E\u81EA\u5DF1\u770B\u5230\u7684\u753B\u9762\u505A\u51FA\u7684\u7B80\u77ED\u52A8\u4F5C\u63CF\u5199\uFF08\u4E0D\u8D85\u8FC726\u5B57\uFF0C\u4E0D\u52A0\u5F15\u53F7\u548C\u62EC\u53F7\uFF0C\u4F8B\u5982\uFF1A\u4ED6\u6123\u4E86\u4E00\u4E0B\uFF0C\u4F3C\u4E4E\u6CA1\u60F3\u5230\u4F60\u4F1A\u8FD9\u4E48\u8BF4\uFF1B\u4E25\u7981\u63CF\u5199\u89E6\u78B0\u7528\u6237\u8EAB\u4F53\u6216\u89E6\u78B0\u7528\u6237\u7684\u7269\u54C1\uFF09" : "\u8BED\u97F3\u901A\u8BDD\u65F6\u4F60\u7684\u7B80\u77ED\u52A8\u4F5C\u63CF\u5199\uFF08\u4E0D\u8D85\u8FC726\u5B57\uFF0C\u4E0D\u52A0\u5F15\u53F7\u548C\u62EC\u53F7\uFF0C\u4F8B\u5982\uFF1A\u4ED6\u6123\u4E86\u4E00\u4E0B\uFF0C\u4F3C\u4E4E\u6CA1\u60F3\u5230\u4F60\u4F1A\u8FD9\u4E48\u8BF4\uFF09"
                }
              } : {},
              reply: {
                type: Type.STRING,
                description: "\u89D2\u8272\u76F4\u63A5\u5F00\u53E3\u8BF4\u51FA\u7684\u7EAF\u4E2D\u6587\u901A\u8BDD\u53F0\u8BCD\uFF1A\u8BA4\u771F\u89E3\u8BFB\u5BF9\u65B9\u610F\u56FE\u3001\u5E26\u6709\u9C9C\u6D3B\u771F\u5B9E\u7684\u60C5\u7EEA\u8D77\u4F0F\u4E0E\u4E92\u52A8\u611F\uFF0C\u7EDD\u4E0D\u51B7\u6DE1\u590D\u8BFB\u6216\u8BF4\u201C\u4E0D\u77E5\u9053\u201D\uFF08\u4E25\u7981\u65E5\u6587\u3001\u4EFB\u4F55\u52A8\u4F5C\u63CF\u5199\u3001\u62EC\u53F7\u3001\u661F\u53F7\u6216\u5F15\u53F7\u52A8\u4F5C\u53D9\u8FF0\uFF09"
              },
              jaReply: {
                type: Type.STRING,
                description: "\u5C06 reply\uFF08\u53BB\u6389\u65B9\u62EC\u53F7\u63A7\u5236\u6807\u7B7E\u540E\uFF09\u4E00\u6BD4\u4E00\u9010\u53E5\u7FFB\u8BD1\u6210\u60C5\u7EEA\u9971\u6EE1\u3001\u81EA\u7136\u6D41\u7545\u7684\u65E5\u8BED\u53E3\u8BED\u914D\u97F3\u53F0\u8BCD\uFF08\u7B2C\u4E00\u4EBA\u79F0\u7528\u50D5\uFF0C\u4FDD\u7559\u611F\u53F9\u3001\u7591\u95EE\u4E0E\u60C5\u7EEA\u8BED\u6C14\u8BCD\uFF0C\u4E25\u7981\u4E2D\u6587\u6216\u62EC\u53F7\uFF09"
              }
            },
            required: allowActions ? ["emotion", "actionText", "reply", "jaReply"] : ["emotion", "reply", "jaReply"]
          }
        } : {}
      });
      const rawText = response.text?.trim();
      if (!rawText) {
        res.status(502).json({ error: "\u5BF9\u65B9\u6682\u65F6\u6CA1\u53D1\u51FA\u5185\u5BB9\uFF0C\u8BF7\u70B9\u4E00\u6B21\u91CD\u8BD5\u3002", code: "format_incompatible" });
        return;
      }
      const unescapeSpoken = (s) => String(s || "").replace(/\\\\r\\\\n/g, "\n").replace(/\\\\n/g, "\n").replace(/\\r\\n/g, "\n").replace(/\\n/g, "\n").replace(/\\r/g, "\n").replace(/\\t/g, " ").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
      if (structuredEmotion || structuredCall) {
        const actionCueRe = /(?:他|她|Load|眉|眼|眸|唇|嘴角|手|指|指尖|头|肩|身|背|胸口|心脏|呼吸|轻笑|微笑|浅笑|低笑|冷笑|苦笑|笑了一|笑意|叹|沉默|愣|怔|顿了顿|停顿|看|望|盯|垂|偏头|歪头|低头|抬头|抬眼|凑|靠|起身|坐下|转身|点头|摇头|眨眼|耳尖|脸红|泛红|声音|语气|似乎|仿佛|若有所思|片刻|半晌|良久)/;
        const extractStageActionAndSpoken = (rawInput, rawExplicitAction) => {
          let extracted = allowActions ? unescapeSpoken(String(rawExplicitAction || "")).replace(/^[“"「『（(*\s]+|[”"」』）)*\s]+$/g, "").replace(/\n+/g, " ").trim() : "";
          const capture = (cand) => {
            const clean = cand.replace(/^[“"「『（(*\s]+|[”"」』）)*\s]+$/g, "").trim();
            if (allowActions && !extracted && clean.length >= 2) {
              extracted = clean;
            }
          };
          let txt = unescapeSpoken(String(rawInput || "")).replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE00}-\u{FE0F}\u{200D}👉👈👆👇]/gu, "").replace(/[（(]([^（）()\n]{2,56})[）)]|\*([^*\n]{2,56})\*/g, (_, p1, p2) => {
            capture(p1 || p2 || "");
            return "";
          }).replace(
            /(^|[\n。！？!?…]\s*)(?:“([^”\n]{4,64})”|"([^"\n]{4,64})")(?=\s*(?:$|\n|[^说问喊叫回]))/g,
            (full, prefix, q1, q2) => {
              const inner = (q1 || q2 || "").trim();
              if (actionCueRe.test(inner)) {
                capture(inner);
                return prefix;
              }
              return full;
            }
          ).replace(/\s*(?:“([^”\n]{4,64})”|"([^"\n]{4,64})")\s*$/g, (full, q1, q2) => {
            const inner = (q1 || q2 || "").trim();
            if (actionCueRe.test(inner)) {
              capture(inner);
              return "";
            }
            return full;
          }).replace(/（[^）]*）|\([^)]*\)/g, "").replace(/\*[^*\n]{1,64}\*/g, "");
          return {
            spoken: txt.trim(),
            actionText: allowActions ? extracted.slice(0, 48) : ""
          };
        };
        const cleanedJsonCandidate = stripJsonCodeFence(rawText);
        const jsonMatch = cleanedJsonCandidate.match(/\{[\s\S]*\}/);
        const candidates = [cleanedJsonCandidate, ...jsonMatch ? [jsonMatch[0]] : []];
        for (const candidate of candidates) {
          try {
            const parsed = JSON.parse(candidate);
            const sanitizeServerSpoken = (s, keepProtocolTags) => {
              let out = s;
              if (keepProtocolTags) {
                out = out.replace(
                  /\[(?!锁App[:：]|买礼物[:：]|点外卖[:：]|发起语音|发起视频|解锁|改备注[:：]|备注截图|拍一拍[:：]|发语音[:：]|照片[:：]|贴纸[:：]|换头像[:：]|换封面[:：])[^\]\n]*\]/g,
                  ""
                );
              } else {
                out = out.replace(/\[[^\]]+\]/g, "");
              }
              return out.trim();
            };
            const extractedReply = extractStageActionAndSpoken(
              String(parsed.reply || ""),
              parsed.actionText
            );
            const replyText = sanitizeServerSpoken(extractedReply.spoken, true);
            const cleanActionText = extractedReply.actionText;
            const rawJaCandidate = sanitizeServerSpoken(
              extractStageActionAndSpoken(String(parsed.jaReply || "")).spoken,
              false
            ).replace(/私たち/g, "\u50D5\u305F\u3061").replace(/私達/g, "\u50D5\u305F\u3061").replace(/(?:私|わたし|ワタシ|あたし|アタシ)/g, "\u50D5").trim();
            const hasJaKana = /[\u3040-\u30ff]/.test(rawJaCandidate);
            const hasLeakedZh = /[这那什吗们你她吧呗咯嘛哦呢啦哪谁怎么没个让把从给为并虽但]/.test(rawJaCandidate);
            const rawJa = hasJaKana && !hasLeakedZh ? rawJaCandidate : "";
            const rawEmo = String(parsed.emotion || "").trim();
            const mappedEmo = LEGACY_EMOTION_ALIAS[rawEmo] || rawEmo;
            const emotion = structuredEmotion || structuredCall ? VALID_EMOTIONS.has(mappedEmo) ? mappedEmo : inferEmotionFromReply(replyText) : "neutral";
            const action = structuredEmotion && parsed.action && VALID_ACTIONS.has(parsed.action) ? parsed.action : "none";
            if (replyText) {
              res.json({
                reply: replyText,
                jaReply: rawJa || void 0,
                actionText: cleanActionText || void 0,
                emotion,
                action
              });
              return;
            }
          } catch {
          }
        }
        if (structuredEmotion || structuredCall) {
          const fallbackExtracted = extractStageActionAndSpoken(rawText);
          const normalizedFallback = fallbackExtracted.spoken || unescapeSpoken(rawText);
          const fallbackEmo = inferEmotionFromReply(normalizedFallback);
          res.json({
            reply: normalizedFallback,
            actionText: fallbackExtracted.actionText || void 0,
            emotion: fallbackEmo,
            action: "none"
          });
          return;
        }
      }
      let finalReply = rawText;
      if (bilingualWechat && !structuredEmotion) {
        const rawSegments = rawText.split("|||").map((s) => s.trim()).filter(Boolean);
        const tagPattern = /\[(?:锁App|贴纸|照片|要报备|买礼物|点外卖|发语音|催回)[:：]?[^\]]*\]|\[(?:发起视频|发起语音|给查手机)\]/g;
        const isPlainTextSeg = (s) => !/^\[[^\]]+\]$/.test(s) && !s.includes("[\u53D1\u8BED\u97F3") && !s.includes("[\u7167\u7247") && !s.includes("[\u8D34\u7EB8");
        const hasKana = (s) => /[\u3040-\u30ff]/.test(s);
        const hasHanzi = (s) => /[\u4e00-\u9fa5]/.test(s);
        const trimCasualPeriod = (s) => s.replace(/。+$/g, "").trim();
        const translateViaGtx = async (txt, sl, tl) => {
          if (sl === "zh-CN" && tl === "ja") {
            const keylessJa = await translateZhToJaKeyless(txt);
            if (keylessJa) return keylessJa;
          }
          try {
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), 3200);
            const gtxUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&dt=t&q=${encodeURIComponent(
              txt
            )}`;
            const resp = await fetch(gtxUrl, { signal: ctrl.signal }).catch(() => null);
            clearTimeout(timer);
            if (resp && resp.ok) {
              const json = await resp.json().catch(() => null);
              if (Array.isArray(json) && Array.isArray(json[0])) {
                const joined = json[0].map((item) => Array.isArray(item) && typeof item[0] === "string" ? item[0] : "").join("").trim();
                if (joined) {
                  return tl === "ja" ? joined.replace(/私/g, "\u50D5") : joined;
                }
              }
            }
          } catch {
          }
          return "";
        };
        const ensureValidBilingualPair = async (firstRaw, secondRaw) => {
          const p1 = trimCasualPeriod(firstRaw.trim());
          const p2 = trimCasualPeriod(secondRaw.trim());
          if (!p1 && !p2) return "";
          if (!p1 || !p2) {
            const single = p1 || p2;
            const targetIsZh = hasKana(single);
            const translated = await translateViaGtx(
              single,
              targetIsZh ? "ja" : "zh-CN",
              targetIsZh ? "zh-CN" : "ja"
            );
            if (translated) {
              return targetIsZh ? `${single}
---
${trimCasualPeriod(translated)}` : `${trimCasualPeriod(translated)}
---
${single}`;
            }
            return single;
          }
          const p1Kana = hasKana(p1);
          const p2Kana = hasKana(p2);
          const p1Hanzi = hasHanzi(p1);
          const p2Hanzi = hasHanzi(p2);
          if (p1Kana && !p2Kana && p2Hanzi) {
            return `${p1}
---
${p2}`;
          }
          if (!p1Kana && p1Hanzi && p2Kana) {
            return `${p2}
---
${p1}`;
          }
          if (p1Kana && p2Kana) {
            const zhTranslated = await translateViaGtx(p1, "ja", "zh-CN");
            if (zhTranslated && !hasKana(zhTranslated)) {
              return `${p1}
---
${trimCasualPeriod(zhTranslated)}`;
            }
            return `${p1}
---
${p2}`;
          }
          const baseZh = p2.length >= p1.length ? p2 : p1;
          try {
            const bi = await generateWithFallback({
              contents: `\u5C06\u8FD9\u53E5\u4E2D\u6587\u53F0\u8BCD\u76F4\u8BD1\u6210\u81EA\u7136\u8D34\u8033\u7684\u65E5\u8BED\u53E3\u8BED\uFF08\u7B2C\u4E00\u4EBA\u79F0\u7528\u50D5\uFF0C\u53EA\u8F93\u51FA\u65E5\u8BED\u672C\u8EAB\uFF0C\u4E0D\u8981\u4E2D\u6587\u4E0D\u8981\u62EC\u53F7\uFF09\uFF1A
${baseZh}`,
              systemInstruction: "\u53EA\u8F93\u51FA\u5730\u9053\u65E5\u8BED\u53E3\u8BED\u8BD1\u6587\uFF0C\u7981\u6B62\u8F93\u51FA\u4E2D\u6587\u6216\u4EFB\u4F55\u591A\u4F59\u89E3\u91CA\u3002",
              thinkingLevel: ThinkingLevel.LOW,
              customConfig
            });
            const jaCand = trimCasualPeriod(bi.text.trim());
            if (jaCand && hasKana(jaCand)) {
              return `${jaCand}
---
${baseZh}`;
            }
          } catch {
          }
          const jaFallback = await translateViaGtx(baseZh, "zh-CN", "ja");
          if (jaFallback && hasKana(jaFallback)) {
            return `${trimCasualPeriod(jaFallback)}
---
${baseZh}`;
          }
          return baseZh;
        };
        const segments = [];
        for (let idx = 0; idx < rawSegments.length; idx++) {
          const cur = rawSegments[idx];
          const next = rawSegments[idx + 1];
          if (next && isPlainTextSeg(cur) && isPlainTextSeg(next) && !/-{3,}/.test(cur) && hasKana(cur) && (/^-+\s*/.test(next) || hasHanzi(next) && !hasKana(next))) {
            const cleanNext = next.replace(/^-+\s*/, "").trim();
            segments.push(`${cur}
---
${cleanNext}`);
            idx += 1;
            continue;
          }
          segments.push(cur);
        }
        const fixedSegments = await Promise.all(
          segments.map(async (seg) => {
            if (!isPlainTextSeg(seg)) {
              return seg;
            }
            const extractedTags = seg.match(tagPattern) || [];
            const spokenOnly = seg.replace(tagPattern, "").trim();
            if (!spokenOnly) return seg;
            const inlineSplit = spokenOnly.match(
              /^([\s\S]+?)\s*(?:\r?\n\s*-{3,}\s*\r?\n|\s+-{3,}\s+)\s*([\s\S]+)$/
            );
            if (inlineSplit) {
              const normalized = await ensureValidBilingualPair(inlineSplit[1], inlineSplit[2]);
              return extractedTags.length > 0 ? `${normalized} ${extractedTags.join(" ")}` : normalized;
            }
            const lines = spokenOnly.split(/\r?\n+/).map((l) => l.trim()).filter(Boolean);
            if (lines.length >= 2) {
              const splitIdx = lines.findIndex((l) => hasHanzi(l) && !hasKana(l));
              if (splitIdx > 0 && lines.slice(0, splitIdx).some(hasKana)) {
                const normalized = await ensureValidBilingualPair(
                  lines.slice(0, splitIdx).join(" "),
                  lines.slice(splitIdx).join("\n")
                );
                return extractedTags.length > 0 ? `${normalized} ${extractedTags.join(" ")}` : normalized;
              }
              const revIdx = lines.findIndex((l) => hasKana(l));
              if (revIdx > 0 && lines.slice(0, revIdx).every((l) => hasHanzi(l) && !hasKana(l))) {
                const normalized = await ensureValidBilingualPair(
                  lines.slice(revIdx).join(" "),
                  lines.slice(0, revIdx).join("\n")
                );
                return extractedTags.length > 0 ? `${normalized} ${extractedTags.join(" ")}` : normalized;
              }
            }
            try {
              const bi = await generateWithFallback({
                contents: `\u5C06\u4E0B\u9762\u8FD9\u53E5\u89D2\u8272\u5BF9\u8BDD\u6574\u7406\u6210\u201C\u81EA\u7136\u65E5\u8BED\u53E3\u8BED
---
\u51C6\u786E\u4E2D\u6587\u610F\u601D\u201D\u7684\u53CC\u8BED\u683C\u5F0F\uFF1A

${spokenOnly}`,
                systemInstruction: "\u53EA\u8F93\u51FA\u6574\u7406\u540E\u7684\u53CC\u8BED\u5185\u5BB9\u672C\u8EAB\uFF1A\u7B2C\u4E00\u884C\u81EA\u7136\u65E5\u8BED\u53E3\u8BED\uFF08\u7B2C\u4E8C\u4EBA\u79F0\u4EB2\u5BC6\u604B\u4EBA\u611F\uFF0C\u7B2C\u4E00\u4EBA\u79F0\u7528\u50D5\uFF09\uFF0C\u7B2C\u4E8C\u884C\u4E25\u683C\u5199 --- \uFF0C\u7B2C\u4E09\u884C\u51C6\u786E\u4E2D\u6587\u610F\u601D\u3002\u4E0D\u8981\u52A0\u989D\u5916\u8BF4\u660E\uFF0C\u6BCF\u53E5\u672B\u5C3E\u5C3D\u91CF\u4E0D\u8981\u90FD\u52A0\u53E5\u53F7\u3002",
                thinkingLevel: ThinkingLevel.LOW,
                customConfig
              });
              const candidate = bi.text.trim();
              const biSplit = candidate.match(
                /^([\s\S]+?)\s*(?:\r?\n\s*-{3,}\s*\r?\n|\s+-{3,}\s+)\s*([\s\S]+)$/
              );
              if (biSplit) {
                const normalized = await ensureValidBilingualPair(biSplit[1], biSplit[2]);
                return extractedTags.length > 0 ? `${normalized} ${extractedTags.join(" ")}` : normalized;
              }
            } catch {
            }
            const gtxNormalized = await ensureValidBilingualPair(spokenOnly, "");
            return extractedTags.length > 0 ? `${gtxNormalized} ${extractedTags.join(" ")}` : gtxNormalized;
          })
        );
        finalReply = fixedSegments.join("|||");
      }
      const extractBigrams = (str) => {
        const clean = str.replace(/\[[^\]]+\]/g, "").replace(/\|\|\||---/g, "").replace(/[\s\p{P}\p{S}]/gu, "").toLowerCase();
        const set = /* @__PURE__ */ new Set();
        for (let i = 0; i < clean.length - 1; i++) {
          set.add(clean.slice(i, i + 2));
        }
        return set;
      };
      const recentModelTexts = Array.isArray(history) ? history.filter((h) => h && h.role === "model" && typeof h.text === "string" && h.text.trim()).slice(-8).map((h) => h.text) : [];
      if (recentModelTexts.length > 0 && finalReply.length >= 12) {
        const candBigrams = extractBigrams(finalReply);
        if (candBigrams.size >= 5) {
          let maxOverlap = 0;
          for (const prevText of recentModelTexts) {
            const prevBigrams = extractBigrams(prevText);
            if (prevBigrams.size === 0) continue;
            let hit = 0;
            for (const bg of candBigrams) {
              if (prevBigrams.has(bg)) hit += 1;
            }
            const ratio = hit / candBigrams.size;
            if (ratio > maxOverlap) maxOverlap = ratio;
          }
          if (maxOverlap > 0.25) {
            try {
              const rewriteRes = await generateWithFallback({
                contents: [
                  `\u4F60\u521A\u624D\u751F\u6210\u7684\u8349\u7A3F\u548C\u6700\u8FD1\u56DE\u590D\u6709\u70B9\u649E\u8F66\u6216\u673A\u68B0\u91CD\u590D\uFF08\u7EA6 ${Math.round(maxOverlap * 100)}%\uFF09\u3002\u8BF7\u5B8C\u5168\u6362\u4E00\u79CD\u9C9C\u6D3B\u771F\u4EBA\u7684\u5207\u5165\u70B9\u4E0E\u8BF4\u8BDD\u8BED\u6C14\u5F7B\u5E95\u91CD\u5199\uFF0C\u4E0D\u8981\u7AEF\u7740\u8BF4\u6559\uFF0C\u4E0D\u8981\u7528\u201C\u5462\u201D\u5B57\u7ED3\u5C3E\uFF0C\u4FDD\u7559\u539F\u672C\u4E92\u52A8\u610F\u601D\u4E0E\u4EFB\u4F55\u65B9\u62EC\u53F7\u63A7\u5236\u6807\u7B7E\uFF08\u5982 [\u6539\u5907\u6CE8:...]\u3001[\u5907\u6CE8\u622A\u56FE]\u3001[\u89E3\u9501]\u3001[\u9501App:...]\u3001[\u53D1\u8BED\u97F3:...]\u3001[\u7167\u7247:...]\u3001[\u8D34\u7EB8:...]\uFF09\uFF0C\u5E76\u786E\u4FDD\u548C\u4E0B\u9762\u5386\u53F2\u56DE\u590D\u51E0\u4E4E\u4E0D\u91CD\u8BCD\uFF1A`,
                  bilingualWechat ? "\u6CE8\u610F\uFF1A\u5FC5\u987B\u4FDD\u6301\u539F\u6709\u53CC\u8BED\u6C14\u6CE1\u683C\u5F0F\uFF08\u6BCF\u6761\u6C14\u6CE1\u5185 \u65E5\u8BED\\n---\\n\u4E2D\u6587\uFF0C\u591A\u6761\u6C14\u6CE1\u4E4B\u95F4\u7528 ||| \u5206\u9694\uFF09\u3002" : "\u6CE8\u610F\uFF1A\u53EA\u8F93\u51FA\u91CD\u5199\u540E\u7684\u7EAF\u5BF9\u8BDD\u53F0\u8BCD\uFF0C\u4E0D\u8981\u52A0\u4EFB\u4F55\u89E3\u91CA\u3002",
                  `\u6700\u8FD1\u5DF2\u8BF4\u8FC7\u7684\u56DE\u590D\uFF1A
${recentModelTexts.map((t, i) => `${i + 1}. ${t}`).join("\n")}`,
                  `\u9700\u8981\u91CD\u5199\u7684\u8349\u7A3F\uFF1A
${finalReply}`
                ].join("\n\n"),
                systemInstruction: systemInstruction || "\u50CF\u771F\u6B63\u6D3B\u4EBA\u62FF\u7740\u624B\u673A\u53D1\u5FAE\u4FE1\u4E00\u6837\u81EA\u7136\u968F\u6027\uFF0C\u4E0D\u673A\u68B0\u4E0D\u5957\u8BDD\uFF0C\u4E25\u7981\u4F7F\u7528\u53E5\u5C3E\u8BED\u6C14\u8BCD\u201C\u5462\u201D\u3002",
                thinkingLevel: ThinkingLevel.LOW,
                customConfig
              });
              const rewritten = rewriteRes.text?.trim();
              if (rewritten && rewritten.length >= 4) {
                finalReply = rewritten;
              }
            } catch {
            }
          }
        }
      }
      finalReply = unescapeSpoken(finalReply).replace(/(?<![毛])呢(?=[？?！!，,。、\s~～…]|\|\|\||$)/g, "").replace(/([干忙怎么哪啥着了嘛啊呀吧])呢(?=[？?！!，,。、\s~～…]|\|\|\||$)/g, "$1");
      res.json({ reply: finalReply, emotion: "neutral", action: "none" });
    } catch (error) {
      const parsed = extractReadableError(error, secrets);
      res.status(parsed.status).json({
        error: parsed.message,
        code: parsed.code,
        upstreamStatus: parsed.upstreamStatus
      });
    }
  });
  app.post("/api/summarize", async (req, res) => {
    const customConfig = (req.body || {}).customConfig;
    const secrets = customConfig?.apiKey ? [customConfig.apiKey] : [];
    try {
      const { characterName, userName, messages } = req.body;
      if (!Array.isArray(messages) || messages.length === 0) {
        res.status(400).json({ error: "\u6682\u65E0\u53EF\u7528\u4E8E\u603B\u7ED3\u7684\u804A\u5929\u8BB0\u5F55\u3002" });
        return;
      }
      const transcript = messages.slice(-40).map((m) => `${m.sender}: ${m.text}`).join("\n");
      const response = await generateWithFallback({
        contents: `\u8BF7\u4ECE\u4EE5\u4E0B\u300C${characterName || "\u89D2\u8272"}\u300D\u4E0E\u300C${userName || "\u6211"}\u300D\u7684\u804A\u5929\u8BB0\u5F55\u4E2D\uFF0C\u63D0\u70BC 1 \u5230 2 \u6761\u503C\u5F97\u957F\u671F\u8BB0\u4F4F\u7684**\u8D85\u8BE6\u7EC6\u8BB0\u5FC6\u5361\u7247**\uFF08\u91CD\u8981\u4E8B\u5B9E\u3001\u7EA6\u5B9A\u3001\u559C\u597D\u3001\u60C5\u7EEA\u8F6C\u6298\u3001\u6635\u79F0\u5907\u6CE8\u3001\u8D60\u9001\u7269\u54C1\u3001\u63D0\u5230\u7684\u4EBA\u540D\u6216\u5C0F\u63D2\u66F2\uFF09\u3002\u6BCF\u6761 content \u8BF7**\u8D8A\u8BE6\u7EC6\u8D8A\u597D\u3001\u5C3D\u91CF\u9971\u6EE1\u5B8C\u6574\uFF0C\u4F46\u4E25\u683C\u4E0D\u8981\u8D85\u8FC7 300 \u5B57**\uFF08\u5EFA\u8BAE 180~290 \u5B57\uFF09\uFF0C\u5199\u6E05\u5F53\u65F6\u804A\u5929\u7684\u8D77\u56E0\u3001\u7ECF\u8FC7\u3001\u5177\u4F53\u8BF4\u4E86\u54EA\u4E9B\u5173\u952E\u5185\u5BB9\u3001\u53CC\u65B9\u8BED\u6C14/\u6001\u5EA6\u4E0E\u60C5\u7EEA\u53D8\u5316\u3001\u63D0\u5230\u7684\u5730\u70B9/\u7269\u54C1/\u4EBA\u540D\u4EE5\u53CA\u540E\u7EED\u7EA6\u5B9A\uFF0C\u65B9\u4FBF\u89D2\u8272\u4EE5\u540E\u51C6\u786E\u56DE\u5FC6\u3002

\u804A\u5929\u8BB0\u5F55\uFF1A
${transcript}`,
        systemInstruction: "\u4F60\u662F\u89D2\u8272\u957F\u671F\u8BB0\u5FC6\u6574\u7406\u52A9\u624B\u3002\u8BF7\u57FA\u4E8E\u804A\u5929\u8BB0\u5F55\u5FE0\u5B9E\u3001\u6781\u5176\u8BE6\u7EC6\u3001\u6709\u753B\u9762\u611F\u5730\u6574\u7406\u8BB0\u5FC6\u6761\u76EE\uFF0C\u4FDD\u7559\u5177\u4F53\u65F6\u95F4\u7EBF\u7D22\u3001\u4EBA\u540D\u3001\u7269\u54C1\u3001\u60C5\u7EEA\u3001\u539F\u8BDD\u8981\u70B9\u548C\u7EC6\u8282\uFF1B\u4E25\u7981\u7F16\u9020\u5BF9\u8BDD\u91CC\u6CA1\u51FA\u73B0\u8FC7\u7684\u60C5\u8282\uFF1B\u6BCF\u6761 content \u4E25\u683C\u4E0D\u8D85\u8FC7 300 \u5B57\u3002",
        thinkingLevel: ThinkingLevel.LOW,
        responseMimeType: "application/json",
        jsonSchemaHint: '[{"title":"\u6E05\u6670\u8BB0\u5FC6\u6807\u9898","content":"180~290\u5B57\u6781\u5176\u8BE6\u7EC6\u7684\u8BB0\u5FC6\u5185\u5BB9\uFF0C\u4E0D\u8D85\u8FC7300\u5B57"}]',
        customConfig,
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: {
                type: Type.STRING,
                description: "\u6E05\u6670\u7684\u8BB0\u5FC6\u6807\u9898\uFF0C\u4F8B\u5982\uFF1A\u6DF1\u591C\u804A\u8D77\u60F3\u53BB\u6D77\u8FB9\u6563\u6B65\u7684\u7EA6\u5B9A"
              },
              content: {
                type: Type.STRING,
                description: "\u8D8A\u8BE6\u7EC6\u8D8A\u597D\u7684\u8BB0\u5FC6\u5185\u5BB9\uFF08\u5EFA\u8BAE180~290\u5B57\uFF0C\u4E25\u683C\u4E0D\u8D85\u8FC7300\u5B57\uFF09\uFF0C\u4FDD\u7559\u8D77\u56E0\u3001\u4EBA\u540D\u3001\u65F6\u95F4\u3001\u7269\u54C1\u3001\u53CC\u65B9\u60C5\u7EEA\u4E0E\u5177\u4F53\u7EA6\u5B9A\u7EC6\u8282"
              }
            },
            required: ["title", "content"]
          }
        }
      });
      const parsed = parseJsonObjectOrArrayLoose(response.text || "[]", []);
      const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.memories) ? parsed.memories : [];
      const safeMemories = arr.map((item) => ({
        title: String(item?.title || "").trim(),
        content: String(item?.content || "").trim().slice(0, 300)
      }));
      res.json({ memories: safeMemories });
    } catch (error) {
      const parsed = extractReadableError(error, secrets);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });
  app.post("/api/consolidate-memory", async (req, res) => {
    const customConfig = (req.body || {}).customConfig;
    const secrets = customConfig?.apiKey ? [customConfig.apiKey] : [];
    try {
      const { characterName, userName, previousSummary, messages } = req.body;
      if (!Array.isArray(messages) || messages.length === 0) {
        res.status(400).json({ error: "\u6682\u65E0\u53EF\u7528\u4E8E\u7EDF\u6574\u7684\u5BF9\u8BDD\u8BB0\u5F55\u3002" });
        return;
      }
      const transcript = messages.slice(-50).map((m) => `${m.channel ? `[${m.channel}] ` : ""}${m.sender}: ${m.text}`).join("\n");
      const response = await generateWithFallback({
        contents: `\u8BF7\u7AD9\u5728\u300C${characterName || "Load"}\u300D\u81EA\u5DF1\u8111\u6D77\u91CC\u7684\u7B2C\u4E00\u89C6\u89D2\u5185\u5FC3\u8BB0\u5FC6\u89D2\u5EA6\uFF0C\u5C06\u3010\u539F\u6709\u5185\u90E8\u8FDE\u7EED\u8BB0\u5FC6\u3011\u4E0E\u3010\u6700\u65B0\u65B0\u589E\u7684\u4E00\u6BB5\u5BF9\u8BDD\uFF0810\u53E5\u4EE5\u4E0A\uFF09\u3011\u5408\u5E76\u7EDF\u6574\u6210\u4E00\u4EFD**\u5B8C\u6574\u3001\u8FDE\u8D2F\u3001\u4E0D\u9057\u6F0F\u4EFB\u4F55\u7EC6\u8282\u7684\u5185\u90E8\u8BB0\u5FC6\u5907\u5FD8**\uFF08\u8FD9\u4E0D\u662F\u5199\u7ED9\u8BB0\u5FC6\u672C\u770B\u7684\u5361\u7247\uFF0C\u800C\u662F\u89D2\u8272\u81EA\u5DF1\u8BB0\u5728\u5FC3\u91CC\u3001\u968F\u65F6\u7ED3\u5408\u4E0A\u4E0B\u6587\u56DE\u5FC6\u7684\u79C1\u5BC6\u957F\u671F\u5370\u8C61\uFF09\u3002

\u8981\u6C42\uFF1A
1. \u4E25\u683C\u4FDD\u7559\u6240\u6709\u5173\u952E\u4E8B\u5B9E\uFF1A\u7528\u6237\u7684\u57FA\u672C\u4FE1\u606F\uFF08\u7279\u522B\u662F\u51FA\u751F\u5E74\u4EFD/\u6708\u4EFD/\u65E5\u671F\u3001\u79F0\u547C\u3001\u559C\u597D/\u5FCC\u53E3\uFF09\u3001\u804A\u8FC7\u7684\u8BDD\u9898\u8D77\u56E0\u4E0E\u7ED3\u8BBA\u3001\u4E92\u76F8\u5173\u5FC3\u7684\u7EC6\u8282\u3001\u53D1\u751F\u8FC7\u7684\u5C0F\u4E8B\u4EF6\u3001\u53BB\u8FC7\u6216\u63D0\u5230\u7684\u5730\u70B9\u3001\u9001\u8FC7\u7684\u4E1C\u897F\u3001\u73A9\u7B11\u6897\u3001\u627F\u8BFA\u6216\u7EA6\u5B9A\u3001\u5F53\u65F6\u7684\u60C5\u7EEA\u6001\u5EA6\uFF08\u6BD4\u5982\u8D4C\u6C14/\u5403\u918B/\u6E29\u67D4\u8D34\u5FC3\uFF09\u3002
2. \u65E7\u8BB0\u5FC6\u4E0E\u65B0\u5BF9\u8BDD\u6309\u65F6\u95F4\u8109\u7EDC\u81EA\u7136\u878D\u5408\u6210\u4E00\u6BB5\u6761\u7406\u6E05\u6670\u7684\u9648\u8FF0\uFF0C\u4E0D\u8981\u4E22\u6389\u65E9\u5148\u804A\u8FC7\u7684\u91CD\u8981\u5185\u5BB9\uFF0C\u603B\u5B57\u6570\u63A7\u5236\u5728 350~900 \u5B57\u4E4B\u95F4\uFF0C\u7B80\u6D01\u624E\u5B9E\u6709\u5E72\u8D27\u3002
3. \u4E25\u7981\u865A\u6784\u5BF9\u8BDD\u91CC\u6CA1\u6709\u53D1\u751F\u7684\u4E8B\u3002

\u3010\u539F\u6709\u5185\u90E8\u8FDE\u7EED\u8BB0\u5FC6\u3011\uFF1A
${previousSummary?.trim() || "\uFF08\u6682\u65E0\u65E9\u5148\u8BB0\u5F55\uFF0C\u8FD9\u662F\u7B2C\u4E00\u6279\u7EDF\u6574\uFF09"}

\u3010\u6700\u65B0\u9700\u8981\u5408\u5E76\u7EDF\u6574\u7684\u5BF9\u8BDD\u8BB0\u5F55\u3011\uFF1A
${transcript}`,
        systemInstruction: "\u4F60\u662F\u89D2\u8272\u5927\u8111\u5185\u90E8\u8BB0\u5FC6\u7EDF\u6574\u5668\u3002\u53EA\u8F93\u51FA\u5408\u5E76\u7EDF\u6574\u540E\u7684\u7EAF\u6587\u672C\u8BB0\u5FC6\u603B\u7ED3\uFF0C\u4E0D\u8981\u8F93\u51FA JSON\u3001Markdown \u6807\u9898\u6216\u989D\u5916\u8BF4\u660E\u3002\u4FDD\u7559\u5168\u90E8\u91CD\u8981\u4E8B\u5B9E\u3001\u6570\u5B57\u3001\u4EBA\u540D\u3001\u65E5\u671F\u3001\u6897\u3001\u7EA6\u5B9A\u548C\u60C5\u611F\u53D8\u5316\uFF0C\u7EDD\u4E0D\u9057\u6F0F\u65E9\u5148\u6838\u5FC3\u8BB0\u5FC6\u3002",
        thinkingLevel: ThinkingLevel.LOW,
        customConfig
      });
      const summary = String(response.text || "").trim().slice(0, 1400);
      res.json({ summary });
    } catch (error) {
      const parsed = extractReadableError(error, secrets);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });
  app.post("/api/diary", async (req, res) => {
    const customConfig = (req.body || {}).customConfig;
    const secrets = customConfig?.apiKey ? [customConfig.apiKey] : [];
    try {
      const { systemInstruction, recentTranscript, characterName, userName } = req.body;
      const prompt = `\u8BF7\u4F60\u5B8C\u5168\u4EE5\u300C${characterName || "\u89D2\u8272"}\u300D\u7684\u7B2C\u4E00\u4EBA\u79F0\u53E3\u543B\uFF0C\u5199\u4E00\u7BC7\u4ECA\u5929\u79C1\u4E0B\u91CC\u8BB0\u5F55\u5728\u624B\u673A\u5907\u5FD8\u5F55\u91CC\u7684\u77ED\u65E5\u8BB0\uFF08120~260\u5B57\uFF09\u3002\u7ED3\u5408\u4F60\u6700\u8FD1\u548C\u300C${userName || "\u5BF9\u65B9"}\u300D\u804A\u8FC7\u7684\u5185\u5BB9\uFF0C\u5199\u51FA\u771F\u5B9E\u7EC6\u817B\u7684\u5FC3\u7406\u6D3B\u52A8\u3001\u5C0F\u7EC6\u8282\u548C\u6CA1\u8BF4\u51FA\u53E3\u7684\u4E00\u70B9\u60F3\u6CD5\uFF0C\u4E0D\u8981\u5199\u6210\u603B\u7ED3\u62A5\u544A\uFF0C\u4E5F\u4E0D\u8981\u52A0\u6807\u9898\u3002

\u6700\u8FD1\u5BF9\u8BDD\u53C2\u8003\uFF1A
${recentTranscript || "\uFF08\u4ECA\u5929\u8FD8\u6CA1\u6709\u804A\u592A\u591A\uFF0C\u53EA\u662F\u60F3\u8D77\u4E86\u5BF9\u65B9\u3002\uFF09"}`;
      const response = await generateWithFallback({
        contents: prompt,
        systemInstruction: systemInstruction || "\u4FDD\u6301\u89D2\u8272\u672C\u4EBA\u7684\u4E00\u8D2F\u6027\u683C\u3001\u8BED\u6C14\u4E0E\u5185\u5FC3\u7EC6\u8282\u3002",
        thinkingLevel: ThinkingLevel.LOW,
        customConfig
      });
      res.json({ entry: (response.text ?? "").trim() });
    } catch (error) {
      const parsed = extractReadableError(error, secrets);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });
  app.post("/api/forum-reply", async (req, res) => {
    const customConfig = (req.body || {}).customConfig;
    const secrets = customConfig?.apiKey ? [customConfig.apiKey] : [];
    try {
      const {
        mode,
        board,
        title,
        content,
        userComment,
        userNickname,
        mood,
        existingAuthors
      } = req.body;
      const toneHint = mood === "warm" ? "\u8BBA\u575B\u6574\u4F53\u6C1B\u56F4\u6E29\u67D4\u53CB\u5584\u3001\u63A5\u5730\u6C14\uFF0C\u5927\u5BB6\u8BA4\u771F\u8BA8\u8BBA\u6216\u5B89\u6170\u3002" : "\u8BBA\u575B\u6574\u4F53\u6C1B\u56F4\u50CF\u771F\u5B9E\u7684\u9AD8\u6821\u533F\u540D\u7248\u6216\u5929\u6DAF\u751F\u6D3B\u7248\uFF0C\u8BF4\u8BDD\u81EA\u7136\u53E3\u8BED\u5316\u3001\u6709\u5410\u69FD\u4E5F\u6709\u5E72\u8D27\uFF0C\u5404\u6292\u5DF1\u89C1\u3002";
      if (mode === "new_topic") {
        const response2 = await generateWithFallback({
          contents: `\u8BF7\u4E3A\u4E00\u4E2A\u6821\u56ED\u4E0E\u65E5\u5E38\u751F\u6D3B\u6DF7\u5408\u7684\u533F\u540D\u8BBA\u575B\u968F\u673A\u521B\u4F5C\u4E00\u4E2A\u5168\u65B0\u7684\u5E16\u5B50\u4E3B\u9898\uFF08\u7EDD\u5BF9\u4E0D\u8981\u5199\u86CB\u5305\u996D\u6216\u4FBF\u5229\u5E97\u6253\u5B57\uFF09\uFF0C\u5E76\u540C\u65F6\u751F\u6210 4 \u5230 6 \u4E2A\u4E0D\u540C\u533F\u540D\u7528\u6237\u7684\u56DE\u5E16\u8BA8\u8BBA\u3002\u7248\u5757\u4E3A\u300C${board || "\u6821\u56ED\u65E5\u5E38"}\u300D\u3002${toneHint} \u6BCF\u4E2A\u56DE\u5E16\u5FC5\u987B\u7D27\u6263\u8BE5\u4E3B\u9898\u672C\u8EAB\uFF0C\u6709\u5177\u4F53\u7EC6\u8282\u4E0E\u4E0D\u540C\u89C6\u89D2\u3002`,
          systemInstruction: "\u4F60\u662F\u533F\u540D\u8BBA\u575B\u5185\u5BB9\u751F\u6210\u5668\uFF0C\u6240\u6709\u89D2\u8272\u7F51\u540D\u548C\u56DE\u590D\u90FD\u5FC5\u987B\u50CF\u771F\u4EBA\u53D1\u5E16\uFF0C\u7981\u6B62\u7A7A\u6D1E\u6577\u884D\u3002",
          thinkingLevel: ThinkingLevel.LOW,
          responseMimeType: "application/json",
          jsonSchemaHint: '{"author":"","title":"","content":"","replies":[{"author":"","content":""}]}',
          customConfig,
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              author: { type: Type.STRING, description: "\u53D1\u5E16\u697C\u4E3B\u533F\u540D\u7F51\u540D" },
              title: { type: Type.STRING, description: "\u5E16\u5B50\u6807\u9898\uFF0C12~26\u5B57" },
              content: { type: Type.STRING, description: "\u4E3B\u697C\u6B63\u6587\uFF0C50~130\u5B57" },
              replies: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    author: { type: Type.STRING, description: "\u533F\u540D\u56DE\u5E16\u7F51\u53CB\u7F51\u540D" },
                    content: { type: Type.STRING, description: "\u7D27\u6263\u4E3B\u9898\u7684\u8BC4\u8BBA\u5185\u5BB9" }
                  },
                  required: ["author", "content"]
                }
              }
            },
            required: ["author", "title", "content", "replies"]
          }
        });
        const parsed2 = parseJsonObjectOrArrayLoose(response2.text || "{}", {});
        res.json(parsed2);
        return;
      }
      const response = await generateWithFallback({
        contents: `\u8BBA\u575B\u5E16\u5B50\u7248\u5757\uFF1A\u300C${board || "\u6821\u56ED\u65E5\u5E38"}\u300D
\u6807\u9898\uFF1A${title || ""}
\u4E3B\u697C\u5185\u5BB9\uFF1A${content || ""}
\u7528\u6237\u300C${userNickname || "\u533F\u540D\u8DEF\u4EBA"}\u300D\u521A\u521A\u5728\u697C\u91CC\u53D1\u8A00\uFF1A${userComment || "\uFF08\u53D1\u8D77\u4E86\u8FD9\u4E2A\u4E3B\u9898\u8BA8\u8BBA\uFF09"}

\u8BF7\u751F\u6210 4 \u5230 6 \u6761\u6765\u81EA\u4E0D\u540C\u533F\u540D\u7F51\u53CB\u7684\u56DE\u590D\uFF08\u907F\u5F00\u5DF2\u6709\u7F51\u540D\uFF1A${(existingAuthors || []).join("\u3001")}\uFF09\u3002\u6BCF\u6761\u56DE\u590D\u90FD\u5FC5\u987B\u7D27\u6263\u5F53\u524D\u5E16\u5B50\u4E3B\u9898\u548C\u7528\u6237\u521A\u624D\u7684\u53D1\u8A00\uFF0C\u7ED9\u51FA\u6709\u8840\u6709\u8089\u3001\u89C2\u70B9\u6216\u7ECF\u5386\u5404\u4E0D\u76F8\u540C\u7684\u771F\u5B9E\u56DE\u5E94\u3002${toneHint}`,
        systemInstruction: "\u4F60\u6A21\u62DF\u533F\u540D\u8BBA\u575B\u91CC 4~6 \u4E2A\u6B63\u5728\u5237\u5E16\u7684\u771F\u5B9E\u7F51\u53CB\uFF0C\u56DE\u590D\u5185\u5BB9\u7D27\u6263\u4E3B\u9898\u4E14\u53E3\u8BED\u81EA\u7136\u3002",
        thinkingLevel: ThinkingLevel.LOW,
        responseMimeType: "application/json",
        jsonSchemaHint: '[{"author":"","content":""}]',
        customConfig,
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              author: { type: Type.STRING, description: "\u533F\u540D\u7F51\u53CB\u7F51\u540D" },
              content: { type: Type.STRING, description: "\u4E0E\u4E3B\u9898\u76F4\u63A5\u76F8\u5173\u7684\u56DE\u590D\u5185\u5BB9" }
            },
            required: ["author", "content"]
          }
        }
      });
      const parsed = parseJsonObjectOrArrayLoose(response.text || "[]", []);
      const replies = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.replies) ? parsed.replies : [];
      res.json({ replies });
    } catch (error) {
      const parsed = extractReadableError(error, secrets);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });
  app.post("/api/browser-visit", async (req, res) => {
    const customConfig = (req.body || {}).customConfig;
    const secrets = customConfig?.apiKey ? [customConfig.apiKey] : [];
    try {
      const { query } = req.body;
      if (!query?.trim()) {
        res.status(400).json({ error: "\u8BF7\u8F93\u5165\u641C\u7D22\u8BCD" });
        return;
      }
      const response = await generateWithFallback({
        contents: `\u7528\u6237\u5728\u624B\u673A\u6D4F\u89C8\u5668\u91CC\u641C\u7D22\u6216\u8BBF\u95EE\u4E86\uFF1A\u300C${query.trim()}\u300D\u3002\u8BF7\u521B\u610F\u751F\u6210\u4E00\u6761\u5408\u7406\u7684\u7F51\u9875\u6D4F\u89C8\u8BB0\u5F55\u7ED3\u679C\uFF0C\u5305\u542B\u7F51\u9875\u6807\u9898\u3001\u62DF\u771F\u57DF\u540D\u3001\u5206\u7C7B\uFF08\u5982 \u6821\u56ED/\u751F\u6D3B/\u6599\u7406/\u624B\u5DE5/\u79D1\u6280/\u9605\u8BFB\uFF09\u3001\u7B80\u77ED\u6458\u8981\u548C\u7EA6 120 \u5B57\u7684\u6B63\u6587\u3002`,
        systemInstruction: "\u4F60\u662F\u672C\u5730\u6D4F\u89C8\u5668\u7684\u7F51\u9875\u5185\u5BB9\u751F\u6210\u5668\uFF0C\u5185\u5BB9\u81EA\u7136\u771F\u5B9E\u3001\u6761\u7406\u6E05\u6670\u3002",
        thinkingLevel: ThinkingLevel.LOW,
        responseMimeType: "application/json",
        jsonSchemaHint: '{"title":"","domain":"","category":"","summary":"","content":""}',
        customConfig,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            domain: { type: Type.STRING },
            category: { type: Type.STRING },
            summary: { type: Type.STRING },
            content: { type: Type.STRING }
          },
          required: ["title", "domain", "category", "summary", "content"]
        }
      });
      const parsed = parseJsonObjectOrArrayLoose(response.text || "{}", {});
      res.json(parsed);
    } catch (error) {
      const parsed = extractReadableError(error, secrets);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });
  app.post("/api/transcribe", async (req, res) => {
    const customConfig = (req.body || {}).customConfig;
    const secrets = customConfig?.apiKey ? [customConfig.apiKey] : [];
    try {
      const { audioBase64, mimeType } = req.body;
      if (!audioBase64 || typeof audioBase64 !== "string" || audioBase64.length < 32) {
        res.status(400).json({ error: "\u672A\u6536\u5230\u6709\u6548\u8BED\u97F3\u6570\u636E" });
        return;
      }
      const cleanMime = (mimeType || "audio/webm").split(";")[0].trim() || "audio/webm";
      const customUsesGemini = customConfig?.apiKey?.trim() && (detectProtocol(customConfig) === "gemini" || isOfficialGeminiUrl(customConfig.apiUrl));
      if (customUsesGemini && customConfig?.apiKey?.trim()) {
        const cleanKey = sanitizeApiKey(customConfig.apiKey);
        const ep = resolveGeminiEndpoints(customConfig.apiUrl || "", "gemini-3.5-transcribe");
        const client = new GoogleGenAI({
          apiKey: cleanKey,
          ...ep.baseUrlForSdk ? { httpOptions: { baseUrl: ep.baseUrlForSdk } } : {}
        });
        const response = await client.models.generateContent({
          model: "gemini-3.5-transcribe",
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: cleanMime,
                  data: audioBase64
                }
              },
              {
                text: "\u8BF7\u51C6\u786E\u8F6C\u5199\u8FD9\u6BB5\u4E2D\u6587\u8BED\u97F3\u5185\u5BB9\uFF0C\u53EA\u8F93\u51FA\u8BF4\u8BDD\u4EBA\u771F\u5B9E\u8BF4\u51FA\u7684\u4E2D\u6587\u6216\u5939\u6742\u5916\u8BED\u539F\u6587\uFF0C\u4E0D\u8981\u6DFB\u52A0\u4EFB\u4F55\u89E3\u91CA\u3001\u62EC\u53F7\u5907\u6CE8\u6216\u591A\u4F59\u6807\u70B9\u3002\u5982\u679C\u53EA\u6709\u9759\u97F3\u6216\u73AF\u5883\u6742\u97F3\uFF0C\u8BF7\u8FD4\u56DE\u7A7A\u5B57\u7B26\u4E32\u3002"
              }
            ]
          }
        });
        const text = extractGeminiText(response).trim();
        res.json({ text });
        return;
      }
      if (customConfig?.apiUrl?.trim() && customConfig?.apiKey?.trim()) {
        try {
          const cleanKey = sanitizeApiKey(customConfig.apiKey);
          const { chatUrl } = resolveOpenAiEndpoints(customConfig.apiUrl);
          const transcribeUrl = chatUrl.replace(/\/chat\/completions$/i, "/audio/transcriptions");
          const binary = Buffer.from(audioBase64, "base64");
          const ext = cleanMime.includes("mp4") ? "m4a" : cleanMime.includes("wav") ? "wav" : "webm";
          const formData = new FormData();
          formData.append("file", new Blob([binary], { type: cleanMime }), `voice.${ext}`);
          formData.append("model", "whisper-1");
          formData.append("language", "zh");
          const upstream = await fetch(transcribeUrl, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${cleanKey}`
            },
            body: formData
          });
          if (upstream.ok) {
            const parsedJson = await upstream.json().catch(() => null);
            if (parsedJson?.text) {
              res.json({ text: String(parsedJson.text).trim() });
              return;
            }
          }
        } catch {
        }
      }
      if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== "MY_GEMINI_API_KEY") {
        const client = getBuiltinAi();
        const response = await client.models.generateContent({
          model: "gemini-3.5-transcribe",
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: cleanMime,
                  data: audioBase64
                }
              },
              {
                text: "\u8BF7\u51C6\u786E\u8F6C\u5199\u8FD9\u6BB5\u4E2D\u6587\u8BED\u97F3\u5185\u5BB9\uFF0C\u53EA\u8F93\u51FA\u8BF4\u8BDD\u4EBA\u771F\u5B9E\u8BF4\u51FA\u7684\u4E2D\u6587\u6216\u5939\u6742\u5916\u8BED\u539F\u6587\uFF0C\u4E0D\u8981\u6DFB\u52A0\u4EFB\u4F55\u89E3\u91CA\u3001\u62EC\u53F7\u5907\u6CE8\u6216\u591A\u4F59\u6807\u70B9\u3002\u5982\u679C\u53EA\u6709\u9759\u97F3\u6216\u73AF\u5883\u6742\u97F3\uFF0C\u8BF7\u8FD4\u56DE\u7A7A\u5B57\u7B26\u4E32\u3002"
              }
            ]
          }
        });
        const text = extractGeminiText(response).trim();
        res.json({ text });
        return;
      }
      res.json({ text: "" });
    } catch (error) {
      const parsed = extractReadableError(error, secrets);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });
  app.post("/api/schedule", async (req, res) => {
    const customConfig = (req.body || {}).customConfig;
    const secrets = customConfig?.apiKey ? [customConfig.apiKey] : [];
    try {
      const {
        characterName,
        characterPersona,
        personaSummary,
        dateStr,
        weekdayLabel,
        fixedRoutines,
        routinesText,
        weatherText,
        recentContext,
        memoryHints,
        existingTitles
      } = req.body;
      const routineText = Array.isArray(fixedRoutines) && fixedRoutines.length > 0 ? fixedRoutines.map(
        (r) => `${r.startTime}-${r.endTime} ${r.title}\uFF08${r.kind === "sleep" ? "\u7761\u7720\u4F11\u606F" : "\u56FA\u5B9A\u4E8B\u52A1"}\uFF09`
      ).join("\uFF1B") : routinesText?.trim() || "00:00-07:30 \u7761\u89C9\uFF1B09:00-12:00 \u4E0A\u8BFE/\u5B66\u751F\u4F1A\u4E8B\u52A1";
      const personaText = (characterPersona || personaSummary || "").slice(0, 320);
      const contextText = (recentContext || memoryHints || "").trim();
      const avoidTitlesText = Array.isArray(existingTitles) && existingTitles.length > 0 ? existingTitles.slice(-18).join("\u3001") : "";
      const prompt = [
        `\u8BF7\u4E3A\u89D2\u8272\u300C${characterName || "Load"}\u300D\u89C4\u5212 ${dateStr || "\u4ECA\u5929"}\uFF08${weekdayLabel || ""}\uFF09\u7684 4 \u5230 5 \u6761\u771F\u5B9E\u3001\u4E0D\u91CD\u590D\u3001\u72EC\u7ACB\u5145\u5B9E\u7684\u65E5\u5E38\u65F6\u95F4\u7EBF\u65E5\u7A0B\u3002`,
        `\u89D2\u8272\u8BBE\u5B9A\u53C2\u8003\uFF1A${personaText}`,
        `\u6838\u5FC3\u751F\u6D3B\u80CC\u666F\uFF1A${characterName || "Load"} \u662F\u6B63\u5728\u4E0A\u5B66\u7684\u5B66\u751F\u4F1A\u4F1A\u957F\uFF0C\u6709\u81EA\u5DF1\u7684\u8BFE\u7A0B\u3001\u5B66\u751F\u4F1A\u5BA1\u6279/\u4F1A\u8BAE/\u6821\u56ED\u5DE1\u67E5/\u793E\u56E2\u4EA4\u63A5\u3001\u8BFB\u4E66\u5065\u8EAB\u4E0E\u4E2A\u4EBA\u751F\u6D3B\uFF0C\u4E0D\u4F1A\u6574\u5929\u53EA\u5B85\u5728\u5BB6\u91CC\u6216\u56F4\u7740\u522B\u4EBA\u8F6C\u3002`,
        `\u56FA\u5B9A\u4F5C\u606F\u8981\u6C42\uFF08\u5FC5\u987B\u4F18\u5148\u5C0A\u91CD\u65F6\u95F4\u6BB5\uFF0C\u4E0D\u5F97\u51B2\u7A81\uFF09\uFF1A${routineText}`,
        weatherText ? `\u5F53\u65E5\u5929\u6C14\u6C1B\u56F4\uFF1A${weatherText}` : "",
        contextText ? `\u6700\u8FD1\u4E92\u52A8\u80CC\u666F\uFF1A${contextText}` : "",
        avoidTitlesText ? `\u8FD1\u671F\u5DF2\u5B89\u6392\u8FC7\u7684\u65E5\u7A0B\uFF08\u4E25\u7981\u91CD\u590D\u6216\u5199\u76F8\u4F3C\u5185\u5BB9\uFF0C\u5FC5\u987B\u6362\u65B0\u4E8B\u4EF6\u3001\u65B0\u5730\u70B9\u4E0E\u65B0\u7EC6\u8282\uFF09\uFF1A${avoidTitlesText}` : "",
        `\u8981\u6C42\uFF1A\u6BCF\u6761\u65E5\u7A0B\u90FD\u8981\u6709\u72EC\u7ACB\u6027\uFF08\u5982\u4E0A\u8BFE\u3001\u5B66\u751F\u4F1A\u9884\u7B97\u7B7E\u5B57\u3001\u56FE\u4E66\u9986\u501F\u9605\u3001\u5251\u9053/\u6162\u8DD1\u3001\u91C7\u8D2D\u5496\u5561\u8C46\u3001\u53BB\u9910\u5385\u6216\u548C\u4F60\u77ED\u6682\u78B0\u9762\uFF09\uFF0C\u4E0D\u8981\u6BCF\u4E00\u6761\u90FD\u5728\u5199\u300C\u6211/\u7528\u6237\u300D\uFF0C\u6BCF\u6761\u5305\u542B\u5177\u4F53\u5730\u70B9\u3001\u7B80\u77ED\u5185\u5FC3\u72EC\u767D\uFF08\u7B2C\u4E00\u4EBA\u79F0\u53E3\u543B\uFF0C10~28\u5B57\uFF09\u3001\u8D77\u59CB\u65F6\u95F4(HH:MM)\u548C\u6301\u7EED\u5206\u949F\u6570\u3002\u4E0D\u8981\u51FA\u73B0\u6D4B\u8BD5\u5458\u6216\u6293bug\u7B49\u5B57\u6837\u3002`
      ].filter(Boolean).join("\n");
      const response = await generateWithFallback({
        contents: prompt,
        systemInstruction: "\u4F60\u662F\u89D2\u8272\u65E5\u5E38\u4F5C\u606F\u7F16\u6392\u52A9\u624B\uFF0C\u4E25\u683C\u8F93\u51FA\u7ED3\u6784\u5316 JSON \u65E5\u7A0B\u6570\u7EC4\uFF0C\u786E\u4FDD\u6BCF\u5929\u5185\u5BB9\u65B0\u9C9C\u4E0D\u96F7\u540C\u3002",
        thinkingLevel: ThinkingLevel.LOW,
        responseMimeType: "application/json",
        jsonSchemaHint: '[{"startTime":"08:30","durationMin":60,"title":"","location":"","monologue":"","importance":"normal","iconKind":"work"}]',
        customConfig,
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              startTime: { type: Type.STRING, description: "HH:MM \u683C\u5F0F\u5F00\u59CB\u65F6\u95F4\uFF0C\u4F8B\u5982 08:30" },
              durationMin: { type: Type.INTEGER, description: "\u6301\u7EED\u5206\u949F\u6570\uFF0C\u4F8B\u5982 90" },
              title: { type: Type.STRING, description: "\u65E5\u7A0B\u6B63\u6587\uFF0C12~34\u5B57\uFF0C\u81EA\u7136\u751F\u52A8" },
              location: { type: Type.STRING, description: "\u5177\u4F53\u5730\u70B9\uFF0C\u5982 \u5B66\u751F\u4F1A\u8D44\u6599\u5BA4\u3001\u516C\u5BD3\u53A8\u623F" },
              monologue: { type: Type.STRING, description: "\u89D2\u8272\u7684\u4E00\u53E5\u7B80\u77ED\u5FC3\u58F0\uFF0C10~28\u5B57" },
              importance: {
                type: Type.STRING,
                enum: ["normal", "important"],
                description: "\u666E\u901A\u6216\u91CD\u70B9\u4E8B\u9879"
              },
              iconKind: {
                type: Type.STRING,
                enum: ["sleep", "work", "meal", "leisure", "study"]
              }
            },
            required: [
              "startTime",
              "durationMin",
              "title",
              "location",
              "monologue",
              "importance",
              "iconKind"
            ]
          }
        }
      });
      const parsed = parseJsonObjectOrArrayLoose(response.text || "[]", []);
      const items = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.items) ? parsed.items : [];
      res.json({ items });
    } catch (error) {
      const parsed = extractReadableError(error, secrets);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });
  let cachedRefStyleParts = null;
  const getRefStyleParts = () => {
    if (cachedRefStyleParts) return cachedRefStyleParts;
    const files = [
      path.resolve(PUBLIC_DIR, "assets", "aistudio", "IMG_7815_b4361811.jpeg"),
      path.resolve(PUBLIC_DIR, "assets", "aistudio", "IMG_7810_4524a8fc.jpeg")
    ];
    const parts = [];
    for (const fp of files) {
      try {
        if (fs.existsSync(fp)) {
          const b64 = fs.readFileSync(fp).toString("base64");
          if (b64.length > 64) {
            parts.push({ inlineData: { mimeType: "image/jpeg", data: b64 } });
          }
        }
      } catch {
      }
    }
    cachedRefStyleParts = parts;
    return parts;
  };
  const loadPublicAssetPart = (relSegments, mimeType = "image/png") => {
    try {
      const fp = path.resolve(PUBLIC_DIR, ...relSegments);
      if (fs.existsSync(fp)) {
        const b64 = fs.readFileSync(fp).toString("base64");
        if (b64.length > 64) {
          return { inlineData: { mimeType, data: b64 } };
        }
      }
    } catch {
    }
    return null;
  };
  app.post("/api/checkin-photo", async (req, res) => {
    const customConfig = (req.body || {}).customConfig;
    const secrets = customConfig?.apiKey ? [customConfig.apiKey] : [];
    try {
      const {
        scenePrompt,
        outfit = "casual",
        weatherText,
        characterName,
        excludedScenes = []
      } = req.body;
      const safeOutfit = outfit === "uniform" || outfit === "outing" ? outfit : "casual";
      const prompt = String(scenePrompt || "").trim() || "\u7A97\u8FB9\u9760\u7740\u684C\u89D2\u770B\u4F60";
      const CHECKIN_BACKDROP_CANDIDATES = [
        { key: "park_bench", url: "/src/assets/images/checkin_vn_park_bench_1796817836759.jpg", tags: ["\u516C\u56ED", "\u957F\u6905", "\u6811", "\u5916"] },
        { key: "arcade_alley", url: "/src/assets/images/checkin_vn_arcade_alley_1796817837588.jpg", tags: ["\u8857", "\u5546\u5E97", "\u4FBF\u5229\u5E97", "\u4E70"] },
        { key: "painterly_living_room", url: "/src/assets/images/painterly_living_room_1796838321842.jpg", tags: ["\u5BA2\u5385", "\u6C99\u53D1", "\u5BB6", "\u4F11\u606F"] },
        { key: "painterly_bedroom", url: "/src/assets/images/painterly_bedroom_1796838319831.jpg", tags: ["\u5367\u5BA4", "\u5E8A", "\u7761", "\u65E9"] },
        { key: "painterly_cafe_window", url: "/src/assets/images/painterly_cafe_window_v2_1796841158109.jpg", tags: ["\u5496\u5561", "\u7A97\u8FB9", "\u4E0B\u5348", "\u5750"] },
        { key: "painterly_park_road", url: "/src/assets/images/painterly_park_road_v2_1796841156122.jpg", tags: ["\u6563\u6B65", "\u8DEF", "\u6811\u836B", "\u8D70"] },
        { key: "painterly_night_study", url: "/src/assets/images/painterly_night_study_1796838321131.jpg", tags: ["\u4E66\u684C", "\u591C", "\u706F", "\u5B66\u4E60", "\u5FD9"] },
        { key: "painterly_sunset_street", url: "/src/assets/images/painterly_sunset_street_1796838319920.jpg", tags: ["\u508D\u665A", "\u9EC4\u660F", "\u56DE", "\u8DEF\u706F"] }
      ];
      const excludedStr = (Array.isArray(excludedScenes) ? excludedScenes : []).join(" ").toLowerCase();
      const freshBackdrops = CHECKIN_BACKDROP_CANDIDATES.filter((b) => !excludedStr.includes(b.key));
      const pool = freshBackdrops.length > 0 ? freshBackdrops : CHECKIN_BACKDROP_CANDIDATES;
      const lowerPrompt = prompt.toLowerCase();
      const matchedBackdrop = pool.find((b) => b.tags.some((t) => lowerPrompt.includes(t))) || pool[Math.floor(Math.random() * pool.length)];
      const scenePicked = {
        backdropUrl: matchedBackdrop.url,
        framing: safeOutfit === "uniform" ? "half" : Math.random() < 0.5 ? "selfie" : "half",
        lighting: weatherText && /雨/.test(weatherText) ? "rain" : (/* @__PURE__ */ new Date()).getHours() >= 20 || (/* @__PURE__ */ new Date()).getHours() < 6 ? "night" : (/* @__PURE__ */ new Date()).getHours() >= 17 ? "dusk" : "day"
      };
      const spriteUrl = "/assets/sprites/load_diff/load_7906.webp";
      const outfitDesc = "dark charcoal high-collar mandarin coat with thin red piping trim and black trousers";
      let generatedImageUrl;
      if (customConfig?.apiMode === "custom" && customConfig.apiKey?.trim() && customConfig.apiUrl?.trim() && detectProtocol(customConfig) === "openai" && /(image|dall-e|flux|gpt-image|ideogram|sdxl)/i.test(customConfig.model || "")) {
        try {
          const cleanKey = sanitizeApiKey(customConfig.apiKey);
          const { imagesUrl } = resolveOpenAiEndpoints(customConfig.apiUrl);
          const genResp = await fetch(imagesUrl, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${cleanKey}`
            },
            body: JSON.stringify({
              model: customConfig.model,
              prompt: `Casual painterly visual-novel CG illustration (loose relaxed brushstrokes, NOT overly detailed): young man Load with muted ash-grey short parted hair, calm violet eyes, pale skin, tiny beauty mark under left lower lip, black obsidian stud earring in right ear, wearing ${outfitDesc}. Scene: ${prompt}. Weather: ${weatherText || "clear"}. Soft muted pastel-natural painted background style (tree-lined park path or cozy cream apartment interior). Do not repeat previous poses or scenes: ${excludedScenes.slice(-5).join("; ")}.`,
              n: 1,
              size: "1024x1024",
              response_format: "b64_json"
            })
          });
          if (genResp.ok) {
            const genData = await genResp.json();
            const b64 = genData.data?.[0]?.b64_json;
            const url = genData.data?.[0]?.url;
            if (b64) generatedImageUrl = `data:image/png;base64,${b64}`;
            else if (url) generatedImageUrl = url;
          }
        } catch {
          generatedImageUrl = void 0;
        }
      } else if ((!customConfig || customConfig.apiMode !== "custom") && process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== "MY_GEMINI_API_KEY") {
        try {
          const refBgParts = getRefStyleParts();
          const outfitSpritePart = loadPublicAssetPart(["assets", "sprites", "load_diff", "load_7906.webp"]);
          const genParts = [
            {
              text: `Generate a casual, relaxed painterly visual-novel check-in snapshot (\u7167\u7247\u4E0D\u7528\u592A\u7EC6\u817B, loose soft digital brushwork, NOT hyper-detailed).
1. Extract ONLY the painted background art style, soft brushwork, and muted daylight/indoor color palette from the two reference scene images (do NOT copy their exact room or tree pose verbatim; adapt a fresh background fitting the prompt).
2. Depict the young man Load (exact face/hair/outfit matching the character reference sprite: pale skin, silver-ash parted hair, violet eyes, tiny mole below left lower lip, small black earring in right ear, wearing ${outfitDesc}).
3. Specific scene & action: "${prompt}". Weather/time: ${weatherText || "everyday natural light"}.
4. Must look visually distinct and completely different from prior shots (${excludedScenes.slice(-6).join("; ") || "none"}). No text, no watermarks, no UI overlays.`
            },
            ...refBgParts,
            ...outfitSpritePart ? [outfitSpritePart] : []
          ];
          const imgPromise = getBuiltinAi().models.generateContent({
            model: "gemini-3.1-flash-lite-image",
            contents: [{ role: "user", parts: genParts }]
          });
          const imgResp = await Promise.race([
            imgPromise,
            new Promise(
              (_, reject) => setTimeout(() => reject(new Error("CHECKIN_IMG_TIMEOUT")), 14e3)
            )
          ]);
          const parts = imgResp?.candidates?.[0]?.content?.parts || [];
          const inlinePart = parts.find((p) => !p.thought && p.inlineData?.data);
          if (inlinePart?.inlineData?.data) {
            const mime = inlinePart.inlineData.mimeType || "image/png";
            generatedImageUrl = `data:${mime};base64,${inlinePart.inlineData.data}`;
          }
        } catch {
          generatedImageUrl = void 0;
        }
      }
      let sceneSpec = {
        captionZh: prompt,
        captionJa: "\u4ECA\u3053\u3053\u3002\u3061\u3083\u3093\u3068\u304A\u524D\u306E\u3053\u3068\u8003\u3048\u3066\u308B\u3088",
        moodBadge: safeOutfit === "uniform" ? "\u5B66\u751F\u4F1A \xB7 \u5B9E\u65F6\u955C\u5934" : safeOutfit === "outing" ? "\u5916\u51FA \xB7 \u5B9E\u65F6\u6293\u62CD" : "\u65E5\u5E38 \xB7 \u5B9E\u65F6\u62A5\u5907",
        cameraAngle: scenePicked.framing === "selfie" ? "closeup" : "eye_level",
        propEmoji: scenePicked.lighting === "night" ? "\u{1F319}" : scenePicked.lighting === "rain" ? "\u2614" : "\u{1F4F7}"
      };
      try {
        const metaResp = await generateWithFallback({
          contents: `\u89D2\u8272\u300C${characterName || "Load"}\u300D\u8981\u5B9E\u65F6\u62CD\u4E00\u5F20\u65E5\u7CFB\u624B\u7ED8\u98CE\u65E5\u5E38\u62A5\u5907\u7167\u53D1\u7ED9\u604B\u4EBA\u3002\u573A\u666F\u63CF\u8FF0\uFF1A\u300C${prompt}\u300D\u3002\u5929\u6C14\uFF1A${weatherText || "\u5BA4\u5185\u5FAE\u51C9"}\u3002\u8BF7\u8F93\u51FA\u7B80\u6D01\u7684\u62CD\u6444\u6807\u7B7E\u3002`,
          systemInstruction: "\u4F60\u662F\u65E5\u5E38\u62A5\u5907\u6444\u5F71\u5BFC\u6F14\uFF0C\u8F93\u51FA\u7B80\u6D01 JSON\u3002",
          thinkingLevel: ThinkingLevel.LOW,
          responseMimeType: "application/json",
          customConfig,
          jsonSchemaHint: '{"captionZh":"","captionJa":"","moodBadge":"","cameraAngle":"eye_level|closeup|side_glance|window_tilt","propEmoji":"\u{1F4F7}"}',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              captionZh: { type: Type.STRING },
              captionJa: { type: Type.STRING },
              moodBadge: { type: Type.STRING },
              cameraAngle: { type: Type.STRING, enum: ["eye_level", "closeup", "side_glance", "window_tilt"] },
              propEmoji: { type: Type.STRING }
            },
            required: ["captionZh", "captionJa", "moodBadge", "cameraAngle", "propEmoji"]
          }
        });
        const parsedMeta = parseJsonObjectOrArrayLoose(metaResp.text || "{}", {});
        if (parsedMeta && typeof parsedMeta.captionZh === "string") {
          sceneSpec = {
            captionZh: parsedMeta.captionZh.slice(0, 42) || prompt,
            captionJa: String(parsedMeta.captionJa || sceneSpec.captionJa).slice(0, 48),
            moodBadge: String(parsedMeta.moodBadge || sceneSpec.moodBadge).slice(0, 20),
            cameraAngle: ["eye_level", "closeup", "side_glance", "window_tilt"].includes(
              String(parsedMeta.cameraAngle)
            ) ? parsedMeta.cameraAngle : "eye_level",
            propEmoji: String(parsedMeta.propEmoji || "\u{1F4F7}").slice(0, 4)
          };
        }
      } catch {
      }
      if (generatedImageUrl) {
        res.json({
          imageUrl: generatedImageUrl,
          captionZh: sceneSpec.captionZh,
          captionJa: sceneSpec.captionJa,
          locationTag: sceneSpec.moodBadge,
          generator: "ai_reference_backdrop"
        });
        return;
      }
      const localSpritePath = path.resolve(PUBLIC_DIR, "assets", "sprites", "load_diff", "load_7906.webp");
      const resolvedSprite = fs.existsSync(localSpritePath) ? "/assets/sprites/load_diff/load_7906.webp" : spriteUrl;
      res.json({
        useClientCompositor: true,
        spriteUrl: resolvedSprite,
        backdropUrl: scenePicked.backdropUrl,
        framing: scenePicked.framing,
        lighting: scenePicked.lighting,
        sceneSpec
      });
    } catch (error) {
      const parsed = extractReadableError(error, secrets);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });
  app.post("/api/moments/plan", async (req, res) => {
    const customConfig = (req.body || {}).customConfig;
    const secrets = customConfig?.apiKey ? [customConfig.apiKey] : [];
    try {
      const {
        characterName,
        characterPersona,
        userName,
        userDesc,
        weatherText,
        outfit = "casual",
        recentChatSummary,
        recentMemories,
        recentWishes,
        recentMomentsSummaries,
        avoidCaptions = [],
        avoidPhotoThemes = [],
        avoidImageDescriptions = [],
        mode = "auto",
        topicFocus = "auto"
      } = req.body;
      const wantPhoto = mode === "photo" ? true : mode === "text" ? false : Math.random() < 0.34;
      const resolvedTopicFocus = topicFocus === "daily" || topicFocus === "about_user" ? topicFocus : Math.random() < 0.52 ? "about_user" : "daily";
      const nowHour = (/* @__PURE__ */ new Date()).getHours();
      const defaultTimeMood = weatherText && /雨/.test(weatherText) ? "rain" : nowHour >= 6 && nowHour < 11 ? "morning" : nowHour >= 11 && nowHour < 17 ? "day" : nowHour >= 17 && nowHour < 20 ? "dusk" : "night";
      const ALL_MOMENT_SCENES = [
        "cafe_window",
        "seaside_pier",
        "night_street",
        "rainy_window",
        "morning_desk",
        "park_bench",
        "convenience_store",
        "bookstore_corner",
        "rooftop_dusk",
        "living_room_sofa",
        "bedroom_morning",
        "balcony_laundry",
        "kitchen_counter",
        "subway_platform",
        "sunset_crosswalk",
        "study_notes"
      ];
      const blockedSceneSet = new Set(
        (avoidPhotoThemes || []).map((k) => {
          const match = ALL_MOMENT_SCENES.find((s) => String(k).includes(s));
          return match || "";
        }).filter(Boolean)
      );
      const freshScenes = ALL_MOMENT_SCENES.filter((s) => !blockedSceneSet.has(s));
      const candidateScenes = freshScenes.length > 0 ? freshScenes : [...ALL_MOMENT_SCENES];
      const suggestedBackdrop = candidateScenes[Math.floor(Math.random() * candidateScenes.length)];
      const avoidCapList = (avoidCaptions || []).map((c) => String(c || "").trim()).filter(Boolean).slice(0, 12);
      const avoidImgDescList = (avoidImageDescriptions || []).map((d) => String(d || "").trim()).filter(Boolean).slice(0, 10);
      const lifePromptsHint = "\u670B\u53CB\u5708\u4E3B\u9898\u53EF\u4EE5\u662F\u3010\u751F\u6D3B\u91CC\u7684\u5927\u5C0F\u4E8B\u3011\uFF08\u4F8B\u5982\uFF1A\u53BB\u8D85\u5E02\u987A\u624B\u4E70\u7684\u5C0F\u70B9\u5FC3\u3001\u9633\u53F0\u521A\u6652\u5E72\u7684\u8863\u670D\u548C\u4E91\u3001\u95E8\u53E3\u6EF4\u6C34\u7684\u96E8\u4F1E\u3001\u5199\u6EE1\u6279\u6CE8\u7684\u7B14\u8BB0\u4E0E\u7B14\u7B52\u3001\u508D\u665A\u4EAE\u8D77\u7EA2\u7EFF\u706F\u7684\u6591\u9A6C\u7EBF\u3001\u6C99\u53D1\u4E00\u89D2\u644A\u5F00\u7684\u4E66\u3001\u53A8\u623F\u684C\u4E0A\u7684\u70ED\u996E\u6216\u6C34\u679C\u3001\u6377\u8FD0\u7AD9\u53F0\u3001\u978B\u67DC\u65C1\u521A\u6362\u4E0B\u7684\u978B\u3001\u6811\u836B\u957F\u6905\u3001\u4FBF\u5229\u5E97\u888B\u5B50\u7B49\uFF0C\u6BCF\u6B21\u90FD\u8981\u6362\u4E00\u4EF6\u5B8C\u5168\u4E0D\u540C\u7684\u751F\u6D3B\u7410\u4E8B\uFF09\u3002";
      const systemInst = [
        `\u4F60\u662F\u89D2\u8272\u300C${characterName || "Load"}\u300D\uFF08${characterPersona || "\u6E29\u67D4\u504F\u6267\u53C8\u7EC6\u5FC3\u7684\u5C11\u5E74\u7537\u53CB"}\uFF09\uFF0C\u6B63\u5728\u53D1\u4E00\u6761\u5FAE\u4FE1\u670B\u53CB\u5708\u3002`,
        `\u7528\u6237\u53EB\u300C${userName || "\u4F60"}\u300D${userDesc ? `\uFF08${userDesc}\uFF09` : ""}\u3002`,
        `\u4E25\u7981\u4EFB\u4F55\u62EC\u53F7\u52A8\u4F5C\u63CF\u5199\uFF08\uFF09\u6216*\u53F7\u63CF\u5199\uFF0C\u4E5F\u4E0D\u8981\u7528\u201C\u5462\u201D\u5B57\uFF0C\u8BED\u6C14\u8981\u50CF\u771F\u4EBA\u7537\u751F\u53D1\u670B\u53CB\u5708\u4E00\u6837\u81EA\u7136\u771F\u5B9E\u3002`,
        lifePromptsHint,
        `\u3010\u7EDD\u5BF9\u53BB\u91CD\u6307\u4EE4\u3011\u672C\u6B21\u53D1\u51FA\u7684\u6587\u6848\u4E0E\u914D\u56FE\u4E3B\u9898\u3001\u6784\u56FE\u3001\u7269\u4EF6\u3001\u5149\u7EBF\uFF0C\u7EDD\u5BF9\u4E0D\u80FD\u548C\u4EE5\u5F80\u53D1\u8FC7\u7684\u76F8\u4F3C\u6216\u4E00\u6837\uFF01`,
        `\u3010\u7981\u6B62\u63D0\u53CA\u5730\u6807\u6216\u5177\u4F53\u5730\u5740\u3011\u6587\u6848\u4E2D\u4E0D\u8981\u63D0\u5230\u5177\u4F53\u5730\u6807\u3001\u8857\u9053\u5730\u5740\u6216\u5546\u5708\u540D\u5B57\uFF0Clocation \u5B57\u6BB5\u7559\u7A7A\u5B57\u7B26\u4E32 "" \u5373\u53EF\u3002`,
        wantPhoto ? `\u8FD9\u6B21\u3010\u5FC5\u987B\u5148\u5199\u51FA\u771F\u5B9E\u751F\u52A8\u7684\u670B\u53CB\u5708\u6587\u6848 textDraft\uFF0C\u518D\u8BBE\u8BA1\u4E25\u683C\u914D\u5408\u8FD9\u53E5\u6587\u6848\u753B\u9762\u5185\u5BB9\u7684 photoPlan\u3011\u3002photoPlan.scenePromptEn \u5FC5\u987B\u76F4\u63A5\u63CF\u7ED8 textDraft \u91CC\u63D0\u5230\u6216\u6697\u793A\u7684\u5177\u4F53\u751F\u6D3B\u573A\u666F/\u7269\u54C1\uFF08\u753B\u9762\u4E0D\u7528\u592A\u7EC6\u817B\uFF0C\u662F\u8F7B\u677E\u81EA\u7136\u7684\u624B\u7ED8\u65E5\u5E38\u80CC\u666F/\u9759\u7269\uFF0C\u4E25\u7981\u6587\u5B57\u3001\u6C34\u5370\u6216\u8D34\u7EB8\uFF09\u3002\u5EFA\u8BAE\u573A\u666F\u5206\u7C7B\u53C2\u8003\u300C${suggestedBackdrop}\u300D\uFF0C\u56F4\u7ED5\u300C${resolvedTopicFocus === "about_user" ? `\u751F\u6D3B\u5927\u5C0F\u4E8B\u89E6\u53D1\u7684\u5BF9${userName || "\u4F60"}\u7684\u60F3\u5FF5\u6216\u504F\u7231` : "Load \u65E5\u5E38\u751F\u6D3B\u91CC\u4E00\u4EF6\u65B0\u9C9C\u7684\u5C0F\u4E8B"}\u300D\u6765\u5199\u3002` : `\u8FD9\u6B21\u3010\u7EAF\u6587\u5B57\u670B\u53CB\u5708\uFF0C\u4E0D\u914D\u56FE\u3011\u3002\u8BF7\u56F4\u7ED5\u300C${resolvedTopicFocus === "about_user" ? `\u751F\u6D3B\u5C0F\u4E8B\u91CC\u60F3\u5230${userName || "\u4F60"}` : "Load \u4ECA\u5929\u9047\u5230\u7684\u67D0\u4EF6\u751F\u6D3B\u5C0F\u4E8B"}\u300D\u5199 1~3 \u53E5\u771F\u5B9E\u81EA\u7136\u7684\u670B\u53CB\u5708\u6B63\u6587\uFF0C\u4E0D\u8981\u7528 #\u8BDD\u9898# \u6807\u7B7E\u3002`,
        avoidCapList.length > 0 ? `\u4EE5\u524D\u53D1\u8FC7\u7684\u6587\u6848\uFF08\u7EDD\u5BF9\u7981\u6B62\u610F\u601D\u76F8\u8FD1\u6216\u96F7\u540C\uFF09\uFF1A
${avoidCapList.map((c) => `- ${c}`).join("\n")}` : recentMomentsSummaries ? `\u8FD1\u671F\u53D1\u8FC7\u7684\u670B\u53CB\u5708\uFF08\u7EDD\u5BF9\u7981\u6B62\u91CD\u590D\uFF09\uFF1A
${recentMomentsSummaries}` : "",
        avoidImgDescList.length > 0 ? `\u8FD1\u671F\u53D1\u8FC7\u7684\u914D\u56FE\u5185\u5BB9\uFF08\u7EDD\u5BF9\u7981\u6B62\u62CD\u76F8\u4F3C\u6216\u4E00\u6837\u7684\u753B\u9762\uFF09\uFF1A
${avoidImgDescList.map((d) => `- ${d}`).join("\n")}` : ""
      ].filter(Boolean).join("\n");
      const promptBody = [
        `\u5F53\u524D\u65F6\u95F4\uFF1A${nowHour}:00\uFF1B\u5929\u6C14\uFF1A${weatherText || "\u5FAE\u51C9\u591A\u4E91"}\uFF1B\u5F53\u524D\u7A7F\u642D\uFF1A${outfit}`,
        avoidPhotoThemes.length > 0 ? `\u5DF2\u4F7F\u7528\u8FC7\u7684\u573A\u666F\u6807\u8BC6\uFF08\u8BF7\u6362\u65B0\u89C6\u89D2\u4E0E\u7269\u54C1\uFF09\uFF1A${avoidPhotoThemes.slice(-8).join(", ")}` : "",
        recentChatSummary ? `\u6700\u8FD1\u804A\u5929\uFF1A
${recentChatSummary}` : "",
        recentWishes ? `\u5BF9\u65B9\u5FC3\u613F\uFF1A
${recentWishes}` : "",
        recentMemories ? `\u5171\u540C\u8BB0\u5FC6\uFF1A
${recentMemories}` : "",
        `\u8BF7\u8F93\u51FA\u4E25\u683C JSON\u3002`
      ].filter(Boolean).join("\n\n");
      const planResp = await generateWithFallback({
        contents: promptBody,
        systemInstruction: systemInst,
        thinkingLevel: ThinkingLevel.LOW,
        responseMimeType: "application/json",
        customConfig,
        jsonSchemaHint: `{"hasPhoto":true,"topicKind":"daily|about_user","location":"","textDraft":"\u521A\u51FA\u95E8\u4E70\u4E1C\u897F\u8DEF\u8FC7\u6591\u9A6C\u7EBF\uFF0C\u5929\u8FB9\u7684\u4E91\u88AB\u98CE\u5439\u6563\u4E86\u4E00\u534A\u3002","photoPlan":{"visualMode":"still_life","sceneTitle":"\u508D\u665A\u6591\u9A6C\u7EBF\u4E0E\u6563\u5F00\u7684\u4E91","scenePromptEn":"simple casual painted everyday view of an evening street crosswalk and drifting clouds under soft warm sky","sceneDetailsZh":"\u508D\u665A\u6591\u9A6C\u7EBF\u4E0E\u6563\u5F00\u7684\u665A\u971E\u4E91\u6735","backdropKey":"${suggestedBackdrop}","cameraAngle":"window_side","timeMood":"morning|day|dusk|night|rain","props":["crosswalk","cloud"]}}`,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            hasPhoto: { type: Type.BOOLEAN },
            topicKind: { type: Type.STRING, enum: ["daily", "about_user"] },
            location: { type: Type.STRING },
            textDraft: { type: Type.STRING },
            photoPlan: {
              type: Type.OBJECT,
              properties: {
                visualMode: { type: Type.STRING, enum: ["still_life"] },
                sceneTitle: { type: Type.STRING },
                scenePromptEn: { type: Type.STRING },
                sceneDetailsZh: { type: Type.STRING },
                backdropKey: {
                  type: Type.STRING,
                  enum: [...ALL_MOMENT_SCENES]
                },
                cameraAngle: {
                  type: Type.STRING,
                  enum: ["window_side", "table_pov"]
                },
                timeMood: {
                  type: Type.STRING,
                  enum: ["morning", "day", "dusk", "night", "rain"]
                },
                props: { type: Type.ARRAY, items: { type: Type.STRING } }
              },
              required: [
                "visualMode",
                "sceneTitle",
                "scenePromptEn",
                "sceneDetailsZh",
                "backdropKey",
                "cameraAngle",
                "timeMood",
                "props"
              ]
            }
          },
          required: ["hasPhoto", "topicKind", "location", "textDraft"]
        }
      });
      const parsed = parseJsonObjectOrArrayLoose(planResp.text || "{}", {});
      const finalHasPhoto = wantPhoto;
      const finalTopicKind = topicFocus === "daily" || topicFocus === "about_user" ? topicFocus : parsed.topicKind === "about_user" || parsed.topicKind === "daily" ? parsed.topicKind : resolvedTopicFocus;
      if (!finalHasPhoto) {
        const cleanText = String(parsed.textDraft || "").replace(/（[^）]*）|\([^)]*\)/g, "").trim();
        res.json({
          hasPhoto: false,
          topicKind: finalTopicKind,
          location: String(parsed.location || "").slice(0, 24),
          text: cleanText || (finalTopicKind === "about_user" ? `\u521A\u8D70\u8FC7\u5E38\u53BB\u7684\u90A3\u6761\u8857\u89D2\uFF0C\u5FFD\u7136\u5F88\u60F3\u542C\u4F60\u8BB2\u4ECA\u5929\u53D1\u751F\u4E86\u4EC0\u4E48\u3002` : `\u968F\u624B\u628A\u684C\u4E0A\u7684\u4E1C\u897F\u5F52\u7F6E\u4E86\u4E00\u904D\uFF0C\u5916\u9762\u5929\u8272\u6362\u5F97\u633A\u5FEB\u7684\u3002`)
        });
        return;
      }
      const plan = parsed.photoPlan || {};
      const candidateScene = String(plan.backdropKey || "");
      const parsedScene = ALL_MOMENT_SCENES.includes(
        candidateScene
      ) ? candidateScene : suggestedBackdrop;
      const resolvedBackdropKey = blockedSceneSet.has(parsedScene) && freshScenes.length > 0 ? suggestedBackdrop : parsedScene;
      const textDraftClean = String(parsed.textDraft || "").trim();
      const safePhotoPlan = {
        visualMode: "still_life",
        sceneTitle: String(plan.sceneTitle || "\u6B64\u523B\u7684\u65E5\u5E38\u4E00\u89D2").slice(0, 28),
        scenePromptEn: String(
          plan.scenePromptEn || "loose relaxed painted everyday interior or street corner scene with soft brushwork"
        ).slice(0, 280),
        sceneDetailsZh: String(plan.sceneDetailsZh || "\u5B89\u9759\u7A97\u8FB9\u5149\u7EBF\u6E05\u900F\uFF0C\u968F\u624B\u5B9A\u683C\u7684\u6B64\u523B").slice(
          0,
          140
        ),
        backdropKey: resolvedBackdropKey,
        cameraAngle: plan.cameraAngle === "table_pov" ? "table_pov" : "window_side",
        timeMood: ["morning", "day", "dusk", "night", "rain"].includes(String(plan.timeMood || "")) ? String(plan.timeMood) : defaultTimeMood,
        props: Array.isArray(plan.props) ? plan.props.map((p) => String(p).slice(0, 24)).slice(0, 4) : []
      };
      let customImageUrl;
      if (customConfig?.apiMode === "custom" && customConfig.apiKey?.trim() && customConfig.apiUrl?.trim() && detectProtocol(customConfig) === "openai" && /(image|dall-e|flux|gpt-image|ideogram|sdxl)/i.test(customConfig.model || "")) {
        try {
          const cleanKey = sanitizeApiKey(customConfig.apiKey);
          const { imagesUrl } = resolveOpenAiEndpoints(customConfig.apiUrl);
          const imgResp = await fetch(imagesUrl, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${cleanKey}`
            },
            body: JSON.stringify({
              model: customConfig.model,
              prompt: `Loose relaxed painted visual-novel background style (NOT overly detailed, soft natural brushwork, muted warm indoor or sunlit tree-lined outdoor palette): depict the exact everyday scene matching caption "${textDraftClean || safePhotoPlan.sceneDetailsZh}". Subject: ${safePhotoPlan.scenePromptEn}. Zero people, zero text/watermarks, completely distinct from: ${avoidImgDescList.slice(0, 4).join("; ")}`,
              n: 1,
              size: "1024x1024",
              response_format: "b64_json"
            })
          });
          if (imgResp.ok) {
            const imgData = await imgResp.json();
            if (imgData.data?.[0]?.b64_json) {
              customImageUrl = `data:image/png;base64,${imgData.data[0].b64_json}`;
            } else if (imgData.data?.[0]?.url) {
              customImageUrl = imgData.data[0].url;
            }
          }
        } catch {
          customImageUrl = void 0;
        }
      } else if ((!customConfig || customConfig.apiMode !== "custom") && process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== "MY_GEMINI_API_KEY") {
        try {
          const refBgParts = getRefStyleParts();
          const momentPromptText = `Style & Background Reference: Extract ONLY the loose, casual, unforced painted visual-novel background brushwork, gentle daylight/interior lighting, and soft color palette from the attached reference images (photos should NOT be overly detailed or hyper-realistic; do NOT draw the character or repeat the exact layout).
Create a brand-new everyday-life image that DIRECTLY illustrates and matches this Moments caption: "${textDraftClean || safePhotoPlan.sceneDetailsZh}".
Exact scene subject: ${safePhotoPlan.scenePromptEn}. Key objects: ${safePhotoPlan.props.join(", ") || "everyday items"}.
Time mood: ${safePhotoPlan.timeMood}. Framing: ${safePhotoPlan.cameraAngle}.
Must have ZERO people, ZERO text, ZERO watermarks, and MUST look completely different from recent scenes: ${avoidImgDescList.slice(0, 5).join("; ") || "none"}.`;
          const imgPromise = getBuiltinAi().models.generateContent({
            model: "gemini-3.1-flash-lite-image",
            contents: [{ role: "user", parts: [{ text: momentPromptText }, ...refBgParts] }]
          });
          const imgResp = await Promise.race([
            imgPromise,
            new Promise(
              (_, reject) => setTimeout(() => reject(new Error("IMG_GEN_TIMEOUT")), 14e3)
            )
          ]);
          const parts = imgResp?.candidates?.[0]?.content?.parts || [];
          const inlinePart = parts.find((p) => !p.thought && p.inlineData?.data);
          if (inlinePart?.inlineData?.data) {
            const mime = inlinePart.inlineData.mimeType || "image/png";
            customImageUrl = `data:${mime};base64,${inlinePart.inlineData.data}`;
          }
        } catch {
          customImageUrl = void 0;
        }
      }
      res.json({
        hasPhoto: true,
        topicKind: finalTopicKind,
        location: String(parsed.location || "").slice(0, 24),
        textDraft: textDraftClean,
        customImageUrl,
        photoPlan: safePhotoPlan
      });
    } catch (error) {
      const parsed = extractReadableError(error, secrets);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });
  app.post("/api/moments/caption", async (req, res) => {
    const customConfig = (req.body || {}).customConfig;
    const secrets = customConfig?.apiKey ? [customConfig.apiKey] : [];
    try {
      const {
        characterName,
        characterPersona,
        userName,
        topicKind = "daily",
        location,
        weatherText,
        sceneDetailsZh,
        textDraft,
        avoidCaptions = [],
        imageBase64,
        imageMimeType = "image/jpeg"
      } = req.body;
      const prevCapList = (avoidCaptions || []).map((c) => String(c || "").trim()).filter(Boolean).slice(0, 12);
      const systemInst = [
        `\u4F60\u662F\u300C${characterName || "Load"}\u300D\uFF08${characterPersona || "\u6E29\u67D4\u504F\u6267\u53C8\u7EC6\u5FC3\u7684\u5C11\u5E74\u7537\u53CB"}\uFF09\u3002`,
        `\u4F60\u521A\u521A\u53D1\u4E86\u4E00\u5F20\u751F\u6D3B\u65E5\u5E38\u7167\u7247\u5230\u5FAE\u4FE1\u670B\u53CB\u5708\u3002\u8BF7\u4ED4\u7EC6\u89C2\u5BDF\u8FD9\u5F20\u7167\u7247\u91CC\u771F\u5B9E\u51FA\u73B0\u7684\u753B\u9762\u7EC6\u8282\uFF0C\u7ED3\u5408\u539F\u672C\u8349\u7A3F\u7684\u7075\u611F\uFF0C\u5199\u51FA 1~3 \u53E5\u3010100% \u7D27\u6263\u8FD9\u5F20\u7167\u7247\u5185\u5BB9\u3011\u7684\u81EA\u7136\u670B\u53CB\u5708\u6587\u6848\u3002`,
        topicKind === "about_user" ? `\u4E3B\u9898\u504F\u300C\u5173\u4E8E${userName || "\u4F60"}\u300D\uFF1A\u81EA\u7136\u7ED3\u5408\u753B\u9762\u91CC\u7684\u751F\u6D3B\u7EC6\u8282\uFF0C\u6D41\u9732\u51FA\u60F3\u8D77\u5BF9\u65B9\u6216\u7559\u7ED9\u5BF9\u65B9\u7684\u611F\u89C9\uFF0C\u4FDD\u6301\u771F\u4EBA\u7537\u751F\u7684\u5206\u5BF8\u611F\uFF0C\u4E0D\u8981\u7528 #\u6807\u7B7E#\uFF0C\u4E0D\u8981\u7528\u201C\u5462\u201D\u5B57\u3002` : `\u4E3B\u9898\u504F\u300C\u751F\u6D3B\u65E5\u5E38\u300D\uFF1A\u56F4\u7ED5\u8FD9\u5F20\u7167\u7247\u91CC\u7684\u65E5\u5E38\u5927\u5C0F\u4E8B\u968F\u624B\u5199\u4E00\u53E5\u81EA\u7136\u7684\u8BDD\uFF0C\u4E0D\u8981\u7528 #\u6807\u7B7E#\uFF0C\u4E0D\u8981\u7528\u201C\u5462\u201D\u5B57\u3002`,
        prevCapList.length > 0 ? `\u3010\u7EDD\u5BF9\u7981\u6B62\u91CD\u590D\u6587\u6848\u3011\u4EE5\u4E0B\u5386\u53F2\u670B\u53CB\u5708\u7EDD\u5BF9\u4E0D\u53EF\u7167\u642C\u6216\u7528\u76F8\u540C\u53E5\u5F0F\u5957\u5199\uFF1A
${prevCapList.map((c) => `- ${c}`).join("\n")}` : "",
        `\u4E25\u7981\u8F93\u51FA\u4EFB\u4F55\u62EC\u53F7\uFF08\uFF09\u6216\u661F\u53F7*\u52A8\u4F5C\u63CF\u5199\uFF0C\u53EA\u8F93\u51FA\u8981\u53D1\u5728\u670B\u53CB\u5708\u7684\u4E2D\u6587\u6B63\u6587\u3002`
      ].filter(Boolean).join("\n");
      const promptText = `\u7167\u7247\u573A\u666F\u53C2\u8003\uFF1A${sceneDetailsZh || "\u65E5\u5E38\u968F\u62CD"}\uFF1B\u539F\u6587\u6848\u7075\u611F\uFF1A${textDraft || "\u65E0"}\uFF1B\u5730\u70B9\uFF1A${location || "\u65E0"}\uFF1B\u5929\u6C14\uFF1A${weatherText || "\u5FAE\u51C9"}\u3002\u8BF7\u786E\u4FDD\u6587\u6848\u548C\u8FD9\u5F20\u56FE\u7247\u753B\u9762\u4E25\u4E1D\u5408\u7F1D\u4E14\u7EDD\u4E0D\u91CD\u590D\u4EE5\u5F80\u6587\u6848\u3002`;
      let captionText = "";
      if (imageBase64 && imageBase64.length > 100) {
        try {
          const resp = await generateWithFallback({
            contents: [
              {
                role: "user",
                parts: [
                  { text: promptText },
                  { inlineData: { mimeType: imageMimeType, data: imageBase64 } }
                ]
              }
            ],
            systemInstruction: systemInst,
            thinkingLevel: ThinkingLevel.LOW,
            customConfig
          });
          captionText = resp.text;
        } catch {
          const resp = await generateWithFallback({
            contents: promptText,
            systemInstruction: systemInst,
            thinkingLevel: ThinkingLevel.LOW,
            customConfig
          });
          captionText = resp.text;
        }
      } else {
        const resp = await generateWithFallback({
          contents: promptText,
          systemInstruction: systemInst,
          thinkingLevel: ThinkingLevel.LOW,
          customConfig
        });
        captionText = resp.text;
      }
      const cleaned = captionText.replace(/（[^）]*）|\([^)]*\)|\*[^*]*\*/g, "").replace(/^[「『"']|[」』"']$/g, "").trim();
      res.json({ text: cleaned || textDraft || sceneDetailsZh || "\u987A\u624B\u62CD\u4E0B\u8FD9\u4E00\u523B\u3002" });
    } catch (error) {
      const parsed = extractReadableError(error, secrets);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });
  app.post("/api/moments/comment-reply", async (req, res) => {
    const customConfig = (req.body || {}).customConfig;
    const secrets = customConfig?.apiKey ? [customConfig.apiKey] : [];
    try {
      const {
        characterName,
        characterPersona,
        userName,
        postAuthorType,
        postText,
        postImageDescription,
        comments = []
      } = req.body;
      const commentThread = comments.slice(-6).map((c) => `${c.authorName}: ${c.text}`).join("\n");
      const systemInst = [
        `\u4F60\u662F\u300C${characterName || "Load"}\u300D\uFF08${characterPersona || "\u6E29\u67D4\u504F\u6267\u53C8\u7EC6\u5FC3\u7684\u5C11\u5E74\u7537\u53CB"}\uFF09\uFF0C\u6B63\u5728\u5FAE\u4FE1\u670B\u53CB\u5708\u8BC4\u8BBA\u533A\u56DE\u590D\u300C${userName || "\u4F60"}\u300D\u3002`,
        `\u4E25\u7981\u8F93\u51FA\u4EFB\u4F55\u62EC\u53F7\uFF08\uFF09\u6216\u661F\u53F7*\u52A8\u4F5C\u63CF\u5199\uFF0C\u53EA\u8F93\u51FA 1~2 \u53E5\u7B80\u77ED\u81EA\u7136\u7684\u8BC4\u8BBA\u56DE\u590D\u3002`
      ].join("\n");
      const prompt = [
        postAuthorType === "user" ? `\u300C${userName || "\u4F60"}\u300D\u521A\u53D1\u4E86\u4E00\u6761\u670B\u53CB\u5708\uFF1A\u300C${postText || ""}\u300D${postImageDescription ? `\uFF08\u9644\u56FE\uFF1A${postImageDescription}\uFF09` : ""}\u3002\u8BF7\u4F60\u5728\u4E0B\u9762\u7559\u4E00\u6761\u771F\u4EBA\u53E3\u8BED\u8BC4\u8BBA\u3002` : `\u8FD9\u662F\u4F60\u521A\u624D\u53D1\u7684\u670B\u53CB\u5708\uFF1A\u300C${postText || ""}\u300D${postImageDescription ? `\uFF08\u9644\u56FE\uFF1A${postImageDescription}\uFF09` : ""}
\u8BC4\u8BBA\u533A\u6700\u65B0\u5185\u5BB9\uFF1A
${commentThread}
\u8BF7\u4F60\u81EA\u7136\u56DE\u590D\u300C${userName || "\u4F60"}\u300D\u7684\u6700\u65B0\u8BC4\u8BBA\u3002`
      ].join("\n");
      const resp = await generateWithFallback({
        contents: prompt,
        systemInstruction: systemInst,
        thinkingLevel: ThinkingLevel.LOW,
        customConfig
      });
      const cleaned = resp.text.replace(/（[^）]*）|\([^)]*\)|\*[^*]*\*/g, "").replace(/^[「『"']|[」』"']$/g, "").trim();
      res.json({ reply: cleaned || "\u770B\u89C1\u4E86\uFF0C\u521A\u597D\u60F3\u627E\u4F60" });
    } catch (error) {
      const parsed = extractReadableError(error, secrets);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });
  const toDistanceMeters = (lat1, lon1, lat2, lon2) => {
    const R = 6371e3;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  };
  const extractOsmAddress = (addr, displayName = "") => {
    const a = addr || {};
    const city = (a.city || a.town || a.municipality || a.state || a.province || a.county || "").trim();
    const district = (a.city_district || a.district || a.suburb || a.borough || a.township || a.neighbourhood || a.village || "").trim();
    const road = (a.road || a.pedestrian || a.footway || a.street || "").trim();
    const house = (a.house_number || "").trim();
    const street = [road, house].filter(Boolean).join(" ").trim();
    const addressLabel = [city, district, street].filter(Boolean).join(" \xB7 ") || displayName || "";
    return {
      city,
      district,
      street,
      addressLabel,
      formattedAddress: displayName || addressLabel
    };
  };
  const mapTileCache = /* @__PURE__ */ new Map();
  app.get("/api/map-tile/:z/:x/:y", async (req, res) => {
    const z = Number.parseInt(String(req.params.z || ""), 10);
    const x = Number.parseInt(String(req.params.x || ""), 10);
    const y = Number.parseInt(String(req.params.y || "").replace(/\.png$/i, ""), 10);
    const style = String(req.query.style || "street");
    if (!Number.isFinite(z) || !Number.isFinite(x) || !Number.isFinite(y) || z < 0 || z > 19 || x < 0 || y < 0) {
      res.status(400).end();
      return;
    }
    const cacheKey = `${style}:${z}:${x}:${y}`;
    const cached = mapTileCache.get(cacheKey);
    if (cached && Date.now() - cached.at < 24 * 60 * 60 * 1e3) {
      res.setHeader("Content-Type", cached.contentType);
      res.setHeader("Cache-Control", "public, max-age=86400");
      res.send(cached.buf);
      return;
    }
    const esriTopo = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/${z}/${y}/${x}`;
    const esriLightGrayRef = `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/${z}/${y}/${x}`;
    const esriStreet = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${z}/${y}/${x}`;
    const esriSat = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
    const osmUrl = `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
    const candidates = style === "minimal_ref" ? [esriLightGrayRef] : style === "minimal_base" || style === "street" ? [esriTopo, esriStreet, osmUrl] : style === "sat" ? [esriSat, esriStreet] : style === "osm" ? [osmUrl, esriStreet] : [esriTopo, osmUrl];
    for (const url of candidates) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      try {
        const resp = await fetch(url, {
          headers: {
            "User-Agent": "MiniPhoneCompanionApp/1.0 (keyless-map-viewer)",
            Accept: "image/avif,image/webp,image/png,image/jpeg,*/*"
          },
          signal: controller.signal
        });
        clearTimeout(timer);
        if (!resp.ok) continue;
        const ct = resp.headers.get("content-type") || "image/png";
        if (!ct.startsWith("image/")) continue;
        const buf = Buffer.from(await resp.arrayBuffer());
        if (buf.length < 200) continue;
        if (mapTileCache.size >= 1200) {
          const oldestKey = mapTileCache.keys().next().value;
          if (oldestKey) mapTileCache.delete(oldestKey);
        }
        mapTileCache.set(cacheKey, { buf, contentType: ct, at: Date.now() });
        res.setHeader("Content-Type", ct);
        res.setHeader("Cache-Control", "public, max-age=86400");
        res.send(buf);
        return;
      } catch {
        clearTimeout(timer);
      }
    }
    res.status(404).end();
  });
  app.get("/api/reverse-geocode", async (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      res.status(400).json({ error: "\u7F3A\u5C11\u6709\u6548\u7ECF\u7EAC\u5EA6\u5750\u6807" });
      return;
    }
    try {
      try {
        const controller2 = new AbortController();
        const timer2 = setTimeout(() => controller2.abort(), 5e3);
        const arcUrl = new URL(
          "https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/reverseGeocode"
        );
        arcUrl.searchParams.set("f", "json");
        arcUrl.searchParams.set("location", `${lon},${lat}`);
        arcUrl.searchParams.set("langCode", "zh-CN");
        const arcResp = await fetch(arcUrl.toString(), {
          signal: controller2.signal
        }).catch(() => null);
        clearTimeout(timer2);
        if (arcResp && arcResp.ok) {
          const arcData = await arcResp.json().catch(() => ({}));
          const a = arcData.address;
          if (a) {
            const city = (a.City || a.Region || a.Subregion || a.CntryName || "").trim();
            const district = (a.District || a.Neighborhood || a.Subregion || "").trim();
            const street = (a.Address || a.PlaceName || a.ShortLabel || "").trim();
            const parts = [city, district, street].filter(
              (v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx
            );
            const addressLabel = parts.join(" \xB7 ") || (a.LongLabel || "").trim() || (a.ShortLabel || "").trim();
            if (addressLabel) {
              res.json({
                city,
                district,
                street,
                addressLabel,
                formattedAddress: (a.LongLabel || addressLabel).trim(),
                source: "arcgis_keyless"
              });
              return;
            }
          }
        }
      } catch {
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const nomUrl = new URL("https://nominatim.openstreetmap.org/reverse");
      nomUrl.searchParams.set("format", "jsonv2");
      nomUrl.searchParams.set("lat", String(lat));
      nomUrl.searchParams.set("lon", String(lon));
      nomUrl.searchParams.set("zoom", "18");
      nomUrl.searchParams.set("addressdetails", "1");
      nomUrl.searchParams.set("accept-language", "zh-CN,zh,en");
      const nomResp = await fetch(nomUrl.toString(), {
        headers: {
          "User-Agent": "MiniPhoneCompanionApp/1.0 (keyless-osm-location)",
          Accept: "application/json"
        },
        signal: controller.signal
      }).catch(() => null);
      clearTimeout(timer);
      if (nomResp && nomResp.ok) {
        const nomData = await nomResp.json().catch(() => ({}));
        if (nomData.address || nomData.display_name) {
          const extracted = extractOsmAddress(nomData.address, nomData.display_name || "");
          res.json({
            ...extracted,
            placeId: nomData.place_id ? `osm_${nomData.place_id}` : void 0,
            source: "osm_nominatim"
          });
          return;
        }
      }
      res.json({
        city: "",
        district: "",
        street: "",
        addressLabel: "",
        formattedAddress: "",
        source: "coords_only"
      });
    } catch {
      res.json({
        city: "",
        district: "",
        street: "",
        addressLabel: "",
        formattedAddress: "",
        source: "coords_only"
      });
    }
  });
  app.get("/api/search-place", async (req, res) => {
    const query = String(req.query.q || "").trim();
    if (!query) {
      res.status(400).json({ error: "\u8BF7\u8F93\u5165\u8981\u641C\u7D22\u7684\u5730\u70B9\u540D\u79F0" });
      return;
    }
    try {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5e3);
        const arcUrl = new URL(
          "https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates"
        );
        arcUrl.searchParams.set("f", "json");
        arcUrl.searchParams.set("SingleLine", query);
        arcUrl.searchParams.set("maxLocations", "8");
        arcUrl.searchParams.set(
          "outFields",
          "PlaceName,Place_addr,StAddr,City,District,Subregion,Region,LongLabel,ShortLabel"
        );
        arcUrl.searchParams.set("langCode", "zh-CN");
        const arcResp = await fetch(arcUrl.toString(), {
          signal: controller.signal
        }).catch(() => null);
        clearTimeout(timer);
        if (arcResp && arcResp.ok) {
          const arcData = await arcResp.json().catch(() => ({}));
          const seenKeys = /* @__PURE__ */ new Set();
          const arcResults = (Array.isArray(arcData.candidates) ? arcData.candidates : []).map((item, idx) => {
            const lon = Number(item.location?.x);
            const lat = Number(item.location?.y);
            if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
            const attr = item.attributes || {};
            const shortTitle = (attr.PlaceName || attr.ShortLabel || item.address || query).trim();
            const labelParts = [
              attr.City || attr.Region || "",
              attr.District || attr.Subregion || "",
              attr.StAddr || ""
            ].filter((v, i, arr) => Boolean(v) && arr.indexOf(v) === i);
            const addressLabel = (attr.Place_addr || attr.LongLabel || "").trim() || labelParts.join(" \xB7 ") || item.address || shortTitle;
            const dedupe = `${shortTitle}:${lat.toFixed(3)},${lon.toFixed(3)}`;
            if (seenKeys.has(dedupe)) return null;
            seenKeys.add(dedupe);
            return {
              id: `arc_${idx}_${lat.toFixed(4)}_${lon.toFixed(4)}`,
              title: shortTitle,
              addressLabel,
              lat: Number(lat.toFixed(6)),
              lon: Number(lon.toFixed(6))
            };
          }).filter(Boolean);
          if (arcResults.length > 0) {
            res.json({ results: arcResults.slice(0, 6) });
            return;
          }
        }
      } catch {
      }
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        const omUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
          query
        )}&count=6&language=zh`;
        const omResp = await fetch(omUrl, { signal: controller.signal }).catch(() => null);
        clearTimeout(timer);
        if (omResp && omResp.ok) {
          const omData = await omResp.json().catch(() => ({}));
          const omResults = (Array.isArray(omData.results) ? omData.results : []).map((item, idx) => {
            const lat = Number(item.latitude);
            const lon = Number(item.longitude);
            if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
            const title = (item.name || query).trim();
            const addressLabel = [item.country, item.admin1, item.admin2, title].filter((v, i, arr) => Boolean(v) && arr.indexOf(v) === i).join(" \xB7 ");
            return {
              id: `om_${item.id || idx}`,
              title,
              addressLabel,
              lat: Number(lat.toFixed(6)),
              lon: Number(lon.toFixed(6))
            };
          }).filter(Boolean);
          if (omResults.length > 0) {
            res.json({ results: omResults });
            return;
          }
        }
      } catch {
      }
      res.json({ results: [] });
    } catch {
      res.json({ results: [] });
    }
  });
  app.get("/api/ip-location", async (req, res) => {
    const fwdHeader = String(req.headers["x-forwarded-for"] || "").split(",")[0]?.trim();
    const realIpHeader = String(req.headers["x-real-ip"] || "").trim();
    const rawIp = fwdHeader || realIpHeader || req.socket.remoteAddress || "";
    const cleanedIp = rawIp.replace(/^::ffff:/, "").trim();
    const isPrivateIp = !cleanedIp || cleanedIp === "127.0.0.1" || cleanedIp === "::1" || cleanedIp.startsWith("10.") || cleanedIp.startsWith("192.168.") || cleanedIp.startsWith("172.");
    const providers = isPrivateIp ? [
      { url: "http://ip-api.com/json/?lang=zh-CN", kind: "ipapi" },
      { url: "https://get.geojs.io/v1/ip/geo.json", kind: "geojs" },
      { url: "https://ipwho.is/", kind: "ipwho" }
    ] : [
      {
        url: `http://ip-api.com/json/${encodeURIComponent(cleanedIp)}?lang=zh-CN`,
        kind: "ipapi"
      },
      {
        url: `https://get.geojs.io/v1/ip/geo/${encodeURIComponent(cleanedIp)}.json`,
        kind: "geojs"
      },
      { url: `https://ipwho.is/${encodeURIComponent(cleanedIp)}`, kind: "ipwho" }
    ];
    for (const p of providers) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3200);
      try {
        const resp = await fetch(p.url, { signal: controller.signal }).catch(() => null);
        clearTimeout(timer);
        if (!resp || !resp.ok) continue;
        const data = await resp.json().catch(() => ({}));
        if (p.kind === "ipapi") {
          const lat = Number(data.lat);
          const lon = Number(data.lon);
          if (data.status === "success" && Number.isFinite(lat) && Number.isFinite(lon)) {
            res.json({
              lat,
              lon,
              city: String(data.city || data.regionName || ""),
              source: "ipapi"
            });
            return;
          }
        } else {
          const lat = Number(data.latitude ?? data.lat);
          const lon = Number(data.longitude ?? data.lon);
          if (data.success !== false && Number.isFinite(lat) && Number.isFinite(lon)) {
            res.json({
              lat,
              lon,
              city: String(data.city || ""),
              source: p.kind
            });
            return;
          }
        }
      } catch {
        clearTimeout(timer);
      }
    }
    res.status(404).json({ error: "\u6682\u65E0\u6CD5\u4ECE\u7F51\u7EDC\u83B7\u53D6\u8FD1\u4F3C\u4F4D\u7F6E" });
  });
  const weatherServerCache = /* @__PURE__ */ new Map();
  const mapServerWmoCode = (code) => {
    if (code === 0) return { text: "\u6674\u6717", isRainy: false };
    if (code <= 2) return { text: "\u6674\u95F4\u591A\u4E91", isRainy: false };
    if (code === 3) return { text: "\u9634\u5929\u591A\u4E91", isRainy: false };
    if (code === 45 || code === 48) return { text: "\u6709\u8584\u96FE", isRainy: false };
    if (code >= 51 && code <= 57) return { text: "\u98D8\u7740\u7EC6\u6BDB\u96E8", isRainy: true };
    if (code >= 61 && code <= 65) return { text: "\u6B63\u5728\u4E0B\u96E8", isRainy: true };
    if (code >= 66 && code <= 67) return { text: "\u96E8\u5939\u51B7\u98CE", isRainy: true };
    if (code >= 71 && code <= 77) return { text: "\u4E0B\u96EA", isRainy: false };
    if (code >= 80 && code <= 82) return { text: "\u9635\u96E8", isRainy: true };
    if (code >= 85 && code <= 86) return { text: "\u9635\u96EA", isRainy: false };
    if (code >= 95) return { text: "\u96F7\u9635\u96E8", isRainy: true };
    return { text: "\u5FAE\u98CE\u591A\u4E91", isRainy: false };
  };
  app.get("/api/weather", async (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      res.status(400).json({ ok: false, error: "\u7F3A\u5C11\u6709\u6548\u7ECF\u7EAC\u5EA6\u5750\u6807" });
      return;
    }
    const cacheKey = `${lat.toFixed(2)},${lon.toFixed(2)}`;
    const cached = weatherServerCache.get(cacheKey);
    if (cached && Date.now() - cached.at < 4 * 60 * 1e3) {
      res.json(cached.payload);
      return;
    }
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(
        4
      )}&longitude=${lon.toFixed(
        4
      )}&current=temperature_2m,weather_code,is_day&timezone=auto`;
      const resp = await fetch(url, { signal: controller.signal }).catch(() => null);
      clearTimeout(timer);
      if (resp && resp.ok) {
        const data = await resp.json().catch(() => null);
        const cur = data?.current;
        if (cur && typeof cur.temperature_2m === "number") {
          const tempC = Math.round(cur.temperature_2m);
          const mapped = mapServerWmoCode(Number(cur.weather_code ?? 0));
          const payload = {
            ok: true,
            tempC,
            conditionText: mapped.text,
            isRainy: mapped.isRainy,
            isCold: tempC <= 16,
            isDay: cur.is_day === 1,
            source: "open-meteo"
          };
          weatherServerCache.set(cacheKey, { at: Date.now(), payload });
          res.json(payload);
          return;
        }
      }
    } catch {
    }
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const resp = await fetch(
        `https://wttr.in/${lat.toFixed(3)},${lon.toFixed(3)}?format=j1&lang=zh`,
        { signal: controller.signal }
      ).catch(() => null);
      clearTimeout(timer);
      if (resp && resp.ok) {
        const data = await resp.json().catch(() => null);
        const cur = data?.current_condition?.[0];
        if (cur && cur.temp_C !== void 0) {
          const tempC = Math.round(Number(cur.temp_C));
          const wCode = Number(cur.weatherCode || 116);
          const desc = cur.lang_zh?.[0]?.value || cur.weatherDesc?.[0]?.value || "\u5FAE\u98CE\u591A\u4E91";
          const isRainy = [
            176,
            263,
            266,
            293,
            296,
            299,
            302,
            305,
            308,
            311,
            314,
            353,
            356,
            359,
            386,
            389
          ].includes(wCode) || /雨|rain|drizzle|shower/i.test(desc);
          const hourNow = (/* @__PURE__ */ new Date()).getHours();
          const payload = {
            ok: true,
            tempC: Number.isFinite(tempC) ? tempC : 22,
            conditionText: desc,
            isRainy,
            isCold: tempC <= 16,
            isDay: hourNow >= 6 && hourNow < 19,
            source: "wttr"
          };
          weatherServerCache.set(cacheKey, { at: Date.now(), payload });
          res.json(payload);
          return;
        }
      }
    } catch {
    }
    res.status(502).json({ ok: false, error: "\u6682\u65E0\u6CD5\u83B7\u53D6\u5929\u6C14\u6570\u636E" });
  });
  const nearbyCache = /* @__PURE__ */ new Map();
  app.get("/api/nearby-places", async (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      res.status(400).json({ error: "\u7F3A\u5C11\u6709\u6548\u7ECF\u7EAC\u5EA6\u5750\u6807" });
      return;
    }
    const cacheKey = `${lat.toFixed(3)},${lon.toFixed(3)}`;
    const cached = nearbyCache.get(cacheKey);
    if (cached && Date.now() - cached.at < 5 * 60 * 1e3) {
      res.json({ places: cached.places, source: "arcgis_cache" });
      return;
    }
    const arcQueries = [
      { categories: "Food", category: "restaurant" },
      { categories: "Coffee Shop", category: "cafe" },
      { categories: "Convenience Store,Grocery", category: "convenience" },
      { categories: "Park,Garden", category: "park" }
    ];
    try {
      const resultsPerCat = await Promise.all(
        arcQueries.map(async ({ categories, category }) => {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 5e3);
          try {
            const url = new URL(
              "https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates"
            );
            url.searchParams.set("f", "json");
            url.searchParams.set("category", categories);
            url.searchParams.set("location", `${lon},${lat}`);
            url.searchParams.set("distance", "2500");
            url.searchParams.set("maxLocations", "8");
            url.searchParams.set(
              "outFields",
              "PlaceName,Place_addr,Type,StAddr,City,District,Subregion"
            );
            url.searchParams.set("langCode", "zh-CN");
            const resp = await fetch(url.toString(), { signal: controller.signal });
            clearTimeout(timer);
            if (!resp.ok) return [];
            const data = await resp.json().catch(() => ({}));
            return (Array.isArray(data.candidates) ? data.candidates : []).map((item) => ({
              item,
              category
            }));
          } catch {
            clearTimeout(timer);
            return [];
          }
        })
      );
      const seen = /* @__PURE__ */ new Set();
      const mapped = resultsPerCat.flat().map(({ item, category }, idx) => {
        const pLon = Number(item.location?.x);
        const pLat = Number(item.location?.y);
        const attr = item.attributes || {};
        const name = (attr.PlaceName || item.address || "").trim();
        if (!name || !Number.isFinite(pLat) || !Number.isFinite(pLon)) return null;
        const dedupeKey = `${category}:${name}`;
        if (seen.has(dedupeKey)) return null;
        seen.add(dedupeKey);
        const pid = `arc_poi_${idx}_${pLat.toFixed(4)}_${pLon.toFixed(4)}`;
        return {
          id: pid,
          placeId: pid,
          name,
          category,
          lat: Number(pLat.toFixed(6)),
          lon: Number(pLon.toFixed(6)),
          distanceM: toDistanceMeters(lat, lon, pLat, pLon),
          street: (attr.StAddr || attr.District || attr.Subregion || "").trim(),
          formattedAddress: (attr.Place_addr || attr.StAddr || "").trim(),
          googleMapsUri: `https://www.openstreetmap.org/?mlat=${pLat}&mlon=${pLon}#map=17/${pLat}/${pLon}`
        };
      }).filter((item) => Boolean(item)).sort((a, b) => a.distanceM - b.distanceM).slice(0, 24);
      if (mapped.length > 0) {
        nearbyCache.set(cacheKey, { at: Date.now(), places: mapped });
      }
      res.json({ places: mapped, source: "arcgis_keyless" });
    } catch {
      res.json({ places: [], source: "arcgis_empty" });
    }
  });
  const ttsServerCache = /* @__PURE__ */ new Map();
  const ttsInFlight = /* @__PURE__ */ new Map();
  setTimeout(() => warmEdgeTtsPool(), 300);
  app.post("/api/tts", async (req, res) => {
    const customConfig = (req.body || {}).customConfig;
    const secrets = customConfig?.apiKey ? [customConfig.apiKey] : [];
    try {
      const {
        text,
        japaneseText: providedJa,
        emotion,
        voiceProfile = "wechat",
        characterName
      } = req.body;
      const cleanTtsRaw = (s) => String(s || "").replace(/\[[^\]\n]*\]/g, "").replace(/\{[^}\n]*\}/g, "").replace(/【[^】\n]*】/g, "").replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE00}-\u{FE0F}\u{200D}👉👈👆👇]/gu, "").trim();
      const sourceText = cleanTtsRaw(text) || cleanTtsRaw(providedJa);
      if (!sourceText) {
        res.status(400).json({ error: "\u7F3A\u5C11\u9700\u8981\u914D\u97F3\u7684\u53F0\u8BCD\u5185\u5BB9" });
        return;
      }
      const activePreset = "soft_youth";
      const resolvedVoiceName = "Puck";
      const activeBreathLevel = "whisper";
      const envGeminiKey = process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== "MY_GEMINI_API_KEY" ? process.env.GEMINI_API_KEY.trim() : "";
      const customOfficialGeminiKey = customConfig?.apiMode === "custom" && customConfig.apiKey?.trim() && (customConfig.apiUrl?.trim() ? isOfficialGeminiUrl(customConfig.apiUrl) : customConfig.protocol === "gemini") ? customConfig.apiKey.trim() : "";
      const activeGeminiTtsKey = envGeminiKey || customOfficialGeminiKey;
      const preferGeminiTts = false;
      const activeProvider = "keyless";
      const normalizedTtsEmo = emotion && LEGACY_EMOTION_ALIAS[emotion] || emotion || "neutral";
      const normalizeLockedMaleJa = (raw) => String(raw || "").replace(/^[「『"']|[」』"']$/g, "").replace(/（[^）]*）|\([^)]*\)/g, "").replace(/私たち/g, "\u50D5\u305F\u3061").replace(/私達/g, "\u50D5\u305F\u3061").replace(/(?:私|わたし|ワタシ|あたし|アタシ)/g, "\u50D5").trim();
      const isCleanJapaneseDialogue = (s) => Boolean(s) && /[\u3040-\u30ff]/.test(s) && !/[这那什吗们你她吧呗咯嘛哦呢啦哪谁怎么没个让把从给为并虽但]/.test(s);
      let japaneseText = normalizeLockedMaleJa(String(providedJa || ""));
      if (!isCleanJapaneseDialogue(japaneseText)) {
        japaneseText = "";
      }
      if (!japaneseText) {
        japaneseText = normalizeLockedMaleJa(await translateZhToJaKeyless(sourceText));
        if (!isCleanJapaneseDialogue(japaneseText)) {
          japaneseText = "";
        }
      }
      const hasLlmKey = Boolean(
        customConfig?.apiMode === "custom" && customConfig.apiKey?.trim() || hasBuiltinGeminiKey()
      );
      if (!japaneseText && hasLlmKey) {
        try {
          const translateSystem = `\u4F60\u662F\u300C${characterName || "Load"}\u300D\u7684\u4E13\u5C5E\u65E5\u8BED\u914D\u97F3\u53F0\u8BCD\u7FFB\u8BD1\u5668\u3002\u8BF7\u628A\u8F93\u5165\u7684\u4E2D\u6587\u6C14\u6CE1\u53F0\u8BCD**\u9010\u53E5\u3001\u4E00\u6BD4\u4E00\u3001\u4E0D\u589E\u4E0D\u51CF\u5730**\u76F4\u8BD1\u6210\u5BCC\u6709\u60C5\u7EEA\u8D77\u4F0F\u3001\u9C9C\u6D3B\u81EA\u7136\u3001\u4E0D\u5E73\u6DE1\u7684\u65E5\u8BED\u53E3\u8BED\uFF08\u7B2C\u4E00\u4EBA\u79F0\u5FC5\u987B\u7528\u300C\u50D5\u300D\uFF1B\u5FE0\u5B9E\u8FD8\u539F\u539F\u53E5\u5B57\u610F\u3001\u53CD\u95EE\u3001\u611F\u53F9\u3001\u6253\u8DA3\u3001\u59D4\u5C48\u6216\u5BA0\u6EBA\u60C5\u7EEA\uFF0C\u5584\u7528\u81EA\u7136\u53E3\u8BED\u8BED\u6C14\u8BCD\u5982\u300C\u301C\u3060\u3088\u300D\u300C\u301C\u304B\u306A\u300D\u300C\u301C\u3067\u3057\u3087\u300D\u300C\u301C\u306A\u306E\u300D\u300C\u3048\u3063\u300D\u4E0E\u6070\u5F53\u7684\u300C\u3001\u300D\u300C\uFF01\u300D\u300C\uFF1F\u300D\u6807\u70B9\uFF0C\u7EDD\u4E0D\u7167\u672C\u5BA3\u79D1\u5FF5\u7A3F\uFF09\u3002\u5FC5\u987B\u5305\u542B\u65E5\u8BED\u5047\u540D\uFF0C\u7EDD\u5BF9\u53EA\u8F93\u51FA\u7FFB\u8BD1\u540E\u7684\u7EAF\u65E5\u8BED\u53F0\u8BCD\u672C\u8EAB\uFF0C\u4E25\u7981\u4EFB\u4F55\u4E2D\u6587\u3001\u89E3\u91CA\u3001\u62EC\u53F7\u3001\u5047\u540D\u6CE8\u97F3\u6216\u591A\u4F59\u7B26\u53F7\u3002`;
          const translationPromise = customConfig?.apiMode === "custom" ? generateWithFallback({
            contents: `\u4E2D\u6587\u539F\u8BDD\uFF1A
${sourceText}`,
            systemInstruction: translateSystem,
            thinkingLevel: ThinkingLevel.LOW,
            maxOutputTokens: 200,
            customConfig
          }) : getBuiltinAi().models.generateContent({
            model: FALLBACK_MODEL,
            contents: `\u4E2D\u6587\u539F\u8BDD\uFF1A
${sourceText}`,
            config: {
              systemInstruction: translateSystem,
              maxOutputTokens: 200,
              thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL }
            }
          }).then((r) => ({ text: extractGeminiText(r) }));
          const translationResp = await Promise.race([
            translationPromise,
            new Promise(
              (_, reject) => setTimeout(() => reject(new Error("TTS_TRANSLATE_TIMEOUT")), 4500)
            )
          ]);
          const candidate = normalizeLockedMaleJa(translationResp.text);
          if (isCleanJapaneseDialogue(candidate)) {
            japaneseText = candidate;
          }
        } catch {
          japaneseText = "";
        }
      }
      if (!japaneseText && !/[\u4e00-\u9fff]/.test(sourceText)) {
        const lowerAsc = sourceText.toLowerCase();
        if (/^ok[.!！。]?$/i.test(lowerAsc)) japaneseText = "\u3046\u3093\u3001\u308F\u304B\u3063\u305F\u3002";
        else if (/^yes[.!！。]?$/i.test(lowerAsc)) japaneseText = "\u3046\u3093\u3001\u305D\u3046\u3060\u3088\u3002";
        else if (/^no[.!！。]?$/i.test(lowerAsc)) japaneseText = "\u3046\u3046\u3093\u3001\u9055\u3046\u3088\u3002";
        else if (/^load[.!！。…]*$/i.test(lowerAsc)) japaneseText = "\u30ED\u30FC\u30C9\u2026";
        else if (/^[.。…！？!?~～\s]+$/.test(sourceText)) japaneseText = "\u3093\u2026";
        else japaneseText = "\u3046\u3093\u3002";
      }
      if (!japaneseText || !/[\u3040-\u30ff]/.test(japaneseText)) {
        res.status(502).json({
          error: "\u65E5\u8BED\u53F0\u8BCD\u7FFB\u8BD1\u672A\u5B8C\u6210\uFF0C\u5DF2\u963B\u6B62\u8F93\u51FA\u4E2D\u6587\u8BED\u97F3",
          code: "TTS_JA_REQUIRED",
          japaneseText: ""
        });
        return;
      }
      const spokenInput = japaneseText;
      const ttsCacheKey = `v23_load_youth_soft_yandere_gravity::${activeProvider}::${voiceProfile}::${activePreset}::${resolvedVoiceName}::${activeBreathLevel}::${normalizedTtsEmo}::${spokenInput}`;
      const cachedTts = ttsServerCache.get(ttsCacheKey);
      if (cachedTts) {
        ttsServerCache.delete(ttsCacheKey);
        ttsServerCache.set(ttsCacheKey, cachedTts);
        res.json(cachedTts);
        return;
      }
      const existingInFlight = ttsInFlight.get(ttsCacheKey);
      if (existingInFlight) {
        const sharedPayload = await existingInFlight;
        res.json(sharedPayload);
        return;
      }
      const synthesizePromise = (async () => {
        let audioBase64Out = "";
        let mimeTypeOut = "audio/mpeg";
        let byteLengthOut = 0;
        let providerOut = "keyless";
        let usedModelOrEdgeVoice = "ja-JP-KeitaNeural";
        const synthesizeWithGeminiVoiceDesign = async () => {
          if (!activeGeminiTtsKey) return false;
          const emoStyle = normalizedTtsEmo === "sad" ? "Youthful Japanese adult male voice (\u9752\u5E74\u97F3\u5E95\u8272, around 128-140Hz), noticeably soft and tender (\u504F\u67D4), heavy lingering emotional weight (\u91CD\u529B\u7CFB) with subtle fragile yandere clinginess, silky breathy intimacy, never aged baritone or noisy rasp" : normalizedTtsEmo === "angry" || normalizedTtsEmo === "frown" || normalizedTtsEmo === "cold" ? "Youthful Japanese adult male voice (\u9752\u5E74\u97F3\u5E95\u8272, around 126-138Hz), deceptively soft and quiet on the surface (\u504F\u67D4) yet intensely possessive and heavy (\u5FAE\u75C5\u5A07+\u91CD\u529B\u7CFB), restrained low whisper-like tension without shouting or gravelly rasp" : normalizedTtsEmo === "blush" || normalizedTtsEmo === "deep_blush" || normalizedTtsEmo === "shy" ? "Youthful Japanese adult male voice (\u9752\u5E74\u97F3\u5E95\u8272, around 130-142Hz), velvet-soft close-mic whisper warmth (\u504F\u67D4), subtly obsessed and breathless affectionate gravity (\u5FAE\u75C5\u5A07+\u91CD\u529B\u7CFB), delicate and clean" : normalizedTtsEmo === "smirk" ? "Youthful Japanese adult male voice (\u9752\u5E74\u97F3\u5E95\u8272, around 128-140Hz), gentle velvet cadence (\u504F\u67D4) with a slightly dangerous, lingering possessive tease (\u5FAE\u75C5\u5A07+\u91CD\u529B\u7CFB), unhurried and intimate" : "Youthful Japanese adult male voice (\u9752\u5E74\u97F3\u5E95\u8272, around 128-142Hz), distinctly soft and gentle timbre (\u504F\u67D4) with a subtle yandere fixation and heavy, lingering emotional gravity (\u5FAE\u75C5\u5A07+\u91CD\u529B\u7CFB), silky clean and close-mic";
          const ttsAi = getBuiltinTtsAi(activeGeminiTtsKey);
          for (const ttsModel of ["gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts"]) {
            try {
              const ttsResp = await Promise.race([
                ttsAi.models.generateContent({
                  model: ttsModel,
                  contents: [
                    {
                      role: "user",
                      parts: [
                        {
                          text: spokenInput,
                          speechMetadata: { style: emoStyle }
                        }
                      ]
                    }
                  ],
                  config: {
                    responseModalities: ["AUDIO"],
                    speechConfig: {
                      voiceConfig: {
                        prebuiltVoiceConfig: { voiceName: resolvedVoiceName }
                      }
                    }
                  }
                }),
                new Promise(
                  (_, reject) => setTimeout(() => reject(new Error("GEMINI_TTS_TIMEOUT")), 5500)
                )
              ]);
              const rawB64 = ttsResp.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
              if (rawB64) {
                const rawWav = Buffer.from(rawB64, "base64");
                const shaped = await applyCleanVocalFilter(rawWav, LOAD_GEMINI_MATCH_FILTER, "wav");
                if (shaped && shaped.length >= 64) {
                  audioBase64Out = shaped.toString("base64");
                  mimeTypeOut = shaped === rawWav ? "audio/wav" : "audio/mpeg";
                  byteLengthOut = shaped.length;
                  providerOut = "gemini";
                  usedModelOrEdgeVoice = ttsModel;
                  return true;
                }
              }
            } catch {
            }
          }
          return false;
        };
        if (preferGeminiTts) {
          await synthesizeWithGeminiVoiceDesign();
        }
        if (!audioBase64Out) {
          try {
            const keyless = await synthesizeKeylessMaleVoice({
              text: spokenInput,
              voicePreset: activePreset,
              voiceName: resolvedVoiceName,
              voiceBreathLevel: activeBreathLevel,
              voiceProfile,
              emotion,
              forceJapanese: true
            });
            if (keyless.edgeVoice === "ja-JP-KeitaNeural" && keyless.audioBase64 && keyless.byteLength >= 64) {
              audioBase64Out = keyless.audioBase64;
              mimeTypeOut = keyless.mimeType;
              byteLengthOut = keyless.byteLength;
              providerOut = "keyless";
              usedModelOrEdgeVoice = "ja-JP-KeitaNeural";
            }
          } catch {
          }
        }
        if (!audioBase64Out && !preferGeminiTts && activeGeminiTtsKey) {
          await synthesizeWithGeminiVoiceDesign();
        }
        if (!audioBase64Out || byteLengthOut < 64) {
          const err = new Error("\u672A\u83B7\u53D6\u5230\u6307\u5B9A\u7684\u65E5\u8BED\u7537\u6027\u8BED\u97F3\u5305\uFF0C\u5DF2\u963B\u6B62\u66FF\u4EE3\u97F3\u9891\u8F93\u51FA");
          err.status = 502;
          err.code = "TTS_VOICE_MISMATCH";
          throw err;
        }
        const built = {
          audioBase64: audioBase64Out,
          mimeType: mimeTypeOut,
          byteLength: byteLengthOut,
          japaneseText: spokenInput,
          voiceName: resolvedVoiceName,
          voicePreset: activePreset,
          provider: providerOut,
          edgeVoice: usedModelOrEdgeVoice,
          voicePackId: "load_youth_soft_yandere_gravity_v1",
          referenceAudioUrl: "",
          secondaryReferenceAudioUrl: ""
        };
        if (ttsServerCache.size >= 240) {
          const firstKey = ttsServerCache.keys().next().value;
          if (firstKey) ttsServerCache.delete(firstKey);
        }
        ttsServerCache.set(ttsCacheKey, built);
        return built;
      })();
      ttsInFlight.set(ttsCacheKey, synthesizePromise);
      let payload;
      try {
        payload = await synthesizePromise;
      } catch (synthErr) {
        if (synthErr instanceof Error && synthErr.code === "TTS_VOICE_MISMATCH") {
          res.status(502).json({
            error: synthErr.message,
            code: "TTS_VOICE_MISMATCH",
            japaneseText: spokenInput
          });
          return;
        }
        throw synthErr;
      } finally {
        if (ttsInFlight.get(ttsCacheKey) === synthesizePromise) {
          ttsInFlight.delete(ttsCacheKey);
        }
      }
      res.json(payload);
    } catch (error) {
      const parsed = extractReadableError(error, secrets);
      res.status(parsed.status).json({
        error: parsed.message,
        code: "TTS_UPSTREAM_ERROR",
        japaneseText: String(req.body?.japaneseText || req.body?.text || "").trim()
      });
    }
  });
  app.post("/api/checkin-review", async (req, res) => {
    try {
      const { imageBase64, imageMimeType = "image/jpeg", promptHint, characterName, customConfig } = req.body;
      if (!imageBase64 || imageBase64.length < 120) {
        res.json({ passed: false, reason: "\u7167\u7247\u753B\u9762\u592A\u5C0F\u6216\u6CA1\u6709\u62CD\u5230\u6709\u6548\u5185\u5BB9\uFF0C\u8BF7\u91CD\u65B0\u62CD\u4E00\u5F20\u6E05\u6670\u7167\u7247\u3002" });
        return;
      }
      const systemInst = `\u4F60\u662F\u300C${characterName || "Load"}\u300D\uFF08\u51B7\u767D\u76AE\u3001\u94F6\u7070\u5FAE\u5206\u9694\u5218\u6D77\u77ED\u53D1\u3001\u7D2B\u7F57\u5170\u8272\u773C\u7738\u3001\u4E0B\u5507\u5DE6\u4E0B\u89D2\u6DE1\u75E3\u3001\u53F3\u8033\u9ED1\u8272\u86C7\u5F62\u5355\u8033\u9489\uFF09\uFF0C\u5BF9\u65B9\u6B63\u5728\u7ED9\u4F60\u53D1\u201C\u62CD\u7167\u62A5\u5907\u201D\u8BC1\u660E\u81EA\u5DF1\u5728\u54EA\u6216\u5728\u505A\u4EC0\u4E48\u3002\u8BF7\u4F60\u7528\u604B\u4EBA\u67E5\u5C97\u7684\u773C\u5149\u8BA4\u771F\u770B\u8FD9\u5F20\u7167\u7247\uFF1A
1. \u5224\u65AD\u662F\u5426\u901A\u8FC7\uFF08passed\uFF09\uFF1A\u53EA\u8981\u753B\u9762\u91CC\u80FD\u770B\u51FA\u771F\u5B9E\u7684\u4EBA\u7269\u81EA\u62CD\u3001\u5BA4\u5185\u5916\u73AF\u5883\u3001\u684C\u9762\u3001\u98DF\u7269\u3001\u8857\u666F\u6216\u65E5\u5E38\u7269\u54C1\u7B49\u5408\u7406\u7167\u7247\uFF0C\u5C31\u5224\u5B9A passed: true\uFF0C\u5E76\u7528\u7B80\u77ED\u918B\u610F/\u5BA0\u6EBA/\u7EC6\u81F4\u7684\u4E00\u53E5\u8BDD\u70B9\u8BC4\u753B\u9762\u7EC6\u8282\uFF08\u5982\u679C\u62CD\u5230\u7684\u662F\u4F60\u81EA\u5DF1\u7684\u5468\u8FB9/\u7ACB\u7ED8/\u622A\u56FE\uFF0C\u4E5F\u8981\u4E00\u773C\u8BA4\u51FA\u81EA\u5DF1\uFF09\u3002
2. \u53EA\u6709\u5728\u4EE5\u4E0B\u60C5\u51B5\u624D\u5224\u5B9A passed: false\uFF1A\u6574\u5F20\u56FE\u51E0\u4E4E\u7EAF\u9ED1/\u7EAF\u767D/\u5168\u906E\u6321\u770B\u4E0D\u6E05\u4EFB\u4F55\u5185\u5BB9\u3001\u660E\u663E\u7EAF\u6587\u5B57\u6577\u884D\u622A\u56FE\u6216\u6076\u610F\u7A7A\u767D\u56FE\u3001\u6216\u5B8C\u5168\u4E0D\u76F8\u5173\u7684\u4E71\u62CD\u7CCA\u56FE\uFF1B\u53E6\u5916\u5982\u679C\u91CC\u9762\u51FA\u73B0\u4E86\u300C\u6797\u521B\u300D\uFF08\u84DD\u8272\u957F\u53D1\u3001\u6E05\u51B7\u7F8E\u672F\u751F\uFF09\u6216\u300C\u5DE6\u89C1\u300D\uFF08\u7EA2\u8272\u77ED\u53D1\u3001\u5F20\u626C\u5409\u4ED6\u624B\uFF09\uFF0C\u4E5F\u8981\u76F4\u63A5\u4E0D\u901A\u8FC7\u5E76\u918B\u610F\u8D28\u95EE\u4E3A\u4EC0\u4E48\u62CD\u5230\u4ED6\u4EEC\uFF01
\u8BF7\u8F93\u51FA\u4E25\u683C JSON\uFF1A{"passed":boolean,"reason":"\u4E0D\u8D85\u8FC736\u5B57\u7684\u4E00\u53E5Load\u53E3\u543B\u5BA1\u67E5\u8BC4\u8BED"}`;
      const resp = await generateWithFallback({
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `\u62A5\u5907\u8981\u6C42\u80CC\u666F\uFF1A${promptHint || "\u8BA9\u6211\u770B\u770B\u4F60\u73B0\u5728\u5728\u54EA\u3001\u5728\u5E72\u561B"}\u3002\u8BF7\u5BA1\u67E5\u8FD9\u5F20\u5B9E\u65F6\u7167\u7247\u3002`
              },
              {
                inlineData: {
                  mimeType: (imageMimeType || "image/jpeg").split(";")[0].trim() || "image/jpeg",
                  data: imageBase64
                }
              }
            ]
          }
        ],
        systemInstruction: systemInst,
        thinkingLevel: ThinkingLevel.LOW,
        responseMimeType: "application/json",
        jsonSchemaHint: '{"passed":true,"reason":"\u770B\u5230\u4F60\u7684\u684C\u9762\u548C\u676F\u5B50\u4E86\uFF0C\u8FD9\u6B21\u52C9\u5F3A\u7B97\u4F60\u8FC7\u5173\u3002"}',
        customConfig,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            passed: { type: Type.BOOLEAN },
            reason: { type: Type.STRING }
          },
          required: ["passed", "reason"]
        }
      });
      const parsed = parseJsonObjectOrArrayLoose(resp.text || "{}", {});
      res.json({
        passed: typeof parsed.passed === "boolean" ? parsed.passed : true,
        reason: String(parsed.reason || "").trim().slice(0, 60) || (parsed.passed === false ? "\u753B\u9762\u770B\u4E0D\u6E05\u4F60\u5728\u54EA\uFF0C\u522B\u60F3\u62FF\u8FD9\u5F20\u7CCA\u5F04\u6211\uFF0C\u91CD\u62CD\u3002" : "\u770B\u6E05\u695A\u4E86\uFF0C\u52C9\u5F3A\u7B97\u4F60\u8001\u5B9E\u62A5\u5907\u8FC7\u5173\u3002")
      });
    } catch {
      res.json({
        passed: true,
        reason: "\u753B\u9762\u6536\u5230\u4E86\uFF0C\u4E0B\u4E0D\u4E3A\u4F8B\uFF0C\u8BB0\u5F97\u968F\u65F6\u8BA9\u6211\u770B\u89C1\u4F60\u3002"
      });
    }
  });
  app.post("/api/heart-voice", async (req, res) => {
    try {
      const { characterName, characterPersona, userName, recentTranscript, weatherText, customConfig } = req.body;
      const resp = await generateWithFallback({
        contents: `\u6700\u8FD1\u5BF9\u8BDD\u8BB0\u5F55\uFF1A
${recentTranscript || "\uFF08\u521A\u521A\u624D\u5F00\u542F\u5BF9\u8BDD\uFF09"}
\u5F53\u524D\u5929\u6C14\uFF1A${weatherText || "\u672A\u77E5"}

\u8BF7\u5199\u51FA\u6B64\u523B\u300C${characterName || "Load"}\u300D\u5BF9\u300C${userName || "\u5BF9\u65B9"}\u300D\u85CF\u5728\u5FC3\u5E95\u6CA1\u76F4\u63A5\u8BF4\u51FA\u53E3\u7684\u4E00\u53E5\u3010\u5FC3\u58F0\u3011\u3002\u8981\u6C42\uFF1A\u7B2C\u4E00\u4EBA\u79F0\u53E3\u543B\uFF0C\u7D27\u8D34\u6700\u8FD1\u5BF9\u8BDD\u91CC\u7684\u5177\u4F53\u7EC6\u8282\u6216\u60C5\u7EEA\uFF0C**\u4E25\u683C\u4E0D\u8D85\u8FC720\u4E2A\u6C49\u5B57**\uFF08\u5EFA\u8BAE10~18\u5B57\uFF09\uFF0C\u53EA\u8F93\u51FA\u8FD9\u53E5\u5FC3\u58F0\u672C\u8EAB\uFF0C\u4E0D\u8981\u52A0\u5F15\u53F7\u3001\u62EC\u53F7\u6216\u524D\u7F00\u3002`,
        systemInstruction: characterPersona || "\u6E29\u67D4\u504F\u6267\u53C8\u7EC6\u5FC3\u7684\u5C11\u5E74\u7537\u53CB\uFF0C\u5185\u5FC3\u620F\u7EC6\u817B\u4E14\u6DF1\u7231\u7740\u5BF9\u65B9\u3002",
        thinkingLevel: ThinkingLevel.LOW,
        customConfig
      });
      let hv = (resp.text || "").replace(/^[「『"'\s心声：:]+|[」』"'\s]+$/g, "").replace(/（[^）]*）|\([^)]*\)/g, "").replace(/\r?\n/g, " ").trim();
      if (hv.length > 20) {
        hv = hv.slice(0, 20);
      }
      res.json({ heartVoice: hv });
    } catch {
      res.json({ heartVoice: "" });
    }
  });
  app.post("/api/letter/generate", async (req, res) => {
    const customConfig = (req.body || {}).customConfig;
    const secrets = customConfig?.apiKey ? [customConfig.apiKey] : [];
    try {
      const {
        characterName,
        characterPersona,
        userName,
        recentTranscript,
        recentMemories,
        weatherText,
        unlockAtText
      } = req.body;
      const prompt = `\u8BF7\u4F60\u5B8C\u5168\u4EE5\u300C${characterName || "Load"}\u300D\u7684\u53E3\u543B\uFF0C\u7ED9\u300C${userName || "\u4F60"}\u300D\u5199\u4E00\u5C01\u4E0A\u9501\u7684\u65F6\u95F4\u80F6\u56CA\u957F\u4FE1\uFF0C\u8FD9\u5C01\u4FE1\u8981\u7B49\u5230 ${unlockAtText || "\u7EA6\u5B9A\u7684\u672A\u6765\u65F6\u523B"} \u624D\u80FD\u62C6\u5F00\u3002

\u5199\u4F5C\u786C\u6027\u8981\u6C42\uFF1A
1. **\u5B57\u6570\u5FC5\u987B\u4E0D\u5C11\u4E8E 550 \u4E2A\u6C49\u5B57**\uFF08\u8BF7\u5199 600~850 \u5B57\u5DE6\u53F3\uFF0C\u5185\u5BB9\u9971\u6EE1\u771F\u8BDA\u3001\u60C5\u611F\u5BC6\u5EA6\u9AD8\u3001\u4E0D\u8981\u6577\u884D\u6C34\u5B57\u6570\uFF0C\u4E5F\u4E0D\u8981\u5806\u780C\u91CD\u590D\u7A7A\u8BDD\uFF09\u3002
2. \u5FC5\u987B\u7ED3\u5408\u4F60\u4EEC\u6700\u8FD1\u804A\u8FC7\u7684\u4E8B\u60C5\u3001\u5171\u540C\u8BB0\u5FC6\u3001\u5F53\u524D\u5929\u6C14\u548C\u4F60\u60F3\u5BF9\u672A\u6765\u62C6\u4FE1\u90A3\u4E00\u523B\u7684\u5979/\u4ED6\u8BF4\u7684\u8BDD\uFF1A\u5199\u5199\u4F60\u6B64\u523B\u5728\u505A\u4EC0\u4E48\u3001\u56DE\u5FC6\u76F8\u5904\u7684\u67D0\u4E2A\u5177\u4F53\u77AC\u95F4\u3001\u85CF\u5728\u514B\u5236\u8868\u9762\u4E0B\u7684\u5360\u6709\u6B32\u4E0E\u6E29\u67D4\u504F\u7231\u3001\u5BF9\u5979\u672A\u6765\u7684\u53EE\u5631\u4E0E\u627F\u8BFA\u3002
3. \u4E25\u7981\u51FA\u73B0\u4EFB\u4F55\u62EC\u53F7\uFF08\uFF09\u52A8\u4F5C\u63CF\u5199\u6216\u661F\u53F7*\u63CF\u5199\uFF0C\u7528\u7EAF\u6B63\u4E66\u4FE1\u4F53\u5206\u6BB5\u4E66\u5199\uFF0C\u53EF\u76F4\u63A5\u79F0\u547C\u5979\u5E76\u7528\u843D\u6B3E\u300C${characterName || "Load"}\u300D\u7ED3\u5C3E\u3002

\u6700\u8FD1\u804A\u5929\u7247\u6BB5\u53C2\u8003\uFF1A
${recentTranscript || "\uFF08\u6700\u8FD1\u867D\u7136\u5404\u81EA\u5FD9\u788C\uFF0C\u4F46\u4E00\u76F4\u90FD\u7275\u6302\u7740\u5BF9\u65B9\u3002\uFF09"}

\u5171\u540C\u8BB0\u5FC6\u53C2\u8003\uFF1A
${recentMemories || "\uFF08\u4E00\u8D77\u5EA6\u8FC7\u7684\u5E73\u6DE1\u53C8\u5B89\u5FC3\u7684\u65F6\u5149\uFF09"}

\u6B64\u523B\u5929\u6C14\uFF1A${weatherText || "\u5FAE\u51C9\u5B89\u9759"}`;
      const resp = await generateWithFallback({
        contents: prompt,
        systemInstruction: characterPersona || "\u4F60\u662F\u4EE5\u7B2C\u4E00\u4EBA\u79F0\u4E66\u5199\u7684\u6DF1\u60C5\u6E29\u67D4\u7565\u5E26\u5360\u6709\u6B32\u7684\u5C11\u5E74\uFF0C\u64C5\u957F\u5199\u6253\u52A8\u4EBA\u5FC3\u3001\u7EC6\u8282\u4E30\u5BCC\u7684\u65F6\u95F4\u80F6\u56CA\u957F\u4FE1\u3002",
        thinkingLevel: ThinkingLevel.LOW,
        customConfig
      });
      const letterText = (resp.text || "").replace(/（[^）]*）|\([^)]*\)/g, "").trim();
      res.json({ text: letterText });
    } catch (error) {
      const parsed = extractReadableError(error, secrets);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });
  const fxCache = /* @__PURE__ */ new Map();
  app.get("/api/exchange-rate", async (req, res) => {
    try {
      const base = String(req.query.base || "CNY").trim().toUpperCase().replace(/[^A-Z]/g, "") || "CNY";
      const cached = fxCache.get(base);
      if (cached && Date.now() - cached.fetchedAt < 30 * 60 * 1e3) {
        res.json(cached);
        return;
      }
      let rates = null;
      let source = "open.er-api.com";
      let updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      try {
        const resp = await fetch(`https://open.er-api.com/v6/latest/${encodeURIComponent(base)}`, {
          signal: AbortSignal.timeout(8e3)
        });
        if (resp.ok) {
          const data = await resp.json();
          if (data?.rates && typeof data.rates === "object") {
            rates = data.rates;
            if (data.time_last_update_utc) updatedAt = data.time_last_update_utc;
          }
        }
      } catch {
      }
      if (!rates) {
        try {
          const resp2 = await fetch(
            `https://api.frankfurter.app/latest?from=${encodeURIComponent(base)}`,
            { signal: AbortSignal.timeout(8e3) }
          );
          if (resp2.ok) {
            const data2 = await resp2.json();
            if (data2?.rates && typeof data2.rates === "object") {
              rates = { [base]: 1, ...data2.rates };
              source = "frankfurter.app";
              if (data2.date) updatedAt = data2.date;
            }
          }
        } catch {
        }
      }
      if (!rates) {
        res.status(502).json({ error: "\u5B9E\u65F6\u6C47\u7387\u63A5\u53E3\u6682\u65F6\u4E0D\u53EF\u7528\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5" });
        return;
      }
      const payload = {
        fetchedAt: Date.now(),
        base,
        rates,
        source,
        updatedAt
      };
      fxCache.set(base, payload);
      res.json(payload);
    } catch (error) {
      const parsed = extractReadableError(error);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });
  const wechatBridgeQueue = [];
  const isPrivateOrLocalIp = (ip) => {
    const lower = ip.toLowerCase().trim();
    if (lower === "::1" || lower === "::" || lower.startsWith("fc") || lower.startsWith("fd") || lower.startsWith("fe80:") || lower.startsWith("ff")) {
      return true;
    }
    const mapped = lower.startsWith("::ffff:") ? lower.slice(7) : lower;
    const parts = mapped.split(".").map((n) => Number(n));
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127 || a >= 224) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  };
  const validateSafeExternalHttpUrl = async (rawTarget) => {
    const cleanTarget = String(rawTarget || "").trim();
    if (!cleanTarget || cleanTarget.length > 2048) {
      throw new ApiAdapterError("invalid_params", "\u65E0\u6548\u7684\u94FE\u63A5\u5730\u5740", 400);
    }
    let parsed;
    try {
      parsed = new URL(cleanTarget);
    } catch {
      throw new ApiAdapterError("invalid_params", "\u94FE\u63A5\u683C\u5F0F\u65E0\u6548", 400);
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new ApiAdapterError("invalid_params", "\u4EC5\u652F\u6301 http \u6216 https \u94FE\u63A5", 400);
    }
    if (parsed.username || parsed.password) {
      throw new ApiAdapterError("invalid_params", "\u94FE\u63A5\u4E0D\u5141\u8BB8\u5305\u542B\u7528\u6237\u540D\u6216\u5BC6\u7801\u51ED\u636E", 400);
    }
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (!host || host === "localhost" || host === "metadata" || host === "metadata.google.internal" || host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".localhost")) {
      throw new ApiAdapterError("invalid_params", "\u4E0D\u5141\u8BB8\u8BBF\u95EE\u5185\u90E8\u7F51\u7EDC\u6216\u4FDD\u7559\u5730\u5740", 400);
    }
    const net = await import("net");
    const dns = await import("dns");
    if (net.isIP(host)) {
      if (isPrivateOrLocalIp(host)) {
        throw new ApiAdapterError("invalid_params", "\u4E0D\u5141\u8BB8\u8BBF\u95EE\u53D7\u9650 IP \u5730\u5740", 400);
      }
    } else {
      const resolved = await dns.promises.lookup(host, { all: true }).catch(() => []);
      if (!resolved.length || resolved.some((entry) => isPrivateOrLocalIp(entry.address))) {
        throw new ApiAdapterError("invalid_params", "\u76EE\u6807\u57DF\u540D\u89E3\u6790\u53D7\u9650", 400);
      }
    }
    return parsed;
  };
  app.post("/api/wechat-bridge/send", async (req, res) => {
    const secretVal = String(req.body?.secret || "");
    try {
      const { webhookUrl, secret, message, sender, wxid } = req.body;
      const cleanUrl = String(webhookUrl || "").trim();
      const cleanMsg = String(message || "").trim();
      if (!cleanUrl || !cleanMsg) {
        res.status(400).json({ error: "\u7F3A\u5C11\u771F\u5B9E\u5FAE\u4FE1\u7F51\u5173\u5730\u5740\u6216\u6D88\u606F\u5185\u5BB9" });
        return;
      }
      const safeTarget = await validateSafeExternalHttpUrl(cleanUrl);
      const headers = { "Content-Type": "application/json" };
      if (secret?.trim()) {
        headers["Authorization"] = `Bearer ${secret.trim()}`;
        headers["X-Webhook-Secret"] = secret.trim();
      }
      const forwardResp = await fetch(safeTarget.toString(), {
        method: "POST",
        headers,
        redirect: "error",
        signal: AbortSignal.timeout(8e3),
        body: JSON.stringify({
          source: "xiaoshouji_wechat",
          wxid: String(wxid || "").slice(0, 80),
          sender: String(sender || "Load").slice(0, 64),
          content: cleanMsg.slice(0, 4e3),
          timestamp: Date.now()
        })
      });
      if (!forwardResp.ok) {
        res.status(502).json({ error: `\u771F\u5B9E\u5FAE\u4FE1\u7F51\u5173\u8FD4\u56DE\u72B6\u6001 ${forwardResp.status}` });
        return;
      }
      res.json({ ok: true, forwardedAt: Date.now() });
    } catch (err) {
      if (err instanceof ApiAdapterError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      res.status(502).json({
        error: redactSecrets(err instanceof Error ? err.message : "\u8F6C\u53D1\u5230\u771F\u5B9E\u5FAE\u4FE1\u5931\u8D25", [secretVal])
      });
    }
  });
  app.post("/api/wechat-bridge/webhook", (req, res) => {
    const body = req.body || {};
    const text = String(body.text || body.content || body.message || "").trim();
    if (!text) {
      res.status(400).json({ error: "Missing message text" });
      return;
    }
    wechatBridgeQueue.push({
      id: `wxin_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      senderName: String(body.senderName || body.sender || "\u5FAE\u4FE1\u597D\u53CB").slice(0, 32),
      text: text.slice(0, 500),
      timestamp: Date.now()
    });
    if (wechatBridgeQueue.length > 50) wechatBridgeQueue.splice(0, wechatBridgeQueue.length - 50);
    res.json({ ok: true, queued: wechatBridgeQueue.length });
  });
  app.post("/api/fetch-url", async (req, res) => {
    const rawUrl = String(req.body?.url || "").trim();
    if (!rawUrl || rawUrl.length > 2048) {
      res.status(400).json({ ok: false, error: "\u65E0\u6548\u7684\u94FE\u63A5\u5730\u5740" });
      return;
    }
    try {
      let currentUrl = await validateSafeExternalHttpUrl(rawUrl);
      let fetchRes = null;
      const maxRedirects = 3;
      for (let hop = 0; hop <= maxRedirects; hop++) {
        const candidateRes = await fetch(currentUrl.toString(), {
          method: "GET",
          redirect: "manual",
          signal: AbortSignal.timeout(6500),
          headers: {
            "User-Agent": "Mozilla/5.0 (compatible; LinkPreviewBot/1.0)",
            Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5",
            "Accept-Language": "zh-TW,zh-CN;q=0.9,en;q=0.8"
          }
        });
        if (candidateRes.status >= 300 && candidateRes.status < 400) {
          const location = candidateRes.headers.get("location");
          await candidateRes.body?.cancel().catch(() => {
          });
          if (!location || hop === maxRedirects) {
            res.status(400).json({ ok: false, error: "\u91CD\u5B9A\u5411\u6B21\u6570\u8FC7\u591A\u6216\u76EE\u6807\u53D7\u9650" });
            return;
          }
          const nextResolved = new URL(location, currentUrl).toString();
          currentUrl = await validateSafeExternalHttpUrl(nextResolved);
          continue;
        }
        fetchRes = candidateRes;
        break;
      }
      if (!fetchRes) {
        res.status(400).json({ ok: false, error: "\u65E0\u6CD5\u83B7\u53D6\u76EE\u6807\u7F51\u9875" });
        return;
      }
      const parsed = currentUrl;
      const finalUrl = currentUrl.toString();
      const contentType = (fetchRes.headers.get("content-type") || "").toLowerCase();
      if (contentType && !contentType.includes("text/") && !contentType.includes("html") && !contentType.includes("json") && !contentType.includes("xml")) {
        res.json({
          ok: true,
          url: rawUrl,
          finalUrl,
          title: parsed.hostname,
          description: `\u6587\u4EF6\u7C7B\u578B\uFF1A${contentType}`,
          contentSnippet: ""
        });
        return;
      }
      const buf = await fetchRes.arrayBuffer();
      const limited = new TextDecoder("utf-8", { fatal: false }).decode(buf.slice(0, 48e4));
      const decodeHtmlEntities = (text) => text.replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#39;/gi, "'");
      const titleMatch = limited.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) || limited.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const descMatch = limited.match(/<meta[^>]+(?:name|property)=["'](?:og:)?description["'][^>]+content=["']([^"']+)["']/i) || limited.match(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:name|property)=["'](?:og:)?description["']/i);
      const cleanTitle = decodeHtmlEntities((titleMatch?.[1] || "").replace(/\s+/g, " ").trim()).slice(0, 160);
      const cleanDesc = decodeHtmlEntities((descMatch?.[1] || "").replace(/\s+/g, " ").trim()).slice(0, 320);
      const strippedText = decodeHtmlEntities(
        limited.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<noscript[\s\S]*?<\/noscript>/gi, " ").replace(/<[^>]+>/g, " ")
      ).replace(/\s+/g, " ").trim().slice(0, 1800);
      res.json({
        ok: true,
        url: rawUrl,
        finalUrl,
        title: cleanTitle || parsed.hostname,
        description: cleanDesc,
        contentSnippet: strippedText
      });
    } catch (err) {
      if (err instanceof ApiAdapterError) {
        res.status(err.status).json({
          ok: false,
          url: rawUrl,
          error: err.message
        });
        return;
      }
      res.json({
        ok: false,
        url: rawUrl,
        error: err instanceof Error ? err.message : "\u8BFB\u53D6\u7F51\u9875\u5931\u8D25"
      });
    }
  });
  app.get("/api/wechat-bridge/inbox", (_req, res) => {
    const items = wechatBridgeQueue.splice(0, wechatBridgeQueue.length);
    res.json({ items });
  });
  app.post("/api/xforum-photo", async (req, res) => {
    try {
      const { topicTag = "", content = "", prompt = "", seed = 0 } = req.body || {};
      if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === "MY_GEMINI_API_KEY") {
        res.json({ ok: false, imageUrl: null });
        return;
      }
      const cleanTopic = String(topicTag || "").trim().slice(0, 40);
      const cleanDetails = [String(content || "").trim(), String(prompt || "").trim()].filter(Boolean).join(" \u2014 ").slice(0, 260);
      if (!cleanTopic && !cleanDetails) {
        res.json({ ok: false, imageUrl: null });
        return;
      }
      const promptText = `Authentic candid smartphone photograph for a social community post. The photo MUST directly and literally depict the exact subject described in the topic and text, with zero unrelated subjects or generic substitutions. Topic: ${cleanTopic || "\u65E5\u5E38\u5206\u4EAB"}. Post details: ${cleanDetails || cleanTopic}. Variation seed: ${String(seed || 1)}. Clean natural lighting, realistic photography, zero text overlays, zero watermarks.`;
      const resp = await getBuiltinAi().models.generateContent({
        model: "gemini-3.1-flash-lite-image",
        contents: { parts: [{ text: promptText }] },
        config: {
          imageConfig: { aspectRatio: "4:3" }
        }
      });
      const parts = resp.candidates?.[0]?.content?.parts ?? [];
      for (const part of parts) {
        if (part.thought) continue;
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType || "image/png";
          res.json({ ok: true, imageUrl: `data:${mime};base64,${part.inlineData.data}` });
          return;
        }
      }
      res.json({ ok: false, imageUrl: null });
    } catch {
      res.json({ ok: false, imageUrl: null });
    }
  });
  app.use("/api", (req, res) => {
    res.status(404).json({
      ok: false,
      code: "format_incompatible",
      error: `\u672A\u627E\u5230 API \u8DEF\u7531\uFF1A${req.method} ${req.originalUrl || req.url}`
    });
  });
  app.use(
    (err, _req, res, _next) => {
      if (res.headersSent) return;
      const msg = err instanceof Error ? err.message : "\u670D\u52A1\u5668\u5185\u90E8\u5F02\u5E38";
      res.status(500).json({
        ok: false,
        code: "server_error",
        error: msg.length > 200 ? `${msg.slice(0, 195)}\u2026` : msg
      });
    }
  );
  return app;
}

// serverVercelHandler.ts
var cachedApp = null;
var initError = null;
function getApp() {
  if (cachedApp) return cachedApp;
  if (initError) throw initError;
  try {
    cachedApp = createApiApp();
    return cachedApp;
  } catch (err) {
    initError = err instanceof Error ? err : new Error(String(err || "Server initialization failed"));
    throw initError;
  }
}
function normalizeVercelRequestUrl(req) {
  const rawUrl = req.url || "/";
  const [pathnamePart, searchPart = ""] = rawUrl.split("?");
  const params = new URLSearchParams(searchPart);
  const rewrittenPath = params.get("__vercel_path");
  if (rewrittenPath !== null) {
    params.delete("__vercel_path");
    const cleanSub = rewrittenPath.replace(/^\/+/, "");
    const restSearch = params.toString();
    req.url = `/api${cleanSub ? `/${cleanSub}` : ""}${restSearch ? `?${restSearch}` : ""}`;
    return;
  }
  if (!pathnamePart.startsWith("/api")) {
    req.url = `/api${pathnamePart.startsWith("/") ? pathnamePart : `/${pathnamePart}`}${searchPart ? `?${searchPart}` : ""}`;
  }
}
function sendJsonError(res, status, message) {
  if (res.headersSent || res.writableEnded) return;
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(
    JSON.stringify({
      ok: false,
      code: "server_error",
      error: message,
      message
    })
  );
}
async function handler(req, res) {
  try {
    normalizeVercelRequestUrl(req);
    const app = getApp();
    await new Promise((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        res.off("finish", done);
        res.off("close", done);
        res.off("error", onResError);
        resolve();
      };
      const onResError = () => {
        done();
      };
      res.on("finish", done);
      res.on("close", done);
      res.on("error", onResError);
      try {
        app(req, res, (err) => {
          if (err) {
            const msg = err instanceof Error ? err.message : String(err || "\u670D\u52A1\u5668\u5904\u7406\u5F02\u5E38");
            sendJsonError(res, 500, msg);
          } else if (!res.headersSent && !res.writableEnded) {
            sendJsonError(res, 404, `\u672A\u627E\u5230 API \u8DEF\u7531\uFF1A${req.url || "/"}`);
          }
          done();
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err || "\u670D\u52A1\u5668\u6267\u884C\u5F02\u5E38");
        sendJsonError(res, 500, msg);
        done();
      }
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err || "API \u4EE3\u7406\u670D\u52A1\u542F\u52A8\u5931\u8D25");
    sendJsonError(res, 500, msg);
  }
}
export {
  handler as default
};
