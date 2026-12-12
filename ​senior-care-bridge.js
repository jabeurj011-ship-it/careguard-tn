/* SoinsDar — الوحدة 1 (معزولة): زر تفعيل خدمة التذكير الهاتفي من الإدارة (مشروط بتسجيل الأدوية أولاً) */
(function () {
  'use strict';

  function isFrLang() {
    return String(document.documentElement.lang || '').toLowerCase().startsWith('fr');
  }

  function showMsg(text, ok) {
    try {
      var box = document.getElementById('toastBox') || document.getElementById('srToast');
      if (box) {
        box.textContent = text;
        box.classList.remove('hidden');
        setTimeout(function () { try { box.classList.add('hidden'); } catch (_) {} }, 4200);
        return;
      }
    } catch (_) {}
    try { alert(text); } catch (_) {}
  }

  function buildUI() {
    var secSettings = document.getElementById('secSettings');
    if (!secSettings || document.getElementById('cgAdminCallOptInCard')) return null;
    var container = secSettings.querySelector('.cg-card') || secSettings;
    var anchor = document.getElementById('medDelegationCard') || document.getElementById('editProfSetBtn');

    var wrap = document.createElement('div');
    wrap.id = 'cgAdminCallOptInCard';
    wrap.className = 'rounded-2xl border-2 border-[#B6D8F2] bg-[#F2F8FF] p-3.5 space-y-2';

    var btn = document.createElement('button');
    btn.id = 'cgAdminCallOptInBtn';
    btn.type = 'button';
    btn.className = 'tap-btn flex w-full items-center justify-between gap-2 rounded-xl border border-[#C2DBF0] bg-white px-3.5 py-2.5 text-sm font-black text-[#0A4D68]';

    var lbl = document.createElement('span');
    lbl.id = 'cgAdminCallOptInLbl';

    var badge = document.createElement('span');
    badge.id = 'cgAdminCallOptInState';
    badge.className = 'shrink-0 rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-black text-slate-700';

    btn.append(lbl, badge);

    var hint = document.createElement('p');
    hint.id = 'cgAdminCallOptInHint';
    hint.className = 'text-[11px] font-bold text-[#4A657A] leading-relaxed';

    wrap.append(btn, hint);

    if (anchor && anchor.parentNode === container) {
      container.insertBefore(wrap, anchor);
    } else {
      container.appendChild(wrap);
    }
    return { wrap: wrap, btn: btn, lbl: lbl, badge: badge, hint: hint };
  }

  async function initBridge() {
    var S = (window.CG_SHARED || window.CareGuard);
    if (!S || !S.client || typeof S.getSessionUser !== 'function') return;

    var ui = buildUI();
    if (!ui) return;

    var user = null;
    try { user = await S.getSessionUser(); } catch (_) {}
    if (!user) return;

    var state = {
      profileId: null,
      seniorPhone: '',
      emergencyPhone: '',
      enabled: false,
      busy: false
    };

    function syncTexts() {
      var fr = isFrLang();
      ui.lbl.textContent = fr ? '📞 Rappel téléphonique par l\'administration' : '📞 التذكير الهاتفي من إدارة التطبيق';
      ui.hint.textContent = state.enabled
        ? (fr
          ? 'Activé : l\'administration reçoit votre liste de médicaments et vos rendez-vous pour vous appeler aux heures prévues.'
          : 'الخدمة مفعّلة: تتلقى الإدارة جدول أدويتك ومواعيدك للاتصال بك وتذكيرك في الأوقات المحددة.')
        : (fr
          ? 'Condition : enregistrez d\'abord au moins 1 médicament et votre numéro de téléphone pour activer ce service en un clic.'
          : 'الشرط: سجّل دواءً واحداً على الأقل ورقم هاتفك أولاً لتفعيل الخدمة بضغطة زر.');

      if (state.enabled) {
        ui.badge.textContent = fr ? 'Activé ✓' : 'مفعّل ✓';
        ui.badge.className = 'shrink-0 rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-black text-white';
        ui.btn.className = 'tap-btn flex w-full items-center justify-between gap-2 rounded-xl border-2 border-emerald-400 bg-emerald-50 px-3.5 py-2.5 text-sm font-black text-[#0A4D68]';
      } else {
        ui.badge.textContent = fr ? 'Désactivé' : 'متوقف';
        ui.badge.className = 'shrink-0 rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-black text-slate-700';
        ui.btn.className = 'tap-btn flex w-full items-center justify-between gap-2 rounded-xl border border-[#C2DBF0] bg-white px-3.5 py-2.5 text-sm font-black text-[#0A4D68]';
      }
    }

    async function loadStatus() {
      try {
        var res = await S.client
          .from('senior_profiles')
          .select('id, senior_phone, emergency_phone, call_reminder_enabled')
          .eq('user_id', user.id)
          .limit(1)
          .maybeSingle();
        if (res.data) {
          state.profileId = res.data.id;
          state.seniorPhone = res.data.senior_phone || '';
          state.emergencyPhone = res.data.emergency_phone || '';
          state.enabled = !!res.data.call_reminder_enabled;
        }
      } catch (_) {}
      syncTexts();
    }

    ui.btn.addEventListener('click', async function () {
      if (state.busy) return;
      var fr = isFrLang();
      if (!state.profileId) {
        await loadStatus();
        if (!state.profileId) {
          showMsg(fr ? 'Veuillez d\'abord compléter votre profil.' : 'يرجى إكمال ملف المسنّ أولاً.');
          return;
        }
      }

      state.busy = true;
      ui.btn.disabled = true;
      try {
        if (!state.enabled) {
          // 1) التحقق من تسجيل دواء واحد على الأقل
          var mRes = await S.client
            .from('medications')
            .select('id, is_active')
            .eq('senior_id', state.profileId);

          if (mRes.error && /is_active/i.test(mRes.error.message || '')) {
            mRes = await S.client
              .from('medications')
              .select('id')
              .eq('senior_id', state.profileId);
          }

          var activeMeds = (mRes.data || []).filter(function (m) { return m.is_active !== false; });
          if (!activeMeds.length) {
            showMsg(fr
              ? '⚠️ Veuillez d\'abord enregistrer au moins 1 médicament dans l\'onglet « Méds » avant d\'activer ce service.'
              : '⚠️ يرجى تسجيل دواء واحد على الأقل في تبويب «الأدوية» أولاً قبل تفعيل التذكير الهاتفي.');
            var medsTab = document.querySelector('[data-tab="meds"]');
            if (medsTab) medsTab.click();
            return;
          }

          // 2) التحقق من توفر رقم هاتف للاتصال
          var phoneToUse = String(state.seniorPhone || state.emergencyPhone || '').trim();
          if (!phoneToUse) {
            showMsg(fr
              ? '⚠️ Veuillez ajouter votre numéro de téléphone dans votre profil pour que l\'administration puisse vous appeler.'
              : '⚠️ يرجى إضافة رقم هاتفك في الملف الشخصي أولاً لتتمكن الإدارة من الاتصال بك.');
            return;
          }

          var updOn = await S.client
            .from('senior_profiles')
            .update({
              call_reminder_enabled: true,
              call_reminder_enabled_at: new Date().toISOString()
            })
            .eq('id', state.profileId);

          if (updOn.error) throw updOn.error;
          state.enabled = true;
          syncTexts();
          showMsg(fr
            ? '✓ Service de rappel téléphonique activé ! L\'administration a reçu votre planning.'
            : '✓ تم تفعيل خدمة التذكير الهاتفي! أصبحت أدويتك ومواعيدك ظاهرة لدى إدارة التطبيق.');
        } else {
          var updOff = await S.client
            .from('senior_profiles')
            .update({ call_reminder_enabled: false })
            .eq('id', state.profileId);

          if (updOff.error) throw updOff.error;
          state.enabled = false;
          syncTexts();
          showMsg(fr
            ? 'Service de rappel téléphonique désactivé.'
            : 'تم إيقاف خدمة التذكير الهاتفي من الإدارة.');
        }
      } catch (err) {
        var msg = (err && err.message) ? err.message : '';
        if (/call_reminder_enabled/i.test(msg)) {
          showMsg(fr
            ? 'Mise à jour base requise : exécutez careguard_admin_call_reminder.sql dans Supabase.'
            : 'يرجى تنفيذ ملف SQL الخاص بالخدمة في Supabase أولاً.');
        } else {
          showMsg(fr ? 'Erreur lors de la mise à jour.' : 'تعذر تحديث حالة الخدمة، حاول مجدداً.');
        }
      } finally {
        state.busy = false;
        ui.btn.disabled = false;
      }
    });

    try {
      var obs = new MutationObserver(function () { syncTexts(); });
      obs.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    } catch (_) {}

    await loadStatus();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      try { initBridge(); } catch (_) {}
    });
  } else {
    try { initBridge(); } catch (_) {}
  }
})();


