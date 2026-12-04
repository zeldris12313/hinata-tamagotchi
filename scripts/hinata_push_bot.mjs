// Hinata Tamagotchi Cloud Push Bot (Native iOS PWA Web Push + optional Bark fallback + Firestore Mailbox Sync)
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const webpush = require('web-push');

const FIREBASE_PROJECT = 'hinata-tamagotchi';
const FIREBASE_API_KEY = 'AIzaSyCqASayonPmiJSoku8s0oTrS12hv-0_P10';
const DOC_URL = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT}/databases/(default)/documents/hinata_saves/main?key=${FIREBASE_API_KEY}`;
const GAME_URL = 'https://zeldris12313.github.io/hinata-tamagotchi/';
const ICON_NORMAL = `${GAME_URL}assets/chibiSchool.png`;
const ICON_CRY = `${GAME_URL}assets/chibiSchoolCry.png`;
const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY || 'BIhtiC0UKFDconvLKHdne1Tv_xG3BGe_YKfkc5kET7zgBRZyyey62ZuQfGufGnmO8sVJwhwthcqv5BZbxQqoaDI';
const VAPID_PRIVATE_KEY = (process.env.VAPID_PRIVATE_KEY || '').trim();

// All letters match index.html LETTER_REPLIES_MAP so every cloud message has interactive replies in-app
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
  '「返屋企想同哥哥打一場排球 Game，今次我唔會輸㗎！🎮🔥」',
  '「啱啱體育館啲陽光射落嚟好靚，好似動畫入面咁！☀️🏐」'
];

function getHKNow() {
  const now = new Date();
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

function pickUniqueLetter(state, isAtCourt = false) {
  if (!state.mailbox) state.mailbox = { items: [], lastMailDate: null, lastInviteDate: null, recentLetterIdxs: [] };
  const recent = Array.isArray(state.mailbox.recentLetterIdxs) ? state.mailbox.recentLetterIdxs : [];
  const allowed = [];
  for (let i = 0; i < SCHOOL_LETTERS.length; i++) {
    if (!isAtCourt && VOLLEY_PRACTICE_LETTER_RE.test(SCHOOL_LETTERS[i])) continue;
    allowed.push(i);
  }
  const candidates = allowed.filter(i => !recent.includes(i));
  const pool = candidates.length > 0 ? candidates : (allowed.length > 0 ? allowed : SCHOOL_LETTERS.map((_, i) => i));
  const idx = pool[Math.floor(Math.random() * pool.length)];
  state.mailbox.recentLetterIdxs = [...recent, idx].slice(-8);
  return SCHOOL_LETTERS[idx];
}

async function sendNotification(state, title, body, iconUrl, tag = 'hinata-msg') {
  let sentNative = false;
  // 1. Primary: Native iOS PWA Web Push (tapping notification opens Home Screen App directly!)
  if (state.webPushSub && VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
    try {
      // Apple APNs requires a valid https:// or real email subject (never .local)
      webpush.setVapidDetails(GAME_URL, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
      await webpush.sendNotification(
        state.webPushSub,
        JSON.stringify({ title, body, icon: iconUrl, url: './', tag })
      );
      console.log('Native PWA Web Push sent:', title, body);
      sentNative = true;
    } catch (err) {
      console.error('Native Web Push error:', err.statusCode || err.message, err.body || '');
    }
  }
  // 2. Fallback: Bark (only if native push wasn't sent)
  const barkUrl = (process.env.BARK_URL || state.barkUrl || '').trim();
  if (!sentNative && barkUrl) {
    const base = barkUrl.replace(/\/+$/, '');
    const endpoint = `${base}/${encodeURIComponent(title)}/${encodeURIComponent(body)}?icon=${encodeURIComponent(iconUrl)}&group=Hinata`;
    const res = await fetch(endpoint);
    console.log('Bark fallback push:', res.status, title);
  }
}

async function main() {
  const res = await fetch(DOC_URL);
  if (!res.ok) { console.log('Firestore fetch failed:', res.status); return; }
  const doc = await res.json();
  const rawPayload = doc?.fields?.payload?.stringValue;
  if (!rawPayload) { console.log('No payload in Firestore yet.'); return; }
  const state = JSON.parse(rawPayload);

  const hasWebPush = Boolean(state.webPushSub && VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY);
  const hasBark = Boolean((process.env.BARK_URL || state.barkUrl || '').trim());
  if (!hasWebPush && !hasBark) {
    console.log('No Web Push subscription or Bark URL found yet.');
    return;
  }

  const pet = state.pets?.hinata || state.pets?.[state.activeCharId || 'hinata'];
  if (!pet) return;
  const hk = getHKNow();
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

  if (hk.hour >= 8 && hk.hour <= 23) {
    if (estHunger <= 25 && hk.nowMs - (pet.lastLowAlertAt.hunger || 0) >= COOL_MS) {
      await sendNotification(state, '日向翔陽好肚餓 🍙', `「哥哥…我個肚仔好餓呀（飽食 ${estHunger}%），快啲返嚟餵我食嘢啦！😢」`, ICON_CRY, 'hinata-hunger');
      pet.lastLowAlertAt.hunger = hk.nowMs;
      dirty = true;
    }
    if (estEnergy <= 25 && hk.nowMs - (pet.lastLowAlertAt.energy || 0) >= COOL_MS) {
      await sendNotification(state, '日向翔陽好攰呀 ⚡', `「哥哥…我冇晒電好眼瞓呀（精力 ${estEnergy}%），過嚟睇下我啦…😴」`, ICON_CRY, 'hinata-energy');
      pet.lastLowAlertAt.energy = hk.nowMs;
      dirty = true;
    }
    if (estMood <= 30 && hk.nowMs - (pet.lastLowAlertAt.mood || 0) >= COOL_MS) {
      await sendNotification(state, '日向翔陽唔開心 😢', `「哥哥…我心情有啲低落（心情 ${estMood}%），可唔可以摸下我頭陪下我？💛」`, ICON_CRY, 'hinata-mood');
      pet.lastLowAlertAt.mood = hk.nowMs;
      dirty = true;
    }
  }

  // 2. Weekday school message roll (or force_test)
  const aeSm = (state.autoEvents && state.autoEvents.schoolMail) || { prob: 25, maxPerDay: 5 };
  if (!pet.dailyAutoCounts || pet.dailyAutoCounts.date !== hk.todayStr) {
    pet.dailyAutoCounts = { date: hk.todayStr, toilet: 0, konbiniAsk: 0, parkAsk: 0, backyardAsk: 0, schoolMail: 0, snackBuy: 0 };
  }
  const smCnt = pet.dailyAutoCounts.schoolMail || 0;
  const forceTest = (process.env.FORCE_TEST === 'true');
  const inSchoolHours = !isWeekend && hk.totalMin >= 530 && hk.totalMin < 1020;
  // Scale cooldown dynamically with maxPerDay so high-frequency settings (e.g. 15/day) fire reliably every cron run
  const mailCooldownMs = aeSm.maxPerDay >= 10 ? 9 * 60 * 1000 : (aeSm.maxPerDay >= 5 ? 18 * 60 * 1000 : 28 * 60 * 1000);
  const minsSinceLast = pet.lastSchoolMailAt ? Math.round((hk.nowMs - pet.lastSchoolMailAt) / 60000) : 999;

  console.log(`Status: HK=${hk.todayStr} ${hk.timeLabel} weekend=${isWeekend} inSchool=${inSchoolHours} stats=H${estHunger}/E${estEnergy}/M${estMood} prob=${aeSm.prob}% count=${smCnt}/${aeSm.maxPerDay} minsSinceLast=${minsSinceLast} cooldown=${Math.round(mailCooldownMs/60000)}m webPush=${hasWebPush}`);

  if (forceTest || (inSchoolHours && aeSm.prob > 0 && aeSm.maxPerDay > 0 && smCnt < aeSm.maxPerDay && (hk.nowMs - (pet.lastSchoolMailAt || 0) >= mailCooldownMs))) {
    const roll = Math.random() * 100;
    if (forceTest || roll < aeSm.prob) {
      const isAtCourtNow = !isWeekend && hk.totalMin >= 945 && hk.totalMin < 1020;
      const txt = pickUniqueLetter(state, isAtCourtNow);
      pet.lastSchoolMailAt = hk.nowMs;
      pet.dailyAutoCounts.schoolMail = smCnt + 1;
      if (!state.mailbox) state.mailbox = { items: [], lastMailDate: null, lastInviteDate: null, recentLetterIdxs: [] };
      if (!Array.isArray(state.mailbox.items)) state.mailbox.items = [];
      state.mailbox.lastMailDate = hk.todayStr;
      state.mailbox.items.push({ sender: 'hinata', type: 'letter', read: false, timeStr: `平日 ${hk.timeLabel}`, text: txt });
      if (state.mailbox.items.length > 20) state.mailbox.items = state.mailbox.items.slice(-20);
      await sendNotification(state, '日向翔陽傳咗訊息畀你 🏐', txt, ICON_NORMAL, 'hinata-mail');
      dirty = true;
    } else {
      console.log(`Skipped by probability roll: rolled ${roll.toFixed(1)} >= ${aeSm.prob}%`);
    }
  }

  if (dirty) {
    state.savedAt = hk.nowMs;
    const patchUrl = `${DOC_URL}&updateMask.fieldPaths=payload&updateMask.fieldPaths=updatedAt`;
    const pRes = await fetch(patchUrl, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          payload: { stringValue: JSON.stringify(state) },
          updatedAt: { integerValue: String(hk.nowMs) }
        }
      })
    });
    console.log('Firestore synced:', pRes.status);
  } else {
    console.log('Checked cleanly; no push triggered this run.');
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
