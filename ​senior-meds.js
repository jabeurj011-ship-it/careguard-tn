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
      if (active[0].status !== 'accepted') {
        const cb = document.createElement('button'); cb.type = 'button';
        cb.className = 'mt-1 rounded-xl border border-rose-300 bg-rose-50 px-3 py-1 text-xs font-black text-rose-900';
        cb.textContent = '✕ إلغاء الطلب الحالي';
        cb.addEventListener('click', async () => {
          await S.client.from('nurse_visit_requests').update({ status: 'declined', senior_outcome: 'cancelled' }).eq('id', active[0].id);
          st.textContent = '✓ تم إلغاء الطلب السابق، يمكنك الإرسال الآن.';
        });
        st.appendChild(cb);
      }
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