/* --- ميزة الرسالة الصوتية المسجّلة للإدارة (معزولة) --- */
(function () {
  'use strict';

  function isFr() {
    return String(document.documentElement.lang || '').toLowerCase().startsWith('fr');
  }

  function showVMsg(txt) {
    try {
      var box = document.getElementById('toastBox') || document.getElementById('srToast');
      if (box) {
        box.textContent = txt;
        box.classList.remove('hidden');
        setTimeout(function () { try { box.classList.add('hidden'); } catch (_) {} }, 4200);
        return;
      }
    } catch (_) {}
    try { alert(txt); } catch (_) {}
  }

  async function initVoiceMsg() {
    var S = (window.CG_SHARED || window.CareGuard);
    if (!S || !S.client || typeof S.getSessionUser !== 'function') return;
    var secSettings = document.getElementById('secSettings');
    if (!secSettings || document.getElementById('cgAdminVoiceMsgCard')) return;

    var container = secSettings.querySelector('.cg-card') || secSettings;
    var anchor = document.getElementById('cgSeniorLiveCallBtn') || document.getElementById('medDelegationCard') || document.getElementById('editProfSetBtn');

    var card = document.createElement('div');
    card.id = 'cgAdminVoiceMsgCard';
    card.className = 'rounded-2xl border-2 border-[#B6D8F2] bg-[#F2F8FF] p-3.5 space-y-2';

    var btnRow = document.createElement('div');
    btnRow.className = 'flex items-center gap-2';

    var recBtn = document.createElement('button');
    recBtn.id = 'cgAdminVoiceRecBtn';
    recBtn.type = 'button';
    recBtn.className = 'tap-btn flex-1 rounded-xl bg-[#0A4D68] px-3.5 py-2.5 text-sm font-black text-white';

    var cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'hidden tap-btn rounded-xl border border-rose-300 bg-rose-50 px-3 py-2.5 text-xs font-black text-rose-800';

    btnRow.append(recBtn, cancelBtn);

    var hint = document.createElement('p');
    hint.className = 'text-[11px] font-bold text-[#4A657A]';

    card.append(btnRow, hint);
    if (anchor && anchor.parentNode === container) container.insertBefore(card, anchor);
    else container.appendChild(card);

    var user = null;
    var prof = null;
    try { user = await S.getSessionUser(); } catch (_) {}
    if (!user) return;
    try {
      var r = await S.client.from('senior_profiles').select('id, display_name, senior_phone, emergency_phone').eq('user_id', user.id).limit(1).maybeSingle();
      prof = r.data || null;
    } catch (_) {}

    var recorder = null;
    var stream = null;
    var chunks = [];
    var sec = 0;
    var timer = null;
    var cancelled = false;

    function syncTexts() {
      var fr = isFr();
      cancelBtn.textContent = fr ? '✖️ Annuler' : '✖️ إلغاء';
      if (recorder && recorder.state === 'recording') {
        var mm = String(Math.floor(sec / 60)).padStart(2, '0');
        var ss = String(sec % 60).padStart(2, '0');
        recBtn.textContent = (fr ? '⏹️ Envoyer le vocal (' : '⏹️ إيقاف وإرسال الصوت (') + mm + ':' + ss + ')';
        recBtn.className = 'tap-btn flex-1 rounded-xl bg-rose-600 px-3.5 py-2.5 text-sm font-black text-white animate-pulse';
        cancelBtn.classList.remove('hidden');
      } else {
        recBtn.textContent = fr ? '🎙️ Envoyer un message vocal à l\'administration' : '🎙️ إرسال رسالة صوتية مسجّلة للإدارة';
        recBtn.className = 'tap-btn flex-1 rounded-xl bg-[#0A4D68] px-3.5 py-2.5 text-sm font-black text-white';
        cancelBtn.classList.add('hidden');
      }
      hint.textContent = fr
        ? 'Enregistrez votre message vocal (max 45s) : l\'administration l\'écoutera même si elle est hors ligne.'
        : 'سجّل رسالتك الصوتية (حتى 45 ثانية) وستصل لإدارة التطبيق للاستماع إليها في أي وقت.';
    }

    function cleanupRec() {
      if (timer) { clearInterval(timer); timer = null; }
      if (stream) { try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (_) {} stream = null; }
      recorder = null;
      sec = 0;
      syncTexts();
    }

    cancelBtn.addEventListener('click', function () {
      cancelled = true;
      if (recorder && recorder.state === 'recording') {
        try { recorder.stop(); } catch (_) { cleanupRec(); }
      } else {
        cleanupRec();
      }
    });

    recBtn.addEventListener('click', async function () {
      var fr = isFr();
      if (recorder && recorder.state === 'recording') {
        cancelled = false;
        try { recorder.stop(); } catch (_) {}
        return;
      }
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
          showVMsg(fr ? 'Enregistrement vocal non supporté sur ce navigateur.' : 'التسجيل الصوتي غير مدعوم على هذا المتصفح.');
          return;
        }
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        chunks = [];
        sec = 0;
        cancelled = false;
        var mime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : (MediaRecorder.isTypeSupported('audio/mp4') ? 'audio/mp4' : '');
        recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
        recorder.ondataavailable = function (e) { if (e.data && e.data.size > 0) chunks.push(e.data); };
        recorder.onstop = function () {
          var dur = sec;
          var blob = new Blob(chunks, { type: (recorder && recorder.mimeType) || 'audio/webm' });
          var wasCancelled = cancelled;
          cleanupRec();
          if (wasCancelled || !blob.size) return;
          var reader = new FileReader();
          reader.onloadend = async function () {
            try {
              recBtn.disabled = true;
              var dataUrl = String(reader.result || '');
              var ins = await S.client.from('admin_voice_messages').insert({
                senior_id: prof ? prof.id : null,
                user_id: user.id,
                senior_name: (prof && prof.display_name) || (fr ? 'Senior' : 'المسنّ'),
                senior_phone: (prof && (prof.senior_phone || prof.emergency_phone)) || '',
                audio_data: dataUrl,
                duration_sec: dur,
                status: 'unread'
              });
              if (ins.error) throw ins.error;
              showVMsg(fr ? '✓ Message vocal envoyé à l\'administration !' : '✓ تم إرسال رسالتك الصوتية إلى الإدارة بنجاح!');
            } catch (err) {
              showVMsg((fr ? '⚠️ Erreur: ' : '⚠️ تعذر الإرسال: ') + ((err && err.message) || ''));
            } finally {
              recBtn.disabled = false;
            }
          };
          reader.readAsDataURL(blob);
        };
        recorder.start();
        syncTexts();
        timer = setInterval(function () {
          sec += 1;
          syncTexts();
          if (sec >= 45 && recorder && recorder.state === 'recording') {
            try { recorder.stop(); } catch (_) {}
          }
        }, 1000);
      } catch (err) {
        cleanupRec();
        showVMsg(fr ? '⚠️ Autorisez le microphone pour enregistrer.' : '⚠️ يرجى السماح بصلاحية الميكروفون للتسجيل.');
      }
    });

    try {
      var obs = new MutationObserver(syncTexts);
      obs.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    } catch (_) {}
    syncTexts();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { try { initVoiceMsg(); } catch (_) {} });
  } else {
    try { initVoiceMsg(); } catch (_) {}
  }
})();
