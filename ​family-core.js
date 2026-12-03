'use strict';
  const S = window.CG_SHARED;
  const $ = S.$;
  let user = null;
  let linkedCards = [];
  let chatSeniorId = null;

  function switchTab(tab) {
    $('secHome').classList.toggle('hidden', tab !== 'home');
    $('secAlerts').classList.toggle('hidden', tab !== 'alerts');
    $('secNurse').classList.toggle('hidden', tab !== 'nurse');
    if ($('secSet')) $('secSet').classList.toggle('hidden', tab !== 'settings');
    $('navHome').className = 'flex flex-col items-center gap-0.5 ' + (tab === 'home' ? 'text-[#0A4D68]' : 'text-[#4A657A]');
    $('navAlerts').className = 'flex flex-col items-center gap-0.5 ' + (tab === 'alerts' ? 'text-[#0A4D68]' : 'text-[#4A657A]');
    $('navNurse').className = 'flex flex-col items-center gap-0.5 ' + (tab === 'nurse' ? 'text-[#0A4D68]' : 'text-[#4A657A]');
    if ($('navSet')) $('navSet').className = 'flex flex-col items-center gap-0.5 ' + (tab === 'settings' ? 'text-[#0A4D68]' : 'text-[#4A657A]');
  }

  function applyTexts() {
    const isFr = S.getLang() === 'fr';
    $('langBtn').textContent = isFr ? 'عربي' : 'FR';
    $('hdrTitle').textContent = isFr ? 'Espace Famille' : 'فضاء العائلة';
    $('hdrSub').textContent = isFr ? 'SOINSDAR • La maison du bien-être (v296)' : 'SOINSDAR • رعايتهم تجمعنا (v296)';
    $('navHomeLbl').textContent = isFr ? 'Suivi' : 'المتابعة';
    $('navAlertsLbl').textContent = isFr ? 'Alertes' : 'التنبيهات';
    $('navNurseLbl').textContent = isFr ? 'Infirmier' : 'طلب ممرض';
    if ($('navSetLbl')) $('navSetLbl').textContent = isFr ? 'Paramètres' : 'الإعدادات';
    if ($('famSetHeading')) $('famSetHeading').textContent = isFr ? '⚙️ Paramètres & Alertes' : '⚙️ الإعدادات والتنبيهات';
    if ($('famSetRingBtn')) $('famSetRingBtn').textContent = isFr ? '🔔 Sonnerie d\'alerte' : '🔔 نغمة التنبيه';
    if ($('famSetTestRingBtn')) $('famSetTestRingBtn').textContent = isFr ? '🔊 Tester la sonnerie forte' : '🔊 تجربة الرنين القوي';
    if ($('famProfHeading')) $('famProfHeading').textContent = isFr ? '👤 Mes informations personnelles' : '👤 بياناتي الشخصية (العائلة)';
    if ($('famProfSaveBtn')) $('famProfSaveBtn').textContent = isFr ? '✓ Enregistrer mes informations' : '✓ حفظ بياناتي';
    if (typeof syncFamPushUI === 'function') syncFamPushUI(localStorage.getItem('cg_push_muted') !== '1' && localStorage.getItem('cg_v2_family_alerts_on') === '1');
    $('fnSub').textContent = isFr ? 'Demande envoyée au 1er infirmier vérifié à Gabès' : 'يرسل طلبك لأقرب ممرض موثق متاح في ولاية قابس';
    $('bcTitle').textContent = isFr ? '⚡ 1er infirmier disponible' : '⚡ طلب أقرب ممرض متاح الآن';
    $('bcSub').textContent = isFr ? 'Envoyé à tous — le 1er qui accepte vient' : 'يرسل الطلب للجميع — أول ممرض يقبل يحضر';
    $('switchRoleBtn').textContent = isFr ? '🔄 Changer de rôle' : '🔄 تغيير الدور';
    $('signOutBtn').textContent = isFr ? '🚪 Déconnexion' : '🚪 تسجيل الخروج';
    const opts = $('genderPrefSel').options;
    if (opts && opts.length >= 3) {
      opts[0].textContent = isFr ? '🤝 Peu importe (Homme ou Femme)' : '🤝 لا يهم (ممرض أو ممرضة)';
      opts[1].textContent = isFr ? '👩‍⚕️ Infirmière uniquement' : '👩‍⚕️ ممرضة فقط';
      opts[2].textContent = isFr ? '👨‍⚕️ Infirmier uniquement' : '👨‍⚕️ ممرض فقط';
    }
  }

  function normMedName(s) {
    return String(s || '')
      .replace(/\s*\(\d+\/\d+\)\s*$/, '')
      .replace(/[\u064B-\u065F\u0670]/g, '')
      .replace(/[أإآ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }
  function normMedTime(t) {
    const m = String(t || '').match(/(\d{1,2}):(\d{2})/);
    if (!m) return String(t || '').trim().toLowerCase();
    return m[1].padStart(2, '0') + ':' + m[2];
  }
  function filterDuplicateMedRows(rows, existingList, isFr) {
    const existing = Array.isArray(existingList) ? existingList : [];
    const seenBatch = new Set();
    const kept = [];
    const exactDupes = [];
    const sameNameDiffTime = [];
    for (const r of rows) {
      const nKey = normMedName(r.name);
      const tKey = normMedTime(r.dosage);
      if (!nKey) continue;
      const batchKey = nKey + '|' + tKey;
      if (seenBatch.has(batchKey)) {
        exactDupes.push({ name: r.name, time: tKey });
        continue;
      }
      const sameNameMatches = existing.filter((m) => normMedName(m.name) === nKey);
      const exactMatch = sameNameMatches.find((m) => normMedTime(m.dosage) === tKey);
      if (exactMatch) {
        exactDupes.push({ name: r.name, time: tKey });
        continue;
      }
      seenBatch.add(batchKey);
      if (sameNameMatches.length) {
        sameNameDiffTime.push({
          name: r.name.replace(/\s*\(\d+\/\d+\)\s*$/, ''),
          newTime: tKey,
          existingTimes: [...new Set(sameNameMatches.map((m) => normMedTime(m.dosage)).filter(Boolean))]
        });
      }
      kept.push(r);
    }
    if (exactDupes.length && !kept.length) {
      const ex = exactDupes[0];
      alert(isFr
        ? `⚠️ «${ex.name}» est déjà enregistré à ${ex.time}. Ajout annulé pour éviter le doublon.`
        : `⚠️ الدواء «${ex.name}» مسجّل بالفعل في التوقيت ${ex.time}، تم منع التكرار.`);
      return null;
    }
    if (exactDupes.length && kept.length) {
      const skippedNames = exactDupes.map((d) => `${d.name} (${d.time})`).join('، ');
      alert(isFr
        ? `ℹ️ Doublons ignorés automatiquement : ${skippedNames}`
        : `ℹ️ تم استبعاد المكرر تلقائياً (مسجّل مسبقاً في نفس التوقيت): ${skippedNames}`);
    }
    if (sameNameDiffTime.length) {
      const first = sameNameDiffTime[0];
      const ok = confirm(isFr
        ? `⚠️ «${first.name}» existe déjà à (${first.existingTimes.join(', ')}).\nVoulez-vous l'ajouter aussi à (${sameNameDiffTime.map((x) => x.newTime).join(', ')}) ?`
        : `⚠️ الدواء «${first.name}» مسجّل مسبقاً في التوقيت (${first.existingTimes.join('، ')}).\nهل تريد إضافته في التوقيت الجديد (${sameNameDiffTime.map((x) => x.newTime).join('، ')}) أيضاً؟`);
      if (!ok) return null;
    }
    return kept;
  }
  async function loadFamilyData() {
    if (!S.client || !user) return;
    const isFr = S.getLang() === 'fr';
    let { data: links, error: lErr } = await S.client
      .from('senior_care_links')
      .select('id, senior_id, status, can_edit_meds, med_delegated_at, senior_profiles(id, display_name, senior_phone, blood_type, allergies, conditions, home_address, home_lat, home_lng, avatar_url, water_count, water_date, show_pill_photos, auto_med_reminders)')
      .eq('requester_user_id', user.id);
    if (lErr) {
      ({ data: links } = await S.client
        .from('senior_care_links')
        .select('id, senior_id, status, senior_profiles(id, display_name, senior_phone, blood_type, allergies, conditions, home_address, home_lat, home_lng, avatar_url, water_count, water_date, show_pill_photos)')
        .eq('requester_user_id', user.id));
    }

    const todayStr = S.getLocalDateStr();
    const todayStart = S.getLocalDayStartIso();
    linkedCards = await Promise.all((links || []).map(async (lk) => {
      if (lk.status !== 'approved') return { kind: 'pending', lk };
      const sp = lk.senior_profiles || { id: lk.senior_id, display_name: 'المسنّ' };
      const [{ data: chk }, { data: bat }, { data: meds }, { data: logs }, { data: alerts }, { data: resolvedAlerts }, { data: dms }, { data: appts }, { data: medAudit }] = await Promise.all([
        S.client.from('safety_checkins').select('checked_in_at').eq('senior_id', sp.id).order('checked_in_at', { ascending: false }).limit(1),
        (async () => { let r = await S.client.from('device_status').select('battery_percent').eq('senior_id', sp.id).order('created_at', { ascending: false }).limit(1); if (r.error || !r.data || !r.data.length) r = await S.client.from('device_status').select('battery_percent').eq('senior_id', sp.id).order('recorded_at', { ascending: false }).limit(1); if (r.error) r = await S.client.from('device_status').select('battery_percent').eq('senior_id', sp.id).limit(200); return r; })(),
        (async () => { let r = await S.client.from('medications').select('id, name, dosage, pill_image_url, voice_note_url, stock_count, added_by_name, added_by_role, updated_by_name, updated_by_role, updated_at').eq('senior_id', sp.id); if (r.error) r = await S.client.from('medications').select('id, name, dosage, pill_image_url, stock_count').eq('senior_id', sp.id); if (r.error) r = await S.client.from('medications').select('id, name, dosage, pill_image_url').eq('senior_id', sp.id); if (r.error) r = await S.client.from('medications').select('id, name, dosage').eq('senior_id', sp.id); return r; })(),
        S.client.from('medication_logs').select('medication_id, status, logged_at').eq('senior_id', sp.id).gte('logged_at', todayStart),
        S.client.from('alerts').select('id, message, alert_type, created_at').eq('senior_id', sp.id).eq('status', 'open').order('created_at', { ascending: false }).limit(15),
        S.client.from('alerts').select('id, message, alert_type, created_at').eq('senior_id', sp.id).eq('status', 'resolved').order('created_at', { ascending: false }).limit(15),
        S.client.from('care_direct_messages').select('id, sender_user_id, sender_name, message_text, created_at, read_at').eq('senior_id', sp.id).eq('channel', 'family').gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()).order('created_at', { ascending: false }).limit(1),
        S.client.from('medical_appointments').select('id, appt_type, title, location, appt_at, fasting_required').eq('senior_id', sp.id).eq('status', 'upcoming').gte('appt_at', new Date(Date.now() - 2 * 3600000).toISOString()).order('appt_at', { ascending: true }).limit(10),
        (async () => { try { return await S.client.from('med_change_logs').select('medication_name, action, actor_name, actor_role, details, created_at').eq('senior_id', sp.id).order('created_at', { ascending: false }).limit(20); } catch (_) { return { data: [] }; } })()
      ]);
      (meds || []).forEach((m) => { if (m && !m.pill_image_url) { const loc = getFamLocalPillImg(m.id); if (loc) m.pill_image_url = loc; } });
      const takenSet = new Set((logs || []).filter((l) => l.status === 'taken').map((l) => l.medication_id));
      const takenTimeMap = new Map();
      (logs || []).forEach((l) => {
        if (l.status === 'taken' && l.logged_at) {
          takenTimeMap.set(l.medication_id, new Date(l.logged_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        }
      });
      const nowD = new Date();
      const hasDailyToday = [...(alerts || []), ...(resolvedAlerts || [])].some((a) => a.alert_type === 'daily_report' && a.created_at && a.created_at >= todayStart);
      if ((nowD.getHours() * 60 + nowD.getMinutes()) >= 21 * 60 && !hasDailyToday) {
        try {
          const takenCntD = (meds || []).filter((m) => takenSet.has(m.id)).length;
          const missedD = (meds || []).filter((m) => !takenSet.has(m.id)).map((m) => `${m.name} (${m.dosage || '-'})`);
          const leftHitD = [...(alerts || []), ...(resolvedAlerts || [])].some((a) => a.alert_type === 'left_home' && a.created_at && a.created_at >= todayStart);
          const sosHitD = [...(alerts || []), ...(resolvedAlerts || [])].some((a) => a.alert_type === 'sos' && a.created_at && a.created_at >= todayStart);
          const chkTxtD = chk && chk[0] ? new Date(chk[0].checked_in_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'لا يوجد';
          const repMsg = [
            `التقرير اليومي (${todayStr}) — ${sp.display_name || 'المسنّ'}:`,
            `• الأدوية: ${takenCntD} / ${(meds || []).length}`,
            `• أدوية لم تُؤخذ: ${missedD.length ? missedD.join('، ') : 'لا يوجد ✓'}`,
            `• شرب الماء: ${sp.water_date === todayStr ? (sp.water_count || 0) : 0} / 8 أكواب`,
            `• آخر طمأنة «أنا بخير»: ${chkTxtD}`,
            `• الاتصال بالطوارئ (SOS): ${sosHitD ? 'نعم ⚠️' : 'لا'}`,
            `• الخروج من المنزل المسجّل: ${leftHitD ? 'نعم 📍⚠️' : 'لا (داخل المنزل)'}`
          ].join('\n');
          const { data: insRep } = await S.client.from('alerts').insert({
            senior_id: sp.id, alert_type: 'daily_report', severity: 'info', status: 'open', message: repMsg
          }).select('id, message, alert_type, created_at').single();
          if (insRep && alerts) alerts.unshift(insRep);
        } catch (_) {}
      }
      return {
        kind: 'approved',
        sp,
        canEditMeds: !!lk.can_edit_meds,
        medDelegatedAt: lk.med_delegated_at || null,
        lastChk: chk && chk[0] ? new Date(chk[0].checked_in_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : (isFr ? 'Aucun' : 'لا يوجد'),
        batPct: bat && bat.length ? bat[bat.length === 1 ? 0 : bat.length - 1].battery_percent + '%' : '--%',
        meds: meds || [],
        takenSet,
        takenTimeMap,
        water: sp.water_date === todayStr ? (sp.water_count || 0) : 0,
        alerts: alerts || [],
        resolvedAlerts: resolvedAlerts || [],
        appts: appts || [],
        lastDm: dms && dms[0] ? dms[0] : null
      };
    }));
    renderFamilyCards();
  }

  function formatAlertDisplay(al, seniorName, isFr) {
    const raw = String((al && al.message) || (al && al.alert_type) || '');
    const mapMatch = raw.match(/https?:\/\/maps\.google\.com\/\?q=[^\s]+/);
    const mapUrl = mapMatch ? mapMatch[0] : '';
    const clean = raw.replace(/https?:\/\/maps\.google\.com\/\?q=[^\s]+/g, '').replace(/[—\-\s]+$/, '').trim();
    const nm = seniorName || (isFr ? 'Le senior' : 'المسنّ');
    let text = clean;

    if (/left home zone/i.test(clean) || (al && al.alert_type === 'left_home')) {
      const dm = clean.match(/\(([^)]+)\s*away\)/i);
      const dist = dm ? dm[1].replace(/m$/i, isFr ? ' m' : ' م').replace(/km$/i, isFr ? ' km' : ' كم') : '';
      if (/left home zone/i.test(clean) || /away/i.test(clean)) {
        text = isFr
          ? `📍 ${nm} a quitté le domicile${dist ? ' (' + dist + ')' : ''}`
          : `📍 ابتعد ${nm} عن مكان الإقامة المسجّل${dist ? ' (' + dist + ')' : ''}`;
      } else {
        text = clean.includes(nm) ? clean : `${nm} — ${clean}`;
      }
    } else if (/has not checked in for\s*(\d+h)/i.test(clean)) {
      const h = clean.match(/(\d+h)/i)[1];
      const hrs = h.replace('h', '');
      text = isFr
        ? `🟠 Alerte (${h}) : ${nm} n'a pas confirmé sa sécurité depuis ${h}`
        : `🟠 تنبيه (${hrs} ساعات): ${nm} لم يؤكد سلامته منذ ${hrs} ساعات`;
    } else if (/has not confirmed safety for\s*10\+\s*hours/i.test(clean) || /URGENT\s*\(10h\+\)/i.test(clean)) {
      text = isFr
        ? `🚨 URGENT (10h+) : ${nm} n'a pas confirmé sa sécurité depuis plus de 10 heures !`
        : `🚨 عاجل (+10 ساعات): ${nm} لم يؤكد سلامته منذ أكثر من 10 ساعات!`;
    } else if (/battery/i.test(clean) && !/[\u0600-\u06FF]/.test(clean) && !isFr) {
      const pct = (clean.match(/(\d+%)/) || [])[1] || '';
      text = `🔋 بطارية هاتف ${nm} منخفضة${pct ? ' (' + pct + ')' : ''} — يرجى شحن الهاتف`;
    } else if (/missed/i.test(clean) && !/[\u0600-\u06FF]/.test(clean) && !isFr) {
      text = `💊 تنبيه دواء فائت: لم يتم تأكيد تناول الدواء في موعده (${nm})`;
    } else if (/Stock faible|قارب دواء/i.test(clean)) {
      text = clean.includes(nm) ? clean : `${nm} — ${clean}`;
    }
    return { text: text || (isFr ? 'Alerte active' : 'تنبيه نشط'), mapUrl };
  }

  function getFamActorName() {
    return (user && user.user_metadata && user.user_metadata.full_name) || (user && user.email ? user.email.split('@')[0] : '') || 'العائلة';
  }
  async function logFamMedChange(sId, medId, medName, action, details) {
    if (!sId || !medName) return;
    try {
      await S.client.from('med_change_logs').insert({
        senior_id: sId,
        medication_id: medId || null,
        medication_name: medName,
        action,
        actor_user_id: user && user.id ? user.id : null,
        actor_name: getFamActorName(),
        actor_role: 'family',
        details: details || null
      });
    } catch (_) {}
  }
  let activeFamSeniorId = null;
  function openFamSeniorModal(sp, batPct, takenCnt, totalMeds, water, cardContent) {
    activeFamSeniorId = sp.id;
    const isFr = S.getLang() === 'fr';
    const av = $('famSenModAv');
    if (av) {
      av.replaceChildren();
      if (sp.avatar_url) {
        const img = document.createElement('img');
        img.src = sp.avatar_url; img.className = 'h-full w-full object-cover';
        av.appendChild(img);
      } else {
        av.textContent = (sp.display_name || 'S').charAt(0).toUpperCase();
      }
    }
    if ($('famSenModName')) $('famSenModName').textContent = sp.display_name || (isFr ? 'Senior' : 'المسنّ');
    if ($('famSenModSub')) $('famSenModSub').textContent = `🔋 ${batPct} • 💊 ${takenCnt}/${totalMeds} • 💧 ${water}/8`;
    if ($('famSenModCloseBtn')) $('famSenModCloseBtn').textContent = isFr ? '✕ Fermer' : '✕ إغلاق';
    const body = $('famSenModBody');
    if (body) {
      body.replaceChildren();
      body.appendChild(cardContent);
    }
    if ($('famSeniorModal')) $('famSeniorModal').classList.remove('hidden');
  }
  if ($('famSenModCloseBtn')) {
    $('famSenModCloseBtn').addEventListener('click', () => {
      activeFamSeniorId = null;
      if ($('famSeniorModal')) $('famSeniorModal').classList.add('hidden');
    });
  }
  if ($('famSeniorModal')) {
    $('famSeniorModal').addEventListener('click', (e) => {
      if (e.target === $('famSeniorModal')) {
        activeFamSeniorId = null;
        $('famSeniorModal').classList.add('hidden');
      }
    });
  }
  let famEditingPillMedId = null;
  let famPendingNewPillUrl = '';
  function saveFamLocalPillImg(medId, dataUrl) {
    if (!medId || !dataUrl) return;
    try { localStorage.setItem('cg_v2_pill_img_' + medId, dataUrl); } catch (_) {}
  }
  function getFamLocalPillImg(medId) {
    if (!medId) return '';
    try { return localStorage.getItem('cg_v2_pill_img_' + medId) || ''; } catch (_) { return ''; }
  }
  let famPendingNewPillBtn = null;

  function compressFamPillImg(file) {
    return new Promise((resolve) => {
      if (!file) return resolve('');
      const drawImg = (src, revokeUrl) => {
        const im = new Image();
        im.onload = () => {
          try {
            const maxD = 360, sc = Math.min(1, maxD / Math.max(im.width || 1, im.height || 1));
            const cv = document.createElement('canvas');
            cv.width = Math.max(1, Math.round(im.width * sc));
            cv.height = Math.max(1, Math.round(im.height * sc));
            cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
            const out = cv.toDataURL('image/jpeg', 0.72);
            if (revokeUrl) try { URL.revokeObjectURL(revokeUrl); } catch (_) {}
            resolve(out);
          } catch (_) {
            if (revokeUrl) try { URL.revokeObjectURL(revokeUrl); } catch (__) {}
            resolve('');
          }
        };
        im.onerror = () => {
          if (revokeUrl) {
            try { URL.revokeObjectURL(revokeUrl); } catch (_) {}
            const rd = new FileReader();
            rd.onload = () => drawImg(String(rd.result || ''), null);
            rd.onerror = () => resolve('');
            rd.readAsDataURL(file);
          } else {
            resolve('');
          }
        };
        im.src = src;
      };
      try {
        const objUrl = URL.createObjectURL(file);
        drawImg(objUrl, objUrl);
      } catch (_) {
        const rd = new FileReader();
        rd.onload = () => drawImg(String(rd.result || ''), null);
        rd.onerror = () => resolve('');
        rd.readAsDataURL(file);
      }
    });
  }

  if ($('famEditPillPhotoInp')) {
    $('famEditPillPhotoInp').addEventListener('change', async (e) => {
      const isFr = S.getLang() === 'fr';
      try {
        const f = e.target.files && e.target.files[0];
        let medId = famEditingPillMedId;
        if (!medId) { try { medId = sessionStorage.getItem('cg_v2_fam_edit_pill_med_id'); } catch (_) {} }
        famEditingPillMedId = null;
        try { sessionStorage.removeItem('cg_v2_fam_edit_pill_med_id'); } catch (_) {}
        if (!f) return;
        if (!medId) return alert(isFr ? '⚠️ Médicament non identifié, réessayez.' : '⚠️ تعذر تحديد الدواء بعد التصوير، أعد المحاولة.');
        const url = await compressFamPillImg(f);
        try { e.target.value = ''; } catch (_) {}
        if (!url) return alert(isFr ? '⚠️ Impossible de lire cette image.' : '⚠️ تعذر قراءة هذه الصورة — جرب صورة أخرى.');
        const _fa = getFamActorName();
        let { data: upData, error } = await S.client.from('medications').update({ pill_image_url: url, updated_by_name: _fa, updated_by_role: 'family', updated_at: new Date().toISOString() }).eq('id', medId).select('id, pill_image_url');
        if (error && /updated_by_|updated_at|schema cache/i.test(error.message || '')) { ({ data: upData, error } = await S.client.from('medications').update({ pill_image_url: url }).eq('id', medId).select('id, pill_image_url')); }
        if (error) return alert('⚠️ ' + error.message);
        if (!upData || !upData.length || !upData[0].pill_image_url) {
          return alert(isFr ? '⚠️ Photo non enregistrée (vérifiez vos droits ou careguard_pill_photos.sql).' : '⚠️ لم تُحفظ الصورة في قاعدة البيانات — تأكد من صلاحية التعديل.');
        }
        saveFamLocalPillImg(medId, url);
        alert(isFr ? '✓ Photo enregistrée !' : '✓ تم حفظ صورة الحبة بنجاح!');
        await loadFamilyData();
      } catch (err) {
        alert('⚠️ ' + (err && err.message ? err.message : String(err)));
      }
    });
  }
  if ($('famNewPillPhotoInp')) {
    $('famNewPillPhotoInp').addEventListener('change', async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      if (famPendingNewPillBtn) famPendingNewPillBtn.textContent = '⏳...';
      const url = await compressFamPillImg(f);
      try { e.target.value = ''; } catch (_) {}
      famPendingNewPillUrl = url;
      if (famPendingNewPillBtn) famPendingNewPillBtn.textContent = url ? '📷 ✓' : '📷 حبة';
      if (!url) alert(S.getLang() === 'fr' ? '⚠️ Impossible de lire cette image.' : '⚠️ تعذر قراءة هذه الصورة — جرب صورة أخرى.');
    });
  }
  let activeFamPrevAudio = null;
  let activeFamPrevTimer = null;
  let famVoiceCallSilenceUntil = 0;
  function stopFamPrevAudio() {
    if (activeFamPrevTimer) { clearTimeout(activeFamPrevTimer); activeFamPrevTimer = null; }
    if (activeFamPrevAudio) {
      try { activeFamPrevAudio.pause(); activeFamPrevAudio.currentTime = 0; } catch (_) {}
      activeFamPrevAudio = null;
    }
    try { S.stopRingtone(); } catch (_) {}
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (_) {}
  }
  if ($('famPrevCloseBtn')) {
    $('famPrevCloseBtn').addEventListener('click', () => {
      famVoiceCallSilenceUntil = 0;
      stopFamPrevAudio();
      $('famMedPreviewModal').classList.add('hidden');
    });
  }
  function openFamMedPreview(m, showPhotos, isSeniorVoice) {
    stopFamPrevAudio();
    const _isFr = S.getLang() === 'fr';
    if ($('famPrevTag')) $('famPrevTag').textContent = isSeniorVoice
      ? (_isFr ? '🎙️ Appel vocal direct du proche • SoinsDar' : '🎙️ صوت مباشر من قريبك • SoinsDar')
      : (_isFr ? '👁️ Aperçu du rappel chez le senior • SoinsDar' : '👁️ معاينة شاشة التنبيه لدى المسنّ • SoinsDar');
    if ($('famPrevHeading')) $('famPrevHeading').textContent = isSeniorVoice
      ? (_isFr ? 'Message vocal du proche' : 'رسالة صوتية مباشرة من المسنّ')
      : (_isFr ? 'Il est temps de prendre le médicament !' : 'حان وقت الدواء!');
    if ($('famPrevCloseBtn')) $('famPrevCloseBtn').textContent = isSeniorVoice
      ? (_isFr ? '✓ Écouté — Fermer' : '✓ سمعت الصوت — إغلاق')
      : (_isFr ? '✓ Fermer l\'aperçu' : '✓ إغلاق المعاينة');
    $('famPrevName').textContent = m.name || '';
    $('famPrevTime').textContent = m.dosage || '';
    const imgEl = $('famPrevImg'), icEl = $('famPrevIcon');
    if (showPhotos && m.pill_image_url) {
      imgEl.onerror = () => { imgEl.style.display = 'none'; icEl.style.display = 'flex'; };
      imgEl.src = m.pill_image_url;
      imgEl.style.display = 'block';
      imgEl.style.maxHeight = '192px';
      imgEl.style.maxWidth = '85vw';
      imgEl.style.objectFit = 'contain';
      imgEl.classList.remove('hidden');
      icEl.style.display = 'none';
      icEl.classList.add('hidden');
    } else {
      imgEl.src = '';
      imgEl.style.display = 'none';
      imgEl.classList.add('hidden');
      icEl.style.display = 'flex';
      icEl.classList.remove('hidden');
    }
    $('famMedPreviewModal').classList.remove('hidden');
    try { S.playStrongRingtone(); } catch (_) {}
    const isFr = S.getLang() === 'fr';
    const fallbackTxt = isSeniorVoice ? '' : (isFr ? `Il est temps de prendre votre médicament : ${m.name || ''}` : `حَانَ وَقْتُ الدَّوَاءِ: ${m.name || ''}`);
    activeFamPrevTimer = setTimeout(() => {
      activeFamPrevTimer = null;
      if ($('famMedPreviewModal').classList.contains('hidden')) return;
      try { S.stopRingtone(); } catch (_) {}
      setTimeout(() => {
        if ($('famMedPreviewModal').classList.contains('hidden')) return;
        if (S.isRingtonePlaying && S.isRingtonePlaying()) { try { S.stopRingtone(); } catch (_) {} }
        if (m && m.voice_note_url) {
          try {
            const au = new Audio(m.voice_note_url);
            activeFamPrevAudio = au;
            window.__cgActiveVoiceAudio = au;
            au.onended = () => { if (activeFamPrevAudio === au) activeFamPrevAudio = null; };
            au.onerror = () => { if (activeFamPrevAudio === au) activeFamPrevAudio = null; };
            const pr = au.play();
            if (pr && typeof pr.catch === 'function') pr.catch(() => {});
          } catch (_) {}
          return;
        }
        if (fallbackTxt && S.speakText) S.speakText(fallbackTxt);
      }, 450);
    }, 2800);
  }