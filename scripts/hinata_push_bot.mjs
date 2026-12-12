// Hinata Tamagotchi Cloud Push Bot (Native iOS PWA Web Push + optional Bark fallback + Firestore Mailbox Sync)
import { createRequire } from 'module';
import { realpathSync } from 'fs';
import { pathToFileURL } from 'url';
const require = createRequire(import.meta.url);
// Loaded lazily so a missing/broken web-push install can still fall back to Bark,
// and so this module can be imported by offline tests with a mock push sender.
let webpush = null;
function loadWebPush() {
  if (!webpush) webpush = require('web-push');
  return webpush;
}

const FIREBASE_PROJECT = 'hinata-tamagotchi';
const FIREBASE_API_KEY = 'AIzaSyCqASayonPmiJSoku8s0oTrS12hv-0_P10';
const DOC_URL = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT}/databases/(default)/documents/hinata_saves/main?key=${FIREBASE_API_KEY}`;
const GAME_URL = 'https://zeldris12313.github.io/hinata-tamagotchi/';
const ICON_NORMAL = `${GAME_URL}assets/chibiSchool.png`;
const ICON_CRY = `${GAME_URL}assets/chibiSchoolCry.png`;
const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY || 'BIhtiC0UKFDconvLKHdne1Tv_xG3BGe_YKfkc5kET7zgBRZyyey62ZuQfGufGnmO8sVJwhwthcqv5BZbxQqoaDI';
const VAPID_PRIVATE_KEY = (process.env.VAPID_PRIVATE_KEY || '').trim();

// Keep this list identical (same 50 letters, same order) to HINATA_LETTERS in index.html:
// mailbox.recentLetterIdxs stores indices into this shared list in both the game and this bot.
const SCHOOL_LETTERS = [
  '「哥哥！今日返工企咗好耐腳仔累唔累呀？返到嚟我幫你揼骨！💛」',
  '「頭先練球見到天空好靚，即刻諗起同哥哥一齊散步嗰陣～🌤️」',
  '「哥哥你喺醫院要記得準時食飯呀，唔好顧住照顧病人自己餓親！🍱」',
  '「我今日有乖乖溫書同抄筆記！夜晚等哥哥檢查～📖✨」',
  '「好掛住哥哥煮嘅晚餐呀，諗起都流口水…🤤🍳」',
  '「今朝哥哥幫我整理好個書包特別順手！多謝哥哥！🎒💛」',
  '「無論比賽贏定輸，只要返到屋企見到哥哥我就充滿電！⚡」',
  '「哥哥你著住藥師袍嘅背影真係好型呀！✨」',
  '「放假嗰陣我哋再去海邊公園吹海風同慢跑好唔好？🌊」',
  '「多謝哥哥每日咁忙都咁錫我…最鍾意哥哥！！❤️」',
  '「啱啱小息望出窗外見到隻橘貓，好似我個頭咁橙色㗎哈哈！🐈」',
  '「哥哥整嘅玉子燒係全世界最好味嘅便當菜式！😋」',
  '「頭先體育堂跑百米又快咗少少！好想即刻話畀哥哥知！🏃‍♂️」',
  '「今日英文老師讚我發音進步咗，係哥哥夜晚教得好！🔤✨」',
  '「好想快啲到五點放學，喺街口見到哥哥向我揮手！👋💛」',
  '「今朝飲咗哥哥沖嘅暖茶，成個上晝個胃都暖笠笠～🍵」',
  '「哥哥喺藥房打板打文件唔好望太耐電腦呀，記得眨下眼！💻」',
  '「頭先喺小賣部見到有新出嘅菠蘿包，忍住無亂使零用錢㗎！🥐」',
  '「今晚浸浴想同哥哥傾下週末去邊度玩好！🛁💬」',
  '「雖然上堂有時有少少想瞓，但我一諗起哥哥就即刻醒神！💪」',
  '「啱啱同影山練快攻夾到一球超靚波，手掌仲麻麻地好爽！🏐」',
  '「哥哥記住飲多啲水呀，藥房開冷氣好易喉嚨乾！💧」',
  '「今日幫同學執返跌咗嘅筆記，佢仲多謝我請我食糖添！🍬」',
  '「返屋企想同哥哥打一場排球 Game，今次我唔會輸㗎！🎮🔥」',
  '「睇下今日天氣預報夜晚會涼少少，哥哥收工記住拉好外套拉鏈！🧥」',
  '「我將下場練習賽嘅時間表抄低咗，返去貼喺雪櫃門度！📋」',
  '「有時諗起哥哥一個人返工咁辛苦，我就想快啲大個幫哥哥分擔！🌟」',
  '「今朝喺玄關着鞋嗰陣發現鞋帶綁得特別靚，心情好好～👟」',
  '「如果今晚有時間，哥哥可唔可以再陪我喺後院托十球波？🏐💛」',
  '「啱啱做數學題居然一次就計啱晒，自己都嚇一跳！📝✨」',
  '「好期待下次同哥哥去家庭餐廳食特大份蛋包飯！！🍽️」',
  '「哥哥唔喺身邊嘅時間，我都會乖乖照顧好自己唔令你擔心！😊」',
  '「頭先小息同朋友講起哥哥係醫院藥劑師，佢哋都話好勁呀！💊✨」',
  '「今日對排球鞋擦乾淨晒，踩落木地板吱吱聲超有安全感！🏐」',
  '「哥哥！你估下我今日喺學校有冇忍住唔偷食小食？嘿嘿 🤫」',
  '「陣間放學行過便利店，如果見到熱肉包好似幾吸引…🥟」',
  '「我尋晚發夢夢見我哋兩兄弟一齊去海邊捉蟹仔！🦀🌊」',
  '「只要一諗到夜晚可以一齊喺客廳睇電視就覺得好幸福！📺💛」',
  '「哥哥平日照顧我咁多，聽日放假我幫哥哥洗碗好唔好？🫧」',
  '「啱啱體育館啲陽光射落嚟好靚，好似動畫入面咁！☀️🏐」',
  '「唔知點解今日特別掛住哥哥…可能因為好耐無抱抱啦？😳❤️」',
  '「記得早啲食飯唔好等到太夜，哥哥胃唔舒服我會心痛㗎！🍚」',
  '「我書包入面仲留住一粒哥哥上次買畀我嘅糖果捨不得食！🍬💛」',
  '「頭先練跳高摸網，感覺離天花板又近咗一厘米！⬆️🔥」',
  '「哥哥你返工有冇遇到啲特別得意或者好人嘅病人呀？🩺」',
  '「今日學校風好大，吹到我啲頭髮亂晒，返到屋企要哥哥幫手梳！💨」',
  '「今晚溫完書可唔可以聽哥哥講多幾個醫院嘅趣事？📖😊」',
  '「雖然每日行程都好充實，但最期待永遠係同哥哥見面嗰一刻！✨」',
  '「哥哥加油！！仲有幾個鐘就收工，我喺學校呢邊為你打氣！📣❤️」',
  '「無論發生咩事，我永遠都係哥哥最錫嘅細佬翔陽！！💛🏐」'
];

function getHKNow(nowMs = Date.now()) {
  const now = new Date(nowMs);
  const hkMs = now.getTime() + 8 * 3600 * 1000;
  const hk = new Date(hkMs);
  const y = hk.getUTCFullYear();
  const m = hk.getUTCMonth() + 1;
  const d = hk.getUTCDate();
  const dow = hk.getUTCDay();
  const hour = hk.getUTCHours();
  const min = hk.getUTCMinutes();
  const todayStr = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const hh = String(hour).padStart(2, '0');
  const mm = String(min).padStart(2, '0');
  return { nowMs: now.getTime(), y, m, d, dow, hour, min, totalMin: hour * 60 + min, todayStr, timeLabel: `${hh}:${mm}` };
}

function getHKInfoAt(ms) {
  const hk = new Date(ms + 8 * 3600 * 1000);
  const y = hk.getUTCFullYear();
  const m = hk.getUTCMonth() + 1;
  const d = hk.getUTCDate();
  const dow = hk.getUTCDay();
  const hour = hk.getUTCHours();
  const min = hk.getUTCMinutes();
  const todayStr = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return { y, m, d, dow, hour, min, totalMin: hour * 60 + min, todayStr };
}

function getScheduledActAt(state, info) {
  const m = info.totalMin;
  const today = info.todayStr;
  const isCustomHol = state.holidayDate === today || (Array.isArray(state.customHolidays) && state.customHolidays.includes(today));
  const isWeekend = (info.dow === 0 || info.dow === 6) || isCustomHol;
  const promises = (state.msgLog && state.msgLog.date === today && state.msgLog.promises) ? state.msgLog.promises : {};
  const skipDinner = (state.skipDinnerDate === today || promises.dinner === 'restaurant');
  if (!isWeekend) {
    if (m < 480)  return { act: 'sleep', isWeekend };
    if (m < 495)  return { act: 'brush', isWeekend };
    if (m < 515)  return { act: 'breakfast', isWeekend };
    if (m < 530)  return { act: 'street', isWeekend };
    if (m < 660)  return { act: 'school_class', isWeekend };
    if (m < 680)  return { act: 'recess_walk', isWeekend };
    if (m < 735)  return { act: 'school_class', isWeekend };
    if (m < 790)  return { act: 'lunch', isWeekend };
    if (m < 795)  return { act: 'toilet_urinal', isWeekend };
    if (m < 870)  return { act: 'school_class', isWeekend };
    if (m < 890)  return { act: 'recess_walk', isWeekend };
    if (m < 945)  return { act: 'school_class', isWeekend };
    if (m < 975)  return { act: 'school_court', isWeekend };
    if (m < 990)  return { act: 'water_break', isWeekend };
    if (m < 1020) return { act: 'school_court', isWeekend };
    if (m < 1050) return { act: 'street', isWeekend };
    if (m < 1051) return { act: 'hallway', isWeekend };
    if (m < 1066) return { act: 'tea', isWeekend };
    if (m < 1095) return { act: 'backyard', isWeekend };
    if (m < 1125) {
      if (promises.dinner === 'restaurant' || promises.dinner === 'done') return { act: 'restaurant', isWeekend, wdPromRest: true };
      if (skipDinner) return { act: 'bath', isWeekend };
      return { act: 'dinner', isWeekend };
    }
    if (m < 1160) return { act: 'bath', isWeekend };
    if (m < 1215) return { act: (promises.play_mode === 'study' || promises.play_mode === 'done') ? 'homework' : 'gaming', isWeekend };
    if (m < 1260) return { act: 'homework', isWeekend };
    return { act: 'tv', isWeekend };
  } else {
    if (m < 600)  return { act: 'sleep', isWeekend };
    if (m < 620)  return { act: 'brush', isWeekend };
    if (m < 640)  return { act: 'tea', isWeekend };
    if (m < 670)  return { act: 'breakfast', isWeekend };
    if (m < 750)  return { act: 'tea', isWeekend };
    if (m < 780)  return { act: 'tv', isWeekend };
    if (m < 815)  return { act: 'lunch', isWeekend };
    if (m < 1115) return { act: 'tea', isWeekend };
    if (m < 1145) return { act: 'tv', isWeekend };
    if (m < 1185) return { act: skipDinner ? 'tv' : 'dinner', isWeekend };
    if (m < 1295) return { act: 'tv', isWeekend };
    if (m < 1330) return { act: 'bath', isWeekend };
    return { act: 'tv', isWeekend };
  }
}

function simulateStatsToNow(state, pet, nowMs) {
  let hunger = pet.hunger ?? 80;
  let energy = pet.energy ?? 80;
  let mood = pet.mood ?? 80;
  if (pet.fainted || pet.recoverStage) return { hunger, energy, mood };

  const rawElapsed = Math.max(0, nowMs - (pet.lastUpdated || nowMs));
  const cappedMs = Math.min(rawElapsed, 1440 * 60000);
  if (cappedMs < 1000) return { hunger, energy, mood };

  const bal = state.balance || {
    normal: { hunger: -10, energy: -10, mood: -10 },
    practice: { hunger: -15, energy: -15, mood: 0 },
    rest: { hunger: -4, energy: 25, mood: 0 },
    sleep: { hunger: -4, energy: 25, mood: 0 },
    meal: { hunger: 70, energy: 70, mood: 0 }
  };
  const bNormal = bal.normal || { hunger: -10, energy: -10, mood: -10 };
  const bPractice = bal.practice || { hunger: -15, energy: -15, mood: 0 };
  const bRest = bal.rest || { hunger: -4, energy: 25, mood: 0 };
  const bSleep = bal.sleep || { hunger: -4, energy: 25, mood: 0 };
  const bMeal = bal.meal || { hunger: 70, energy: 70, mood: 0 };
  const bSm = bal.supermarket || { hunger: -10, energy: -10, mood: 0 };

  let curT = nowMs - cappedMs;
  while (curT < nowMs) {
    const stepMs = Math.min(60000, nowMs - curT);
    curT += stepMs;
    const mins = stepMs / 60000;
    const hrs = mins / 60;
    const info = getHKInfoAt(curT);
    const sched = getScheduledActAt(state, info);
    const activeOuting = (state.outing && state.outing.type && (!state.outing.returnAt || curT <= state.outing.returnAt)) ? state.outing : null;
    const dateRestSlot = Boolean(
      state.dates && state.dates[info.todayStr] && state.dates[info.todayStr].confirmed &&
      state.dates[info.todayStr].slots && state.dates[info.todayStr].slots['18:35-19:35'] === 'restaurant' &&
      info.totalMin >= 1115 && info.totalMin < 1175 && (!activeOuting || activeOuting.type === 'restaurant')
    );
    const effAct = activeOuting ? (pet.currentActivity || sched.act) : sched.act;
    const isWaterBreak = (effAct === 'water_break');
    const isSleep = (effAct === 'sleep');
    const isRest = (!isSleep && ['bath', 'tea', 'tv', 'park_breeze', 'water_break'].includes(effAct));
    const isVolley = (effAct === 'backyard' || effAct === 'school_court');
    const isRestMeal = Boolean((activeOuting && activeOuting.type === 'restaurant') || dateRestSlot || sched.wdPromRest);
    const mealAct = isRestMeal ? 'restaurant' : (['breakfast', 'lunch', 'dinner'].includes(effAct) ? effAct : null);

    if (isWaterBreak) {
      hunger = Math.max(0, Math.min(100, hunger - (mins / 15) * 2));
      energy = Math.max(0, Math.min(100, energy + (mins / 15) * 30));
      mood   = Math.max(0, Math.min(100, mood   + (mins / 15) * 10));
    } else if (isSleep) {
      hunger = Math.max(0, Math.min(100, hunger + hrs * (bSleep.hunger ?? -4)));
      energy = Math.max(0, Math.min(100, energy + hrs * (bSleep.energy ?? 25)));
      mood   = Math.max(0, Math.min(100, mood   + hrs * (bSleep.mood ?? 0)));
    } else if (mealAct) {
      const restDur = (activeOuting && activeOuting.type === 'restaurant' && activeOuting.startedAt && activeOuting.returnAt)
        ? Math.max(15, Math.min(60, Math.round((activeOuting.returnAt - activeOuting.startedAt) / 60000)))
        : (sched.wdPromRest ? 30 : 60);
      const mealDur = (mealAct === 'restaurant')
        ? restDur
        : ((mealAct === 'breakfast') ? (sched.isWeekend ? 30 : 20) : (mealAct === 'lunch' ? (sched.isWeekend ? 35 : 55) : (sched.isWeekend ? 40 : 30)));
      hunger = Math.max(0, Math.min(100, hunger + (mins / mealDur) * (bMeal.hunger || 0)));
      energy = Math.max(0, Math.min(100, energy + (mins / mealDur) * (bMeal.energy || 0)));
      mood   = Math.max(0, Math.min(100, mood   + (mins / mealDur) * (bMeal.mood || 0)));
    } else if (isRest) {
      hunger = Math.max(0, Math.min(100, hunger + hrs * (bRest.hunger || 0)));
      energy = Math.max(0, Math.min(100, energy + hrs * (bRest.energy || 0)));
      mood   = Math.max(0, Math.min(100, mood   + hrs * (bRest.mood || 0)));
    } else if (activeOuting && activeOuting.type === 'supermarket') {
      hunger = Math.max(0, Math.min(100, hunger + hrs * (bSm.hunger ?? -10)));
      energy = Math.max(0, Math.min(100, energy + hrs * (bSm.energy ?? -10)));
      mood   = Math.max(0, Math.min(100, mood   + hrs * (bSm.mood ?? 0)));
    } else if (isVolley) {
      hunger = Math.max(0, Math.min(100, hunger + hrs * (bPractice.hunger || 0)));
      energy = Math.max(0, Math.min(100, energy + hrs * (bPractice.energy || 0)));
      mood   = Math.max(0, Math.min(100, mood   + hrs * (bPractice.mood || 0)));
    } else {
      hunger = Math.max(0, Math.min(100, hunger + hrs * (bNormal.hunger || 0)));
      energy = Math.max(0, Math.min(100, energy + hrs * (bNormal.energy || 0)));
      mood   = Math.max(0, Math.min(100, mood   + hrs * (bNormal.mood || 0)));
    }
  }
  return { hunger, energy, mood };
}

const VOLLEY_PRACTICE_LETTER_RE = /練球|練波|練排球|練快攻|快攻|體育館|練跳高|摸網|排球鞋|練習賽|托十球波|扣殺|影山/;

function pickUniqueLetter(state, isAtCourt = false, random = Math.random) {
  // Pure pick: do NOT mutate recentLetterIdxs here. The caller records the index
  // only after the notification has actually been sent (see applySchoolMailPlan),
  // so a failed send does not consume a letter.
  const recent = (state.mailbox && Array.isArray(state.mailbox.recentLetterIdxs))
    ? state.mailbox.recentLetterIdxs.filter(i => Number.isInteger(i) && i >= 0 && i < SCHOOL_LETTERS.length)
    : [];
  const allowed = [];
  for (let i = 0; i < SCHOOL_LETTERS.length; i++) {
    if (!isAtCourt && VOLLEY_PRACTICE_LETTER_RE.test(SCHOOL_LETTERS[i])) continue;
    allowed.push(i);
  }
  const candidates = allowed.filter(i => !recent.includes(i));
  const pool = candidates.length > 0 ? candidates : (allowed.length > 0 ? allowed : SCHOOL_LETTERS.map((_, i) => i));
  const idx = pool[Math.floor(random() * pool.length)];
  return { idx, text: SCHOOL_LETTERS[idx] };
}

// Returns true only when a notification was actually delivered to a push
// service (native Web Push accepted, or Bark answered with an OK status).
// Callers must not mark alerts/mail as sent when this returns false.
async function sendNotification(state, title, body, iconUrl, tag = 'hinata-msg', deps = {}) {
  const fetchImpl = deps.fetch || fetch;
  // 1. Primary: Native iOS PWA Web Push (tapping notification opens Home Screen App directly!)
  if (state.webPushSub && VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
    try {
      const wp = deps.webpush || loadWebPush();
      // Apple APNs requires a valid https:// or real email subject (never .local)
      wp.setVapidDetails(GAME_URL, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
      await wp.sendNotification(
        state.webPushSub,
        JSON.stringify({ title, body, icon: iconUrl, url: './', tag })
      );
      console.log('Native PWA Web Push sent:', title, body);
      return true;
    } catch (err) {
      console.error('Native Web Push error:', err.statusCode || err.message, err.body || '');
    }
  }
  // 2. Fallback: Bark (only if native push wasn't sent)
  const barkUrl = (process.env.BARK_URL || state.barkUrl || '').trim();
  if (barkUrl) {
    try {
      const base = barkUrl.replace(/\/+$/, '');
      const endpoint = `${base}/${encodeURIComponent(title)}/${encodeURIComponent(body)}?icon=${encodeURIComponent(iconUrl)}&group=Hinata`;
      const res = await fetchImpl(endpoint);
      console.log('Bark fallback push:', res.status, title);
      if (res.ok) return true;
      console.error('Bark fallback push failed with HTTP', res.status);
    } catch (err) {
      console.error('Bark fallback push error:', err.message || err);
    }
  }
  return false;
}

function isFirestorePreconditionConflict(status, bodyText) {
  // Firestore REST reports a failed currentDocument.updateTime precondition as
  // FAILED_PRECONDITION (HTTP 400); contention can also surface as ABORTED (409).
  if (status === 409) return true;
  return status === 400 && /FAILED_PRECONDITION|precondition/i.test(bodyText || '');
}

// Record a school letter that has already been sent into (possibly freshly
// re-read) state. Safe to call again on retry: the botId dedupes the mailbox
// item, and counters/timestamps only move forward.
function applySchoolMailPlan(state, pet, plan) {
  if (!state.mailbox) state.mailbox = { items: [], lastMailDate: null, lastInviteDate: null, recentLetterIdxs: [] };
  if (!Array.isArray(state.mailbox.items)) state.mailbox.items = [];
  const alreadyInMailbox = state.mailbox.items.some(it => it && it.botId === plan.botId);
  if (!alreadyInMailbox) {
    state.mailbox.items.push({
      sender: 'hinata', type: 'letter', read: false,
      timeStr: `平日 ${plan.timeLabel}`, text: plan.text, botId: plan.botId
    });
    if (state.mailbox.items.length > 20) state.mailbox.items = state.mailbox.items.slice(-20);
    const recent = Array.isArray(state.mailbox.recentLetterIdxs)
      ? state.mailbox.recentLetterIdxs.filter(i => Number.isInteger(i) && i >= 0 && i < SCHOOL_LETTERS.length)
      : [];
    // Keep the last 10, matching the game.
    state.mailbox.recentLetterIdxs = [...recent, plan.idx].slice(-10);
    if (pet.dailyAutoCounts && pet.dailyAutoCounts.date === plan.todayStr) {
      pet.dailyAutoCounts.schoolMail = (pet.dailyAutoCounts.schoolMail || 0) + 1;
    }
  }
  state.mailbox.lastMailDate = plan.todayStr;
  pet.lastSchoolMailAt = Math.max(pet.lastSchoolMailAt || 0, plan.sentAt);
}

async function main(deps = {}) {
  const fetchImpl = deps.fetch || fetch;
  const nowFn = deps.now || Date.now;
  const random = deps.random || Math.random;
  const maxAttempts = deps.maxAttempts || 4;

  // Notifications already delivered during THIS run, remembered across
  // conflict retries so a re-read/recompute never sends them twice.
  // Their marks are re-applied onto the freshly read state instead.
  const sentLowAlerts = new Map(); // stat key -> sentAt ms
  const failedKeys = new Set();    // stat keys / 'schoolMail' whose send failed this run
  const notificationFailures = [];
  // School-mail decision is rolled once per run: a retry must not re-roll
  // (that would change the effective probability) nor pick a different letter.
  let schoolPlan = null; // { decision:'skip' } | { decision:'send', idx, text, botId, todayStr, timeLabel, sent, sentAt }

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const res = await fetchImpl(DOC_URL);
    if (!res.ok) throw new Error(`Firestore fetch failed: HTTP ${res.status}`);
    const doc = await res.json();
    const rawPayload = doc?.fields?.payload?.stringValue;
    if (!rawPayload) { console.log('No payload in Firestore yet.'); return; }
    if (!doc.updateTime) throw new Error('Firestore document has no updateTime; refusing to write without a precondition.');
    const state = JSON.parse(rawPayload);

    const hasPendingSent = sentLowAlerts.size > 0 || Boolean(schoolPlan && schoolPlan.sent);
    const hasWebPush = Boolean(state.webPushSub && VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY);
    const hasBark = Boolean((process.env.BARK_URL || state.barkUrl || '').trim());
    if (!hasWebPush && !hasBark && !hasPendingSent) {
      console.log('No Web Push subscription or Bark URL configured; nothing to do.');
      return;
    }

    const pet = state.pets?.hinata || state.pets?.[state.activeCharId || 'hinata'];
    if (!pet) {
      if (hasPendingSent) throw new Error('Pet state disappeared while recording sent notifications.');
      return;
    }
    const hk = getHKNow(nowFn());
    const isCustomHol = state.holidayDate === hk.todayStr || (Array.isArray(state.customHolidays) && state.customHolidays.includes(hk.todayStr));
    const isWeekend = (hk.dow === 0 || hk.dow === 6) || isCustomHol;
    let dirty = false;

    // 1. Simulate real-time hunger / energy / mood using the exact in-game schedule & balance rules
    const sim = simulateStatsToNow(state, pet, hk.nowMs);
    const estHunger = Math.round(sim.hunger);
    const estEnergy = Math.round(sim.energy);
    const estMood   = Math.round(sim.mood);

    if (!pet.lastLowAlertAt) pet.lastLowAlertAt = { hunger: 0, energy: 0, mood: 0 };
    const COOL_MS = 2 * 3600 * 1000;
    const lowAlerts = [
      { key: 'hunger', value: estHunger, threshold: 25, title: '日向翔陽好肚餓 🍙',
        body: `「哥哥…我個肚仔好餓呀（飽食 ${estHunger}%），快啲返嚟餵我食嘢啦！😢」`, tag: 'hinata-hunger' },
      { key: 'energy', value: estEnergy, threshold: 25, title: '日向翔陽好攰呀 ⚡',
        body: `「哥哥…我冇晒電好眼瞓呀（精力 ${estEnergy}%），過嚟睇下我啦…😴」`, tag: 'hinata-energy' },
      { key: 'mood', value: estMood, threshold: 30, title: '日向翔陽唔開心 😢',
        body: `「哥哥…我心情有啲低落（心情 ${estMood}%），可唔可以摸下我頭陪下我？💛」`, tag: 'hinata-mood' }
    ];
    if (hk.hour >= 8 && hk.hour <= 23) {
      for (const alert of lowAlerts) {
        if (sentLowAlerts.has(alert.key)) {
          // Already delivered on an earlier attempt: only record it on the fresh state.
          pet.lastLowAlertAt[alert.key] = Math.max(pet.lastLowAlertAt[alert.key] || 0, sentLowAlerts.get(alert.key));
          dirty = true;
          continue;
        }
        if (failedKeys.has(alert.key)) continue;
        if (alert.value <= alert.threshold && hk.nowMs - (pet.lastLowAlertAt[alert.key] || 0) >= COOL_MS) {
          const delivered = await sendNotification(state, alert.title, alert.body, ICON_CRY, alert.tag, deps);
          if (delivered) {
            sentLowAlerts.set(alert.key, hk.nowMs);
            pet.lastLowAlertAt[alert.key] = hk.nowMs;
            dirty = true;
          } else {
            // Not delivered: do not consume the cooldown, so a later run can retry.
            failedKeys.add(alert.key);
            notificationFailures.push(alert.key);
            console.error(`Low-stat alert (${alert.key}) was not delivered; leaving it unmarked.`);
          }
        }
      }
    } else if (sentLowAlerts.size > 0) {
      for (const [key, sentAt] of sentLowAlerts) {
        pet.lastLowAlertAt[key] = Math.max(pet.lastLowAlertAt[key] || 0, sentAt);
      }
      dirty = true;
    }

    // 2. Weekday school message roll (or force_test).
    // Defaults/cooldowns match the game: prob 5, maxPerDay 1; 10/18/28 minutes.
    const aeSm = (state.autoEvents && state.autoEvents.schoolMail) || { prob: 5, maxPerDay: 1 };
    if (!pet.dailyAutoCounts || pet.dailyAutoCounts.date !== hk.todayStr) {
      pet.dailyAutoCounts = { date: hk.todayStr, toilet: 0, konbiniAsk: 0, parkAsk: 0, backyardAsk: 0, schoolMail: 0, snackBuy: 0 };
    }
    const smCnt = pet.dailyAutoCounts.schoolMail || 0;
    const forceTest = (process.env.FORCE_TEST === 'true');
    const inSchoolHours = !isWeekend && hk.totalMin >= 530 && hk.totalMin < 1020;
    const mailCooldownMs = aeSm.maxPerDay >= 10 ? 10 * 60 * 1000 : (aeSm.maxPerDay >= 5 ? 18 * 60 * 1000 : 28 * 60 * 1000);
    const minsSinceLast = pet.lastSchoolMailAt ? Math.round((hk.nowMs - pet.lastSchoolMailAt) / 60000) : 999;

    console.log(`[SchoolMail] hk=${hk.todayStr} ${hk.timeLabel} weekend=${isWeekend} inSchool=${inSchoolHours} prob=${aeSm.prob} max=${aeSm.maxPerDay} cnt=${smCnt} minsSinceLast=${minsSinceLast} cooldownMin=${mailCooldownMs / 60000} forceTest=${forceTest} attempt=${attempt}`);

    if (schoolPlan && schoolPlan.sent) {
      applySchoolMailPlan(state, pet, schoolPlan);
      dirty = true;
    } else if (!schoolPlan && (forceTest || (inSchoolHours && aeSm.prob > 0 && aeSm.maxPerDay > 0 && smCnt < aeSm.maxPerDay && (hk.nowMs - (pet.lastSchoolMailAt || 0) >= mailCooldownMs)))) {
      const roll = random() * 100;
      if (forceTest || roll < aeSm.prob) {
        const isAtCourtNow = !isWeekend && hk.totalMin >= 945 && hk.totalMin < 1020;
        const pick = pickUniqueLetter(state, isAtCourtNow, random);
        schoolPlan = {
          decision: 'send', idx: pick.idx, text: pick.text,
          botId: `bot-${hk.nowMs}-${pick.idx}`,
          todayStr: hk.todayStr, timeLabel: hk.timeLabel,
          sent: false, sentAt: null
        };
        const delivered = await sendNotification(state, '日向翔陽傳咗訊息畀你 🏐', pick.text, ICON_NORMAL, 'hinata-mail', deps);
        if (delivered) {
          schoolPlan.sent = true;
          schoolPlan.sentAt = hk.nowMs;
          applySchoolMailPlan(state, pet, schoolPlan);
          dirty = true;
        } else {
          // Not delivered: do not add to mailbox, count, cooldown or recent list.
          failedKeys.add('schoolMail');
          notificationFailures.push('schoolMail');
          console.error('School mail notification was not delivered; leaving it unrecorded.');
        }
      } else {
        schoolPlan = { decision: 'skip' };
        console.log(`[SchoolMail] roll=${roll.toFixed(1)} >= prob=${aeSm.prob}, skip this run.`);
      }
    }

    if (!dirty) {
      if (notificationFailures.length > 0) {
        throw new Error(`Notification delivery failed for: ${notificationFailures.join(', ')}`);
      }
      console.log('No changes to sync.');
      return;
    }

    // Write back ONLY if nobody (the game, another bot run) changed the
    // document since we read it. On conflict, loop: re-read the newest
    // state and re-apply only our marks, preserving newer game progress.
    const writeMs = Math.max(nowFn(), state.savedAt || 0);
    state.savedAt = writeMs;
    const patchUrl = `${DOC_URL}&updateMask.fieldPaths=payload&updateMask.fieldPaths=updatedAt&currentDocument.updateTime=${encodeURIComponent(doc.updateTime)}`;
    const pRes = await fetchImpl(patchUrl, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          payload: { stringValue: JSON.stringify(state) },
          updatedAt: { integerValue: String(writeMs) }
        }
      })
    });
    if (pRes.ok) {
      console.log('Firestore synced:', pRes.status);
      if (notificationFailures.length > 0) {
        throw new Error(`Notification delivery failed for: ${notificationFailures.join(', ')} (other changes were synced)`);
      }
      return;
    }
    let errBody = '';
    try { errBody = await pRes.text(); } catch (_) {}
    if (isFirestorePreconditionConflict(pRes.status, errBody)) {
      if (attempt < maxAttempts) {
        console.warn(`Firestore document changed since read (HTTP ${pRes.status}); re-reading and retrying (${attempt}/${maxAttempts})...`);
        continue;
      }
      throw new Error(`Firestore sync kept conflicting after ${maxAttempts} attempts; giving up without overwriting newer progress.`);
    }
    throw new Error(`Firestore sync failed: HTTP ${pRes.status}${errBody ? ' ' + errBody.slice(0, 300) : ''}`);
  }
  throw new Error(`Firestore sync kept conflicting after ${maxAttempts} attempts; giving up without overwriting newer progress.`);
}

export { main, sendNotification, pickUniqueLetter, applySchoolMailPlan, isFirestorePreconditionConflict, SCHOOL_LETTERS };

const isDirectRun = (() => {
  try {
    return Boolean(process.argv[1]) && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;
  } catch (_) {
    return false;
  }
})();
if (isDirectRun) {
  main().catch((err) => { console.error(err); process.exit(1); });
}
