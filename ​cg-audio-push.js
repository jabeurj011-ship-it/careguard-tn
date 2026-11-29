/* SoinsDar — Audio, TTS, Ringtones & Push/FCM Module */
(function () {
  'use strict';
  const S = window.CG_SHARED || {};
  const CONFIG = S.CONFIG, $ = S.$, sbClient = S.client;
  const getLang = S.getLang, getRole = S.getRole;

  let activeAudio = null;
  let activeStopTimer = null;
  const wavCache = {};
  let fcmInitialized = false;

  function unlockAudioOnce() {
    try {
      if (window.__cgAudioCtx && window.__cgAudioCtx.state === 'suspended') window.__cgAudioCtx.resume().catch(() => {});
      if (!window.__cgAudioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) window.__cgAudioCtx = new AC();
      }
      if (window.__cgAudioCtx && window.__cgAudioCtx.state === 'suspended') {
        window.__cgAudioCtx.resume().catch(() => {});
      }
    } catch (_) {}
  }
  if (typeof window !== 'undefined') {
    ['pointerdown', 'touchstart', 'click'].forEach((ev) => {
      window.addEventListener(ev, unlockAudioOnce, { once: true, passive: true });
    });
  }

  const RINGTONE_STUDIO = [
    { id: 'loud_phone', icon: '📞', ar: 'رنين هاتف كلاسيكي قوي', fr: 'Sonnerie téléphone classique', descAr: 'رنين واضح ومسموع من بعيد', descFr: 'Sonnerie forte et claire' },
    { id: 'urgent_alarm', icon: '🚨', ar: 'إنذار طوارئ طبي', fr: 'Alarme médicale urgente', descAr: 'نغمة تنبيه عاجلة وعالية', descFr: 'Alerte urgente haute fréquence' },
    { id: 'classic_bell', icon: '🔔', ar: 'جرس دواء هادئ', fr: 'Carillon médicament doux', descAr: 'نغمة جرس لطيفة ومريحة', descFr: 'Mélodie douce et apaisante' },
    { id: 'piano_melody', icon: '🎹', ar: 'معزوفة بيانو دافئة', fr: 'Mélodie piano chaleureuse', descAr: 'نغمات بيانو واضحة وراقية', descFr: 'Notes de piano harmonieuses' },
    { id: 'morning_harp', icon: '🕊️', ar: 'رنّة صباحية لطيفة', fr: 'Harpe matinale douce', descAr: 'أوتار هادئة لتنبيه الصباح', descFr: 'Accords doux pour le matin' },
    { id: 'high_clarity', icon: '📢', ar: 'منبّه عالي الوضوح', fr: 'Alerte haute clarté', descAr: 'مناسب لضعاف السمع', descFr: 'Idéal pour malentendants' },
    { id: 'warm_chime', icon: '🎶', ar: 'أجراس شرقية دافئة', fr: 'Carillon oriental chaleureux', descAr: 'نغمة أجراس دافئة ومميّزة', descFr: 'Carillon chaleureux et distinct' },
    { id: 'gentle_flute', icon: '🪈', ar: 'ناي هادئ ومريح', fr: 'Flûte douce et apaisante', descAr: 'لحن ناي لطيف غير مزعج', descFr: 'Mélodie douce de flûte' },
    { id: 'digital_beep', icon: '⌚', ar: 'منبّه رقمي متدرّج', fr: 'Bip numérique progressif', descAr: 'رنّات رقمية واضحة ومتكرّرة', descFr: 'Bips numériques nets' },
    { id: 'crystal_pulse', icon: '✨', ar: 'نبض كريستالي واضح', fr: 'Impulsion cristalline claire', descAr: 'نغمة متألّقة سهلة السماع', descFr: 'Accord cristallin facile à entendre' }
  ];

  function buildPresetWavUrl(mode) {
    if (wavCache[mode]) return wavCache[mode];
    const sr = 16000;
    const durSec = 6.0;
    const numSamples = Math.floor(sr * durSec);
    const buf = new ArrayBuffer(44 + numSamples * 2);
    const v = new DataView(buf);
    const writeStr = (off, str) => { for (let i = 0; i < str.length; i++) v.setUint8(off + i, str.charCodeAt(i)); };
    writeStr(0, 'RIFF');
    v.setUint32(4, 36 + numSamples * 2, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    v.setUint32(16, 16, true);
    v.setUint16(20, 1, true);
    v.setUint16(22, 1, true);
    v.setUint32(24, sr, true);
    v.setUint32(28, sr * 2, true);
    v.setUint16(32, 2, true);
    v.setUint16(34, 16, true);
    writeStr(36, 'data');
    v.setUint32(40, numSamples * 2, true);

    for (let i = 0; i < numSamples; i++) {
      const t = i / sr;
      let s = 0;
      if (mode === 'urgent_alarm') {
        const cyc = t % 0.6;
        const f = cyc < 0.3 ? 1046.5 : 1396.9;
        const env = (cyc % 0.3) < 0.25 ? 0.9 : 0.15;
        s = env * (0.65 * Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(2 * Math.PI * (f * 1.5) * t));
      } else if (mode === 'classic_bell') {
        const cyc = t % 1.5;
        const notes = [523.25, 659.25, 783.99, 1046.5];
        const idx = Math.min(3, Math.floor(cyc / 0.28));
        const localT = cyc - idx * 0.28;
        const env = cyc < 1.25 ? Math.exp(-localT * 4.5) : 0;
        const f = notes[idx];
        s = env * (0.75 * Math.sin(2 * Math.PI * f * t) + 0.2 * Math.sin(2 * Math.PI * f * 2 * t));
      } else if (mode === 'piano_melody') {
        const cyc = t % 2.4;
        const notes = [523.25, 587.33, 659.25, 783.99, 659.25, 1046.5];
        const idx = Math.min(5, Math.floor(cyc / 0.36));
        const localT = cyc - idx * 0.36;
        const env = cyc < 2.2 ? Math.exp(-localT * 3.8) : 0;
        const f = notes[idx];
        s = env * (0.65 * Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(2 * Math.PI * f * 2 * t) + 0.1 * Math.sin(2 * Math.PI * f * 3 * t));
      } else if (mode === 'morning_harp') {
        const cyc = t % 2.0;
        const notes = [440, 554.37, 659.25, 880, 1108.73];
        const idx = Math.min(4, Math.floor(cyc / 0.22));
        const localT = cyc - idx * 0.22;
        const env = cyc < 1.7 ? Math.exp(-localT * 3.0) : 0;
        const f = notes[idx];
        s = env * (0.7 * Math.sin(2 * Math.PI * f * t) + 0.2 * Math.sin(2 * Math.PI * f * 2 * t));
      } else if (mode === 'high_clarity') {
        const cyc = t % 1.2;
        const pulse = (cyc < 0.22) || (cyc >= 0.32 && cyc < 0.54) || (cyc >= 0.64 && cyc < 0.86);
        if (pulse) s = 0.9 * (0.6 * Math.sin(2 * Math.PI * 1174.66 * t) + 0.4 * Math.sin(2 * Math.PI * 1760 * t));
      } else if (mode === 'warm_chime') {
        const cyc = t % 2.4;
        const notes = [587.33, 739.99, 880, 1108.73, 1174.66];
        const idx = Math.min(4, Math.floor(cyc / 0.34));
        const localT = cyc - idx * 0.34;
        const env = cyc < 2.1 ? Math.exp(-localT * 2.8) : 0;
        const f = notes[idx];
        s = env * (0.65 * Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(2 * Math.PI * f * 2 * t) + 0.1 * Math.sin(2 * Math.PI * f * 0.5 * t));
      } else if (mode === 'gentle_flute') {
        const cyc = t % 2.6;
        const notes = [523.25, 659.25, 587.33, 783.99];
        const idx = Math.min(3, Math.floor(cyc / 0.55));
        const localT = cyc - idx * 0.55;
        const env = cyc < 2.2 ? Math.sin(Math.min(1, localT / 0.55) * Math.PI) * 0.85 : 0;
        const vib = 1 + 0.008 * Math.sin(2 * Math.PI * 5.5 * t);
        const f = notes[idx] * vib;
        s = env * (0.8 * Math.sin(2 * Math.PI * f * t) + 0.15 * Math.sin(2 * Math.PI * f * 2 * t));
      } else if (mode === 'digital_beep') {
        const cyc = t % 1.4;
        const on = (cyc < 0.14) || (cyc >= 0.22 && cyc < 0.36) || (cyc >= 0.44 && cyc < 0.58) || (cyc >= 0.66 && cyc < 0.82);
        if (on) s = 0.85 * Math.sin(2 * Math.PI * 1567.98 * t);
      } else if (mode === 'crystal_pulse') {
        const cyc = t % 1.8;
        const notes = [659.25, 880, 1046.5, 1318.51];
        const idx = Math.min(3, Math.floor(cyc / 0.28));
        const localT = cyc - idx * 0.28;
        const env = cyc < 1.55 ? Math.exp(-localT * 3.6) : 0;
        const f = notes[idx];
        s = env * (0.65 * Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(2 * Math.PI * f * 2 * t));
      } else {
        const cyc = t % 2.2;
        if (cyc < 1.4 && (Math.floor(cyc * 16) % 2 === 0 || cyc < 0.7)) {
          s = 0.85 * (0.55 * Math.sin(2 * Math.PI * 740 * t) + 0.45 * Math.sin(2 * Math.PI * 987.77 * t));
        }
      }
      const clamped = Math.max(-1, Math.min(1, s));
      v.setInt16(44 + i * 2, clamped * 32767, true);
    }
    const url = URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
    wavCache[mode] = url;
    return url;
  }

  function renderRingtoneStudio(containerEl, onPicked) {
    if (!containerEl) return;
    const isFr = getLang() === 'fr';
    const cur = localStorage.getItem(CONFIG.RINGTONE_KEY) || 'loud_phone';
    containerEl.replaceChildren();
    RINGTONE_STUDIO.forEach((r) => {
      const isActive = cur === r.id;
      const row = document.createElement('div');
      row.className = isActive
        ? 'flex items-center justify-between gap-2 rounded-2xl border-2 border-[#0A4D68] bg-[#E8F4FD] p-2.5'
        : 'flex items-center justify-between gap-2 rounded-2xl border border-[#CFE3F5] bg-white p-2.5';
      const info = document.createElement('div');
      info.className = 'min-w-0 flex-1';
      const ttl = document.createElement('p');
      ttl.className = 'text-xs font-black text-[#0B2538] truncate';
      ttl.textContent = `${r.icon} ${isFr ? r.fr : r.ar}`;
      const sub = document.createElement('p');
      sub.className = 'text-[10px] font-bold text-[#4A657A] truncate';
      sub.textContent = isFr ? r.descFr : r.descAr;
      info.append(ttl, sub);

      const btns = document.createElement('div');
      btns.className = 'flex items-center gap-1.5 shrink-0';
      const playB = document.createElement('button');
      playB.type = 'button';
      playB.className = 'tap-btn rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-black text-amber-950';
      playB.textContent = '▶️';
      playB.addEventListener('click', () => playStrongRingtone(r.id));

      const pickB = document.createElement('button');
      pickB.type = 'button';
      pickB.className = isActive
        ? 'tap-btn rounded-xl bg-[#0A4D68] px-2.5 py-1.5 text-[11px] font-black text-white'
        : 'tap-btn rounded-xl border border-[#0A4D68]/30 bg-white px-2.5 py-1.5 text-[11px] font-black text-[#0A4D68]';
      pickB.textContent = isActive ? (isFr ? '✓ Choisi' : '✓ مختارة') : (isFr ? 'Choisir' : 'اختيار');
      pickB.addEventListener('click', () => {
        localStorage.setItem(CONFIG.RINGTONE_KEY, r.id);
        playStrongRingtone(r.id);
        renderRingtoneStudio(containerEl, onPicked);
        if (onPicked) onPicked(r.id);
      });
      btns.append(playB, pickB);
      row.append(info, btns);
      containerEl.appendChild(row);
    });
  }

  function stopRingtone() {
    if (speechRestoreTimer) { clearTimeout(speechRestoreTimer); speechRestoreTimer = null; }
    if (activeStopTimer) { clearTimeout(activeStopTimer); activeStopTimer = null; }
    if (activeAudio) {
      try { activeAudio.muted = true; activeAudio.volume = 0; activeAudio.pause(); activeAudio.currentTime = 0; } catch (_) {}
      activeAudio = null;
    }
    try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (_) {}
    try {
      if (window.__cgAudioCtx && window.__cgAudioCtx.state === 'running') {
        window.__cgAudioCtx.suspend().catch(() => {});
      }
    } catch (_) {}
    try {
      const Cap = window.Capacitor;
      const NA = Cap && typeof Cap.isNativePlatform === 'function' && Cap.isNativePlatform() && Cap.Plugins && Cap.Plugins.SoinsDarAlarm;
      if (NA && typeof NA.stopAlarm === 'function') NA.stopAlarm().catch(() => {});
    } catch (_) {}
  }
  function playStrongRingtone(overrideMode) {
    stopRingtone();
    unlockAudioOnce();
    if (navigator.vibrate) { try { navigator.vibrate([500, 200, 500, 200, 700]); } catch (_) {} }
    const cleanOverride = (typeof overrideMode === 'string') ? overrideMode : '';
    const preset = cleanOverride || localStorage.getItem(CONFIG.RINGTONE_KEY) || 'loud_phone';
    const customUrl = localStorage.getItem('cg_v2_custom_ringtone_url') || '';
    const srcUrl = (preset === 'custom_file' && customUrl) ? customUrl : buildPresetWavUrl(preset);
    try {
      activeAudio = new Audio(srcUrl);
      activeAudio.volume = 1.0;
      activeAudio.play().catch(() => playSynth(preset));
      activeStopTimer = setTimeout(stopRingtone, 9000);
    } catch (_) {
      playSynth(preset);
    }
  }
  function playSynth(mode) {
    try {
      unlockAudioOnce();
      const ctx = window.__cgAudioCtx;
      if (!ctx) return;
      const now = ctx.currentTime;
      const bursts = mode === 'urgent_alarm' ? 8 : 6;
      for (let i = 0; i < bursts; i++) {
        const t = now + i * 0.42;
        const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
        o1.type = mode === 'urgent_alarm' ? 'sawtooth' : (mode === 'classic_bell' ? 'triangle' : 'square');
        o2.type = 'triangle';
        o1.frequency.setValueAtTime(mode === 'urgent_alarm' ? 1046.5 : (mode === 'classic_bell' ? 523.25 : 740), t);
        o2.frequency.setValueAtTime(mode === 'urgent_alarm' ? 1396.9 : (mode === 'classic_bell' ? 783.99 : 987.77), t);
        g.gain.setValueAtTime(0.9, t);
        g.gain.exponentialRampToValueAtTime(0.02, t + 0.36);
        o1.connect(g); o2.connect(g); g.connect(ctx.destination);
        o1.start(t); o2.start(t); o1.stop(t + 0.38); o2.stop(t + 0.38);
      }
    } catch (_) {}
  }

  let speechRestoreTimer = null;
  function pauseRingtoneForSpeech(estimatedMs) {
    if (speechRestoreTimer) { clearTimeout(speechRestoreTimer); speechRestoreTimer = null; }
    const aud = activeAudio;
    let wasActive = false;
    if (aud) {
      wasActive = !aud.paused;
      try { aud.muted = true; aud.volume = 0; aud.pause(); } catch (_) {}
    }
    const restore = () => {
      if (speechRestoreTimer) { clearTimeout(speechRestoreTimer); speechRestoreTimer = null; }
      if (activeAudio && activeAudio === aud && wasActive) {
        try {
          activeAudio.muted = false;
          activeAudio.volume = 1.0;
          activeAudio.play().catch(() => {});
        } catch (_) {}
      }
    };
    speechRestoreTimer = setTimeout(restore, estimatedMs || 6500);
    return restore;
  }

  // Arabic / French TTS (Native Android TTS in APK + reliable Web Speech fallback)
  function speakWeb(text, onDoneCb) {
    if (!('speechSynthesis' in window) || !text) { if (onDoneCb) onDoneCb(); return; }
    try {
      const ss = window.speechSynthesis;
      const isFr = getLang() === 'fr';
      const go = () => {
        try {
          if (ss.paused) ss.resume();
          const u = new SpeechSynthesisUtterance(String(text));
          const want = isFr ? 'fr' : 'ar';
          const voices = ss.getVoices ? ss.getVoices() : [];
          const matched = voices.find((x) => x.lang && x.lang.toLowerCase().startsWith(want));
          if (matched) { u.voice = matched; u.lang = matched.lang; }
          else u.lang = isFr ? 'fr-FR' : 'ar-SA';
          u.rate = 0.92; u.volume = 1.0;
          const done = () => { if (onDoneCb) onDoneCb(); };
          u.onend = done;
          u.onerror = done;
          ss.speak(u);
        } catch (_) { if (onDoneCb) onDoneCb(); }
      };
      if (ss.speaking || ss.pending) {
        ss.cancel();
        setTimeout(go, 150);
        return;
      }
      go();
    } catch (_) { if (onDoneCb) onDoneCb(); }
  }

  function normalizeSpeechText(text) {
    let s = String(text || '');
    if (getLang() === 'fr') {
      s = s.replace(/soinsdar/gi, "Soins d'art");
      s = s.replace(/\bDr\.?\s+/gi, 'Docteur ');
    } else {
      s = s.replace(/(^|[\s:،])د[\.\/]?\s+(?=[\u0600-\u06FF])/g, '$1الدُّكْتُورُ ');
      s = s.replace(/(^|[\s:،])د\.([\u0600-\u06FF])/g, '$1الدُّكْتُورُ $2');
      s = s.replace(/\bDr\.?\s*/gi, 'الدُّكْتُورُ ');
    }
    return s;
  }

  function speakText(text) {
    if (!text) return;
    const clean = normalizeSpeechText(text);
    const estMs = Math.min(9000, Math.max(3500, clean.length * 115));
    const restore = pauseRingtoneForSpeech(estMs);
    try {
      const Cap = window.Capacitor;
      const NA = Cap && typeof Cap.isNativePlatform === 'function' && Cap.isNativePlatform() && Cap.Plugins && Cap.Plugins.SoinsDarAlarm;
      if (NA && typeof NA.speak === 'function') {
        NA.speak({ text: clean, lang: getLang() })
          .then(() => { setTimeout(restore, Math.min(7000, Math.max(3000, clean.length * 100))); })
          .catch(() => speakWeb(clean, restore));
        return;
      }
    } catch (_) {}
    speakWeb(clean, restore);
  }

  // Web Push Subscribe / Unsubscribe Toggle
  function urlB64ToU8(base64String) {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = atob(base64);
    const out = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) out[i] = rawData.charCodeAt(i);
    return out;
  }

  async function toggleWebPush(user) {
    const isFr = getLang() === 'fr';
    if (!sbClient || !user) return { ok: false, active: false };
    const Cap = window.Capacitor;
    if (Cap && typeof Cap.isNativePlatform === 'function' && Cap.isNativePlatform()) {
      try {
        const rName = getRole() || 'nurse';
        const isMuted = localStorage.getItem('cg_push_muted') === '1';
        const wasOn = localStorage.getItem('cg_v2_' + rName + '_alerts_on') === '1';
        if (!isMuted && wasOn) {
          localStorage.setItem('cg_push_muted', '1');
          try { await sbClient.from('fcm_tokens').delete().eq('user_id', user.id).eq('role', rName); } catch (_) {}
          return { ok: true, active: false, native: true };
        }
        localStorage.removeItem('cg_push_muted');
        const NA = Cap.Plugins && Cap.Plugins.SoinsDarAlarm;
        const LN = Cap.Plugins && Cap.Plugins.LocalNotifications;
        if (LN && typeof LN.requestPermissions === 'function') await LN.requestPermissions();
        fcmInitialized = false;
        await initNativeFcm(user.id, rName);
        if (NA && typeof NA.openAlarmPermissions === 'function') await NA.openAlarmPermissions();
        alert(isFr ? '✅ Alertes en arrière-plan activées sur Android.' : '✅ تم تفعيل تنبيهات الخلفية على تطبيق الأندرويد.');
        return { ok: true, active: true, native: true };
      } catch (_) {
        return { ok: false, active: false };
      }
    }
    if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      alert(isFr ? 'Push non supporté sur ce navigateur.' : 'إشعارات الخلفية غير مدعومة في هذا المتصفح.');
      return { ok: false, active: false };
    }
    const reg = await navigator.serviceWorker.ready;
    const existing = await reg.pushManager.getSubscription();
    if (existing && localStorage.getItem('cg_push_muted') !== '1') {
      const ep = existing.endpoint;
      await existing.unsubscribe().catch(() => {});
      try { await sbClient.from('push_subscriptions').delete().eq('user_id', user.id).eq('endpoint', ep); } catch (_) {}
      localStorage.setItem('cg_push_muted', '1');
      return { ok: true, active: false };
    }
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') {
      alert(isFr ? 'Activez les notifications dans Chrome.' : 'يرجى تفعيل الإشعارات من إعدادات Chrome.');
      return { ok: false, active: false };
    }
    const res = await fetch(CONFIG.SUPABASE_URL + '/functions/v1/notify-alerts-ts?vapid=1');
    const json = await res.json();
    if (!json || !json.publicKey) throw new Error('VAPID key missing');
    const sub = existing || await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlB64ToU8(json.publicKey)
    });
    const raw = sub.toJSON();
    const { error } = await sbClient.from('push_subscriptions').upsert({
      user_id: user.id,
      endpoint: raw.endpoint,
      p256dh: raw.keys && raw.keys.p256dh ? raw.keys.p256dh : '',
      auth: raw.keys && raw.keys.auth ? raw.keys.auth : ''
    }, { onConflict: 'endpoint' });
    if (error) throw error;
    localStorage.removeItem('cg_push_muted');
    return { ok: true, active: true };
  }


  // Shared Voice Message Recorder (MediaRecorder -> dataURL) & Message Bubble Renderer

  async function initNativeFcm(userId, role) {
    if (fcmInitialized || !userId) return;
    try {
      const Cap = window.Capacitor;
      const PN = Cap && Cap.Plugins && Cap.Plugins.PushNotifications;
      if (!Cap || !Cap.isNativePlatform || !Cap.isNativePlatform() || !PN) return;
      fcmInitialized = true;
      const perm = await PN.checkPermissions();
      if (perm.receive !== 'granted') {
        const req = await PN.requestPermissions();
        if (req.receive !== 'granted') return;
      }
      PN.addListener('registration', async (token) => {
        if (!token || !token.value) return;
        try {
          await sbClient.from('fcm_tokens').upsert({
            user_id: userId,
            role: role || getRole() || 'family',
            token: token.value,
            platform: 'android',
            updated_at: new Date().toISOString()
          }, { onConflict: 'user_id,token' });
        } catch (_) {}
      });
      PN.addListener('pushNotificationReceived', (notif) => {
        try { playStrongRingtone(); } catch (_) {}
        try { if (typeof window.CG_ON_FCM_PUSH === 'function') window.CG_ON_FCM_PUSH(notif); } catch (_) {}
      });
      PN.addListener('pushNotificationActionPerformed', (action) => {
        try { if (typeof window.CG_ON_FCM_OPEN === 'function') window.CG_ON_FCM_OPEN(action); } catch (_) {}
      });
      await PN.register();
    } catch (_) {}
  }


  window.CG_SHARED = Object.assign(window.CG_SHARED || {}, {
    playStrongRingtone, renderRingtoneStudio, RINGTONE_STUDIO,
    stopRingtone, speakText, toggleWebPush, initNativeFcm
  });
})();