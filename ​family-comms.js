'use strict';
  async function openChat(sid, name) {
    chatSeniorId = sid;
    $('chatTitle').textContent = (S.getLang() === 'fr' ? '💬 Famille & Senior : ' : '💬 محادثة العائلة والمسنّ: ') + (name || '');
    $('chatModal').classList.remove('hidden');
    await S.client.from('care_direct_messages').update({ read_at: new Date().toISOString() }).eq('senior_id', sid).eq('channel', 'family').neq('sender_user_id', user.id).is('read_at', null);
    await loadChat();
  }

  async function loadChat() {
    if (!chatSeniorId) return;
    await S.purgeExpiredChatMessages(chatSeniorId, 'family');
    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { data } = await S.client.from('care_direct_messages').select('*').eq('senior_id', chatSeniorId).eq('channel', 'family').gte('created_at', since24h).order('created_at', { ascending: true }).limit(50);
    const box = $('chatMessages');
    box.replaceChildren();
    const note = document.createElement('p');
    note.className = 'text-center text-[10px] font-bold text-[#4A657A] pb-1';
    note.textContent = S.getLang() === 'fr' ? '🕒 Messages effacés automatiquement après 24h' : '🕒 تُمسح الرسائل تلقائياً بعد 24 ساعة';
    box.appendChild(note);
    (data || []).forEach((m) => box.appendChild(S.renderChatMessageEl(m, user.id)));
    box.scrollTop = box.scrollHeight;
  }

  async function sendNurseReq(mode, nurseUid, nurseName) {
    const st = $('fnStatus');
    const isFr = S.getLang() === 'fr';
    st.className = 'rounded-2xl border border-emerald-400 bg-emerald-50 px-3 py-2 text-center text-xs font-black text-[#0A4D68]';
    st.textContent = isFr ? '⏳ Envoi de la demande...' : '⏳ جاري إرسال الطلب...';
    st.classList.remove('hidden');
    st.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    try {
    const firstSenior = linkedCards.find((x) => x.kind === 'approved');
    const sp = firstSenior ? firstSenior.sp : null;
    const chkQ = sp
      ? S.client.from('nurse_visit_requests').select('id, status, requester_name, visit_pin, accepted_by_name').or(`senior_id.eq.${sp.id},requester_user_id.eq.${user.id}`).in('status', ['open', 'pending', 'accepted']).limit(1)
      : S.client.from('nurse_visit_requests').select('id, status, requester_name, visit_pin, accepted_by_name').eq('requester_user_id', user.id).in('status', ['open', 'pending', 'accepted']).limit(1);
    const { data: active } = await chkQ;
    if (active && active[0]) {
      st.replaceChildren();
      st.classList.remove('hidden');
      const p = document.createElement('p');
      p.textContent = `⚠️ يوجد طلب نشط حالياً لهذا المريض (من: ${active[0].requester_name || 'المسنّ/العائلة'}).`;
      st.appendChild(p);
      if (active[0].visit_pin) {
        const pinP = document.createElement('p');
        pinP.className = 'mt-1.5 rounded-xl bg-emerald-50 border border-emerald-300 px-3 py-1.5 text-xs font-black text-[#0A4D68]';
        pinP.textContent = active[0].status === 'accepted' ? `🔐 رمز تحقق الزيارة للممرض (${active[0].accepted_by_name || 'الممرض'}): ${active[0].visit_pin}` : `🔐 رمز تحقق الزيارة: ${active[0].visit_pin}`;
        st.appendChild(pinP);
      }
      if (active[0].status !== 'accepted') {
        const cBtn = document.createElement('button');
        cBtn.type = 'button';
        cBtn.className = 'mt-2 tap-btn rounded-xl border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-black text-rose-900';
        cBtn.textContent = '✕ إلغاء الطلب الحالي الآن';
        cBtn.addEventListener('click', async () => {
          await S.client.from('nurse_visit_requests').update({ status: 'declined', senior_outcome: 'cancelled' }).eq('id', active[0].id);
          st.textContent = '✓ تم إلغاء الطلب السابق. يمكنك الآن إرسال طلب جديد.';
        });
        st.appendChild(cBtn);
      }
      return;
    }
    const compQ = sp
      ? S.client.from('nurse_visit_requests').select('id, accepted_by_user_id, nurse_user_id, accepted_by_name, nurse_name, nurse_outcome').or(`senior_id.eq.${sp.id},requester_user_id.eq.${user.id}`).eq('status', 'completed').order('created_at', { ascending: false }).limit(1)
      : S.client.from('nurse_visit_requests').select('id, accepted_by_user_id, nurse_user_id, accepted_by_name, nurse_name, nurse_outcome').eq('requester_user_id', user.id).eq('status', 'completed').order('created_at', { ascending: false }).limit(1);
    const { data: compRows } = await compQ;
    if (compRows && compRows[0] && (compRows[0].accepted_by_user_id || compRows[0].nurse_user_id)) {
      const lr = compRows[0];
      const nUid = lr.accepted_by_user_id || lr.nurse_user_id;
      const { data: exRev } = await S.client.from('nurse_reviews').select('id').eq('visit_request_id', lr.id).maybeSingle();
      if (!exRev) {
        st.replaceChildren();
        st.classList.remove('hidden');
        const box = document.createElement('div');
        box.className = 'rounded-2xl border-2 border-amber-400 bg-amber-50 p-3.5 space-y-2.5 text-right';
        const h = document.createElement('p');
        h.className = 'text-xs font-black text-amber-950';
        h.textContent = `⚠️ يجب تقييم الخدمة السابقة (${lr.accepted_by_name || lr.nurse_name || 'الممرض'}) قبل طلب خدمة جديدة:`;
        let fRating = 5;
        const stars = document.createElement('div'); stars.className = 'flex justify-center gap-2';
        const sBtns = [];
        const syncS = () => sBtns.forEach((b, i) => { b.textContent = i < fRating ? '★' : '☆'; b.className = 'text-2xl ' + (i < fRating ? 'text-amber-500' : 'text-slate-300'); });
        for (let i = 1; i <= 5; i++) {
          const sb = document.createElement('button'); sb.type = 'button';
          sb.addEventListener('click', () => { fRating = i; syncS(); });
          sBtns.push(sb); stars.appendChild(sb);
        }
        syncS();
        const cmt = document.createElement('input');
        cmt.type = 'text'; cmt.placeholder = 'ملاحظة أو تقييم مختصر (اختياري)...';
        cmt.className = 'w-full rounded-xl border border-[#C2DBF0] bg-white px-3 py-2 text-xs font-bold';
        const sub = document.createElement('button');
        sub.type = 'button'; sub.className = 'tap-btn w-full rounded-xl bg-[#0A4D68] py-2 text-xs font-black text-white';
        sub.textContent = '⭐ إرسال التقييم وفتح الطلب الجديد';
        sub.addEventListener('click', async () => {
          sub.disabled = true; sub.textContent = '⏳ جاري الحفظ...';
          try {
            await S.client.from('nurse_visit_requests').update({ senior_outcome: 'completed' }).eq('id', lr.id);
            const { error: revErr } = await S.client.from('nurse_reviews').upsert({
              visit_request_id: lr.id,
              nurse_user_id: nUid,
              reviewer_user_id: user.id,
              reviewer_name: (user.user_metadata && user.user_metadata.full_name) || 'العائلة',
              rating: fRating,
              is_complaint: fRating <= 2,
              comment: cmt.value.trim() || null
            }, { onConflict: 'visit_request_id' });
            if (revErr) throw revErr;
            st.textContent = '✅ تم حفظ التقييم! يمكنك الآن إرسال طلبك الجديد.';
          } catch (err) {
            sub.disabled = false; sub.textContent = '⚠️ ' + (err.message || 'خطأ');
          }
        });
        box.append(h, stars, cmt, sub);
        st.appendChild(box);
        return;
      }
    }
    let initGps = null;
    try { initGps = JSON.parse(localStorage.getItem('cg_v2_init_gps') || 'null'); } catch (_) {}
    const sLat = (sp && sp.home_lat) ? sp.home_lat : (initGps && initGps.lat ? Number(initGps.lat) : null);
    const sLng = (sp && sp.home_lng) ? sp.home_lng : (initGps && initGps.lng ? Number(initGps.lng) : null);
    const reqGov = (sLat && sLng) ? S.detectTnGovernorate(sLat, sLng) : 'Gabès';
    if (reqGov && S.normGov(reqGov) !== S.normGov('Gabès')) {
      st.className = 'rounded-2xl border border-amber-400 bg-amber-50 px-3 py-2 text-center text-xs font-black text-amber-950';
      st.textContent = isFr
        ? '📍 Phase pilote : le service infirmier est réservé au gouvernorat de Gabès pour le moment.'
        : '📍 المرحلة التجريبية الأولى لخدمة التمريض مخصّصة لولاية قابس فقط حالياً.';
      st.classList.remove('hidden');
      return;
    }
    const basePayload = {
      senior_id: sp ? sp.id : null,
      requester_user_id: user.id,
      requester_name: (user.user_metadata && user.user_metadata.full_name) || 'العائلة',
      requester_phone: sp ? (sp.senior_phone || null) : null,
      senior_lat: sLat,
      senior_lng: sLng,
      care_reason: $('careReasonSel').value,
      preferred_gender: $('genderPrefSel').value,
      request_mode: mode,
      nurse_user_id: mode === 'open' ? null : nurseUid,
      nurse_name: mode === 'open' ? null : (nurseName || 'ممرض'),
      status: mode === 'open' ? 'open' : 'pending',
      visit_pin: String(Math.floor(1000 + Math.random() * 9000))
    };
    let { data: insReq, error } = await S.client.from('nurse_visit_requests').insert(reqGov ? Object.assign({ region: reqGov }, basePayload) : basePayload).select('id, visit_pin').maybeSingle();
    if (error && /region|visit_pin/i.test(error.message || '')) {
      const pClean = { ...basePayload };
      if (/visit_pin/i.test(error.message || '')) delete pClean.visit_pin;
      ({ data: insReq, error } = await S.client.from('nurse_visit_requests').insert(pClean).select('id').maybeSingle());
    }
    if (!error && insReq && insReq.id) {
      try { S.client.functions.invoke('notify-nurse-fcm', { body: { request_id: insReq.id } }).catch(() => {}); } catch (_) {}
    }
    st.classList.remove('hidden');
    if (error) {
      st.textContent = '⚠️ ' + error.message;
    } else {
      const shownPin = (insReq && insReq.visit_pin) || basePayload.visit_pin;
      st.replaceChildren();
      const okP = document.createElement('p');
      okP.textContent = isFr ? '✅ Demande envoyée avec succès !' : '✅ تم إرسال طلب الزيارة بنجاح!';
      const pinDiv = document.createElement('div');
      pinDiv.className = 'mt-2 rounded-2xl border-2 border-emerald-400 bg-emerald-50 px-3 py-2 text-center';
      const pinLbl = document.createElement('p');
      pinLbl.className = 'text-[11px] font-black text-[#0A4D68]';
      pinLbl.textContent = isFr ? '🔐 Code PIN de visite (à donner à l\'infirmier à son arrivée) :' : '🔐 رمز تحقق الزيارة (أعطه للممرض عند وصوله فقط):';
      const pinNum = document.createElement('p');
      pinNum.className = 'text-2xl font-black tracking-widest text-[#082E20]';
      pinNum.textContent = shownPin;
      pinDiv.append(pinLbl, pinNum);
      st.append(okP, pinDiv);
    }
    } catch (err) {
      st.className = 'rounded-2xl border border-rose-300 bg-rose-50 px-3 py-2 text-center text-xs font-black text-rose-900';
      st.textContent = '⚠️ ' + ((err && err.message) || (isFr ? 'Erreur lors de l\'envoi' : 'تعذر إرسال الطلب'));
      st.classList.remove('hidden');
    }
  }

  // Wiring
  $('navHome').addEventListener('click', () => switchTab('home'));
  $('navAlerts').addEventListener('click', () => switchTab('alerts'));
  $('navNurse').addEventListener('click', () => switchTab('nurse'));
    let famProfLat = null, famProfLng = null;
  function loadFamPersonalProfile() {
    if (!user) return;
    const meta = user.user_metadata || {};
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem('cg_v2_fam_prof_' + user.id) || '{}') || {}; } catch (_) {}
    const nm = saved.full_name || meta.full_name || '';
    const ph = saved.phone || meta.phone || '';
    const rl = saved.relation || meta.relation || 'ابن';
    const ad = saved.address || meta.address || '';
    famProfLat = saved.lat || meta.lat || null;
    famProfLng = saved.lng || meta.lng || null;
    if ($('famProfNameIn')) $('famProfNameIn').value = nm;
    if ($('famProfPhoneIn')) $('famProfPhoneIn').value = ph;
    if ($('famProfRelSel') && rl) $('famProfRelSel').value = rl;
    if ($('famProfAddrIn')) $('famProfAddrIn').value = ad;
    if (ph && $('famPhoneInput') && !$('famPhoneInput').value) $('famPhoneInput').value = ph;
    if (rl && $('linkRelationSel')) $('linkRelationSel').value = rl;
    if ($('famProfGpsTxt')) {
      $('famProfGpsTxt').textContent = (famProfLat && famProfLng)
        ? `📍 الموقع محدّد (${Number(famProfLat).toFixed(4)}, ${Number(famProfLng).toFixed(4)})`
        : '📍 الموقع: غير محدد بعد';
    }
  }
  if ($('famProfGpsBtn')) {
    $('famProfGpsBtn').addEventListener('click', () => {
      if (!navigator.geolocation) return alert('الموقع الجغرافي غير مدعوم.');
      $('famProfGpsBtn').textContent = '⏳...';
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          famProfLat = pos.coords.latitude; famProfLng = pos.coords.longitude;
          if ($('famProfGpsTxt')) $('famProfGpsTxt').textContent = `📍 الموقع محدّد (${famProfLat.toFixed(4)}, ${famProfLng.toFixed(4)})`;
          $('famProfGpsBtn').textContent = '✓ تم التحديد';
          setTimeout(() => { $('famProfGpsBtn').textContent = '📍 تحديد موقعي'; }, 2000);
        },
        () => {
          $('famProfGpsBtn').textContent = '📍 تحديد موقعي';
          alert('⚠️ تعذر قراءة الموقع — فعّل الـ GPS وأعد المحاولة.');
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    });
  }
  if ($('famProfSaveBtn')) {
    $('famProfSaveBtn').addEventListener('click', async () => {
      if (!user) return;
      const full_name = ($('famProfNameIn').value || '').trim();
      const phone = ($('famProfPhoneIn').value || '').trim();
      const relation = ($('famProfRelSel').value || 'ابن').trim();
      const address = ($('famProfAddrIn').value || '').trim();
      if (!full_name) return alert('⚠️ يرجى كتابة الاسم واللقب أولاً.');
      const profObj = { full_name, phone, relation, address, lat: famProfLat, lng: famProfLng };
      try { localStorage.setItem('cg_v2_fam_prof_' + user.id, JSON.stringify(profObj)); } catch (_) {}
      try { await S.client.auth.updateUser({ data: profObj }); } catch (_) {}
      try { await S.client.from('profiles').update({ full_name }).eq('id', user.id); } catch (_) {}
      if (phone && $('famPhoneInput')) $('famPhoneInput').value = phone;
      if (relation && $('linkRelationSel')) $('linkRelationSel').value = relation;
      const st = $('famProfStatus');
      if (st) {
        st.textContent = '✓ تم حفظ بياناتك بنجاح!';
        st.classList.remove('hidden');
        setTimeout(() => st.classList.add('hidden'), 3000);
      }
    });
  }
  if ($('navSet')) $('navSet').addEventListener('click', () => switchTab('settings'));
  if ($('famSetRingBtn')) $('famSetRingBtn').addEventListener('click', () => { if ($('ringtoneBtn')) $('ringtoneBtn').click(); });
  if ($('famSetTestRingBtn')) $('famSetTestRingBtn').addEventListener('click', () => { S.playStrongRingtone(); });
  function syncFamPushUI(active) {
    const isFr = S.getLang() === 'fr';
    const b = $('famSetPushBtn'), st = $('famSetPushState'), lb = $('famSetPushLbl');
    if (!b || !st) return;
    b.className = active
      ? 'tap-btn flex w-full items-center justify-between rounded-2xl border-2 border-emerald-400 bg-emerald-50 px-4 py-3 text-base font-extrabold text-[#0A4D68]'
      : 'tap-btn flex w-full items-center justify-between rounded-2xl border-2 border-rose-300 bg-rose-50 px-4 py-3 text-base font-extrabold text-rose-900';
    st.className = active
      ? 'rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-black text-white'
      : 'rounded-full bg-rose-200 px-2.5 py-0.5 text-xs font-black text-rose-950';
    st.textContent = active ? (isFr ? 'Activé ✓' : 'مفعّل ✓') : (isFr ? 'Inactif' : 'غير مفعّل');
    if (lb) lb.textContent = isFr ? '📲 Notifications en arrière-plan' : '📲 تفعيل إشعارات الخلفية';
  }
  if ($('famSetPushBtn')) {
    $('famSetPushBtn').addEventListener('click', async () => {
      const r = await S.toggleWebPush(user);
      if (r && r.ok) {
        try { localStorage.setItem('cg_v2_family_alerts_on', r.active ? '1' : '0'); } catch (_) {}
        setFamilyPushBtnUI(!!r.active);
      }
    });
  }

  async function runFamilyRefresh(btn) {
    const isFr = S.getLang() === 'fr';
    const orig = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = isFr ? '⏳ Actualisation...' : '⏳ جاري التحيين...'; }
    try {
      loadFamPersonalProfile();
    await loadFamilyData();
      if (btn) btn.textContent = isFr ? '✓ À jour' : '✓ تم التحيين';
    } catch (_) {
      if (btn) btn.textContent = isFr ? '⚠️ Réessayer' : '⚠️ أعد المحاولة';
    } finally {
      setTimeout(() => {
        if (btn) { btn.disabled = false; btn.textContent = orig || (isFr ? '🔄 Actualiser' : '🔄 تحيين'); }
      }, 1500);
    }
  }
  $('refreshBtn').addEventListener('click', () => runFamilyRefresh($('refreshBtn')));
  if ($('famTopRefreshBtn')) $('famTopRefreshBtn').addEventListener('click', () => runFamilyRefresh($('famTopRefreshBtn')));
  $('broadcastBtn').addEventListener('click', () => sendNurseReq('open', null, null));
  $('closeChatBtn').addEventListener('click', () => $('chatModal').classList.add('hidden'));
  $('langBtn').addEventListener('click', () => { S.setLang(S.getLang() === 'fr' ? 'ar' : 'fr'); applyTexts(); renderFamilyCards(); });
  $('switchRoleBtn').addEventListener('click', () => { window.location.href = './index.html?choose=1'; });
  $('signOutBtn').addEventListener('click', S.signOut);
  if ($('famGuideBtn')) $('famGuideBtn').addEventListener('click', () => S.showOnboardingModal && S.showOnboardingModal('family', user && user.id, true));
  if ($('famFeedbackBtn')) $('famFeedbackBtn').addEventListener('click', () => S.openFeedbackModal(user, 'family', (user && user.user_metadata && user.user_metadata.full_name) || 'العائلة'));

  let famGpsLat = null, famGpsLng = null;
  let famCareCat = 'senior';
  function syncFamCatBtns() {
    const isFr = S.getLang() === 'fr';
    const on = 'rounded-lg bg-[#0A4D68] py-1.5 text-xs font-black text-white shadow-sm';
    const off = 'rounded-lg bg-white py-1.5 text-xs font-black text-[#0B2538] border border-[#C2DBF0]';
    if ($('famCatSeniorBtn')) {
      $('famCatSeniorBtn').className = famCareCat === 'senior' ? on : off;
      $('famCatSeniorBtn').textContent = isFr ? '👴 Famille d\'un Senior' : '👴 عائلة كبير سنّ';
    }
    if ($('famCatPatientBtn')) {
      $('famCatPatientBtn').className = famCareCat === 'patient' ? on : off;
      $('famCatPatientBtn').textContent = isFr ? '🩺 Famille d\'un Patient' : '🩺 عائلة مريض';
    }
  }
  if ($('famCatSeniorBtn')) $('famCatSeniorBtn').addEventListener('click', () => { famCareCat = 'senior'; syncFamCatBtns(); });
  if ($('famCatPatientBtn')) $('famCatPatientBtn').addEventListener('click', () => { famCareCat = 'patient'; syncFamCatBtns(); });
  syncFamCatBtns();
  function initFamContactState() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem('cg_v2_fam_prof_' + (user ? user.id : '')) || '{}'); } catch (_) {}
    const um = (user && user.user_metadata) || {};
    const ph = saved.phone || um.phone || '';
    if (ph && $('famPhoneInput')) $('famPhoneInput').value = ph;
    famGpsLat = saved.lat || um.lat || null;
    famGpsLng = saved.lng || um.lng || null;
    if (famGpsLat && famGpsLng && $('famGpsTxt')) {
      $('famGpsTxt').textContent = `✓ ${Number(famGpsLat).toFixed(3)}, ${Number(famGpsLng).toFixed(3)}`;
    }
  }
  initFamContactState();

  if ($('famGpsBtn')) {
    $('famGpsBtn').addEventListener('click', () => {
      const isFr = S.getLang() === 'fr';
      if (!navigator.geolocation) return;
      $('famGpsTxt').textContent = isFr ? '⏳ GPS...' : '⏳ جاري تحديد الموقع...';
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          famGpsLat = pos.coords.latitude;
          famGpsLng = pos.coords.longitude;
          $('famGpsTxt').textContent = `✓ ${famGpsLat.toFixed(3)}, ${famGpsLng.toFixed(3)}`;
          try {
            localStorage.setItem('cg_v2_fam_prof_' + (user ? user.id : ''), JSON.stringify({
              phone: ($('famPhoneInput').value || '').trim(),
              lat: famGpsLat,
              lng: famGpsLng
            }));
          } catch (_) {}
        },
        () => {
          $('famGpsTxt').textContent = isFr ? '⚠️ Activez le GPS' : '⚠️ فعّل الـ GPS';
        },
        { enableHighAccuracy: true, timeout: 7000, maximumAge: 0 }
      );
    });
  }

  $('linkSubmitBtn').addEventListener('click', async () => {
    const isFr = S.getLang() === 'fr';
    const code = ($('linkCodeInput').value || '').trim().toUpperCase();
    const msg = $('linkMsg');
    const rawFamPh = ($('famPhoneInput').value || '').trim().replace(/[^\d+]/g, '');
    if (!/^\+?\d{6,15}$/.test(rawFamPh)) {
      msg.className = 'text-xs font-extrabold text-rose-800';
      msg.textContent = isFr ? '⚠️ Numéro de téléphone obligatoire (6 à 15 chiffres).' : '⚠️ رقم هاتفك إجباري (6 إلى 15 رقماً) لإتمام الربط.';
      msg.classList.remove('hidden');
      $('famPhoneInput').focus();
      return;
    }
    if (!famGpsLat || !famGpsLng) {
      msg.className = 'text-xs font-extrabold text-rose-800';
      msg.textContent = isFr ? '⚠️ Activation du GPS obligatoire.' : '⚠️ تحديد موقعك (GPS) إجباري لإتمام الربط.';
      msg.classList.remove('hidden');
      if ($('famGpsBtn')) $('famGpsBtn').click();
      return;
    }
    try {
      localStorage.setItem('cg_v2_fam_prof_' + (user ? user.id : ''), JSON.stringify({ phone: rawFamPh, lat: famGpsLat, lng: famGpsLng }));
      S.client.auth.updateUser({ data: { phone: rawFamPh, lat: famGpsLat, lng: famGpsLng } }).catch(() => {});
    } catch (_) {}
    if (!code) return;
    const baseName = (user && user.user_metadata && user.user_metadata.full_name) || (isFr ? 'Famille' : 'العائلة');
    const rel = $('linkRelationSel') ? $('linkRelationSel').value : '';
    const myName = rel ? `${baseName} (${rel})` : baseName;
    const { error } = await S.client.rpc('request_link_by_code', {
      p_code: code,
      p_role: 'family',
      p_name: myName
    });
    if (!error && user) {
      try {
        const up = await S.client.from('senior_care_links').update({ requester_phone: rawFamPh, care_category: famCareCat }).eq('requester_user_id', user.id).eq('role_type', 'family');
        if (up.error && /care_category/i.test(up.error.message || '')) {
          await S.client.from('senior_care_links').update({ requester_phone: rawFamPh }).eq('requester_user_id', user.id).eq('role_type', 'family');
        }
      } catch (_) {}
    }
    msg.className = error ? 'text-xs font-extrabold text-rose-800' : 'text-xs font-extrabold text-emerald-800';
    msg.textContent = error
      ? ('⚠️ ' + (error.message || (isFr ? 'Code introuvable' : 'رمز غير موجود')))
      : (isFr ? '✓ Demande envoyée — en attente de validation du senior.' : '✓ تم إرسال طلب الربط — بانتظار موافقة المسنّ.');
    msg.classList.remove('hidden');
    if (!error) { $('linkCodeInput').value = ''; loadFamilyData(); }
  });

  if (S.attachImagePicker) {
    S.attachImagePicker($('chatImgBtn'), async (imgData) => {
      if (!chatSeniorId || !imgData) return;
      await S.client.from('care_direct_messages').insert({
        senior_id: chatSeniorId,
        sender_user_id: user.id,
        sender_name: (user.user_metadata && user.user_metadata.full_name) || 'العائلة',
        sender_role: 'family',
        channel: 'family',
        message_text: '__IMG__:' + imgData
      });
      loadChat();
    });
  }
  const updateTnClock = () => {
    try {
      const el = $('tnClockVal');
      if (el) el.textContent = new Date().toLocaleTimeString('fr-TN', { timeZone: 'Africa/Tunis', hour: '2-digit', minute: '2-digit' });
    } catch (_) {}
  };
  updateTnClock();
  setInterval(updateTnClock, 30000);
  S.attachVoiceRecorder($('chatMicBtn'), async (audioData) => {
    if (!chatSeniorId || !audioData) return;
    await S.client.from('care_direct_messages').insert({
      senior_id: chatSeniorId,
      sender_user_id: user.id,
      sender_name: (user.user_metadata && user.user_metadata.full_name) || 'العائلة',
      sender_role: 'family',
      channel: 'family',
      audio_data: audioData
    });
    loadChat();
  });
  $('chatSendBtn').addEventListener('click', async () => {
    const txt = ($('chatInput').value || '').trim();
    if (!txt || !chatSeniorId) return;
    $('chatInput').value = '';
    await S.client.from('care_direct_messages').insert({
      senior_id: chatSeniorId,
      sender_user_id: user.id,
      sender_name: (user.user_metadata && user.user_metadata.full_name) || 'العائلة',
      sender_role: 'family',
      channel: 'family',
      message_text: txt
    });
    loadChat();
  });

  function setFamilyPushBtnUI(isActive) {
    const pb = $('pushBtn');
    if (!pb) return;
    pb.className = isActive
      ? 'tap-btn rounded-full bg-emerald-700 px-2.5 py-1.5 text-xs font-black text-white'
      : 'tap-btn rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-black text-rose-900';
    pb.textContent = isActive ? '🔔 ✓' : '🔔';
    if (typeof syncFamPushUI === 'function') syncFamPushUI(!!isActive);
  }
  (async () => {
    try {
      let active = localStorage.getItem('cg_push_muted') !== '1' && localStorage.getItem('cg_v2_family_alerts_on') === '1';
      if (localStorage.getItem('cg_push_muted') !== '1') {
        const Cap = window.Capacitor;
        if (Cap && Cap.isNativePlatform && Cap.isNativePlatform() && Cap.Plugins && Cap.Plugins.PushNotifications) {
          const perm = await Cap.Plugins.PushNotifications.checkPermissions();
          if (perm && perm.receive === 'granted') active = true;
        } else if ('Notification' in window && Notification.permission === 'granted') {
          active = true;
        }
        if (active) localStorage.setItem('cg_v2_family_alerts_on', '1');
      }
      setFamilyPushBtnUI(active);
    } catch (_) {}
  })();

  $('pushBtn').addEventListener('click', async () => {
    const r = await S.toggleWebPush(user);
    if (r.ok) {
      try { localStorage.setItem('cg_v2_family_alerts_on', r.active ? '1' : '0'); } catch (_) {}
      setFamilyPushBtnUI(!!r.active);
    }
  });

  $('ringtoneBtn').addEventListener('click', () => {
    $('ringPresetSel').value = localStorage.getItem(S.CONFIG.RINGTONE_KEY) || 'loud_phone';
    if (S.renderRingtoneStudio) S.renderRingtoneStudio($('ringStudioList')); $('ringtoneModal').classList.remove('hidden');
  });
  $('closeRingModalBtn').addEventListener('click', () => { S.stopRingtone(); $('ringtoneModal').classList.add('hidden'); });
  $('ringPresetSel').addEventListener('change', (e) => { localStorage.setItem(S.CONFIG.RINGTONE_KEY, e.target.value); if (e.target.value !== 'custom_file') S.playStrongRingtone(e.target.value); });
  $('testRingBtn').addEventListener('click', () => S.playStrongRingtone());
  $('stopRingBtn').addEventListener('click', S.stopRingtone);
  $('customRingFile').addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        localStorage.setItem('cg_v2_custom_ringtone_url', String(r.result || ''));
        localStorage.setItem(S.CONFIG.RINGTONE_KEY, 'custom_file');
        $('ringPresetSel').value = 'custom_file';
        $('customRingStatus').textContent = '✓ ' + f.name;
      } catch (_) { $('customRingStatus').textContent = '⚠️ الملف كبير جداً (أقل من 2MB)'; }
    };
    r.readAsDataURL(f);
  });

  (async function init() {
    applyTexts();
    user = await S.requireAuth(['family']);
    if (!user) return;
    if (S.showOnboardingModal) S.showOnboardingModal('family', user.id);
    await loadFamilyData();
    const seenFamVoiceIds = new Set();
    try {
      const sv = JSON.parse(localStorage.getItem('cg_v2_fam_seen_rings') || '[]');
      if (Array.isArray(sv)) sv.slice(-30).forEach((id) => seenFamVoiceIds.add(id));
    } catch (_) {}

    function handleSeniorVoiceRow(row) {
      if (!row || !row.id || row.medication_name !== '__SENIOR_VOICE_CALL__') return;
      famVoiceCallSilenceUntil = Date.now() + 25000;
      window.__cgSuppressNextFcmRingUntil = Date.now() + 25000;
      stopFamPrevAudio();
      const linkedIds = new Set((linkedCards || []).filter((x) => x.kind === 'approved' && x.sp).map((x) => x.sp.id));
      if (linkedIds.size && !linkedIds.has(row.senior_id)) return;
      if (seenFamVoiceIds.has(row.id)) return;
      seenFamVoiceIds.add(row.id);
      try { localStorage.setItem('cg_v2_fam_seen_rings', JSON.stringify(Array.from(seenFamVoiceIds).slice(-30))); } catch (_) {}
      const spObj = (linkedCards || []).find((x) => x.sp && x.sp.id === row.senior_id);
      const sName = (spObj && spObj.sp && spObj.sp.display_name) || row.triggered_by_name || 'المسنّ';
      openFamMedPreview({
        name: (S.getLang() === 'fr' ? 'De : ' : 'من: ') + sName,
        dosage: row.dosage || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        voice_note_url: row.voice_note_url || ''
      }, false, true);
    }

    async function checkSeniorVoiceRings() {
      const ids = (linkedCards || []).filter((x) => x.kind === 'approved' && x.sp).map((x) => x.sp.id);
      if (!ids.length) return;
      try {
        const sinceIso = new Date(Date.now() - 3 * 60 * 1000).toISOString();
        const { data } = await S.client.from('med_remote_rings')
          .select('*')
          .in('senior_id', ids)
          .eq('medication_name', '__SENIOR_VOICE_CALL__')
          .gte('created_at', sinceIso)
          .order('created_at', { ascending: false })
          .limit(3);
        if (data && data[0]) handleSeniorVoiceRow(data[0]);
      } catch (_) {}
    }

    let famRt = null;
    function connectFamRt() {
      if (famRt || document.hidden) return;
      famRt = S.client.channel('cg-v2-fam-' + user.id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'alerts' }, () => { if (Date.now() >= famVoiceCallSilenceUntil) S.playStrongRingtone(); loadFamilyData(); })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'device_status' }, () => { loadFamilyData(); })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'safety_checkins' }, () => {
        const t = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const toast = $('liveCheckInToast');
        if (toast) {
          toast.textContent = S.getLang() === 'fr' ? `💚 Votre proche vient de confirmer qu'il va bien (${t})` : `💚 أكّد قريبك الآن أنه بخير (الساعة ${t})`;
          toast.classList.remove('hidden');
          setTimeout(() => toast.classList.add('hidden'), 8000);
        }
        loadFamilyData();
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'care_direct_messages' }, (p) => {
        if (!p.new || p.new.channel !== 'family') return;
        if (p.new.sender_user_id !== user.id && p.new.message_text !== '🎙️ صوت برنين مباشر' && Date.now() >= famVoiceCallSilenceUntil) S.playStrongRingtone();
        loadFamilyData();
        if (!$('chatModal').classList.contains('hidden')) loadChat();
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'med_remote_rings' }, (p) => {
        if (p && p.new && p.new.medication_name === '__SENIOR_VOICE_CALL__') handleSeniorVoiceRow(p.new);
      })
      .subscribe();
    }
    window.CG_ON_FCM_PUSH = () => { checkSeniorVoiceRings(); };
    window.CG_ON_FCM_OPEN = () => { checkSeniorVoiceRings(); };
    S.initNativeFcm(user.id, 'family');
    S.showActiveAnnouncement('family', user.id);
    connectFamRt();
    checkSeniorVoiceRings();
    setInterval(checkSeniorVoiceRings, 7000);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && famRt) { S.client.removeChannel(famRt); famRt = null; }
      else if (!document.hidden) { connectFamRt(); checkSeniorVoiceRings(); loadFamilyData(); }
    });
  })();