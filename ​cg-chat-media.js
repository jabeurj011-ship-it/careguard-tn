/* SoinsDar — Chat, Voice Recorder & Image Picker Module */
(function () {
  'use strict';
  const S = window.CG_SHARED || {};
  const sbClient = S.client, getLang = S.getLang;

  function attachVoiceRecorder(btn, onRecorded) {
    if (!btn) return;
    let rec = null, chunks = [], stream = null, active = false;
    btn.addEventListener('click', async () => {
      const isFr = getLang() === 'fr';
      if (active && rec) {
        active = false;
        try { rec.stop(); } catch (_) {}
        btn.className = 'tap-btn rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm font-black text-[#0A4D68]';
        btn.textContent = '🎤';
        return;
      }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        alert(isFr ? 'Microphone non supporté.' : 'الميكروفون غير مدعوم في هذا المتصفح.');
        return;
      }
      try {
        const Cap = window.Capacitor;
        const NA = Cap && typeof Cap.isNativePlatform === 'function' && Cap.isNativePlatform() && Cap.Plugins && Cap.Plugins.SoinsDarAlarm;
        if (NA && typeof NA.requestMicPermission === 'function') {
          const mp = await NA.requestMicPermission();
          if (mp && mp.granted === false) throw new Error('mic_denied');
        }
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : (MediaRecorder.isTypeSupported('audio/mp4') ? 'audio/mp4' : '');
        rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
        chunks = [];
        rec.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };
        rec.onstop = () => {
          try { stream.getTracks().forEach((t) => t.stop()); } catch (_) {}
          const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
          const reader = new FileReader();
          reader.onload = () => { if (onRecorded) onRecorded(String(reader.result || '')); };
          reader.readAsDataURL(blob);
        };
        rec.start();
        active = true;
        btn.className = 'tap-btn rounded-xl bg-rose-600 px-3 py-2 text-sm font-black text-white animate-pulse';
        btn.textContent = '⏹️';
      } catch (err) {
        const msg = (err && err.name === 'NotAllowedError')
          ? (isFr ? 'Autorisez le microphone dans les paramètres.' : 'يرجى السماح بالوصول إلى الميكروفون من إعدادات الهاتف/المتصفح.')
          : ((isFr ? 'Micro indisponible: ' : 'تعذر تشغيل الميكروفون: ') + ((err && err.message) || (err && err.name) || ''));
        alert(msg);
      }
    });
  }

  function formatChatTimestamp(iso) {
    if (!iso) return '';
    try {
      const dt = new Date(iso);
      const isFr = getLang() === 'fr';
      const locale = isFr ? 'fr-TN' : 'ar-TN';
      const dayPart = dt.toLocaleDateString(locale, { weekday: 'long', day: '2-digit', month: '2-digit' });
      const timePart = dt.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hour12: false });
      return `${dayPart} • ${timePart}`;
    } catch (_) {
      return '';
    }
  }

  async function purgeExpiredChatMessages(seniorId, channel) {
    if (!seniorId) return;
    try {
      const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      let q = sbClient.from('care_direct_messages').delete().eq('senior_id', seniorId).lt('created_at', cutoff);
      if (channel) q = q.eq('channel', channel);
      await q;
    } catch (_) {}
  }

  let fcmInitialized = false;

  function renderChatMessageEl(m, myUid) {
    const mine = m.sender_user_id === myUid;
    const d = document.createElement('div');
    d.className = mine
      ? 'rounded-2xl bg-emerald-50 border border-emerald-200 p-2.5 space-y-1.5 text-xs font-bold text-[#0B2538]'
      : 'rounded-2xl bg-white border border-slate-200 p-2.5 space-y-1.5 text-xs font-bold text-[#0B2538]';
    const hdr = document.createElement('div');
    hdr.className = 'flex items-center justify-between gap-2 text-[11px] font-black text-[#0A4D68]';
    const isFr = getLang() === 'fr';
    const roleTag = m.sender_role === 'nurse' ? (isFr ? '🩺 Infirmier' : '🩺 الممرض')
      : (m.sender_role === 'family' ? (isFr ? '👨‍👩‍👧 Famille' : '👨‍👩‍👧 العائلة')
      : (m.sender_role === 'senior' ? (isFr ? '👴 Senior' : '👴 المسنّ') : ''));
    const nm = document.createElement('span'); nm.textContent = (m.sender_name || '') + (roleTag ? ` (${roleTag})` : '');
    if (m.created_at && (Date.now() - new Date(m.created_at).getTime() > 24 * 60 * 60 * 1000)) {
      const exp = document.createElement('div'); exp.className = 'hidden'; return exp;
    }
    const tm = document.createElement('span'); tm.className = 'text-[#4A657A]';
    tm.textContent = formatChatTimestamp(m.created_at);
    hdr.append(nm, tm);
    d.appendChild(hdr);
    if (m.message_text && String(m.message_text).startsWith('__IMG__:')) {
      const imgUrl = String(m.message_text).slice(8);
      if (/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(imgUrl)) {
        const im = document.createElement('img');
        im.src = imgUrl;
        im.alt = 'صورة';
        im.className = 'max-h-56 w-auto rounded-xl border border-[#CFE3F5] object-contain bg-white cursor-pointer';
        im.addEventListener('click', () => {
          const ov = document.createElement('div');
          ov.className = 'fixed inset-0 z-50 flex items-center justify-center bg-slate-900/85 p-4';
          const big = document.createElement('img');
          big.src = imgUrl;
          big.className = 'max-h-[85vh] max-w-full rounded-2xl shadow-2xl';
          ov.appendChild(big);
          ov.addEventListener('click', () => ov.remove());
          document.body.appendChild(ov);
        });
        d.appendChild(im);
      }
    } else if (m.message_text) {
      const p = document.createElement('p'); p.className = 'text-xs font-bold break-words';
      p.textContent = m.message_text;
      d.appendChild(p);
    }
    if (m.audio_data) {
      const aud = document.createElement('audio');
      aud.controls = true; aud.src = m.audio_data;
      aud.className = 'w-full h-9';
      d.appendChild(aud);
    }
    return d;
  }

  // Register Service Worker
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  applyDocDir();


  function attachImagePicker(btnEl, onPicked) {
    if (!btnEl) return;
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    inp.className = 'sr-only';
    document.body.appendChild(inp);
    btnEl.addEventListener('click', () => inp.click());
    inp.addEventListener('change', () => {
      const f = inp.files && inp.files[0];
      inp.value = '';
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        const im = new Image();
        im.onload = () => {
          const maxD = 720;
          const sc = Math.min(1, maxD / Math.max(im.width || 1, im.height || 1));
          const w = Math.max(1, Math.round(im.width * sc));
          const h = Math.max(1, Math.round(im.height * sc));
          const cv = document.createElement('canvas');
          cv.width = w; cv.height = h;
          cv.getContext('2d').drawImage(im, 0, 0, w, h);
          if (onPicked) onPicked(cv.toDataURL('image/jpeg', 0.72));
        };
        im.src = String(r.result || '');
      };
      r.readAsDataURL(f);
    });
  }


  window.CG_SHARED = Object.assign(window.CG_SHARED || {}, {
    attachVoiceRecorder, renderChatMessageEl, attachImagePicker,
    formatChatTimestamp, purgeExpiredChatMessages
  });
})();