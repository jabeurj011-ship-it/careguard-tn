'use strict';
  function renderMeds() {
    const isFr = S.getLang() === 'fr';
    const takenCount = meds.filter((m) => takenMap.has(m.id)).length;
    $('tileMedsSub').textContent = isFr ? `${takenCount} / ${meds.length} doses` : `${takenCount} / ${meds.length} جرعة`;
    const dueNowList = meds.filter((m) => !takenMap.has(m.id) && isMedDueNow(m));
    const dueBanner = $('homeDueMedBanner');
    if (dueBanner) {
      if (dueNowList.length) {
        $('homeDueMedTxt').textContent = (isFr ? '💊 À prendre maintenant : ' : '💊 حان وقت الدواء : ') + dueNowList.map((x) => x.name).join(' + ');
        $('homeDueTakeBtn').textContent = isFr ? '✓ Pris' : '✓ أخذته';
        dueBanner.classList.remove('hidden');
      } else {
        dueBanner.classList.add('hidden');
      }
    }
    const box = $('medsList');
    box.replaceChildren();
    if (!meds.length) {
      const emp = document.createElement('div');
      emp.className = 'cg-card p-6 text-center text-xs font-bold text-[#4A657A]';
      emp.textContent = isFr ? 'Aucun médicament enregistré.' : 'لا توجد أدوية مسجلة بعد.';
      box.appendChild(emp);
      return;
    }
    meds.forEach((m) => {
      const isT = takenMap.has(m.id);
      const dueNow = isMedDueNow(m);
      const tIso = takenMap.get(m.id);
      const tStr = tIso ? new Date(tIso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
      const row = document.createElement('div');
      row.className = 'cg-card p-3.5 space-y-2.5';
      const left = document.createElement('div');
      left.className = 'min-w-0 w-full space-y-1';
      const nm = document.createElement('p');
      nm.className = 'text-sm font-black text-[#0B2538] break-words leading-snug';
      nm.dir = 'auto';
      nm.textContent = `${m.name} (${m.dosage || '08:00'})`;
      const st = document.createElement('p');
      if (isT) {
        st.className = 'text-xs font-black text-[#0A4D68]';
        st.textContent = (isFr ? '✓ Pris à ' : '✓ تم التناول الساعة ') + tStr;
      } else if (dueNow) {
        const _mt = String((m && m.dosage) || '').match(/(\d{1,2}):(\d{2})/);
        const _now = new Date();
        const _isExactOrPast = !_mt || ((_now.getHours() * 60 + _now.getMinutes()) >= (Number(_mt[1]) * 60 + Number(_mt[2])));
        st.className = _isExactOrPast ? 'text-xs font-bold text-amber-800' : 'text-xs font-bold text-sky-800';
        st.textContent = _isExactOrPast
          ? (isFr ? '⏳ C\'est l\'heure — en attente' : '⏳ حان الوقت — لم يُؤخذ بعد')
          : (isFr ? `🕒 Bientôt (${m.dosage || ''})` : `🕒 اقترب الموعد (${m.dosage || ''})`);
      } else {
        st.className = 'text-xs font-bold text-[#4A657A]';
        st.textContent = isFr ? `🔒 Prévu à ${m.dosage || ''}` : `🔒 يحين الساعة ${m.dosage || ''}`;
      }
      const stockEl = (m.stock_count !== null && m.stock_count !== undefined && m.stock_count !== '') ? (() => {
        const cnt = Number(m.stock_count);
        const b = document.createElement('p');
        b.className = cnt <= 3
          ? 'text-[11px] font-black text-rose-700'
          : 'text-[11px] font-extrabold text-[#0A4D68]';
        b.textContent = cnt <= 0
          ? (isFr ? '⚠️ Stock épuisé (0 comprimé)' : '⚠️ نفدت الحبات (0) — يرجى التزود')
          : (cnt <= 3
            ? (isFr ? `⚠️ Plus que ${cnt} comprimé(s)` : `⚠️ متبقي ${cnt} حبات فقط — قارب على النفاد`)
            : (isFr ? `💊 Stock : ${cnt} comprimé(s)` : `💊 المتبقي: ${cnt} حبة`));
        return b;
      })() : null;
      const attrTxt = fmtMedAttr(m, isFr);
      const attrEl = attrTxt ? (() => {
        const ae = document.createElement('p');
        ae.className = 'text-[10px] font-bold text-[#4A657A]';
        ae.textContent = '✍️ ' + attrTxt;
        return ae;
      })() : null;
      if (isPillPhotosEnabled() && m.pill_image_url) {
        const th = document.createElement('img');
        th.src = m.pill_image_url;
        th.alt = m.name || 'Pill';
        th.className = 'mt-1 h-12 w-12 rounded-xl border border-[#B6D8F2] object-cover bg-white';
        if (stockEl) left.append(nm, st, stockEl);
        else left.append(nm, st);
        if (attrEl) left.appendChild(attrEl);
        left.appendChild(th);
      } else {
        if (stockEl) left.append(nm, st, stockEl);
        else left.append(nm, st);
        if (attrEl) left.appendChild(attrEl);
      }

      const btns = document.createElement('div');
      btns.className = 'flex flex-wrap items-center gap-2 pt-2.5 border-t border-[#DCEBF8]';
      if (!isT && dueNow) {
        const takeBtn = document.createElement('button');
        takeBtn.type = 'button';
        takeBtn.className = 'tap-btn rounded-xl bg-[#0A4D68] px-4 py-2 text-sm font-black text-white shadow-sm';
        takeBtn.textContent = isFr ? '✓ Pris' : '✓ تناولته';
        takeBtn.addEventListener('click', async () => {
          if (!isMedDueNow(m)) return;
          takenMap.set(m.id, new Date().toISOString());
          renderMeds();
          const { error: logErr } = await S.client.from('medication_logs').insert({ medication_id: m.id, senior_id: seniorId, status: 'taken' });
          if (logErr) { takenMap.delete(m.id); renderMeds(); alert('⚠️ ' + logErr.message); }
          else decrementPillStocks([m.id]);
        });
        btns.appendChild(takeBtn);
      }
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'tap-btn rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-base font-black text-rose-800 shadow-sm';
      delBtn.textContent = '🗑️';
      let medDelArmed = false, medDelTmr = null;
      delBtn.addEventListener('click', async () => {
        if (!medDelArmed) {
          medDelArmed = true;
          delBtn.textContent = isFr ? 'Confirmer ?' : 'تأكيد الحذف؟';
          delBtn.className = 'rounded-xl bg-rose-600 px-2.5 py-1.5 text-xs font-black text-white shadow-sm';
          medDelTmr = setTimeout(() => {
            medDelArmed = false;
            delBtn.textContent = '🗑️';
            delBtn.className = 'tap-btn rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-base font-black text-rose-800 shadow-sm';
          }, 4000);
          return;
        }
        if (medDelTmr) clearTimeout(medDelTmr);
        delBtn.disabled = true;
        try {
          try { await S.client.from('medication_logs').delete().eq('medication_id', m.id); } catch (_) {}
          let { error } = await S.client.from('medications').delete().eq('id', m.id);
          if (error) {
            const soft = await S.client.from('medications').update({ is_active: false }).eq('id', m.id);
            if (soft.error) throw error;
          }
          logMedChange(m.id, m.name, 'deleted', m.dosage || '');
          meds = meds.filter((x) => x.id !== m.id);
          renderMeds();
          if (typeof syncNativeMedAlarms === "function") syncNativeMedAlarms();
          loadMeds();
        } catch (err) {
          delBtn.disabled = false;
          alert((isFr ? '⚠️ Erreur de suppression: ' : '⚠️ تعذر حذف الدواء: ') + ((err && err.message) || ''));
        }
      });
      const phBtn = document.createElement('button');
      phBtn.type = 'button';
      phBtn.title = isFr ? 'Photo du comprimé' : 'صورة الحبة';
      phBtn.className = 'tap-btn rounded-xl border border-[#B6D8F2] bg-[#E8F4FD] px-3.5 py-2 text-base font-black text-[#0A4D68] shadow-sm';
      phBtn.textContent = m.pill_image_url ? '📷✓' : '📷';
      phBtn.addEventListener('click', () => {
        editingPillMedId = m.id;
        if ($('editMedPillPhotoInp')) $('editMedPillPhotoInp').click();
      });
      const stkBtn = document.createElement('button');
      stkBtn.type = 'button';
      stkBtn.title = isFr ? 'Mettre à jour le stock de comprimés' : 'تحديث عدد الحبات المتبقية';
      stkBtn.className = 'tap-btn rounded-xl border border-[#B6D8F2] bg-white px-3.5 py-2 text-base font-black text-[#0A4D68] shadow-sm';
      stkBtn.textContent = '🔄';
      stkBtn.addEventListener('click', async () => {
        const curV = (m.stock_count !== null && m.stock_count !== undefined) ? String(m.stock_count) : '';
        const ans = prompt(isFr ? 'Nombre de comprimés disponibles (laisser vide pour désactiver) :' : 'أدخل عدد الحبات المتوفرة الآن (أو اتركه فارغاً لإلغاء العداد):', curV);
        if (ans === null) return;
        const t = ans.trim();
        let val = null;
        if (t !== '') {
          const n = parseInt(t, 10);
          if (!Number.isFinite(n) || n < 0) return alert(isFr ? 'Nombre invalide' : '⚠️ يرجى إدخال رقم صحيح.');
          val = n;
        }
        const _actor = (seniorProfile && seniorProfile.display_name) || 'المسنّ';
        let { error } = await S.client.from('medications').update({ stock_count: val, updated_by_name: _actor, updated_by_role: 'senior', updated_at: new Date().toISOString() }).eq('id', m.id);
        if (error && /updated_by_|updated_at|schema cache/i.test(error.message || '')) { ({ error } = await S.client.from('medications').update({ stock_count: val }).eq('id', m.id)); }
        if (!error) logMedChange(m.id, m.name, 'restocked', val === null ? 'إلغاء العداد' : (val + ' حبة'));
        if (error) return alert('⚠️ ' + error.message);
        m.stock_count = val;
        renderMeds();
      });
      const prevBtn = document.createElement('button');
      prevBtn.type = 'button';
      prevBtn.title = isFr ? 'Aperçu du rappel' : 'معاينة التنبيه';
      prevBtn.className = 'tap-btn rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-base font-black text-[#0A4D68] shadow-sm';
      prevBtn.textContent = '👁️';
      prevBtn.addEventListener('click', () => {
        isMedDuePreview = true;
        activeDueIds = [m.id];
        showMedDueModalVisuals([m], m.name || '', m.dosage || '');
        S.playStrongRingtone();
        playMedVoiceOrTts([m], isFr ? `Il est temps de prendre votre médicament : ${m.name || ''}` : `حَانَ وَقْتُ الدَّوَاءِ: ${m.name || ''}`);
      });
      btns.append(prevBtn, phBtn, stkBtn, delBtn);
      row.append(left, btns);
      box.appendChild(row);
    });
  }


  // Native Android LocalNotifications (Capacitor) for closed-app Medication Call Alarms
  let nativeAlarmReady = false;
  function withNativeTimeout(pr, ms, label) {
    return Promise.race([
      pr,
      new Promise((_, rej) => setTimeout(() => rej(new Error(label + ' timeout')), ms || 3500))
    ]);
  }

  async function syncNativeMedAlarms() {
    const stEl = $('nativeAlarmStatus');
    if (stEl) { stEl.textContent = '⏳ جاري التحقق من منبّهات الأندرويد...'; stEl.classList.remove('hidden'); }
    const Cap = window.Capacitor;
    if (!Cap || typeof Cap.isNativePlatform !== 'function' || !Cap.isNativePlatform()) {
      if (stEl) stEl.textContent = 'ℹ️ تعمل الآن من المتصفح — منبّهات إغلاق التطبيق تعمل داخل نسخة الأندرويد (APK)';
      return;
    }
    const NativeAlarm = Cap.Plugins && Cap.Plugins.SoinsDarAlarm;
    const LN = Cap.Plugins && Cap.Plugins.LocalNotifications;
    if (!NativeAlarm && !LN) {
      if (stEl) stEl.textContent = '⚠️ إضافة المنبّهات غير مفعّلة في هذا الـ APK';
      return;
    }
    try {
      if (NativeAlarm && typeof NativeAlarm.openAlarmPermissions === 'function') {
        try {
          const pInfo = await withNativeTimeout(NativeAlarm.checkPermissions(), 2000, 'chkPerm');
          if (pInfo && (!pInfo.batteryIgnored || !pInfo.exactAlarm)) {
            await withNativeTimeout(NativeAlarm.openAlarmPermissions(), 2500, 'openPerm');
          }
        } catch (_) {}
      }
      if (LN) {
        try {
          await withNativeTimeout(LN.requestPermissions(), 3500, 'requestPermissions');
        } catch (_) {}
      }
      if (!nativeAlarmReady) {
        nativeAlarmReady = true;
        try {
          for (const ch of [
            { id: 'careguard_med_call_v3', name: 'منبّه مكالمة الدواء (1)', sound: 'careguard_ringtone' },
            { id: 'careguard_bell_v3', name: 'جرس دواء هادئ (3)', sound: 'careguard_bell' }
          ]) {
            await LN.createChannel({
              id: ch.id, name: ch.name,
              description: 'تنبيه موعد الدواء والمواعيد برنين واضح',
              importance: 5, visibility: 1, vibration: true, sound: ch.sound
            });
          }
        } catch (_) {}
        LN.addListener('localNotificationActionPerformed', (ev) => {
          const ex = (ev && ev.notification && ev.notification.extra) || {};
          if (ex.kind === 'appt') {
            triggerApptCallAlarm({ id: ex.apptId, title: ex.apptTitle || 'موعد طبي', appt_type: ex.apptType || 'doctor', location: ex.apptLoc || '', appt_at: ex.apptAt || new Date().toISOString(), fasting_required: !!ex.fasting });
            return;
          }
          const nm = ex.medName || (ev && ev.notification && ev.notification.body) || 'موعد الدواء';
          const tm = ex.medTime || '';
          activeDueIds = ex.medId ? [ex.medId] : meds.filter((m) => !takenMap.has(m.id) && isMedDueNow(m)).map((m) => m.id);
          const matchedMeds = ex.medId ? meds.filter((m) => m.id === ex.medId) : meds.filter((m) => !takenMap.has(m.id) && isMedDueNow(m));
          showMedDueModalVisuals(matchedMeds, nm, tm);
          S.playStrongRingtone();
          playMedVoiceOrTts(matchedMeds, matchedMeds.some((x) => x && x.voice_note_url) ? '' : (S.getLang() === 'fr' ? `Il est temps de prendre votre médicament : ${nm}` : `حَانَ وَقْتُ الدَّوَاءِ: ${nm}`));
        });
      }
      const pend = LN ? await LN.getPending() : null;
      if (pend && pend.notifications && pend.notifications.length) {
        const oldIds = pend.notifications.filter((n) => n.id >= 2000 && n.id < 3000).map((n) => ({ id: n.id }));
        if (oldIds.length) await LN.cancel({ notifications: oldIds });
      }
      if (!isAutoMedRemindersEnabled()) {
        if (NativeAlarm && typeof NativeAlarm.cancelGroup === 'function') {
          try { await withNativeTimeout(NativeAlarm.cancelGroup({ group: 'med' }), 2000, 'native_med_cancel'); } catch (_) {}
        }
        if (stEl) {
          stEl.textContent = '🔕 التذكير التلقائي للأدوية معطّل — الرنين يدوي من العائلة';
          stEl.classList.remove('hidden');
        }
        return;
      }
      const toSched = [];
      const nowMs = Date.now();
      meds.forEach((m, i) => {
        const mt = String(m.dosage || '').match(/(\d{1,2}):(\d{2})/);
        if (!mt) return;
        const h = Number(mt[1]), mn = Number(mt[2]);
        if (!Number.isFinite(h) || !Number.isFinite(mn)) return;
        const d1 = new Date();
        d1.setHours(h, mn, 0, 0);
        if (d1.getTime() <= nowMs + 5000) d1.setDate(d1.getDate() + 1);
        for (let k = 0; k < 14; k++) {
          const dt = new Date(d1.getTime() + k * 24 * 3600000);
          toSched.push({
            id: 2000 + i * 14 + k,
            title: '📞 حان وقت الدواء — SoinsDar',
            body: `${m.name || 'الدواء'} (${m.dosage || ''})`,
            channelId: getNativeRingChannel(),
            schedule: { at: dt, allowWhileIdle: true },
            extra: { medId: m.id, medName: m.name || 'الدواء', medTime: m.dosage || '' }
          });
        }
      });
      if (LN && typeof LN.checkExactNotificationSetting === 'function') {
        try {
          const exSet = await LN.checkExactNotificationSetting();
          if (exSet && exSet.exact_alarm !== 'granted' && typeof LN.changeExactNotificationSetting === 'function') {
            await LN.changeExactNotificationSetting();
          }
        } catch (_) {}
      }
      let usedDedicatedAlarm = false;
      if (NativeAlarm && typeof NativeAlarm.scheduleAlarms === 'function') {
        const nativeMeds = toSched.map((n) => ({
          id: n.id,
          group: 'med',
          triggerAtMs: n.schedule && n.schedule.at ? new Date(n.schedule.at).getTime() : 0,
          title: (n.extra && n.extra.medName) ? `💊 ${n.extra.medName}` : (n.title || 'حان وقت الدواء'),
          body: (n.extra && n.extra.medTime) ? `الموعد: ${n.extra.medTime}` : (n.body || ''),
          sound: getNativeSoundName(),
          kind: 'med'
        })).filter((x) => x.triggerAtMs > Date.now() + 1000);
        await withNativeTimeout(NativeAlarm.scheduleAlarms({ group: 'med', alarms: nativeMeds }), 4000, 'native_med_schedule');
        usedDedicatedAlarm = true;
      }
      if (LN && !usedDedicatedAlarm && toSched.length) await withNativeTimeout(LN.schedule({ notifications: toSched }), 4000, 'med_schedule').catch(() => {});
      if (stEl) {
        stEl.textContent = usedDedicatedAlarm
          ? `✓ منبّه SoinsDar الخاص مفعّل: تمت برمجة ${toSched.length} منبّه (${meds.length} دواء)`
          : `✓ تمت برمجة ${toSched.length} منبّه دواء دقيق (${meds.length} دواء)`;
        stEl.classList.remove('hidden');
      }
    } catch (err) {
      if (stEl) {
        stEl.textContent = '⚠️ خطأ منبّه الأندرويد: ' + (err && err.message ? err.message : String(err));
        stEl.classList.remove('hidden');
      }
    }
  }

  $('testNativeCallAlarmBtn').addEventListener('click', async () => {
    const Cap = window.Capacitor;
    const isNative = !!(Cap && typeof Cap.isNativePlatform === 'function' && Cap.isNativePlatform());
    const NativeAlarm = isNative && Cap.Plugins && Cap.Plugins.SoinsDarAlarm;
    if (NativeAlarm && typeof NativeAlarm.testAlarm === 'function') {
      try {
        await withNativeTimeout(NativeAlarm.testAlarm({
          delayMs: 5000,
          title: '💊 تجربة الدواء (Doliprane 1000)',
          body: 'منبّه SoinsDar الخاص — اضغط إيقاف أو غفوة',
          sound: getNativeSoundName()
        }), 4000, 'testAlarm');
        alert('✓ تم ضبط منبّه SoinsDar الخاص! أغلق الشاشة الآن وخلال 5 ثوانٍ سيشتغل المنبّه بصوت متواصل وشاشة كاملة.');
        return;
      } catch (_) {}
    }
    const LN = isNative && Cap.Plugins && Cap.Plugins.LocalNotifications;
    if (LN) {
      try {
        await LN.requestPermissions();
        await LN.schedule({
          notifications: [{
            id: 2999,
            title: '📞 مكالمة تذكير بالدواء — SoinsDar',
            body: 'تجربة منبّه الدواء — اضغط لفتح شاشة التأكيد',
            channelId: getNativeRingChannel(),
            schedule: { at: new Date(Date.now() + 5000), allowWhileIdle: true },
            extra: { medName: 'تجربة الدواء (Doliprane 1000)', medTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }
          }]
        });
        alert('✓ تم ضبط التجربة! أغلق الشاشة الآن وخلال 5 ثوانٍ سيصل التنبيه.');
        return;
      } catch (_) {}
    }
    setTimeout(() => {
      const sampleList = (meds || []).filter((m) => m && m.pill_image_url);
      const tName = sampleList.length ? sampleList[0].name : 'تجربة الدواء (Doliprane 1000)';
      const tTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      showMedDueModalVisuals(sampleList.length ? sampleList : meds, tName, tTime);
      S.playStrongRingtone();
    }, 5000);
    alert('✓ ستظهر شاشة «مكالمة الدواء» بعد 5 ثوانٍ.');
  });


  function triggerApptCallAlarm(a) {
    if (!a) return;
    const isFr = S.getLang() === 'fr';
    const m = APPT_META[a.appt_type] || APPT_META.doctor;
    activeDueAppt = a;
    $('apptDueIcon').textContent = m.icon;
    $('apptDueCallTag').textContent = isFr ? '📞 Appel de rappel RDV • SoinsDar' : '📞 مكالمة تذكير بموعد طبي • SoinsDar';
    $('apptDueHeading').textContent = isFr ? 'C\'est l\'heure de votre rendez-vous !' : 'حان وقت موعدك الطبي!';
    $('apptDueTitle').textContent = a.title || (isFr ? m.fr : m.ar);
    const dt = new Date(a.appt_at || Date.now());
    const tm = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    $('apptDueMeta').textContent = `🕒 ${tm}` + (a.location ? ` • 📍 ${a.location}` : '') + (a.fasting_required ? (isFr ? ' • 🍽️ À jeun' : ' • 🍽️ صائم') : '');
    $('apptDueConfirmBtn').textContent = isFr ? '📞 ✓ Compris' : '📞 ✓ حسناً، فهمت';
    $('apptDueSnoozeBtn').textContent = isFr ? '⏰ Reporter 10 min' : '⏰ تأجيل 10 دقائق';
    $('apptDueModal').classList.remove('hidden');
    S.playStrongRingtone();
    setTimeout(() => {
      let spokenTitle = String(a.title || (isFr ? m.fr : m.ar)).trim();
      if (a.appt_type === 'doctor' && a.title && !/^(د[\.\/\s]|دكتور|الدكتور|الدُّكْتُور|طبيب|الطبيب|Dr\.?\s|Docteur\s)/i.test(spokenTitle)) {
        spokenTitle = (isFr ? 'Docteur ' : 'الدُّكْتُورُ ') + spokenTitle;
      }
      S.speakText(isFr
        ? `Rappel de votre rendez-vous médical : ${spokenTitle}`
        : `تَذْكِيرٌ بِمَوْعِدِكَ الطِّبِّيِّ الآنَ: ${spokenTitle}`);
    }, 900);
  }

  function checkDueAppts() {
    if (Date.now() < voiceCallSilenceUntil) return;
    if (!$('apptDueModal').classList.contains('hidden') || !appts.length) return;
    const now = Date.now();
    const due = appts.find((a) => {
      if (a.status !== 'upcoming' || alertedApptIds.has(a.id)) return false;
      const ts = new Date(a.appt_at).getTime();
      return Number.isFinite(ts) && now >= ts && now <= ts + 30 * 60000;
    });
    if (!due) return;
    alertedApptIds.add(due.id);
    triggerApptCallAlarm(due);
  }

  $('apptDueConfirmBtn').addEventListener('click', () => {
    S.stopRingtone();
    $('apptDueModal').classList.add('hidden');
    activeDueAppt = null;
  });

  $('apptDueSnoozeBtn').addEventListener('click', () => {
    S.stopRingtone();
    $('apptDueModal').classList.add('hidden');
    const snoozed = activeDueAppt;
    activeDueAppt = null;
    if (snoozed && snoozed.id) {
      setTimeout(() => { alertedApptIds.delete(snoozed.id); }, 10 * 60000);
    }
  });

  $('testApptCallBtn').addEventListener('click', () => {
    const isFr = S.getLang() === 'fr';
    const sampleType = $('apptTypeSel').value || 'doctor';
    const meta = APPT_META[sampleType] || APPT_META.doctor;
    const sampleTitle = ($('apptTitleIn').value || '').trim() || (isFr ? meta.fr : meta.ar);
    alert(isFr ? '✓ L\'appel de rappel apparaîtra dans 5 secondes.' : '✓ ستظهر مكالمة تذكير الموعد بعد 5 ثوانٍ.');
    setTimeout(() => {
      triggerApptCallAlarm({
        id: 'test-appt',
        appt_type: sampleType,
        title: sampleTitle,
        location: ($('apptLocIn').value || '').trim() || 'العيادة الطبية',
        appt_at: new Date().toISOString(),
        fasting_required: !!$('apptFastingChk').checked
      });
    }, 5000);
  });

  async function checkMissedMedEscalation() {
    if (!seniorId || !user || !meds.length) return;
    const now = new Date();
    const today = S.getLocalDateStr(now);
    const nowMins = now.getHours() * 60 + now.getMinutes();
    for (const m of meds) {
      if (takenMap.has(m.id)) continue;
      const mt = String(m.dosage || '').match(/(\d{1,2}):(\d{2})/);
      if (!mt) continue;
      const medMins = Number(mt[1]) * 60 + Number(mt[2]);
      if (!Number.isFinite(medMins) || nowMins < medMins + 30) continue;
      const escKey = `cg_v2_esc_${m.id}_${today}`;
      if (localStorage.getItem(escKey)) continue;
      const sName = (seniorProfile && seniorProfile.display_name) || 'المسنّ';
      const msg = S.getLang() === 'fr'
        ? `⏰ Escalade auto : ${sName} n'a pas encore pris ${m.name} (${m.dosage}) +30 min de retard.`
        : `⏰ تصعيد تلقائي: تأخّر ${sName} عن دواء ${m.name} (${m.dosage}) لأكثر من 30 دقيقة.`;
      try {
        const [alRes] = await Promise.all([
          S.client.from('alerts').insert({ senior_id: seniorId, alert_type: 'missed_med', severity: 'warning', status: 'open', message: msg }),
          S.client.from('care_direct_messages').insert([
            { senior_id: seniorId, sender_user_id: user.id, sender_name: sName, sender_role: 'senior', channel: 'family', message_text: msg },
            { senior_id: seniorId, sender_user_id: user.id, sender_name: sName, sender_role: 'senior', channel: 'nurse', message_text: msg }
          ]).catch(() => ({}))
        ]);
        if (!alRes || !alRes.error) {
          try { localStorage.setItem(escKey, '1'); } catch (_) {}
        }
      } catch (_) {}
    }
  }

  async function isPhoneInCall() {
    try {
      const Cap = window.Capacitor;
      const NA = Cap && Cap.isNativePlatform && Cap.isNativePlatform() && Cap.Plugins && Cap.Plugins.SoinsDarAlarm;
      if (NA && typeof NA.isInCall === 'function') {
        const res = await withNativeTimeout(NA.isInCall(), 1200, 'inCall');
        return !!(res && res.inCall);
      }
    } catch (_) {}
    return false;
  }

  async function checkDueMeds() {
    if (Date.now() < voiceCallSilenceUntil) return;
    if (await isPhoneInCall()) {
      setTimeout(() => { checkDueMeds(); }, 30000);
      return;
    }
    const _nowDay = S.getLocalDateStr();
    if (_nowDay !== lastMedDayStr) {
      lastMedDayStr = _nowDay;
      takenMap.clear();
      alertedMedKeys.clear();
      preAlertedMedKeys.clear();
      loadMeds();
      return;
    }
    checkMissedMedEscalation();
    if (!isAutoMedRemindersEnabled()) return;
    if (!$('medDueModal').classList.contains('hidden') || !meds.length) return;
    const now = new Date();
    const today = S.getLocalDateStr(now);
    const nowMins = now.getHours() * 60 + now.getMinutes();
    const preDue = meds.filter((m) => {
      if (takenMap.has(m.id)) return false;
      const pKey = `${m.id}|${today}|${m.dosage}`;
      if (preAlertedMedKeys.has(pKey) || alertedMedKeys.has(pKey)) return false;
      const [h, mn] = String(m.dosage || '').split(':').map(Number);
      if (!Number.isFinite(h) || !Number.isFinite(mn)) return false;
      const diff = (h * 60 + mn) - nowMins;
      return diff >= 1 && diff <= 5;
    });
    if (preDue.length) {
      preDue.forEach((m) => preAlertedMedKeys.add(`${m.id}|${today}|${m.dosage}`));
      const pNames = preDue.map((m) => m.name).join(' + ');
      S.speakText(S.getLang() === 'fr'
        ? `Rappel : dans 5 minutes, il sera temps de prendre ${pNames}.`
        : `تَذْكِيرٌ تَحْضِيرِيٌّ: بَعْدَ خَمْسِ دَقَائِقَ يَحِينُ مَوْعِدُ دَوَاءِ ${pNames}.`);
    }
    const due = meds.filter((m) => {
      if (takenMap.has(m.id)) return false;
      const key = `${m.id}|${today}|${m.dosage}`;
      if (alertedMedKeys.has(key)) return false;
      const [h, mn] = String(m.dosage || '').split(':').map(Number);
      if (!Number.isFinite(h) || !Number.isFinite(mn)) return false;
      const schedMins = h * 60 + mn;
      return nowMins >= schedMins && nowMins <= schedMins + 45;
    });
    if (!due.length) return;
    renderMeds();
    due.forEach((m) => alertedMedKeys.add(`${m.id}|${today}|${m.dosage}`));
    isMedDuePreview = false;
    activeDueIds = due.map((m) => m.id);
    const names = due.map((m) => m.name).join(' + ');
    try {
      const needPhotoIds = due.filter((x) => !x.pill_image_url).map((x) => x.id).filter(Boolean);
      if (needPhotoIds.length) {
        const { data: fp } = await S.client.from('medications').select('id, pill_image_url').in('id', needPhotoIds);
        if (fp && fp.length) {
          fp.forEach((r) => {
            const dObj = due.find((x) => x.id === r.id);
            if (dObj && r.pill_image_url) { dObj.pill_image_url = r.pill_image_url; saveLocalPillImg(r.id, r.pill_image_url); }
          });
        }
      }
    } catch (_) {}
    showMedDueModalVisuals(due, names, due[0].dosage || '');
    S.playStrongRingtone();
    playMedVoiceOrTts(due, due.some((x) => x && x.voice_note_url) ? '' : (S.getLang() === 'fr' ? `Il est temps de prendre votre médicament : ${names}` : `حَانَ وَقْتُ الدَّوَاءِ: ${names}`));
  }

  $('medDueTakeBtn').addEventListener('click', () => {
    S.stopRingtone();
    stopMedVoiceAudio();
    $('medDueModal').classList.add('hidden');
    if (isMedDuePreview) { isMedDuePreview = false; activeDueIds = []; return; }
    const ids = activeDueIds.slice();
    activeDueIds = [];
    const nowIso = new Date().toISOString();
    const rows = ids.map((id) => { takenMap.set(id, nowIso); return { medication_id: id, senior_id: seniorId, status: 'taken' }; });
    renderMeds();
    if (rows.length) {
      S.client.from('medication_logs').insert(rows).then(({ error }) => {
        if (error) { ids.forEach((id) => takenMap.delete(id)); renderMeds(); alert('⚠️ ' + error.message); }
        else decrementPillStocks(ids);
      }).catch(() => {});
    }
  });
  $('medDueSnoozeBtn').addEventListener('click', () => {
    S.stopRingtone();
    stopMedVoiceAudio();
    $('medDueModal').classList.add('hidden');
    if (isMedDuePreview) { isMedDuePreview = false; activeDueIds = []; return; }
    const ids = activeDueIds.slice();
    activeDueIds = [];
    setTimeout(() => {
      const today = S.getLocalDateStr();
      ids.forEach((id) => {
        const m = meds.find((x) => x.id === id);
        if (m) alertedMedKeys.delete(`${m.id}|${today}|${m.dosage}`);
      });
    }, 10 * 60000);
  });

  // Accepted Nurse Arrival + 5-Star Review & Block Card
  async function loadVisitBanner(targetReviewReqId) {
    const box = $('visitStatusBox');
    const isFr = S.getLang() === 'fr';
    if (!targetReviewReqId) {
      const { data: acc } = await S.client.from('nurse_visit_requests').select('*').eq('requester_user_id', user.id).eq('status', 'accepted').order('created_at', { ascending: false }).limit(1);
      if (acc && acc[0]) {
        const r = acc[0];
        const nUid = r.accepted_by_user_id || r.nurse_user_id;
        const [{ data: np }, { data: pr }] = nUid ? await Promise.all([
          S.client.from('nurse_profiles').select('*').eq('user_id', nUid).maybeSingle(),
          S.client.from('profiles').select('avatar_url').eq('id', nUid).maybeSingle()
        ]) : [{ data: null }, { data: null }];
        const nName = (np && np.full_name) || r.accepted_by_name || r.nurse_name || 'الممرض';
        const phone = (np && np.phone) || '';
        const callNurseUrl = S.safeTelHref ? S.safeTelHref(phone) : (phone ? ('tel:' + phone) : '');
        box.replaceChildren();
        box.className = 'rounded-3xl border-2 border-[#B6D8F2] bg-[#FFFFFF] p-4 shadow-md space-y-3';
        if (r.visit_pin) {
          const pinBox = document.createElement('div');
          pinBox.className = 'rounded-2xl border-2 border-emerald-400 bg-emerald-50 px-3.5 py-2.5 text-center';
          const pinLbl = document.createElement('p');
          pinLbl.className = 'text-[11px] font-black text-[#0A4D68]';
          pinLbl.textContent = isFr ? '🔐 Code PIN de visite (à donner à l\'infirmier à son arrivée) :' : '🔐 رمز تحقق الزيارة (أعطه للممرض عند وصوله للمنزل فقط):';
          const pinVal = document.createElement('p');
          pinVal.className = 'text-2xl font-black tracking-widest text-[#082E20] mt-0.5';
          pinVal.textContent = r.visit_pin;
          pinBox.append(pinLbl, pinVal);
          box.appendChild(pinBox);
        }
        const hdr = document.createElement('div'); hdr.className = 'flex items-center justify-between';
        const t = document.createElement('p'); t.className = 'text-sm font-black text-[#0A4D68]';
        t.textContent = isFr ? '✅ Infirmier en route !' : '✅ تم قبول طلبك! الممرض في طريقه إليك';
        const callBtnEl = callNurseUrl ? (() => {
          const ca = document.createElement('a');
          ca.href = callNurseUrl;
          ca.className = 'tap-btn inline-flex items-center gap-1 rounded-xl bg-[#0A4D68] px-3 py-1.5 text-xs font-black text-white shadow-sm';
          ca.textContent = (isFr ? '📞 Appeler ' : '📞 اتصال: ') + nName;
          return ca;
        })() : null;
        const done = document.createElement('button'); done.type = 'button';
        done.className = 'rounded-xl border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-black text-[#0A4D68]';
        done.textContent = isFr ? '✓ Arrivé' : '✓ تم الوصول';
        done.addEventListener('click', async () => {
          await S.client.from('nurse_visit_requests').update({ status: 'completed', completed_at: new Date().toISOString() }).eq('id', r.id);
          loadVisitBanner(r.id);
        });
        hdr.append(t, done);
        const info = document.createElement('div'); info.className = 'flex items-center gap-3 rounded-2xl bg-[#F2F8FF] p-3';
        const av = document.createElement('div'); av.className = 'h-12 w-12 shrink-0 overflow-hidden rounded-full bg-[#0A4D68] text-white flex items-center justify-center font-black';
        if (pr && pr.avatar_url) { const img = document.createElement('img'); img.src = pr.avatar_url; img.className = 'h-full w-full object-cover'; av.appendChild(img); }
        else av.textContent = nName.charAt(0).toUpperCase();
        const det = document.createElement('div');
        const dp1 = document.createElement('p'); dp1.className = 'text-sm font-black text-[#0B2538]'; dp1.textContent = nName;
        const dp2 = document.createElement('p'); dp2.className = 'text-xs font-bold text-[#0A4D68]'; dp2.textContent = r.care_reason || '';
        det.append(dp1, dp2);
        info.append(av, det);
        box.append(hdr, info);
        if (phone && S.safeTelHref(phone)) {
          const row = document.createElement('div'); row.className = 'flex gap-2';
          const ca = document.createElement('a'); ca.href = S.safeTelHref(phone);
          ca.className = 'tap-btn flex-1 text-center rounded-xl bg-[#0A4D68] px-3 py-2 text-xs font-black text-white';
          ca.textContent = '📞 ' + phone;
          const digits = phone.replace(/\D/g, '');
          const dWa = digits.replace(/^00+/, ''); const wa = document.createElement('a'); wa.href = 'https://wa.me/' + (dWa.length === 8 ? '216' + dWa : dWa);
          wa.target = '_blank'; wa.rel = 'noopener noreferrer';
          wa.className = 'tap-btn rounded-xl border border-emerald-500 bg-white px-4 py-2 text-xs font-black text-[#0A4D68]';
          wa.textContent = '💬 WhatsApp';
          row.append(ca, wa);
          box.appendChild(row);
        }
        box.classList.remove('hidden');
        return;
      }
    }

    // Check latest unrated completed visit (or specific targetReviewReqId)
    let q = S.client.from('nurse_visit_requests').select('*').eq('requester_user_id', user.id).eq('status', 'completed');
    if (targetReviewReqId) q = q.eq('id', targetReviewReqId);
    const { data: comp } = await q.order('created_at', { ascending: false }).limit(1);
    if (!comp || !comp[0]) { box.classList.add('hidden'); return; }
    const r = comp[0];
    const nUid = r.accepted_by_user_id || r.nurse_user_id;
    if (!nUid) { box.classList.add('hidden'); return; }
    const { data: exRev } = await S.client.from('nurse_reviews').select('id').eq('visit_request_id', r.id).maybeSingle();
    if (exRev) {
      box.classList.add('hidden');
      if (targetReviewReqId) alert(isFr ? 'Cette visite a déjà été évaluée.' : '✓ تم تقييم هذه الزيارة مسبقاً.');
      return;
    }
    if (!targetReviewReqId && localStorage.getItem('cg_v2_skip_rev_' + r.id)) { box.classList.add('hidden'); return; }

    box.replaceChildren();
    box.className = 'rounded-3xl border-2 border-amber-400 bg-[#FFFFFF] p-4 shadow-md space-y-3';
    const hdr = document.createElement('div'); hdr.className = 'flex items-center justify-between';
    const title = document.createElement('p'); title.className = 'text-sm font-black text-[#0A4D68]';
    title.textContent = `⭐ تقييم الممرض: ${r.accepted_by_name || r.nurse_name || 'الممرض'}`;
    const cls = document.createElement('button'); cls.type = 'button'; cls.className = 'rounded-xl border border-[#C2DBF0] px-2.5 py-1 text-xs font-black'; cls.textContent = '✕';
    cls.addEventListener('click', () => { localStorage.setItem('cg_v2_skip_rev_' + r.id, '1'); box.classList.add('hidden'); });
    hdr.append(title, cls);
    box.appendChild(hdr);

    let outcome = 'completed', rating = 5;
    const outRow = document.createElement('div'); outRow.className = 'grid grid-cols-2 gap-2';
    const bYes = document.createElement('button'); bYes.type = 'button'; bYes.textContent = '✓ حضر وأنجز الخدمة';
    const bNo = document.createElement('button'); bNo.type = 'button'; bNo.textContent = '✕ لم يحضر / لم ينجز';
    const syncOut = () => {
      bYes.className = outcome === 'completed' ? 'rounded-xl border-2 border-emerald-600 bg-emerald-50 py-2 text-xs font-black text-[#0A4D68]' : 'rounded-xl border border-[#C2DBF0] bg-white py-2 text-xs font-bold';
      bNo.className = outcome === 'not_completed' ? 'rounded-xl border-2 border-rose-500 bg-rose-50 py-2 text-xs font-black text-rose-900' : 'rounded-xl border border-[#C2DBF0] bg-white py-2 text-xs font-bold';
    };
    bYes.addEventListener('click', () => { outcome = 'completed'; syncOut(); });
    bNo.addEventListener('click', () => { outcome = 'not_completed'; syncOut(); });
    syncOut(); outRow.append(bYes, bNo); box.appendChild(outRow);

    const stars = document.createElement('div'); stars.className = 'flex justify-center gap-2';
    const sBtns = [];
    const syncStars = () => sBtns.forEach((b, i) => { b.textContent = i < rating ? '★' : '☆'; b.className = 'text-3xl ' + (i < rating ? 'text-amber-500' : 'text-slate-300'); });
    for (let i = 1; i <= 5; i++) {
      const sb = document.createElement('button'); sb.type = 'button';
      sb.addEventListener('click', () => { rating = i; syncStars(); });
      sBtns.push(sb); stars.appendChild(sb);
    }
    syncStars(); box.appendChild(stars);

    const cmt = document.createElement('input'); cmt.type = 'text'; cmt.placeholder = 'تعليق أو سبب شكوى (اختياري)...';
    cmt.className = 'w-full rounded-xl border border-[#C2DBF0] bg-white px-3 py-2 text-xs font-bold';
    const blkLbl = document.createElement('label'); blkLbl.className = 'flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-black text-rose-900';
    const blkChk = document.createElement('input'); blkChk.type = 'checkbox'; blkChk.className = 'h-4 w-4 accent-rose-600';
    blkLbl.append(blkChk, document.createTextNode('🚫 عدم ظهور طلباتي لهذا الممرض مرة أخرى'));
    const sub = document.createElement('button'); sub.type = 'button'; sub.className = 'tap-btn w-full rounded-2xl bg-[#0A4D68] py-2.5 text-sm font-black text-white';
    sub.textContent = '⭐ إرسال التقييم وإغلاق الطلب';
    sub.addEventListener('click', async () => {
      sub.disabled = true; sub.textContent = '⏳ جاري الحفظ...';
      try {
        const disc = !!(r.nurse_outcome && (r.nurse_outcome !== outcome || (r.nurse_outcome === 'not_completed' && rating <= 2)));
        await S.client.from('nurse_visit_requests').update({ senior_outcome: outcome, discrepancy_flag: disc }).eq('id', r.id);
        const { error: revErr } = await S.client.from('nurse_reviews').upsert({
          visit_request_id: r.id, nurse_user_id: nUid, reviewer_user_id: user.id,
          reviewer_name: seniorProfile.display_name || 'المسنّ', rating, is_complaint: rating <= 2, comment: cmt.value.trim() || null
        }, { onConflict: 'visit_request_id' });
        if (revErr) throw revErr;
        if (blkChk.checked) {
          await S.client.from('senior_blocked_nurses').upsert({ senior_user_id: user.id, nurse_user_id: nUid, reason: cmt.value.trim() || 'blocked' }, { onConflict: 'senior_user_id,nurse_user_id' });
        }
        localStorage.setItem('cg_v2_skip_rev_' + r.id, '1');
        box.textContent = '✅ شكراً لك! تم حفظ التقييم وإغلاق الطلب.';
        setTimeout(() => box.classList.add('hidden'), 2000);
      } catch (e) {
        sub.disabled = false; sub.textContent = '⚠️ ' + (e.message || 'خطأ');
      }
    });
    box.append(cmt, blkLbl, sub);
    box.classList.remove('hidden');
  }

  // Find Nearest Nurse Modal (Broadcast Only)
  function openFindNurse() {
    $('fnStatusBox').classList.add('hidden');
    $('findNurseModal').classList.remove('hidden');
  }

  async function sendVisitReq(mode, nurseUid, nurseName) {
    const st = $('fnStatusBox');
    st.classList.remove('hidden');
    st.textContent = '⏳ جاري الإرسال...';
    const { data: active } = await S.client.from('nurse_visit_requests').select('id, status').or(seniorId ? `senior_id.eq.${seniorId},requester_user_id.eq.${user.id}` : `requester_user_id.eq.${user.id}`).in('status', ['open', 'pending', 'accepted']).limit(1);
    if (active && active[0]) {
      st.replaceChildren();
      st.appendChild(document.createTextNode('⚠️ لديك طلب نشط بالفعل. '));
      const cb = document.createElement('button'); cb.type = 'button';
      cb.className = 'mt-2 block w-full rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-black text-rose-900';
      cb.textContent = '✕ إلغاء الطلب الحالي';
      cb.addEventListener('click', async () => {
        cb.disabled = true;
        const { error: cErr } = await S.client.from('nurse_visit_requests').update({ status: 'declined', senior_outcome: 'cancelled' }).eq('id', active[0].id);
        if (cErr) { cb.disabled = false; st.textContent = '⚠️ تعذر الإلغاء: ' + cErr.message; return; }
        st.textContent = '✓ تم إلغاء الطلب السابق، يمكنك الإرسال الآن.';
        try { loadVisitBanner(); loadMyReqs(); } catch (_) {}
      });
      st.appendChild(cb);
      return;
    }
    const { data: compRows } = await S.client
      .from('nurse_visit_requests')
      .select('id, accepted_by_user_id, nurse_user_id')
      .or(seniorId ? `senior_id.eq.${seniorId},requester_user_id.eq.${user.id}` : `requester_user_id.eq.${user.id}`)
      .eq('status', 'completed')
      .order('created_at', { ascending: false })
      .limit(1);
    if (compRows && compRows[0] && (compRows[0].accepted_by_user_id || compRows[0].nurse_user_id)) {
      const { data: exRev } = await S.client
        .from('nurse_reviews')
        .select('id')
        .eq('visit_request_id', compRows[0].id)
        .maybeSingle();
      if (!exRev) {
        st.textContent = '⚠️ يجب تقييم الخدمة السابقة أولاً قبل طلب خدمة تمريض جديدة.';
        try { localStorage.removeItem('cg_v2_skip_rev_' + compRows[0].id); } catch (_) {}
        await loadVisitBanner(compRows[0].id);
        const pb = $('visitStatusBox');
        if (pb) pb.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
    }
    const sLat = (seniorProfile && seniorProfile.home_lat) || null;
    const sLng = (seniorProfile && seniorProfile.home_lng) || null;
    const reqGov = (sLat && sLng) ? S.detectTnGovernorate(sLat, sLng) : 'Gabès';
    if (reqGov && S.normGov(reqGov) !== S.normGov('Gabès')) {
      st.textContent = '📍 المرحلة التجريبية الأولى للتطبيق مخصّصة لولاية قابس فقط حالياً.';
      return;
    }
    const basePayload = {
      senior_id: seniorId,
      requester_user_id: user.id,
      requester_name: (seniorProfile && seniorProfile.display_name) || 'المسنّ',
      requester_phone: (seniorProfile && (seniorProfile.senior_phone || seniorProfile.emergency_phone)) || null,
      senior_lat: sLat,
      senior_lng: sLng,
      care_reason: $('fnReasonSel').value,
      preferred_gender: $('fnGenderSel').value,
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
    if (error) {
      st.textContent = '⚠️ ' + error.message;
    } else {
      const shownPin = (insReq && insReq.visit_pin) || basePayload.visit_pin;
      st.replaceChildren();
      const okP = document.createElement('p');
      okP.textContent = '✅ تم إرسال طلب الزيارة بنجاح!';
      const pinDiv = document.createElement('div');
      pinDiv.className = 'mt-2 rounded-2xl border-2 border-emerald-400 bg-emerald-50 px-3 py-2 text-center';
      const pinLbl = document.createElement('p');
      pinLbl.className = 'text-[11px] font-black text-[#0A4D68]';
      pinLbl.textContent = '🔐 رمز تحقق الزيارة (أعطه للممرض عند وصوله فقط):';
      const pinNum = document.createElement('p');
      pinNum.className = 'text-2xl font-black tracking-widest text-[#082E20]';
      pinNum.textContent = shownPin;
      pinDiv.append(pinLbl, pinNum);
      st.append(okP, pinDiv);
    }
  }

  // My Requests Modal (instant tab switch + background refresh)
  let cachedMrRows = [];
  let cachedMrRevMap = new Map();
  let mrLoadedOnce = false;

  function syncMrTabs() {
    const on = 'rounded-xl bg-[#0A4D68] px-2 py-2 text-xs font-black text-white';
    const off = 'rounded-xl px-2 py-2 text-xs font-black text-[#334E63]';
    if ($('mrTabAct')) $('mrTabAct').className = mrTab === 'active' ? on : off;
    if ($('mrTabAcc')) $('mrTabAcc').className = mrTab === 'accepted' ? on : off;
    if ($('mrTabHist')) $('mrTabHist').className = mrTab === 'history' ? on : off;
  }

  function renderMyReqs() {
    syncMrTabs();
    const box = $('mrList'); box.replaceChildren();
    const items = cachedMrRows.filter((r) => mrTab === 'active' ? (r.status === 'open' || r.status === 'pending') : (mrTab === 'accepted' ? r.status === 'accepted' : (r.status === 'completed' || r.status === 'declined')));
    if (!items.length) { box.textContent = 'لا توجد طلبات هنا حالياً.'; return; }
    const revMap = cachedMrRevMap;
    const fmtT = (iso) => iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
    items.forEach((r) => {
      const c = document.createElement('div'); c.className = 'rounded-2xl border border-[#CFE3F5] bg-white p-3.5 space-y-1.5';
      const top = document.createElement('div'); top.className = 'flex justify-between text-xs font-black';
      const ts1 = document.createElement('span'); ts1.textContent = r.accepted_by_name || r.nurse_name || 'في انتظار ممرض';
      const ts2 = document.createElement('span'); ts2.className = 'text-[#4A657A]'; ts2.textContent = r.created_at ? new Date(r.created_at).toLocaleDateString() : '';
      top.append(ts1, ts2);
      const tl = document.createElement('p'); tl.className = 'text-[11px] font-bold text-[#4A657A]';
      tl.textContent = [r.created_at ? '🕒 الطلب: ' + fmtT(r.created_at) : '', r.accepted_at ? '✅ الاستلام: ' + fmtT(r.accepted_at) : '', r.completed_at ? '🏁 التنفيذ: ' + fmtT(r.completed_at) : ''].filter(Boolean).join(' • ');
      c.append(top, tl);
      if (r.care_reason) { const p = document.createElement('p'); p.className = 'text-xs font-bold text-[#0A4D68]'; p.textContent = '🩺 ' + r.care_reason; c.appendChild(p); }
      if (mrTab === 'active') {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'rounded-xl border border-rose-300 bg-rose-50 px-3 py-1 text-xs font-black text-rose-900'; b.textContent = '✕ إلغاء الطلب';
        b.addEventListener('click', async () => { await S.client.from('nurse_visit_requests').update({ status: 'declined', senior_outcome: 'cancelled' }).eq('id', r.id); loadMyReqs(); });
        c.appendChild(b);
      } else if (mrTab === 'history' && r.status === 'completed') {
        if (revMap.has(r.id)) {
          const doneTag = document.createElement('span');
          doneTag.className = 'inline-block rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-black text-[#0A4D68]';
          doneTag.textContent = `⭐ تم التقييم (${revMap.get(r.id)}/5)`;
          c.appendChild(doneTag);
        } else {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'rounded-xl bg-[#0A4D68] px-3 py-1.5 text-xs font-black text-white'; b.textContent = '⭐ قيّم الآن';
          b.addEventListener('click', async () => {
            $('myReqsModal').classList.add('hidden');
            try { localStorage.removeItem('cg_v2_skip_rev_' + r.id); } catch (_) {}
            switchTab('home');
            await loadVisitBanner(r.id);
            const vb = $('visitStatusBox');
            if (vb && !vb.classList.contains('hidden')) vb.scrollIntoView({ behavior: 'smooth', block: 'center' });
            else window.scrollTo({ top: 0, behavior: 'smooth' });
          });
          c.appendChild(b);
        }
      }
      box.appendChild(c);
    });
  }

  async function loadMyReqs() {
    syncMrTabs();
    const box = $('mrList');
    const cKey = 'cg_v2_mr_cache_' + (user ? user.id : '');
    if (!mrLoadedOnce) {
      try {
        const raw = JSON.parse(localStorage.getItem(cKey) || 'null');
        if (raw && Array.isArray(raw.rows)) {
          cachedMrRows = raw.rows;
          cachedMrRevMap = new Map(raw.revs || []);
          mrLoadedOnce = true;
        }
      } catch (_) {}
    }
    if (mrLoadedOnce) renderMyReqs();
    else { box.textContent = '⏳ جاري التحميل...'; }
    const { data: rows } = await S.client
      .from('nurse_visit_requests')
      .select('id, status, care_reason, accepted_by_name, nurse_name, created_at, accepted_at, completed_at')
      .eq('requester_user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(30);
    cachedMrRows = rows || [];
    const compIds = cachedMrRows.filter((r) => r.status === 'completed').map((r) => r.id);
    const revMap = new Map();
    if (compIds.length) {
      const { data: revs } = await S.client.from('nurse_reviews').select('visit_request_id, rating').in('visit_request_id', compIds);
      (revs || []).forEach((rv) => revMap.set(rv.visit_request_id, rv.rating));
    }
    cachedMrRevMap = revMap;
    mrLoadedOnce = true;
    try { localStorage.setItem(cKey, JSON.stringify({ rows: cachedMrRows, revs: Array.from(revMap.entries()) })); } catch (_) {}
    renderMyReqs();
  }

  // Direct Messages
  async function loadDirectMessages() {
    if (!seniorId) return;
    const qCh = dmChannel === 'nurse' ? ['nurse'] : ['family'];
    await S.purgeExpiredChatMessages(seniorId, qCh[0]);
    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { data } = await S.client.from('care_direct_messages').select('*').eq('senior_id', seniorId).in('channel', qCh).gte('created_at', since24h).order('created_at', { ascending: true }).limit(50);
    const box = $('dmList'); box.replaceChildren();
    const note = document.createElement('p');
    note.className = 'text-center text-[10px] font-bold text-[#4A657A] pb-1';
    note.textContent = S.getLang() === 'fr' ? '🕒 Messages effacés automatiquement après 24h' : '🕒 تُمسح الرسائل تلقائياً بعد 24 ساعة';
    box.appendChild(note);
    (data || []).forEach((m) => box.appendChild(S.renderChatMessageEl(m, user.id)));
    box.scrollTop = box.scrollHeight;
  }

  async function loadApprovedFamilyBadge() {
    const el = $('heroFamBadge');
    if (!el || !seniorId) return;
    const isFr = S.getLang() === 'fr';
    try {
      const { data } = await S.client
        .from('senior_care_links')
        .select('requester_name, care_category')
        .eq('senior_id', seniorId)
        .eq('role_type', 'family')
        .eq('status', 'approved');
      if (data && data.length) {
        const names = data.map((x) => (x.requester_name || '').trim()).filter(Boolean);
        const uniq = Array.from(new Set(names));
        el.className = 'mt-2 w-full rounded-xl border border-emerald-300 bg-emerald-50 px-1.5 py-1 text-center text-[10px] font-black text-[#0A4D68] leading-tight break-words';
        el.textContent = (isFr ? '👨‍👩‍👧 Lié à la famille' : '👨‍👩‍👧 مرتبط بالعائلة') + (uniq.length ? (': ' + uniq.slice(0, 2).join('، ')) : ' ✓');
      } else {
        el.className = 'mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-1.5 py-1 text-center text-[10px] font-black text-[#4A657A] leading-tight break-words';
        el.textContent = isFr ? 'Non lié à une famille' : 'غير مرتبط بعائلة';
      }
    } catch (_) {}
  }

  // Pending Care Links
  async function loadPendingLinks() {
    if (!seniorId) return;
    const { data: rawLinks } = await S.client.from('senior_care_links').select('id, role_type, requester_name, requester_user_id').eq('senior_id', seniorId).eq('status', 'pending');
    let data = rawLinks || [];
    const nurseUids = data.filter((l) => l.role_type === 'nurse' && l.requester_user_id).map((l) => l.requester_user_id);
    if (nurseUids.length) {
      const { data: npRows } = await S.client.from('nurse_profiles').select('user_id, is_banned, suspended_until').in('user_id', nurseUids);
      const blockedSet = new Set((npRows || []).filter((n) => n.is_banned || (n.suspended_until && new Date(n.suspended_until).getTime() > Date.now())).map((n) => n.user_id));
      data = data.filter((l) => !(l.role_type === 'nurse' && blockedSet.has(l.requester_user_id)));
    }
    const box = $('pendingLinksBox'), list = $('pendingLinksList');
    if (!data || !data.length) { box.classList.add('hidden'); return; }
    list.replaceChildren();
    data.forEach((lk) => {
      const row = document.createElement('div'); row.className = 'flex items-center justify-between gap-2 rounded-xl bg-white p-2.5 text-xs font-black';
      const lbl = document.createElement('span'); lbl.textContent = lk.role_type === 'nurse' ? ('🩺 طلب ربط من ممرض' + (lk.requester_name ? ': ' + lk.requester_name : '')) : ('👨‍👩‍👧 طلب ربط من العائلة' + (lk.requester_name ? ': ' + lk.requester_name : ''));
      const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'rounded-lg bg-[#0A4D68] px-3 py-1 text-white'; ok.textContent = 'قبول ✓';
      ok.addEventListener('click', async () => { await S.client.from('senior_care_links').update({ status: 'approved' }).eq('id', lk.id); loadPendingLinks(); loadApprovedFamilyBadge(); loadMedDelegation(); });
      row.append(lbl, ok); list.appendChild(row);
    });
    box.classList.remove('hidden');
  }

  async function loadMedDelegation() {
    if (!seniorId || !S.client) return;
    const isFr = S.getLang() === 'fr';
    const list = $('medDelegList');
    const arch = $('medDelegArchive');
    if (!list) return;
    const fmtDt = (iso) => {
      if (!iso) return '—';
      try { return new Date(iso).toLocaleString(isFr ? 'fr-TN' : 'ar-TN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch (_) { return String(iso); }
    };
    let { data: famLinks, error } = await S.client
      .from('senior_care_links')
      .select('id, requester_user_id, requester_name, requester_phone, can_edit_meds, med_delegated_at')
      .eq('senior_id', seniorId)
      .eq('role_type', 'family')
      .eq('status', 'approved')
      .order('created_at', { ascending: true });
    if (error) {
      ({ data: famLinks } = await S.client
        .from('senior_care_links')
        .select('id, requester_user_id, requester_name, requester_phone')
        .eq('senior_id', seniorId)
        .eq('role_type', 'family')
        .eq('status', 'approved'));
    }
    const rows = famLinks || [];
    list.replaceChildren();
    if (!rows.length) {
      const emp = document.createElement('p');
      emp.className = 'text-xs font-bold text-[#4A657A]';
      emp.textContent = isFr ? 'Aucun membre de la famille approuvé pour le moment.' : 'لا يوجد أفراد عائلة مقبولون بعد. عند قبول قريب سيظهر هنا.';
      list.appendChild(emp);
    } else {
      const currentDel = rows.find((r) => r.can_edit_meds);
      rows.forEach((r) => {
        const isDel = !!r.can_edit_meds;
        const card = document.createElement('div');
        card.className = isDel
          ? 'flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-emerald-400 bg-emerald-50 p-2.5 text-xs'
          : 'flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#CFE3F5] bg-white p-2.5 text-xs';
        const info = document.createElement('div');
        info.className = 'min-w-0 flex-1 space-y-0.5';
        const nm = document.createElement('p');
        nm.className = 'font-black text-[#0B2538]';
        nm.textContent = `👨‍👩‍👧 ${r.requester_name || 'قريب'}` + (r.requester_phone ? ` (${r.requester_phone})` : '');
        info.appendChild(nm);
        if (isDel) {
          const st = document.createElement('p');
          st.className = 'text-[11px] font-extrabold text-[#0A4D68]';
          st.textContent = (isFr ? '✅ Délégué médicaments • Depuis: ' : '✅ مفوَّض بتعديل الأدوية • منذ: ') + fmtDt(r.med_delegated_at);
          info.appendChild(st);
        }
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = isDel
          ? 'shrink-0 rounded-xl border border-rose-300 bg-white px-3 py-1.5 text-[11px] font-black text-rose-800'
          : 'shrink-0 rounded-xl bg-[#0A4D68] px-3 py-1.5 text-[11px] font-black text-white';
        btn.textContent = isDel ? (isFr ? 'Révoquer' : 'إلغاء التفويض') : (isFr ? 'Déléguer 💊' : 'تفويض 💊');
        btn.addEventListener('click', async () => {
          btn.disabled = true;
          const nowIso = new Date().toISOString();
          if (isDel) {
            await S.client.from('senior_care_links').update({ can_edit_meds: false, med_delegated_at: null }).eq('id', r.id);
            await S.client.from('med_delegation_logs').insert({
              senior_id: seniorId, senior_name: (seniorProfile && seniorProfile.display_name) || '',
              delegate_link_id: r.id, delegate_user_id: r.requester_user_id,
              delegate_name: r.requester_name || '', delegate_phone: r.requester_phone || '',
              action: 'revoked', created_by: user && user.id
            });
          } else {
            if (currentDel && currentDel.id !== r.id) {
              await S.client.from('senior_care_links').update({ can_edit_meds: false, med_delegated_at: null }).eq('id', currentDel.id);
            }
            const { error: upErr } = await S.client.from('senior_care_links').update({ can_edit_meds: true, med_delegated_at: nowIso }).eq('id', r.id);
            if (upErr) { alert('⚠️ ' + upErr.message); btn.disabled = false; return; }
            await S.client.from('med_delegation_logs').insert({
              senior_id: seniorId, senior_name: (seniorProfile && seniorProfile.display_name) || '',
              delegate_link_id: r.id, delegate_user_id: r.requester_user_id,
              delegate_name: r.requester_name || '', delegate_phone: r.requester_phone || '',
              action: currentDel ? 'transferred' : 'granted',
              previous_delegate_name: currentDel ? (currentDel.requester_name || '') : null,
              created_by: user && user.id
            });
          }
          await loadMedDelegation();
        });
        card.append(info, btn);
        list.appendChild(card);
      });
    }
    if (arch) {
      const { data: logs } = await S.client
        .from('med_delegation_logs')
        .select('*')
        .eq('senior_id', seniorId)
        .order('created_at', { ascending: false })
        .limit(30);
      arch.replaceChildren();
      if (!logs || !logs.length) {
        const p = document.createElement('p');
        p.textContent = isFr ? 'Aucun historique pour le moment.' : 'لا توجد سجلات تفويض بعد.';
        arch.appendChild(p);
      } else {
        logs.forEach((lg) => {
          const row = document.createElement('div');
          row.className = 'border-b border-[#E3EFFB] pb-1 last:border-0';
          const actTxt = lg.action === 'granted' ? '✅ منح تفويض' : (lg.action === 'transferred' ? `🔄 نقل تفويض (من ${lg.previous_delegate_name || '—'})` : '❌ إلغاء تفويض');
          row.textContent = `${actTxt} ← ${lg.delegate_name || 'قريب'} • 🕒 ${fmtDt(lg.created_at)}`;
          arch.appendChild(row);
        });
      }
    }
  }

  // Export Printable Health Report
  $('exportReportBtn').addEventListener('click', () => {
    const p = seniorProfile || {};
    const rows = meds.map((m) => `<tr><td>${m.name}</td><td>${m.dosage || ''}</td><td>${takenMap.has(m.id) ? '✓ تم التناول' : '⏳ لم يُؤخذ'}</td></tr>`).join('');
    const htmlDoc = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><title>التقرير الصحي — SoinsDar</title><style>body{font-family:sans-serif;background:#F2F8FF;padding:20px;color:#0B2538}.s{max-width:700px;margin:auto;background:#FFFFFF;padding:24px;border-radius:18px;border:1px solid #CFE3F5}table{width:100%;border-collapse:collapse}th,td{border:1px solid #CFE3F5;padding:8px;text-align:right}th{background:#E8F4FD}</style></head><body><div class="s"><button onclick="window.print()">🖨️ طباعة / PDF</button><h1>التقرير الصحي — ${p.display_name || 'المسنّ'}</h1><p>فصيلة الدم: ${p.blood_type || '-'} | الحساسية: ${p.allergies || '-'} | الأمراض: ${p.conditions || '-'}</p><h3>الأدوية</h3><table><tr><th>الدواء</th><th>الموعد</th><th>الحالة</th></tr>${rows}</table></div></body></html>`;
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([htmlDoc], { type: 'text/html;charset=utf-8' })); a.download = 'careguard-report.html'; a.click();
  });

  // Wiring
  let editingPillMedId = null;
  if ($('newMedPillPhotoBtn') && $('newMedPillPhotoInp')) {
    $('newMedPillPhotoBtn').addEventListener('click', () => $('newMedPillPhotoInp').click());
    $('newMedPillPhotoInp').addEventListener('change', async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      $('newMedPillPhotoBtn').textContent = '⏳...';
      pendingNewPillPhoto = await compressPillImg(f);
      try { e.target.value = ''; } catch (_) {}
      $('newMedPillPhotoBtn').textContent = pendingNewPillPhoto ? '📷 ✓' : '📷 حبة';
      if (!pendingNewPillPhoto) alert(S.getLang() === 'fr' ? '⚠️ Impossible de lire cette image.' : '⚠️ تعذر قراءة هذه الصورة — جرب صورة أخرى.');
    });
  }
  if ($('editMedPillPhotoInp')) {
    $('editMedPillPhotoInp').addEventListener('change', async (e) => {
      const f = e.target.files && e.target.files[0];
      const targetId = editingPillMedId;
      editingPillMedId = null;
      if (!f || !targetId) return;
      const isFr = S.getLang() === 'fr';
      const url = await compressPillImg(f);
      try { e.target.value = ''; } catch (_) {}
      if (!url) return alert(isFr ? '⚠️ Impossible de lire cette image.' : '⚠️ تعذر قراءة هذه الصورة — جرب صورة أخرى.');
      const _actor = (seniorProfile && seniorProfile.display_name) || 'المسنّ';
      let { error } = await S.client.from('medications').update({ pill_image_url: url, updated_by_name: _actor, updated_by_role: 'senior', updated_at: new Date().toISOString() }).eq('id', targetId);
      if (error && /updated_by_|updated_at|schema cache/i.test(error.message || '')) { ({ error } = await S.client.from('medications').update({ pill_image_url: url }).eq('id', targetId)); }
      if (error) return alert('⚠️ ' + error.message);
      saveLocalPillImg(targetId, url);
      const medObj = meds.find((x) => x.id === targetId);
      if (medObj) { medObj.pill_image_url = url; medObj.updated_by_name = (seniorProfile && seniorProfile.display_name) || 'المسنّ'; medObj.updated_by_role = 'senior'; logMedChange(targetId, medObj.name, 'photo', 'تحديث صورة الحبة'); }
      renderMeds();
      alert(isFr ? '✓ Photo enregistrée !' : '✓ تم حفظ صورة الحبة بنجاح!');
    });
  }
  if ($('pillPhotoToggleBtn')) {
    $('pillPhotoToggleBtn').addEventListener('click', async () => {
      const next = !isPillPhotosEnabled();
      try { localStorage.setItem('cg_v2_show_pill_photos', next ? '1' : '0'); } catch (_) {}
      if (seniorProfile) seniorProfile.show_pill_photos = next;
      syncPillPhotoToggleUI();
    syncMedAutoModeUI();
      renderMeds();
      if (seniorId) {
        try { await S.client.from('senior_profiles').update({ show_pill_photos: next }).eq('id', seniorId); } catch (_) {}
      }
    });
  }
  $('navHome').addEventListener('click', () => switchTab('home'));
  $('navMeds').addEventListener('click', () => switchTab('meds'));
  $('navAppts').addEventListener('click', () => switchTab('appts'));
  $('tileAppts').addEventListener('click', () => switchTab('appts'));
  $('navMsgs').addEventListener('click', () => switchTab('msgs'));
  $('navSet').addEventListener('click', () => switchTab('settings'));
  $('tileMeds').addEventListener('click', () => switchTab('meds'));
  $('tileMsgs').addEventListener('click', () => switchTab('msgs'));
  $('tileFindNurse').addEventListener('click', openFindNurse);
  $('tileSos').addEventListener('click', () => $('sosModal').classList.remove('hidden'));
  $('closeSosBtn').addEventListener('click', () => $('sosModal').classList.add('hidden'));
  $('closeFindNurseBtn').addEventListener('click', () => $('findNurseModal').classList.add('hidden'));
  $('fnBroadcastBtn').addEventListener('click', () => sendVisitReq('open', null, null));
  $('openMyReqsBtn').addEventListener('click', () => { $('myReqsModal').classList.remove('hidden'); loadMyReqs(); });
  $('closeMyReqsBtn').addEventListener('click', () => $('myReqsModal').classList.add('hidden'));
  $('mrTabAct').addEventListener('click', () => { mrTab = 'active'; renderMyReqs(); });
  $('mrTabAcc').addEventListener('click', () => { mrTab = 'accepted'; renderMyReqs(); });
  $('mrTabHist').addEventListener('click', () => { mrTab = 'history'; renderMyReqs(); });
  $('chFamBtn').addEventListener('click', () => { dmChannel = 'family'; $('chFamBtn').className = 'rounded-xl bg-[#0A4D68] px-3 py-2 text-xs font-black text-white'; $('chNurseBtn').className = 'rounded-xl px-3 py-2 text-xs font-black text-[#334E63]'; loadDirectMessages(); });
  $('chNurseBtn').addEventListener('click', () => { dmChannel = 'nurse'; $('chNurseBtn').className = 'rounded-xl bg-[#0A4D68] px-3 py-2 text-xs font-black text-white'; $('chFamBtn').className = 'rounded-xl px-3 py-2 text-xs font-black text-[#334E63]'; loadDirectMessages(); });

  $('checkInBtn').addEventListener('click', async () => {
    if (!seniorId) return;
    const isFr = S.getLang() === 'fr';
    const fb = $('checkInFeedback');
    const { error } = await S.client.from('safety_checkins').insert({ senior_id: seniorId });
    if (error) {
      fb.className = 'rounded-3xl border-2 border-rose-500 bg-rose-600 px-5 py-4 text-center text-base font-black text-white shadow-lg';
      fb.textContent = isFr ? '⚠️ Échec d\'envoi — vérifiez votre connexion !' : '⚠️ تعذر إرسال الطمأنة — تحقق من الإنترنت وحاول مجدداً!';
      fb.classList.remove('hidden');
      return;
    }
    const nowIso = new Date().toISOString();
    try { localStorage.setItem('cg_v2_last_checkin_' + seniorId, nowIso); } catch (_) {}
    $('lastCheckInTxt').textContent = formatCheckInText(nowIso);
    const _tNow = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    fb.className = 'rounded-3xl border-2 border-emerald-500 bg-emerald-600 px-5 py-4 text-center text-base font-black text-white shadow-lg';
    fb.textContent = isFr ? `✅ Confirmation « Je vais bien » envoyée à votre famille ! (${_tNow})` : `✅ تم إرسال طمأنة «أنا بخير» بنجاح إلى عائلتك! (${_tNow})`;
    fb.classList.remove('hidden');
  });

  $('copyCodeBtn').addEventListener('click', () => {
    if (navigator.clipboard) navigator.clipboard.writeText($('myCodeTxt').textContent).catch(() => {});
    $('checkInFeedback').textContent = '✓ تم نسخ الرمز: ' + $('myCodeTxt').textContent;
    $('checkInFeedback').classList.remove('hidden');
  });

  // Prescription / Medicine Box Photo Scanner (via Supabase gemini-proxy)
  let pendingRxDataUrl = '';
  function compressRxImage(dataUrl, maxDim = 560, quality = 0.68) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  }
  function detectFreqFromName(name) {
    const m = String(name || '').match(/(?:x|\*)\s*([234])\s*(?:\/\s*j)?|\b([234])\s*(?:fois|\/?j)\b/i);
    return m ? Number(m[1] || m[2]) : 1;
  }
  function getDoseTimesForFreq(freq, baseTime) {
    const f = Number(freq) || 1;
    if (f === 2) return ['08:00', '20:00'];
    if (f === 3) return ['08:00', '14:00', '20:00'];
    if (f === 4) return ['08:00', '12:00', '16:00', '20:00'];
    return [baseTime || '08:00'];
  }

  $('rxPhotoInput').addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      pendingRxDataUrl = String(reader.result || '');
      $('rxPhotoPreview').src = pendingRxDataUrl;
      $('rxPhotoPreviewWrap').classList.remove('hidden');
      $('rxExtractedWrap').classList.add('hidden');
      $('rxPhotoStatus').classList.add('hidden');
    };
    reader.readAsDataURL(f);
    e.target.value = '';
  });

  $('rxClearPhotoBtn').addEventListener('click', () => {
    pendingRxDataUrl = '';
    $('rxPhotoPreview').src = '';
    $('rxPhotoPreviewWrap').classList.add('hidden');
    $('rxExtractedWrap').classList.add('hidden');
    $('rxPhotoStatus').classList.add('hidden');
  });

  $('rxAnalyzeBtn').addEventListener('click', async () => {
    const isFr = S.getLang() === 'fr';
    const st = $('rxPhotoStatus');
    st.classList.remove('hidden');
    if (!pendingRxDataUrl) return;
    st.textContent = isFr ? '⏳ Lecture de la photo en cours...' : '⏳ جاري قراءة الصورة واستخراج الأدوية...';
    try {
      const compressed = await compressRxImage(pendingRxDataUrl, 560, 0.68);
      const b64 = compressed.split(',')[1] || '';
      const mime = (compressed.match(/^data:([^;]+);/) || [])[1] || 'image/jpeg';
      const invokeOcr = () => S.client.functions.invoke('gemini-proxy', {
        body: {
          prompt: 'List each medication and dose on a separate line formatted exactly as: Name Dose | HH:MM (use 08:00 if time is not shown, no bullets or extra text).',
          imageBase64: b64,
          mimeType: mime
        }
      });
      let { data, error } = await invokeOcr();
      if (error || !(data && data.text)) {
        await new Promise((res) => setTimeout(res, 500));
        ({ data, error } = await invokeOcr());
      }
      if (error) {
        let detail = error.message || '';
        try {
          if (error.context && typeof error.context.json === 'function') {
            const j = await error.context.json();
            if (j && j.error) detail = j.error;
          }
        } catch (_) {}
        throw new Error(detail || (isFr ? 'Service temporairement indisponible — réessayez' : 'تعذرت قراءة الوصفة مؤقتاً — أعد المحاولة'));
      }
      const ans = (data && typeof data.text === 'string') ? data.text.trim() : '';
      if (!ans) throw new Error(isFr ? 'Aucun médicament détecté.' : 'لم يتم العثور على أدوية واضحة في الصورة.');
      const lines = ans.split(/\n+/).map((x) => x.replace(/^[-*•\d.)\s]+/, '').trim()).filter(Boolean).slice(0, 15);
      const listEl = $('rxExtractedList');
      listEl.replaceChildren();
      lines.forEach((ln) => {
        const [nmPart, tmPart] = ln.split('|').map((z) => (z || '').trim());
        const nmVal = nmPart || ln;
        const tmVal = /^\d{2}:\d{2}$/.test(tmPart) ? tmPart : '08:00';
        const autoFreq = detectFreqFromName(nmVal);
        const row = document.createElement('div');
        row.className = 'flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-2.5 py-2 border border-violet-200 text-xs font-bold text-[#0B2538]';
        const left = document.createElement('div');
        left.className = 'flex items-center gap-2 min-w-0 flex-1';
        const cb = document.createElement('input');
        cb.type = 'checkbox'; cb.checked = true;
        cb.className = 'rx-item-cb h-4 w-4 shrink-0 accent-violet-700';
        cb.dataset.name = nmVal; cb.dataset.time = tmVal; cb.dataset.freq = String(autoFreq);
        const txtIn = document.createElement('input');
        txtIn.type = 'text'; txtIn.value = nmVal; txtIn.dir = 'auto';
        txtIn.className = 'min-w-0 flex-1 rounded-lg border border-violet-200 bg-[#F2F8FF] px-2 py-1 text-xs font-bold text-[#0B2538]';
        txtIn.addEventListener('input', () => { cb.dataset.name = txtIn.value.trim(); });
        left.append(cb, txtIn);
        const fSel = document.createElement('select');
        fSel.className = 'rounded-lg border border-[#C2DBF0] bg-[#F2F8FF] px-2 py-1 text-xs font-extrabold';
        [1, 2, 3, 4].forEach((n) => {
          const o = document.createElement('option');
          o.value = String(n);
          o.textContent = isFr ? (n + 'x/j') : (n === 1 ? 'مرة/يوم' : (n === 2 ? 'مرتان/يوم' : n + ' مرات/يوم'));
          if (n === autoFreq) o.selected = true;
          fSel.appendChild(o);
        });
        fSel.addEventListener('change', () => { cb.dataset.freq = fSel.value; });
        row.append(left, fSel);
        listEl.appendChild(row);
      });
      if (lines[0]) {
        const [n0, t0] = lines[0].split('|').map((z) => (z || '').trim());
        $('newMedName').value = n0 || '';
        if (/^\d{2}:\d{2}$/.test(t0)) $('newMedTime').value = t0;
      }
      $('rxPhotoPreviewWrap').classList.add('hidden'); $('rxExtractedWrap').classList.remove('hidden'); $('rxExtractedWrap').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      st.textContent = isFr ? `✓ ${lines.length} médicament(s) détecté(s) !` : `✓ تم استخراج ${lines.length} دواء بنجاح!`;
    } catch (err) {
      st.textContent = '⚠️ ' + (err.message || (isFr ? 'Erreur de lecture' : 'تعذرت قراءة الصورة'));
    }
  });

  $('rxSaveAllBtn').addEventListener('click', async () => {
    if (!seniorId) return;
    const isFr = S.getLang() === 'fr';
    const checked = Array.from(document.querySelectorAll('.rx-item-cb:checked'));
    if (!checked.length) return;
    const rows = [];
    checked.forEach((cb) => {
      const nm = cb.dataset.name || '';
      const freq = Number(cb.dataset.freq || 1);
      const times = getDoseTimesForFreq(freq, cb.dataset.time || '08:00');
      times.forEach((tm, idx) => {
        rows.push({
          senior_id: seniorId,
          name: times.length > 1 ? `${nm} (${idx + 1}/${times.length})` : nm,
          dosage: tm
        });
      });
    });
    if (!rows.length) return;
    const filteredRows = filterDuplicateMedRows(rows, meds, isFr);
    if (!filteredRows || !filteredRows.length) return;
    const { error } = await S.client.from('medications').insert(filteredRows);
    if (error) {
      $('rxPhotoStatus').classList.remove('hidden');
      $('rxPhotoStatus').textContent = '⚠️ ' + error.message;
      return;
    }
    pendingRxDataUrl = '';
    $('rxPhotoPreviewWrap').classList.add('hidden');
    $('rxExtractedWrap').classList.add('hidden');
    $('newMedName').value = '';
    await loadMeds();
  });

  if ($('apptDateIn')) {
    const defD = new Date();
    if (defD.getHours() >= 18) defD.setDate(defD.getDate() + 1);
    $('apptDateIn').value = S.getLocalDateStr(defD);
  }
  $('addApptBtn').addEventListener('click', async () => {
    const isFr = S.getLang() === 'fr';
    const msgEl = $('apptSaveMsg');
    if (!seniorId) {
      if (msgEl) {
        msgEl.className = 'text-center text-xs font-extrabold text-rose-800';
        msgEl.textContent = isFr ? '⏳ Chargement du profil...' : '⏳ جاري تحميل ملف المسنّ، حاول بعد لحظة.';
        msgEl.classList.remove('hidden');
      }
      return;
    }
    const apptType = $('apptTypeSel').value;
    const typeMeta = APPT_META[apptType] || APPT_META.doctor;
    const title = ($('apptTitleIn').value || '').trim();
    const locVal = ($('apptLocIn').value || '').trim();
    if (!title || !locVal) {
      if (msgEl) {
        msgEl.className = 'rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-center text-xs font-black text-rose-900';
        msgEl.textContent = isFr
          ? '⚠️ Saisissez le nom du médecin/examen ET le lieu (obligatoires).'
          : '⚠️ يرجى إدخال اسم الطبيب/الفحص والمكان/المصحة قبل الحفظ.';
        msgEl.classList.remove('hidden');
      }
      return;
    }
    const dtStr = $('apptDateIn').value;
    const tmStr = $('apptTimeIn').value || '09:00';
    if (!dtStr) return alert(isFr ? 'Choisissez la date du rendez-vous.' : 'يرجى اختيار تاريخ الموعد.');
    const btn = $('addApptBtn');
    const orig = btn.textContent;
    btn.disabled = true;
    btn.textContent = isFr ? '⏳ Enregistrement...' : '⏳ جاري الحفظ...';
    const apptIso = new Date(`${dtStr}T${tmStr}:00`).toISOString();
    const { error } = await S.client.from('medical_appointments').insert({
      senior_id: seniorId,
      appt_type: $('apptTypeSel').value,
      title,
      location: ($('apptLocIn').value || '').trim() || null,
      appt_at: apptIso,
      fasting_required: !!$('apptFastingChk').checked,
      status: 'upcoming',
      created_by: user.id
    });
    btn.disabled = false;
    btn.textContent = orig;
    if (error) {
      if (msgEl) {
        msgEl.className = 'text-center text-xs font-extrabold text-rose-800';
        msgEl.textContent = '⚠️ ' + error.message;
        msgEl.classList.remove('hidden');
      }
      return alert('⚠️ ' + error.message);
    }
    $('apptTitleIn').value = '';
    $('apptLocIn').value = '';
    $('apptFastingChk').checked = false;
    if (msgEl) {
      msgEl.className = 'text-center text-xs font-extrabold text-[#0A4D68]';
      msgEl.textContent = isFr ? '✅ Rendez-vous enregistré !' : '✅ تم حفظ الموعد الطبي بنجاح!';
      msgEl.classList.remove('hidden');
      setTimeout(() => msgEl.classList.add('hidden'), 3500);
    }
    await loadAppts();
  });

  $('addMedBtn').addEventListener('click', async () => {
    const nm = ($('newMedName').value || '').trim();
    if (!nm) { alert(S.getLang() === 'fr' ? 'Écrivez le nom du médicament d\'abord.' : 'يرجى كتابة اسم الدواء أولاً.'); return; }
    if (!seniorId) return;
    const freq = Number($('newMedFreq').value || 1);
    const times = freq === 2 ? ['08:00', '20:00'] : (freq === 3 ? ['08:00', '14:00', '20:00'] : (freq === 4 ? ['08:00', '12:00', '16:00', '20:00'] : [$('newMedTime').value || '08:00']));
    const stkRaw = ($('newMedStock') && $('newMedStock').value || '').trim();
    const stkVal = stkRaw !== '' && Number.isFinite(parseInt(stkRaw, 10)) && parseInt(stkRaw, 10) >= 0 ? parseInt(stkRaw, 10) : null;
    const rows = times.map((t, i) => {
      const _actor = (seniorProfile && seniorProfile.display_name) || 'المسنّ'; const o = { senior_id: seniorId, name: times.length > 1 ? `${nm} (${i + 1}/${times.length})` : nm, dosage: t, added_by_name: _actor, added_by_role: 'senior', updated_by_name: _actor, updated_by_role: 'senior', updated_at: new Date().toISOString() };
      if (pendingNewPillPhoto) o.pill_image_url = pendingNewPillPhoto;
      if (stkVal !== null) o.stock_count = stkVal;
      return o;
    });
    const dedupRows = filterDuplicateMedRows(rows, meds, S.getLang() === 'fr');
    if (!dedupRows || !dedupRows.length) return;
    let insRes = await S.client.from('medications').insert(dedupRows).select('id');
    let medErr = insRes.error;
    if (medErr && /pill_image_url|stock_count|added_by_|updated_by_|updated_at|schema cache/i.test(medErr.message || '')) {
      const msgTxt = medErr.message || '';
      const cleanRows = dedupRows.map((r) => {
        const c = { ...r };
        if (/pill_image_url/i.test(msgTxt)) delete c.pill_image_url;
        if (/stock_count/i.test(msgTxt)) delete c.stock_count;
        if (/added_by_|updated_by_|updated_at|schema cache/i.test(msgTxt)) { delete c.added_by_name; delete c.added_by_role; delete c.updated_by_name; delete c.updated_by_role; delete c.updated_at; }
        if (/schema cache/i.test(msgTxt) && !/pill_image_url|stock_count|added_by_|updated_by_/i.test(msgTxt)) {
          delete c.pill_image_url; delete c.stock_count;
        }
        return c;
      });
      insRes = await S.client.from('medications').insert(cleanRows).select('id');
      medErr = insRes.error;
    }
    if (medErr) { alert('⚠️ ' + medErr.message); return; }
    if (insRes && Array.isArray(insRes.data)) { insRes.data.forEach((r) => { if (r && r.id) { if (pendingNewPillPhoto) saveLocalPillImg(r.id, pendingNewPillPhoto); logMedChange(r.id, nm, 'added', times.join(', ')); } }); }
    $('newMedName').value = '';
    if ($('newMedStock')) $('newMedStock').value = '';
    pendingNewPillPhoto = '';
    if ($('newMedPillPhotoBtn')) $('newMedPillPhotoBtn').textContent = '📷 حبة';
    loadMeds();
  });

// === Merged senior-ui ===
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
