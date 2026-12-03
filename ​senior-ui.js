'use strict';
  if (S.attachImagePicker) {
    S.attachImagePicker($('dmImgBtn'), async (imgData) => {
      if (!seniorId || !imgData) return;
      await S.client.from('care_direct_messages').insert({
        senior_id: seniorId, sender_user_id: user.id,
        sender_name: (seniorProfile && seniorProfile.display_name) || 'المسنّ',
        sender_role: 'senior', channel: dmChannel, message_text: '__IMG__:' + imgData
      });
      loadDirectMessages();
    });
  }
  S.attachVoiceRecorder($('dmMicBtn'), async (audioData) => {
    if (!seniorId || !audioData) return;
    await S.client.from('care_direct_messages').insert({
      senior_id: seniorId, sender_user_id: user.id,
      sender_name: (seniorProfile && seniorProfile.display_name) || 'المسنّ',
      sender_role: 'senior', channel: dmChannel, audio_data: audioData
    });
    loadDirectMessages();
  });
  $('dmSendBtn').addEventListener('click', async () => {
    const txt = ($('dmInput').value || '').trim();
    if (!txt || !seniorId) return;
    $('dmInput').value = '';
    await S.client.from('care_direct_messages').insert({ senior_id: seniorId, sender_user_id: user.id, sender_name: (seniorProfile && seniorProfile.display_name) || 'المسنّ', sender_role: 'senior', channel: dmChannel, message_text: txt });
    loadDirectMessages();
  });

  async function confirmWaterGlass() {
    if (!seniorProfile || !seniorId) return;
    const isFr = S.getLang() === 'fr';
    const { slotKey, nextSlot } = getWaterSlotInfo();
    if (!slotKey) {
      return alert(isFr ? `Le 1er rappel d'eau commence à ${nextSlot}.` : `يبدأ أول موعد للماء الساعة ${nextSlot}.`);
    }
    if (!markCurrentWaterSlotTaken()) {
      return alert(isFr ? `Verre déjà validé pour ${slotKey}. Prochain rendez-vous à ${nextSlot}.` : `تم تسجيل كوب هذه الفترة (${slotKey}) بالفعل. الموعد القادم الساعة ${nextSlot}.`);
    }
    const today = S.getLocalDateStr();
    const next = Math.min(8, Math.max(getTakenWaterSlots().length, (seniorProfile.water_date === today ? (seniorProfile.water_count || 0) : 0) + 1));
    seniorProfile.water_count = next; seniorProfile.water_date = today;
    if ($('waterDueBanner')) $('waterDueBanner').classList.add('hidden');
    renderSeniorHeader();
    await S.client.from('senior_profiles').update({ water_count: next, water_date: today }).eq('id', seniorId);
  }

  function checkWaterReminder() {
    if (Date.now() < voiceCallSilenceUntil) return;
    if (!seniorId || !seniorProfile) return;
    const isFr = S.getLang() === 'fr';
    const { slotKey, slotStartMins, mins } = getWaterSlotInfo();
    const banner = $('waterDueBanner');
    if (!slotKey || getTakenWaterSlots().includes(slotKey)) {
      if (banner) banner.classList.add('hidden');
      return;
    }
    const today = S.getLocalDateStr();
    const k1 = `cg_v2_w1_${today}_${slotKey}`;
    const k2 = `cg_v2_w2_${today}_${slotKey}`;
    const elapsed = mins - slotStartMins;

    if (banner) {
      $('waterDueTxt').textContent = isFr ? `💧 Pensez à boire un verre d'eau (${slotKey})` : `💧 تذكير شرب الماء — موعد ${slotKey}`;
      $('waterDueTakeBtn').textContent = isFr ? '💧 ✓ Bu' : '💧 ✓ شربت الماء';
      banner.classList.remove('hidden');
    }

    if (!localStorage.getItem(k1)) {
      try { localStorage.setItem(k1, '1'); } catch (_) {}
      S.playStrongRingtone();
      setTimeout(() => S.speakText(isFr ? 'Rappel: pensez à boire un verre d\'eau.' : 'تَذْكِيرٌ بِشُرْبِ كَأْسِ مَاءٍ الآنَ.'), 600);
    } else if (elapsed >= 15 && !localStorage.getItem(k2)) {
      try { localStorage.setItem(k2, '1'); } catch (_) {}
      S.playStrongRingtone();
      setTimeout(() => S.speakText(isFr ? 'Deuxième rappel: n\'oubliez pas votre verre d\'eau.' : 'تَذْكِيرٌ ثَانٍ: لَا تَنْسَ شُرْبَ كَأْسِ المَاءِ.'), 600);
    }
  }

  $('waterBtn').addEventListener('click', confirmWaterGlass);
  if ($('waterDueTakeBtn')) $('waterDueTakeBtn').addEventListener('click', confirmWaterGlass);

  $('testVoiceBtn').addEventListener('click', () => {
    S.stopRingtone();
    S.speakText(S.getLang() === 'fr'
      ? 'Bonjour de SoinsDar : il est temps de prendre votre médicament, vérifier votre rendez-vous avec le médecin, ou recharger la batterie.'
      : 'مَرْحَباً مِنْ سْوَانْ دَارْ: حَانَ مَوْعِدُ الدَّوَاءِ، لَدَيْكَ مَوْعِدٌ مَعَ الطَّبِيبِ، أَوْ البَطَّارِيَّةُ تَحْتَاجُ إِلَى الشَّحْنِ.');
  });

  const ALLERGY_OPTS = ['لا توجد حساسية', 'حساسية البنسلين', 'حساسية الأسبرين / المسكنات', 'حساسية مضادات حيوية أخرى', 'حساسية غذائية', 'غير متأكد / أخرى'];
  const COND_OPTS = ['لا توجد أمراض مزمنة', 'ارتفاع ضغط الدم', 'السكري', 'أمراض القلب', 'الربو / الحساسية التنفسية', 'ألزهايمر / ضعف الذاكرة', 'غير متأكد / أمراض أخرى'];

  function renderChoiceGrid(boxId, hiddenId, opts, currentVal) {
    const box = $(boxId);
    const hid = $(hiddenId);
    if (!box || !hid) return;
    const selected = new Set(String(currentVal || '').split(/[،,]/).map((x) => x.trim()).filter(Boolean));
    const allOpts = opts.slice();
    selected.forEach((sv) => { if (!allOpts.includes(sv)) allOpts.push(sv); });
    box.replaceChildren();
    const syncHidden = () => {
      const vals = [];
      box.querySelectorAll('input[type="checkbox"]').forEach((c) => { if (c.checked) vals.push(c.value); });
      hid.value = vals.join('، ');
    };
    allOpts.forEach((opt, idx) => {
      const isNone = idx === 0;
      const lbl = document.createElement('label');
      lbl.className = 'flex items-center gap-1.5 rounded-xl border border-[#C2DBF0] bg-white px-2.5 py-2 cursor-pointer text-[11px] font-black text-[#0B2538]';
      const chk = document.createElement('input');
      chk.type = 'checkbox';
      chk.value = opt;
      chk.className = 'h-3.5 w-3.5 shrink-0 accent-[#0A4D68]';
      chk.checked = selected.has(opt);
      chk.addEventListener('change', () => {
        if (chk.checked) {
          if (isNone) {
            box.querySelectorAll('input[type="checkbox"]').forEach((o) => { if (o !== chk) o.checked = false; });
          } else {
            const first = box.querySelector('input[type="checkbox"]');
            if (first && first !== chk) first.checked = false;
          }
        }
        syncHidden();
      });
      const sp = document.createElement('span');
      sp.textContent = opt;
      lbl.append(chk, sp);
      box.appendChild(lbl);
    });
    syncHidden();
  }

  let selectedPatientType = 'senior';
  function getPatientType() {
    try {
      const um = (user && user.user_metadata && user.user_metadata.patient_type) || '';
      const dbPt = (seniorProfile && seniorProfile.patient_type) || '';
      const ls = seniorId ? (localStorage.getItem('cg_v2_ptype_' + seniorId) || '') : '';
      return dbPt || ls || um || selectedPatientType || 'senior';
    } catch (_) { return selectedPatientType || 'senior'; }
  }
  function syncPatientTypeBtns() {
    const isFr = S.getLang() === 'fr';
    const on = 'rounded-xl bg-[#0A4D68] py-2 text-xs font-black text-white shadow-sm';
    const off = 'rounded-xl bg-white py-2 text-xs font-black text-[#0B2538] border border-[#C2DBF0]';
    if ($('pTypeSeniorBtn')) {
      $('pTypeSeniorBtn').className = selectedPatientType === 'senior' ? on : off;
      $('pTypeSeniorBtn').textContent = isFr ? '👴 Senior' : '👴 كبير سنّ';
    }
    if ($('pTypePatientBtn')) {
      $('pTypePatientBtn').className = selectedPatientType === 'patient' ? on : off;
      $('pTypePatientBtn').textContent = isFr ? '🩺 Patient' : '🩺 مريض';
    }
  }
  if ($('pTypeSeniorBtn')) $('pTypeSeniorBtn').addEventListener('click', () => { selectedPatientType = 'senior'; syncPatientTypeBtns(); });
  if ($('pTypePatientBtn')) $('pTypePatientBtn').addEventListener('click', () => { selectedPatientType = 'patient'; syncPatientTypeBtns(); });

  function openProfileModal() {
    selectedPatientType = getPatientType();
    syncPatientTypeBtns();
    if ($('profSaveErr')) $('profSaveErr').classList.add('hidden');
    if (seniorProfile) {
      $('pName').value = seniorProfile.display_name || '';
      $('pPhone').value = seniorProfile.senior_phone || '';
      $('pEmPhone').value = seniorProfile.emergency_phone || '';
      $('pBlood').value = seniorProfile.blood_type || '';
      $('pAllergies').value = seniorProfile.allergies || '';
      $('pConditions').value = seniorProfile.conditions || '';
      $('pAddress').value = seniorProfile.home_address || '';
      renderChoiceGrid('allergyChoicesBox', 'pAllergies', ALLERGY_OPTS, seniorProfile.allergies || '');
      renderChoiceGrid('condChoicesBox', 'pConditions', COND_OPTS, seniorProfile.conditions || '');
      if (seniorProfile.home_lat && seniorProfile.home_lng) $('homeGpsTxt').textContent = `✓ ${Number(seniorProfile.home_lat).toFixed(3)}, ${Number(seniorProfile.home_lng).toFixed(3)}`;
    } else {
      renderChoiceGrid('allergyChoicesBox', 'pAllergies', ALLERGY_OPTS, '');
      renderChoiceGrid('condChoicesBox', 'pConditions', COND_OPTS, '');
    }
    $('profileModal').classList.remove('hidden');
  }
  $('openProfileBtn').addEventListener('click', openProfileModal);
  $('editProfSetBtn').addEventListener('click', openProfileModal);
  $('closeProfBtn').addEventListener('click', () => $('profileModal').classList.add('hidden'));

  $('seniorAvatarFile').addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f || !seniorId) return;
    const r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = async () => {
        const c = document.createElement('canvas');
        const sz = 256;
        c.width = sz; c.height = sz;
        const ctx = c.getContext('2d');
        const side = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, sz, sz);
        const url = c.toDataURL('image/jpeg', 0.72);
        seniorProfile.avatar_url = url;
        renderSeniorHeader();
        const { error: avErr } = await S.client.from('senior_profiles').update({ avatar_url: url }).eq('id', seniorId); if (avErr) alert('⚠️ ' + avErr.message);
      };
      img.src = String(r.result || '');
    };
    r.readAsDataURL(f);
  });

  $('setHomeGpsBtn').addEventListener('click', () => {
    const isFr = S.getLang() === 'fr';
    if (!navigator.geolocation) {
      $('homeGpsTxt').textContent = isFr ? '⚠️ GPS non supporté' : '⚠️ الجهاز لا يدعم الـ GPS';
      $('homeGpsTxt').className = 'text-xs font-black text-rose-700';
      return;
    }
    $('homeGpsTxt').textContent = isFr ? '⏳ Recherche GPS...' : '⏳ جاري تحديد الموقع...';
    $('homeGpsTxt').className = 'text-xs font-bold text-[#0A4D68]';
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        if (seniorProfile) {
          seniorProfile.home_lat = pos.coords.latitude;
          seniorProfile.home_lng = pos.coords.longitude;
        }
        $('homeGpsTxt').textContent = `✓ ${pos.coords.latitude.toFixed(3)}, ${pos.coords.longitude.toFixed(3)}`;
        $('homeGpsTxt').className = 'text-xs font-black text-emerald-700';
        if ($('profSaveErr')) $('profSaveErr').classList.add('hidden');
        if (seniorId) { const { error: gpErr } = await S.client.from('senior_profiles').update({ home_lat: pos.coords.latitude, home_lng: pos.coords.longitude }).eq('id', seniorId); if (gpErr && $('profSaveErr')) { $('profSaveErr').textContent = '⚠️ ' + gpErr.message; $('profSaveErr').classList.remove('hidden'); } }
      },
      () => {
        $('homeGpsTxt').textContent = isFr ? '⚠️ Activez le GPS du téléphone !' : '⚠️ تعذر تحديد الموقع: فعّل الـ GPS في الهاتف!';
        $('homeGpsTxt').className = 'text-xs font-black text-rose-700';
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
    );
  });

  $('saveProfBtn').addEventListener('click', async () => {
    const isFr = S.getLang() === 'fr';
    const errEl = $('profSaveErr');
    const showProfErr = (msg) => {
      if (errEl) { errEl.textContent = msg; errEl.classList.remove('hidden'); try { errEl.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (_) {} }
    };
    if (errEl) errEl.classList.add('hidden');
    const rawPh = ($('pPhone').value || '').trim().replace(/[^\d+]/g, '');
    const rawEm = ($('pEmPhone').value || '').trim().replace(/[^\d+]/g, '');
    if (!/^\+?\d{6,15}$/.test(rawPh)) {
      showProfErr(isFr ? '⚠️ Téléphone du senior obligatoire (6 à 15 chiffres).' : '⚠️ رقم هاتف المسنّ إجباري (6 إلى 15 رقماً).');
      $('pPhone').focus();
      return;
    }
    if (!/^\+?\d{6,15}$/.test(rawEm)) {
      showProfErr(isFr ? '⚠️ Téléphone d\'urgence (famille) obligatoire (6 à 15 chiffres).' : '⚠️ رقم الطوارئ (العائلة) إجباري (6 إلى 15 رقماً).');
      $('pEmPhone').focus();
      return;
    }
    if (!$('pAllergies').value.trim()) {
      showProfErr(isFr ? '⚠️ Sélectionnez au moins une option pour les allergies.' : '⚠️ يرجى اختيار حالة الحساسية (أو «لا توجد حساسية»).');
      return;
    }
    if (!$('pConditions').value.trim()) {
      showProfErr(isFr ? '⚠️ Sélectionnez au moins une option pour les maladies chroniques.' : '⚠️ يرجى اختيار حالة الأمراض المزمنة (أو «لا توجد أمراض مزمنة»).');
      return;
    }
    if (!seniorProfile || !seniorProfile.home_lat || !seniorProfile.home_lng) {
      const saveB = $('saveProfBtn');
      const origTxt = saveB.textContent;
      saveB.disabled = true;
      saveB.textContent = isFr ? '⏳ Vérification GPS...' : '⏳ جاري التحقق من الـ GPS...';
      const gotPos = await new Promise((resolve) => {
        if (!navigator.geolocation) return resolve(null);
        navigator.geolocation.getCurrentPosition(
          (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
          () => resolve(null),
          { enableHighAccuracy: true, timeout: 7000, maximumAge: 0 }
        );
      });
      saveB.disabled = false;
      saveB.textContent = origTxt;
      if (!gotPos) {
        showProfErr(isFr ? '⚠️ Enregistrement impossible : activez le GPS du téléphone puis réessayez.' : '⚠️ تعذر الحفظ لأن تحديد الموقع (GPS) غير مفعّل — فعّل الـ GPS في الهاتف ثم اضغط حفظ المعلومات.');
        if ($('homeGpsTxt')) {
          $('homeGpsTxt').textContent = isFr ? '⚠️ Activez le GPS !' : '⚠️ فعّل الـ GPS في الهاتف!';
          $('homeGpsTxt').className = 'text-xs font-black text-rose-700';
        }
        return;
      }
      if (seniorProfile) { seniorProfile.home_lat = gotPos.lat; seniorProfile.home_lng = gotPos.lng; }
      if ($('homeGpsTxt')) {
        $('homeGpsTxt').textContent = `✓ ${gotPos.lat.toFixed(3)}, ${gotPos.lng.toFixed(3)}`;
        $('homeGpsTxt').className = 'text-xs font-black text-emerald-700';
      }
    }
    const patch = {
      display_name: $('pName').value.trim(),
      senior_phone: $('pPhone').value.trim(),
      emergency_phone: $('pEmPhone').value.trim(),
      blood_type: $('pBlood').value.trim(),
      allergies: $('pAllergies').value.trim(),
      conditions: $('pConditions').value.trim(),
      home_address: $('pAddress').value.trim(),
      home_lat: seniorProfile ? seniorProfile.home_lat : null,
      home_lng: seniorProfile ? seniorProfile.home_lng : null,
      patient_type: selectedPatientType
    };
    if (!seniorId && typeof ensureSenior === 'function') {
      try { await ensureSenior(); } catch (_) {}
    }
    let updErr = null;
    if (seniorId) {
      let res = await S.client.from('senior_profiles').update(patch).eq('id', seniorId).select('*').maybeSingle();
      if (res.error && /patient_type/i.test(res.error.message || '')) {
        const p2 = Object.assign({}, patch); delete p2.patient_type;
        res = await S.client.from('senior_profiles').update(p2).eq('id', seniorId).select('*').maybeSingle();
      }
      updErr = res.error || (!res.data ? new Error('لم يُحفظ — تحقق من صلاحيات جدول senior_profiles (RLS)') : null);
      if (!updErr && res.data) seniorProfile = res.data;
    } else if (user) {
      const reg = 'CG-' + Math.random().toString(36).slice(2, 8).toUpperCase();
      const insPayload = Object.assign({ user_id: user.id, registration_number: reg }, patch);
      const res = await S.client.from('senior_profiles').insert(insPayload).select('*').single();
      updErr = res.error;
      if (!updErr && res.data) {
        seniorProfile = res.data;
        seniorId = res.data.id;
      }
    }
    if (updErr) {
      showProfErr('⚠️ ' + (updErr.message || 'تعذر حفظ البيانات'));
      return;
    }
    if (seniorId) { try { localStorage.setItem('cg_v2_ptype_' + seniorId, selectedPatientType); } catch (_) {} }
    try { S.client.auth.updateUser({ data: { patient_type: selectedPatientType } }).catch(() => {}); } catch (_) {}
    if (!seniorProfile) seniorProfile = Object.assign({}, patch);
    else Object.assign(seniorProfile, patch);
    renderSeniorHeader();
    $('profileModal').classList.add('hidden');
  });

  $('homeDueTakeBtn').addEventListener('click', async () => {
    const dueNowList = meds.filter((m) => !takenMap.has(m.id) && isMedDueNow(m));
    if (!dueNowList.length || !seniorId) return;
    const nowIso = new Date().toISOString();
    const rows = dueNowList.map((m) => { takenMap.set(m.id, nowIso); return { medication_id: m.id, senior_id: seniorId, status: 'taken' }; });
    renderMeds();
    const { error: hLogErr } = await S.client.from('medication_logs').insert(rows);
    if (hLogErr) { dueNowList.forEach((m) => takenMap.delete(m.id)); renderMeds(); alert('⚠️ ' + hLogErr.message); }
    else decrementPillStocks(dueNowList.map((m) => m.id));
  });

  async function refreshUnreadBadge() {
    if (!seniorId || !user) return;
    if (!$('secMsgs').classList.contains('hidden')) {
      if ($('tileMsgsBadge')) $('tileMsgsBadge').classList.add('hidden');
      try { localStorage.setItem('cg_v2_msgs_seen_at_' + seniorId, new Date().toISOString()); } catch (_) {}
      return;
    }
    try {
      const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      let seenAt = '';
      try { seenAt = localStorage.getItem('cg_v2_msgs_seen_at_' + seniorId) || ''; } catch (_) {}
      const effectiveSince = (seenAt && seenAt > since24h) ? seenAt : since24h;
      const { data } = await S.client.from('care_direct_messages')
        .select('id')
        .eq('senior_id', seniorId)
        .neq('sender_user_id', user.id)
        .is('read_at', null)
        .gt('created_at', effectiveSince)
        .limit(5);
      const hasUnread = !!(data && data.length);
      if ($('tileMsgsBadge')) $('tileMsgsBadge').classList.toggle('hidden', !hasUnread);
    } catch (_) {}
  }

  async function triggerSosAlert(prefixTag) {
    if (!seniorId) return false;
    let lat = seniorProfile && seniorProfile.home_lat;
    let lng = seniorProfile && seniorProfile.home_lng;
    if (navigator.geolocation) {
      await new Promise((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (pos) => { lat = pos.coords.latitude; lng = pos.coords.longitude; resolve(); },
          () => resolve(),
          { enableHighAccuracy: true, timeout: 3000 }
        );
      });
    }
    const mapLink = (lat && lng) ? ` — الموقع: https://www.google.com/maps?q=${Number(lat).toFixed(5)},${Number(lng).toFixed(5)}` : '';
    const head = prefixTag || '🚨 استغاثة عاجلة (SOS)';
    const msg = `${head} من ${(seniorProfile && seniorProfile.display_name) || 'المسنّ'}${mapLink}`;
    let alertOk = false;
    for (let attempt = 0; attempt < 2 && !alertOk; attempt++) {
      try {
        const { error } = await S.client.from('alerts').insert({ senior_id: seniorId, alert_type: 'sos', severity: 'critical', status: 'open', message: msg });
        if (!error) alertOk = true;
      } catch (_) {}
      if (!alertOk && attempt === 0) await new Promise((r) => setTimeout(r, 1200));
    }
    try {
      await S.client.from('care_direct_messages').insert([
        { senior_id: seniorId, sender_user_id: user.id, sender_name: (seniorProfile && seniorProfile.display_name) || 'المسنّ', sender_role: 'senior', channel: 'family', message_text: msg },
        { senior_id: seniorId, sender_user_id: user.id, sender_name: (seniorProfile && seniorProfile.display_name) || 'المسنّ', sender_role: 'senior', channel: 'nurse', message_text: msg }
      ]);
    } catch (_) {}
    return alertOk;
  }

  $('sendSosBtn').addEventListener('click', async () => {
    const btn = $('sendSosBtn');
    const isFr = S.getLang() === 'fr';
    btn.disabled = true;
    const ok = await triggerSosAlert();
    btn.disabled = false;
    const el = $('sosMsg');
    el.replaceChildren();
    if (ok) {
      el.className = 'rounded-2xl border border-emerald-300 bg-emerald-50 p-3 text-center text-xs font-black text-[#0A4D68]';
      el.textContent = isFr ? '✅ SOS envoyé avec votre position GPS !' : '✅ تم إرسال الاستغاثة مع موقعك إلى العائلة والممرض!';
    } else {
      el.className = 'rounded-2xl border-2 border-rose-500 bg-rose-50 p-3 text-center text-xs font-black text-rose-900 space-y-2';
      const pTxt = document.createElement('p');
      pTxt.textContent = isFr ? '⚠️ Échec d\'envoi (hors ligne) — appelez le 190 immédiatement !' : '⚠️ تعذر الإرسال (تحقق من الإنترنت) — اتصل بالطوارئ 190 فوراً!';
      const a190 = document.createElement('a');
      a190.href = 'tel:190';
      a190.className = 'inline-block rounded-xl bg-rose-700 px-4 py-2 text-xs font-black text-white shadow';
      a190.textContent = isFr ? '📞 Appeler le 190' : '📞 اتصال مباشر بـ 190';
      el.append(pTxt, a190);
    }
    el.classList.remove('hidden');
  });

  // Note 6: Fall Detection (DeviceMotion + 25s loud countdown)
  let fallEnabled = localStorage.getItem('cg_v2_fall_detect') === '1';
  let fallFreeFallAt = 0, fallLastTriggerAt = 0, fallTimer = null;
  function syncFallBtnUI() {
    const isFr = S.getLang() === 'fr';
    if ($('fallDetectState')) {
      $('fallDetectState').textContent = fallEnabled ? (isFr ? 'Actif ✓' : 'مفعّل ✓') : (isFr ? 'Désactivé' : 'متوقف');
      $('fallDetectState').className = fallEnabled ? 'rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-black text-white' : 'rounded-full bg-white px-2.5 py-0.5 text-xs font-black text-orange-900';
    }
  }
  function startFallCountdown() {
    if (fallTimer) return;
    let sec = 25;
    const isFr = S.getLang() === 'fr';
    $('fallModalTitle').textContent = isFr ? 'Chute détectée !' : 'هل سقطت؟';
    $('fallModalSub').textContent = isFr
      ? 'Aucun message n\'est envoyé si vous annulez avant la fin du décompte :'
      : 'تأكيد السقوط: لن يُرسل أي تنبيه إذا ضغطت «أنا بخير» قبل انتهاء العد التنازلي:';
    $('cancelFallBtn').textContent = isFr ? '✓ Je vais bien — Annuler' : '✓ أنا بخير — إلغاء الإنذار';
    $('fallCountdownNum').textContent = String(sec);
    $('fallDetectModal').classList.remove('hidden');
    const fallSpoken = isFr
      ? 'Chute détectée ! Appuyez sur je vais bien pour annuler.'
      : 'تَنْبِيهٌ: هَلْ سَقَطْتَ؟ اِضْغَطْ أَنَا بِخَيْرٍ لِإِلْغَاءِ الاسْتِغَاثَةِ.';
    S.playStrongRingtone();
    S.speakText(fallSpoken);
    fallTimer = setInterval(async () => {
      sec -= 1;
      $('fallCountdownNum').textContent = String(Math.max(0, sec));
      if (sec > 0 && sec % 5 === 0) {
        S.speakText(fallSpoken);
      }
      if (sec <= 0) {
        clearInterval(fallTimer); fallTimer = null;
        $('fallDetectModal').classList.add('hidden');
        S.stopRingtone();
        await triggerSosAlert('🚨⚠️ تم كشف سقوط محتمل (SOS تلقائي)');
      }
    }, 1000);
  }
  if ($('cancelFallBtn')) {
    $('cancelFallBtn').addEventListener('click', () => {
      if (fallTimer) { clearInterval(fallTimer); fallTimer = null; }
      S.stopRingtone();
      $('fallDetectModal').classList.add('hidden');
    });
  }
  function onMotionEvent(e) {
    if (!fallEnabled || fallTimer) return;
    const a = e.accelerationIncludingGravity || e.acceleration;
    if (!a) return;
    const mag = Math.sqrt((a.x || 0) ** 2 + (a.y || 0) ** 2 + (a.z || 0) ** 2);
    const now = Date.now();
    if (mag < 3.5) fallFreeFallAt = now;
    if (mag > 24 && (now - fallFreeFallAt) < 900 && (now - fallLastTriggerAt) > 30000) {
      fallLastTriggerAt = now;
      startFallCountdown();
    }
  }
  if (fallEnabled) window.addEventListener('devicemotion', onMotionEvent);
  if ($('fallDetectBtn')) {
    $('fallDetectBtn').addEventListener('click', async () => {
      if (!fallEnabled && typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
        try { await DeviceMotionEvent.requestPermission(); } catch (_) {}
      }
      fallEnabled = !fallEnabled;
      try { localStorage.setItem('cg_v2_fall_detect', fallEnabled ? '1' : '0'); } catch (_) {}
      if (fallEnabled) window.addEventListener('devicemotion', onMotionEvent);
      else window.removeEventListener('devicemotion', onMotionEvent);
      syncFallBtnUI();
    });
  }
  if ($('testFallBtn')) $('testFallBtn').addEventListener('click', startFallCountdown);
  syncFallBtnUI();

  // Note 7: Home Safe-Zone Departure Alert (> 250m from registered home_lat/home_lng) — toggleable (active by default)
  let safeZoneEnabled = localStorage.getItem('cg_v2_safe_zone') !== '0';
  function syncSafeZoneUI() {
    const isFr = S.getLang() === 'fr';
    if ($('safeZoneLbl')) $('safeZoneLbl').textContent = isFr ? 'Suivi sortie du domicile' : 'تتبع مغادرة المنزل';
    if ($('safeZoneState')) {
      $('safeZoneState').textContent = safeZoneEnabled ? (isFr ? 'Actif ✓' : 'مفعّل ✓') : (isFr ? 'Désactivé' : 'متوقف');
      $('safeZoneState').className = safeZoneEnabled
        ? 'rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-black text-white'
        : 'rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-black text-slate-700';
    }
  }
  if ($('safeZoneBtn')) {
    $('safeZoneBtn').addEventListener('click', () => {
      safeZoneEnabled = !safeZoneEnabled;
      try { localStorage.setItem('cg_v2_safe_zone', safeZoneEnabled ? '1' : '0'); } catch (_) {}
      syncSafeZoneUI();
    });
  }
  syncSafeZoneUI();

  if ($('sendWhatsappSosBtn')) {
    $('sendWhatsappSosBtn').addEventListener('click', async () => {
      const isFr = S.getLang() === 'fr';
      let lat = null, lng = null;
      if (navigator.geolocation) {
        await new Promise((res) => {
          navigator.geolocation.getCurrentPosition(
            (p) => { lat = p.coords.latitude; lng = p.coords.longitude; res(); },
            () => res(),
            { enableHighAccuracy: true, timeout: 4000 }
          );
        });
      }
      const mapUrl = (lat && lng) ? ` https://www.google.com/maps?q=${Number(lat).toFixed(5)},${Number(lng).toFixed(5)}` : '';
      const name = (seniorProfile && seniorProfile.display_name) || (isFr ? 'Senior' : 'المسنّ');
      const txt = isFr
        ? `🚨 ALERTE SOS SOINSDAR de ${name} — Besoin d'aide immédiate !${mapUrl}`
        : `🚨 استغاثة عاجلة (SoinsDar) من ${name} — أحتاج إلى مساعدة فورية!${mapUrl}`;
      const rawPh = (seniorProfile && seniorProfile.emergency_phone) ? String(seniorProfile.emergency_phone).replace(/\D+/g, '').replace(/^00+/, '') : '';
      const waPh = rawPh.length === 8 ? '216' + rawPh : rawPh;
      const waUrl = (waPh ? `https://wa.me/${waPh}` : 'https://wa.me/') + `?text=${encodeURIComponent(txt)}`;
      window.open(waUrl, '_blank', 'noopener');
    });
  }

  function checkHomeSafeZone() {
    if (!safeZoneEnabled || !seniorId || !seniorProfile || !seniorProfile.home_lat || !seniorProfile.home_lng || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const dist = S.haversineMeters(pos.coords.latitude, pos.coords.longitude, Number(seniorProfile.home_lat), Number(seniorProfile.home_lng));
      if (dist > 250) {
        const today = S.getLocalDateStr();
        try { localStorage.setItem('cg_v2_left_home_today_' + today, '1'); } catch (_) {}
        const lastSentKey = 'cg_v2_left_home_at_' + seniorId;
        const lastAt = Number(localStorage.getItem(lastSentKey) || 0);
        if (Date.now() - lastAt > 30 * 60000) {
          const dTxt = dist >= 1000 ? `${(dist / 1000).toFixed(1)} كم` : `${Math.round(dist)} م`;
          const mapUrl = `https://maps.google.com/?q=${pos.coords.latitude.toFixed(5)},${pos.coords.longitude.toFixed(5)}`;
          const msg = `ابتعد عن مكان الإقامة المسجّل بمسافة ${dTxt} — ${mapUrl}`;
          const { error: lhErr } = await S.client.from('alerts').insert({ senior_id: seniorId, alert_type: 'left_home', severity: 'warning', status: 'open', message: msg });
          if (!lhErr) {
            try { localStorage.setItem(lastSentKey, String(Date.now())); } catch (_) {}
          }
        }
      }
    }, () => {}, { enableHighAccuracy: true, timeout: 6000 });
  }

  // Note 5: Nightly Daily Report (30 min after last medication of the day)
  async function checkNightlyDailyReport() {
    if (!seniorId || !seniorProfile) return;
    const today = S.getLocalDateStr();
    const sentKey = 'cg_v2_daily_report_' + today;
    if (localStorage.getItem(sentKey)) return;
    const now = new Date();
    const curMins = now.getHours() * 60 + now.getMinutes();
    if (curMins < 21 * 60) return; // Fixed 21:00 daily report regardless of med completion

    const dayStart = S.getLocalDayStartIso();
    const [{ data: existingRep }, { data: todayAppts }, { data: todayReqs }, { data: todayAlerts }] = await Promise.all([
      S.client.from('alerts').select('id').eq('senior_id', seniorId).eq('alert_type', 'daily_report').gte('created_at', dayStart).limit(1),
      S.client.from('medical_appointments').select('title, status').eq('senior_id', seniorId).gte('appt_at', dayStart).limit(10),
      S.client.from('nurse_visit_requests').select('id').eq('senior_id', seniorId).gte('created_at', dayStart).limit(5),
      S.client.from('alerts').select('alert_type').eq('senior_id', seniorId).gte('created_at', dayStart).limit(30)
    ]);
    if (existingRep && existingRep.length) {
      try { localStorage.setItem(sentKey, '1'); } catch (_) {}
      return;
    }
    const takenCnt = (meds || []).filter((m) => takenMap.has(m.id)).length;
    const medDetails = [];
    const missedMeds = [];
    (meds || []).forEach((m) => {
      const hm = String(m.dosage || '').match(/(\d{1,2}):(\d{2})/);
      if (takenMap.has(m.id)) {
        const dt = new Date(takenMap.get(m.id));
        const tStr = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        let delayTxt = 'في وقته ✓';
        if (hm) {
          const diff = (dt.getHours() * 60 + dt.getMinutes()) - (Number(hm[1]) * 60 + Number(hm[2]));
          if (diff > 15) delayTxt = `بتأخير ${diff} د ⏰`;
        }
        medDetails.push(`  - ${m.name} (${m.dosage || '-'}): أُخذ ${tStr} (${delayTxt})`);
      } else {
        missedMeds.push(`${m.name} (${m.dosage || '-'})`);
      }
    });
    const waterCnt = seniorProfile.water_date === today ? (seniorProfile.water_count || 0) : 0;
    const apptTxt = (todayAppts && todayAppts.length)
      ? todayAppts.map((a) => `${a.title || 'موعد'} (${a.status === 'attended' ? 'تم الحضور ✓' : 'مسجّل'})`).join('، ')
      : 'لا توجد مواعيد اليوم';
    const nurseReqTxt = (todayReqs && todayReqs.length) ? `نعم (${todayReqs.length})` : 'لا';
    const sosHit = (todayAlerts || []).some((a) => a.alert_type === 'sos');
    const leftHomeHit = (todayAlerts || []).some((a) => a.alert_type === 'left_home') || localStorage.getItem('cg_v2_left_home_today_' + today) === '1';
    const lastChkIso = localStorage.getItem('cg_v2_last_checkin_' + seniorId) || '';
    const lastChkTxt = lastChkIso ? new Date(lastChkIso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'لا يوجد';

    const reportText = [
      `التقرير اليومي (${today}) — ${(seniorProfile && seniorProfile.display_name) || 'المسنّ'}:`,
      `• المواعيد الطبية: ${apptTxt}`,
      `• الأدوية: ${takenCnt} / ${(meds || []).length}`,
      ...(medDetails.length ? medDetails : []),
      `• أدوية لم تُؤخذ: ${missedMeds.length ? missedMeds.join('، ') : 'لا يوجد ✓'}`,
      `• شرب الماء: ${waterCnt} / 8 أكواب`,
      `• آخر طمأنة «أنا بخير»: ${lastChkTxt}`,
      `• استدعاء ممرض (للعائلة): ${nurseReqTxt}`,
      `• الاتصال بالطوارئ (SOS): ${sosHit ? 'نعم ⚠️' : 'لا'}`,
      `• الابتعاد عن المنزل المسجّل: ${leftHomeHit ? 'نعم 📍⚠️' : 'لا (داخل المنزل)'}`
    ].join('\n');

    await S.client.from('alerts').insert({
      senior_id: seniorId,
      alert_type: 'daily_report',
      severity: 'info',
      status: 'open',
      message: reportText
    });
    try { localStorage.setItem(sentKey, '1'); } catch (_) {}
  }

  function setSeniorPushBtnUI(isActive, isNative) {
    const isFr = S.getLang() === 'fr';
    const pb = $('pushBtn');
    if (!pb) return;
    pb.className = isActive
      ? 'tap-btn w-full rounded-2xl border-2 border-emerald-500 bg-emerald-700 px-4 py-3 text-base font-extrabold text-white'
      : 'tap-btn w-full rounded-2xl border-2 border-rose-300 bg-rose-50 px-4 py-3 text-base font-extrabold text-rose-900';
    if (isActive) {
      pb.textContent = isNative
        ? (isFr ? '📲 Alarmes Android activées ✓' : '📲 منبّهات الأندرويد مفعّلة ✓')
        : (isFr ? '📲 Notifications activées ✓' : '📲 إشعارات الخلفية مفعّلة ✓ (اضغط للإيقاف)');
    } else {
      pb.textContent = isFr ? '📲 Activer les notifications' : '📲 تفعيل إشعارات الخلفية';
    }
  }
  function syncSeniorPushBtnState() {
    try {
      const Cap = window.Capacitor;
      const isNat = !!(Cap && typeof Cap.isNativePlatform === 'function' && Cap.isNativePlatform());
      let active = localStorage.getItem('cg_v2_senior_alerts_on') === '1';
      if (isNat && localStorage.getItem('cg_push_muted') !== '1' && $('nativeAlarmStatus') && $('nativeAlarmStatus').textContent.includes('✓')) active = true;
      if (!isNat && 'Notification' in window && Notification.permission === 'granted' && localStorage.getItem('cg_push_muted') !== '1') active = true;
      if (localStorage.getItem('cg_push_muted') === '1') active = false;
      setSeniorPushBtnUI(active, isNat);
    } catch (_) {}
  }
  syncSeniorPushBtnState();
  setTimeout(syncSeniorPushBtnState, 1800);

  $('pushBtn').addEventListener('click', async () => {
    const Cap = window.Capacitor;
    if (Cap && typeof Cap.isNativePlatform === 'function' && Cap.isNativePlatform()) {
      const wasActive = localStorage.getItem('cg_v2_senior_alerts_on') === '1' && localStorage.getItem('cg_push_muted') !== '1';
      if (wasActive) {
        try { localStorage.setItem('cg_push_muted', '1'); localStorage.setItem('cg_v2_senior_alerts_on', '0'); } catch (_) {}
        try { if (user) await S.client.from('fcm_tokens').delete().eq('user_id', user.id).eq('role', 'senior'); } catch (_) {}
        setSeniorPushBtnUI(false, true);
        return;
      }
      try { localStorage.removeItem('cg_push_muted'); } catch (_) {}
      $('pushBtn').textContent = '⏳ جاري تفعيل منبّهات الأندرويد...';
      try { await syncNativeMedAlarms(); } catch (_) {}
      try { await withNativeTimeout(syncNativeApptAlarms(), 3000, 'appts'); } catch (_) {}
      const stTxt = ($('nativeAlarmStatus') && $('nativeAlarmStatus').textContent) || '';
      const ok = stTxt.includes('✓');
      try { localStorage.setItem('cg_v2_senior_alerts_on', ok ? '1' : '0'); } catch (_) {}
      setSeniorPushBtnUI(ok, true);
      if (!ok) {
        $('pushBtn').className = 'tap-btn w-full rounded-2xl border-2 border-amber-400 bg-amber-50 px-4 py-3 text-base font-extrabold text-amber-950';
        $('pushBtn').textContent = '📲 إعادة فحص منبّهات الأندرويد';
      }
      if (stTxt) alert(stTxt);
      return;
    }
    const r = await S.toggleWebPush(user);
    if (r.ok) {
      try { localStorage.setItem('cg_v2_senior_alerts_on', r.active ? '1' : '0'); } catch (_) {}
      setSeniorPushBtnUI(!!r.active, false);
    }
  });

  $('ringtoneBtn').addEventListener('click', () => {
    $('ringPresetSel').value = localStorage.getItem(S.CONFIG.RINGTONE_KEY) || 'loud_phone';
    if (S.renderRingtoneStudio) {
      S.renderRingtoneStudio($('ringStudioList'), (picked) => {
        $('ringPresetSel').value = picked || 'loud_phone';
        syncNativeMedAlarms();
        syncNativeApptAlarms();
      });
    }
    $('ringtoneModal').classList.remove('hidden');
  });
  $('closeRingBtn').addEventListener('click', () => { S.stopRingtone(); $('ringtoneModal').classList.add('hidden'); });
  $('ringPresetSel').addEventListener('change', (e) => {
    localStorage.setItem(S.CONFIG.RINGTONE_KEY, e.target.value);
    if (e.target.value !== 'custom_file') S.playStrongRingtone(e.target.value);
    syncNativeMedAlarms();
    syncNativeApptAlarms();
  });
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
      } catch (_) { $('customRingStatus').textContent = '⚠️ الملف كبير جداً'; }
    };
    r.readAsDataURL(f);
  });

      if ($('srVoiceRingFamilyBtn') && S.attachVoiceRecorder) {
    S.attachVoiceRecorder($('srVoiceRingFamilyBtn'), async (audioData) => {
      const btn = $('srVoiceRingFamilyBtn');
      const isFr = S.getLang() === 'fr';
      const defTxt = isFr ? '🎙️ Envoyer un vocal avec sonnerie directe à la famille' : '🎙️ أرسل صوتاً برنين مباشر للعائلة';
      btn.className = 'tap-btn w-full rounded-[24px] border-2 border-violet-300 bg-violet-50 px-4 py-3.5 text-base font-black text-violet-950 shadow-sm';
      btn.textContent = defTxt;
      if (!audioData || !seniorId) return;
      btn.disabled = true;
      btn.textContent = isFr ? '⏳ Envoi en cours...' : '⏳ جاري إرسال الرنين والصوت للعائلة...';
      const { error } = await S.client.from('med_remote_rings').insert({
        senior_id: seniorId,
        medication_id: '00000000-0000-0000-0000-000000000000',
        medication_name: '__SENIOR_VOICE_CALL__',
        dosage: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        pill_image_url: null,
        voice_note_url: audioData,
        triggered_by_user_id: user.id,
        triggered_by_name: (seniorProfile && seniorProfile.display_name) || 'المسنّ'
      });
      if (!error) {
        try {
          await S.client.from('care_direct_messages').insert({
            senior_id: seniorId,
            sender_user_id: user.id,
            sender_name: (seniorProfile && seniorProfile.display_name) || 'المسنّ',
            sender_role: 'senior',
            channel: 'family',
            message_text: '🎙️ صوت برنين مباشر',
            audio_data: audioData
          });
        } catch (_) {}
      }
      btn.disabled = false;
      if (error) {
        btn.textContent = defTxt;
        return alert('⚠️ ' + error.message);
      }
      btn.textContent = isFr ? '✓ Sonnerie et vocal envoyés à la famille !' : '✓ تم إطلاق الرنين وإرسال صوتك للعائلة!';
      setTimeout(() => { btn.textContent = defTxt; }, 3000);
    });
  }
  if ($('srRefreshBtn')) {
    $('srRefreshBtn').addEventListener('click', async () => {
      const btn = $('srRefreshBtn');
      const isFr = S.getLang() === 'fr';
      btn.disabled = true;
      btn.textContent = isFr ? '⏳...' : '⏳ جاري التحيين...';
      try {
        await Promise.allSettled([
          ensureSenior(),
          loadLastCheckIn(),
          loadMeds(),
          loadAppts(),
          loadVisitBanner(),
          loadDirectMessages(),
          refreshUnreadBadge(),
          loadPendingLinks(), loadApprovedFamilyBadge(),
          typeof loadMedDelegation === 'function' ? loadMedDelegation() : Promise.resolve()
        ]);
        btn.textContent = isFr ? '✓ À jour' : '✓ تم التحيين';
      } catch (_) {
        btn.textContent = isFr ? '⚠️ Erreur' : '⚠️ خطأ';
      } finally {
        setTimeout(() => {
          btn.disabled = false;
          btn.textContent = isFr ? '🔄 Actualiser' : '🔄 تحيين';
        }, 1500);
      }
    });
  }
  $('langBtn').addEventListener('click', () => { S.setLang(S.getLang() === 'fr' ? 'ar' : 'fr'); applyTexts(); syncPillPhotoToggleUI();
    syncMedAutoModeUI(); renderSeniorHeader(); renderMeds(); renderAppts(); });
  $('switchRoleBtn').addEventListener('click', () => { window.location.href = './index.html?choose=1'; });
  if ($('openEmCardBtn')) {
    $('openEmCardBtn').addEventListener('click', () => {
      const p = seniorProfile || {};
      const isFr = S.getLang() === 'fr';
      const body = $('emCardBody');
      body.replaceChildren();
      const rows = [
        [isFr ? '👤 Nom' : '👤 الاسم', p.display_name || '—'],
        [isFr ? '🩸 Groupe sanguin' : '🩸 فصيلة الدم', p.blood_type || '—'],
        [isFr ? '⚠️ Allergies' : '⚠️ الحساسية', p.allergies || (isFr ? 'Aucune signalée' : 'لا توجد مسجّلة')],
        [isFr ? '🩺 Maladies' : '🩺 الأمراض المزمنة', p.conditions || '—'],
        [isFr ? '💊 Traitements' : '💊 الأدوية الحالية', meds.length ? meds.map((m) => m.name + (m.dosage ? ' (' + m.dosage + ')' : '')).join(' • ') : (isFr ? 'Aucun enregistré' : 'لا توجد أدوية مسجّلة')],
        [isFr ? '📍 Adresse' : '📍 العنوان', p.home_address || '—']
      ];
      rows.forEach(([k, v]) => {
        const r = document.createElement('div');
        r.className = 'rounded-2xl border border-[#CFE3F5] bg-[#F2F8FF] px-3 py-2';
        const kl = document.createElement('span'); kl.className = 'text-xs font-black text-[#0A4D68]'; kl.textContent = k + ': ';
        const vl = document.createElement('span'); vl.className = 'text-sm font-black text-[#0B2538]'; vl.textContent = v;
        r.append(kl, vl);
        body.appendChild(r);
      });
      if (p.emergency_phone) {
        const ca = document.createElement('a');
        ca.href = S.safeTelHref ? S.safeTelHref(p.emergency_phone) : ('tel:' + p.emergency_phone);
        ca.className = 'tap-btn block w-full rounded-2xl bg-[#0A4D68] py-3 text-center text-sm font-black text-white';
        ca.textContent = (isFr ? '📞 Appeler proche: ' : '📞 اتصال طوارئ بالعائلة: ') + p.emergency_phone;
        body.appendChild(ca);
      }
      const tnRow = document.createElement('div');
      tnRow.className = 'grid grid-cols-2 gap-2 pt-1';
      const samu = document.createElement('a');
      samu.href = 'tel:190';
      samu.className = 'tap-btn rounded-2xl bg-rose-600 py-2.5 text-center text-xs font-black text-white';
      samu.textContent = isFr ? '🚑 SAMU 190' : '🚑 إسعاف SAMU 190';
      const pc = document.createElement('a');
      pc.href = 'tel:198';
      pc.className = 'tap-btn rounded-2xl bg-amber-600 py-2.5 text-center text-xs font-black text-white';
      pc.textContent = isFr ? '🚒 Prot. Civile 198' : '🚒 الحماية المدنية 198';
      tnRow.append(samu, pc);
      body.appendChild(tnRow);
      $('emCardModal').classList.remove('hidden');
    });
  }
  if ($('closeEmCardBtn')) $('closeEmCardBtn').addEventListener('click', () => $('emCardModal').classList.add('hidden'));

  $('signOutBtn').addEventListener('click', S.signOut);
  if ($('srGuideBtn')) $('srGuideBtn').addEventListener('click', () => S.showOnboardingModal && S.showOnboardingModal('senior', user && user.id, true));
  if ($('srFeedbackBtn')) $('srFeedbackBtn').addEventListener('click', () => S.openFeedbackModal(user, 'senior', (seniorProfile && seniorProfile.display_name) || 'المسنّ'));
  let delAccArmed = false, delAccTmr = null;
  $('deleteAccountBtn').addEventListener('click', async () => {
    const isFr = S.getLang() === 'fr';
    const btn = $('deleteAccountBtn');
    if (!delAccArmed) {
      delAccArmed = true;
      btn.className = 'tap-btn w-full rounded-2xl bg-rose-600 px-4 py-2.5 text-xs font-black text-white shadow';
      btn.textContent = isFr ? '⚠️ Appuyez encore pour confirmer la suppression' : '⚠️ اضغط مرة ثانية لتأكيد الحذف النهائي';
      delAccTmr = setTimeout(() => {
        delAccArmed = false;
        btn.className = 'tap-btn w-full rounded-2xl border border-rose-300 bg-white px-4 py-2.5 text-xs font-black text-rose-800';
        btn.textContent = isFr ? '🗑️ Supprimer mes données' : '🗑️ حذف بياناتي وحسابي نهائياً';
      }, 5000);
      return;
    }
    if (delAccTmr) clearTimeout(delAccTmr);
    btn.disabled = true;
    btn.textContent = isFr ? '⏳ Suppression...' : '⏳ جاري حذف كافة البيانات...';
    if (seniorId) {
      await Promise.allSettled([
        S.client.from('medication_logs').delete().eq('senior_id', seniorId),
        S.client.from('medical_appointments').delete().eq('senior_id', seniorId),
        S.client.from('care_direct_messages').delete().eq('senior_id', seniorId),
        S.client.from('alerts').delete().eq('senior_id', seniorId),
        S.client.from('safety_checkins').delete().eq('senior_id', seniorId),
        S.client.from('senior_care_links').delete().eq('senior_id', seniorId),
        S.client.from('nurse_visit_requests').delete().eq('senior_id', seniorId)
      ]);
      await Promise.allSettled([
        S.client.from('medications').delete().eq('senior_id', seniorId)
      ]);
      const delSp = await S.client.from('senior_profiles').delete().eq('id', seniorId);
      if (delSp && delSp.error) {
        await S.client.from('senior_profiles').update({
          display_name: '',
          senior_phone: null,
          emergency_phone: null,
          blood_type: null,
          allergies: null,
          conditions: null,
          home_address: null,
          home_lat: null,
          home_lng: null,
          avatar_url: null
        }).eq('id', seniorId);
      }
    }
    try { localStorage.clear(); } catch (_) {}
    S.signOut();
  });


  // Boot
  (async function init() {
    applyTexts();
    user = await S.requireAuth(['senior']);
    if (!user) return;
    if (S.showOnboardingModal) S.showOnboardingModal('senior', user.id);
    await ensureSenior();
    if (seniorId && seniorProfile && (!seniorProfile.home_lat || !seniorProfile.home_lng)) {
      let seededGps = false;
      try {
        const g = JSON.parse(localStorage.getItem('cg_v2_init_gps') || 'null');
        if (g && g.lat && g.lng) {
          seniorProfile.home_lat = Number(g.lat);
          seniorProfile.home_lng = Number(g.lng);
          await S.client.from('senior_profiles').update({ home_lat: seniorProfile.home_lat, home_lng: seniorProfile.home_lng }).eq('id', seniorId);
          seededGps = true;
        }
      } catch (_) {}
      if (!seededGps && navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(async (pos) => {
          seniorProfile.home_lat = pos.coords.latitude;
          seniorProfile.home_lng = pos.coords.longitude;
          try { localStorage.setItem('cg_v2_init_gps', JSON.stringify({ lat: pos.coords.latitude, lng: pos.coords.longitude, at: Date.now() })); } catch (_) {}
          await S.client.from('senior_profiles').update({ home_lat: pos.coords.latitude, home_lng: pos.coords.longitude }).eq('id', seniorId);
        }, () => { openProfileModal(); }, { enableHighAccuracy: true, timeout: 10000 });
      }
    }
    await Promise.all([loadMeds(), loadAppts(), loadPendingLinks(), loadMedDelegation(), loadVisitBanner(), refreshUnreadBadge()]);
    const handleBatterySample = async (pctRaw, isChg) => {
      const pct = Math.max(0, Math.min(100, Math.round(Number(pctRaw))));
      if (!Number.isFinite(pct)) return;
      $('heroBatPill').textContent = `${isChg ? '⚡' : '🔋'} ${pct}%`;
      if ($('heroBatBar')) $('heroBatBar').style.width = `${Math.max(5, Math.min(100, pct))}%`;
      $('heroBatPill').className = (pct <= 20 && !isChg)
        ? 'rounded-full bg-rose-100 border border-rose-300 px-2.5 py-0.5 text-[11px] font-black text-rose-800 animate-pulse'
        : 'rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-black text-[#0A4D68]';
      if (!seniorId) return;

      const dsKey = 'cg_v2_ds_at_' + seniorId;
      const lastDs = Number(localStorage.getItem(dsKey) || 0);
      const stKey = 'cg_v2_lowbat_state_' + seniorId;
      let prevState = 'none';
      try { prevState = localStorage.getItem(stKey) || 'none'; } catch (_) {}

      const needLow20 = !isChg && pct <= 20 && prevState === 'none';
      const needLow10 = !isChg && pct <= 10 && prevState !== '10';

      if (Date.now() - lastDs > 30 * 60000 || needLow20 || needLow10) {
        try { localStorage.setItem(dsKey, String(Date.now())); } catch (_) {}
        try { Promise.resolve(S.client.from('device_status').insert({ senior_id: seniorId, battery_percent: pct, is_charging: isChg })).catch(() => {}); } catch (_) {}
      }

      if (isChg || pct >= 25) {
        if (prevState !== 'none') {
          try { localStorage.setItem(stKey, 'none'); } catch (_) {}
        }
        return;
      }

      if (needLow10 || needLow20) {
        const nextState = pct <= 10 ? '10' : '20';
        try { localStorage.setItem(stKey, nextState); } catch (_) {}
        const batMsg = S.getLang() === 'fr'
          ? `🔋 Batterie faible (${pct}%) pour ${(seniorProfile && seniorProfile.display_name) || 'Senior'} — pensez à charger le téléphone`
          : `🔋 بطارية هاتف ${(seniorProfile && seniorProfile.display_name) || 'المسنّ'} منخفضة (${pct}%) — يرجى شحن الهاتف`;
        try {
          Promise.resolve(S.client.from('alerts').insert({
            senior_id: seniorId,
            alert_type: 'low_battery',
            severity: pct <= 10 ? 'critical' : 'warning',
            status: 'open',
            message: batMsg
          })).catch(() => {});
        } catch (_) {}
        S.speakText(S.getLang() === 'fr'
          ? 'Attention, la batterie est faible et a besoin d\'être chargée.'
          : 'تَنْبِيهٌ: البَطَّارِيَّةُ مُنْخَفِضَةٌ وَتَحْتَاجُ إِلَى الشَّحْنِ الآنَ.');
        const Cap = window.Capacitor;
        const LN = Cap && Cap.isNativePlatform && Cap.isNativePlatform() && Cap.Plugins && Cap.Plugins.LocalNotifications;
        if (LN) {
          try {
            LN.schedule({
              notifications: [{
                id: 2888,
                title: S.getLang() === 'fr' ? `🔋 Batterie faible (${pct}%)` : `🔋 البطارية منخفضة (${pct}%)`,
                body: S.getLang() === 'fr' ? 'Pensez à brancher le chargeur.' : 'يُفضّل وضع الهاتف في الشاحن الآن.',
                schedule: { at: new Date(Date.now() + 1000) }
              }]
            }).catch(() => {});
          } catch (_) {}
        }
      }
    };

    const pollNativeBatteryOnce = async () => {
      try {
        const Cap = window.Capacitor;
        const NA = Cap && Cap.isNativePlatform && Cap.isNativePlatform() && Cap.Plugins && Cap.Plugins.SoinsDarAlarm;
        if (NA && typeof NA.getBatteryInfo === 'function') {
          const info = await NA.getBatteryInfo();
          if (info && typeof info.level === 'number' && info.level >= 0) {
            await handleBatterySample(info.level, !!info.charging);
          }
        }
      } catch (_) {}
    };

    pollNativeBatteryOnce();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') pollNativeBatteryOnce();
    });

    if ('getBattery' in navigator) {
      navigator.getBattery().then((b) => {
        const sync = () => handleBatterySample(b.level * 100, !!b.charging);
        sync();
        b.addEventListener('levelchange', sync);
        b.addEventListener('chargingchange', sync);
      }).catch(() => {});
    }
    checkWaterReminder();
    checkHomeSafeZone();
    checkNightlyDailyReport();
    const seenRemoteRingIds = new Set();
    try {
      const savedRings = JSON.parse(localStorage.getItem('cg_v2_seen_rings') || '[]');
      if (Array.isArray(savedRings)) savedRings.slice(-30).forEach((id) => seenRemoteRingIds.add(id));
    } catch (_) {}

    async function handleRemoteRingRow(row) {
      if (!row || !row.id || (seniorId && row.senior_id !== seniorId)) return;
      if (row.medication_name === '__SENIOR_VOICE_CALL__' || (user && row.triggered_by_user_id === user.id)) return;
      if (seenRemoteRingIds.has(row.id)) return;
      seenRemoteRingIds.add(row.id);
      try { localStorage.setItem('cg_v2_seen_rings', JSON.stringify(Array.from(seenRemoteRingIds).slice(-30))); } catch (_) {}
      if (await isPhoneInCall()) return;
      const foundMed = meds.find((x) => x.id === row.medication_id);
      const localMed = {
        ...(foundMed || {}),
        id: row.medication_id,
        name: row.medication_name || (foundMed && foundMed.name) || '',
        dosage: row.dosage || (foundMed && foundMed.dosage) || '',
        pill_image_url: row.pill_image_url || (foundMed && foundMed.pill_image_url) || '',
        _forceShowPhoto: !!(row.pill_image_url || (foundMed && foundMed.pill_image_url)),
        voice_note_url: row.voice_note_url || (foundMed && foundMed.voice_note_url) || ''
      };
      if (foundMed) {
        if (row.pill_image_url) foundMed.pill_image_url = row.pill_image_url;
        if (row.voice_note_url) foundMed.voice_note_url = row.voice_note_url;
      }
      const isVoiceCall = row.medication_name === '__VOICE_CALL__';
      silenceAllOtherAlertsForVoiceCall();
      isMedDuePreview = isVoiceCall;
      activeDueIds = isVoiceCall ? [] : (row.medication_id ? [row.medication_id] : []);
      const dispName = isVoiceCall
        ? ((S.getLang() === 'fr' ? 'De : ' : 'من: ') + (row.triggered_by_name || (S.getLang() === 'fr' ? 'Famille' : 'العائلة')))
        : (row.medication_name || localMed.name || 'الدواء');
      const tmTxt = isVoiceCall
        ? (row.dosage || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))
        : ((row.dosage || '') + (row.triggered_by_name ? (' • 📞 ' + row.triggered_by_name) : ''));
      showMedDueModalVisuals([localMed], dispName, tmTxt, isVoiceCall);
      S.playStrongRingtone();
      playMedVoiceOrTts([localMed], (isVoiceCall || localMed.voice_note_url) ? '' : (S.getLang() === 'fr' ? `Il est temps de prendre votre médicament : ${localMed.name}` : `حَانَ وَقْتُ الدَّوَاءِ: ${localMed.name}`));
    }

    async function checkRemoteMedRings() {
      if (!seniorId) return;
      try {
        const sinceIso = new Date(Date.now() - 10 * 60 * 1000).toISOString();
        const { data } = await S.client.from('med_remote_rings')
          .select('*')
          .eq('senior_id', seniorId)
          .neq('medication_name', '__SENIOR_VOICE_CALL__')
          .gte('created_at', sinceIso)
          .order('created_at', { ascending: false })
          .limit(3);
        if (data && data[0]) await handleRemoteRingRow(data[0]);
      } catch (_) {}
    }
    setInterval(() => { checkDueMeds(); checkDueAppts(); checkWaterReminder(); }, 15000);
    setInterval(() => { checkRemoteMedRings(); }, 7000);
    setInterval(() => { checkHomeSafeZone(); checkNightlyDailyReport(); }, 120000);
    checkRemoteMedRings();
    let rtCh = null;
    function connectRt() {
      if (rtCh || document.hidden) return;
      rtCh = S.client.channel('cg-v2-senior-' + user.id)
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'nurse_visit_requests', filter: 'requester_user_id=eq.' + user.id }, () => { if (Date.now() >= voiceCallSilenceUntil) S.playStrongRingtone(); loadVisitBanner(); })
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'care_direct_messages' }, (p) => { if (p.new && p.new.sender_user_id !== user.id && p.new.message_text !== '🎙️ صوت برنين مباشر' && Date.now() >= voiceCallSilenceUntil) S.playStrongRingtone(); if (!p.new || p.new.channel === dmChannel) loadDirectMessages(); refreshUnreadBadge(); })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'medications' }, () => { loadMeds(); })
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'med_remote_rings' }, async (p) => {
          await handleRemoteRingRow(p && p.new);
        })
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'senior_profiles' }, (p) => {
          if (!p || !p.new || (seniorId && p.new.id !== seniorId)) return;
          const oldAuto = isAutoMedRemindersEnabled();
          if (seniorProfile) Object.assign(seniorProfile, p.new);
          if (typeof p.new.auto_med_reminders === 'boolean') {
            localStorage.setItem('cg_v2_auto_med_reminders', p.new.auto_med_reminders ? '1' : '0');
            syncMedAutoModeUI();
            if (oldAuto !== p.new.auto_med_reminders) syncNativeMedAlarms();
          }
          if (typeof p.new.show_pill_photos === 'boolean') {
            localStorage.setItem('cg_v2_show_pill_photos', p.new.show_pill_photos ? '1' : '0');
            syncPillPhotoToggleUI();
            renderMeds();
          }
        })
        .subscribe();
    }
    window.CG_ON_FCM_PUSH = () => { checkRemoteMedRings(); };
    window.CG_ON_FCM_OPEN = () => { checkRemoteMedRings(); };
    S.initNativeFcm(user.id, 'senior');
    S.showActiveAnnouncement('senior', user.id);
    connectRt();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && rtCh) { S.client.removeChannel(rtCh); rtCh = null; }
      else if (!document.hidden) { connectRt(); loadMeds(); checkRemoteMedRings(); loadVisitBanner(); refreshUnreadBadge(); }
    });
  })();