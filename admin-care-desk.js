/* SoinsDar — الوحدة 1 (معزولة): مكتب التذكير الهاتفي اليدوي في لوحة الإدارة */
(function () {
  'use strict';

  var DESK_TAB_ID = 'admCallDeskTabBtn';
  var isDeskActive = false;

  function $(id) { return document.getElementById(id); }

  function fmtDt(iso) {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleString('ar-TN', {
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit'
      });
    } catch (_) { return String(iso); }
  }

  function cleanPhone(raw) {
    return String(raw || '').replace(/[^\d+]/g, '');
  }

  function cleanWaPhone(raw) {
    var d = String(raw || '').replace(/\D+/g, '').replace(/^00+/, '');
    if (!d) return '';
    if (d.length === 8) d = '216' + d;
    return d;
  }

  function showAdmToast(msg) {
    var t = $('admToast');
    if (!t) return;
    t.textContent = msg;
    t.classList.remove('hidden');
    setTimeout(function () { try { t.classList.add('hidden'); } catch (_) {} }, 3800);
  }

  function setTabButtonState(active) {
    var btn = $(DESK_TAB_ID);
    if (!btn) return;
    isDeskActive = !!active;
    if (active) {
      document.querySelectorAll('[data-adm-tab]').forEach(function (b) {
        b.className = 'rounded-xl text-[#334E63] py-2 text-xs font-extrabold';
      });
      btn.className = 'rounded-xl bg-[#0A4D68] text-white py-2 text-xs font-black';
    } else {
      btn.className = 'rounded-xl text-[#334E63] py-2 text-xs font-extrabold';
    }
  }

  function injectTabButton() {
    if ($(DESK_TAB_ID)) return $(DESK_TAB_ID);
    var firstTab = document.querySelector('[data-adm-tab]');
    if (!firstTab || !firstTab.parentElement) return null;

    var btn = document.createElement('button');
    btn.id = DESK_TAB_ID;
    btn.type = 'button';
    btn.className = 'rounded-xl text-[#334E63] py-2 text-xs font-extrabold';
    btn.textContent = '📞 التذكير الهاتفي';
    firstTab.parentElement.appendChild(btn);
    return btn;
  }

  async function renderCallDesk() {
    var box = $('admList');
    var S = (window.CG_SHARED || window.CareGuard);
    if (!box || !S || !S.client) return;

    box.replaceChildren();
    var loading = document.createElement('div');
    loading.className = 'cg-card p-4 text-center text-xs font-black text-[#0A4D68]';
    loading.textContent = '⏳ جاري تحميل قائمة المرضى المشتركين في التذكير الهاتفي...';
    box.appendChild(loading);

    try {
      var user = await S.getSessionUser();
      var srRes = await S.client
        .from('senior_profiles')
        .select('id, display_name, senior_phone, emergency_phone, home_address, conditions, call_reminder_enabled, call_reminder_enabled_at, call_reminder_last_by_admin_at')
        .eq('call_reminder_enabled', true)
        .order('call_reminder_enabled_at', { ascending: false })
        .limit(200);

      if (srRes.error) {
        box.replaceChildren();
        var errCard = document.createElement('div');
        errCard.className = 'cg-card p-4 text-xs font-black text-rose-700';
        errCard.textContent = /call_reminder_enabled/i.test(srRes.error.message || '')
          ? '⚠️ يرجى تنفيذ ملف careguard_admin_call_reminder.sql في Supabase أولاً لتفعيل هذه القائمة.'
          : ('⚠️ خطأ في التحميل: ' + srRes.error.message);
        box.appendChild(errCard);
        return;
      }

      var seniors = srRes.data || [];
      if (!seniors.length) {
        box.replaceChildren();
        var empty = document.createElement('div');
        empty.className = 'cg-card p-4 text-center text-xs font-bold text-[#4A657A]';
        empty.textContent = 'لا يوجد مرضى مفعّلون لخدمة التذكير الهاتفي حالياً. يظهر هنا فقط من فعّل الخدمة بعد تسجيل أدويته.';
        box.appendChild(empty);
        return;
      }

      var ids = seniors.map(function (s) { return s.id; });
      var medsRes = await S.client
        .from('medications')
        .select('id, senior_id, name, dosage, is_active')
        .in('senior_id', ids);

      var apptsRes = await S.client
        .from('medical_appointments')
        .select('id, senior_id, title, location, appt_at, fasting_required, status')
        .in('senior_id', ids)
        .eq('status', 'upcoming')
        .order('appt_at', { ascending: true });

      var medsBySenior = {};
      (medsRes.data || []).forEach(function (m) {
        if (m.is_active === false) return;
        if (!medsBySenior[m.senior_id]) medsBySenior[m.senior_id] = [];
        medsBySenior[m.senior_id].push(m);
      });

      var apptsBySenior = {};
      (apptsRes.data || []).forEach(function (a) {
        if (!apptsBySenior[a.senior_id]) apptsBySenior[a.senior_id] = [];
        apptsBySenior[a.senior_id].push(a);
      });

      var q = ($('admSearchInp') && $('admSearchInp').value || '').trim().toLowerCase();
      var filtered = seniors.filter(function (s) {
        if (!q) return true;
        var hay = [s.display_name, s.senior_phone, s.emergency_phone, s.home_address, s.conditions]
          .filter(Boolean).join(' ').toLowerCase();
        return hay.includes(q);
      });

      box.replaceChildren();
      if (!filtered.length) {
        var noMatch = document.createElement('div');
        noMatch.className = 'cg-card p-4 text-center text-xs font-bold text-[#4A657A]';
        noMatch.textContent = 'لا توجد نتائج مطابقة للبحث في قائمة التذكير الهاتفي.';
        box.appendChild(noMatch);
        return;
      }

      filtered.forEach(function (s) {
        var card = document.createElement('div');
        card.className = 'cg-card p-3.5 space-y-2.5 border-2 border-[#B6D8F2]';

        var top = document.createElement('div');
        top.className = 'flex items-start justify-between gap-2';

        var titleWrap = document.createElement('div');
        var nm = document.createElement('p');
        nm.className = 'text-sm font-black text-[#0B2538]';
        nm.textContent = '👴 ' + (s.display_name || 'مريض / مسنّ');
        var sub = document.createElement('p');
        sub.className = 'text-[11px] font-bold text-[#4A657A]';
        var phoneDisplay = s.senior_phone || s.emergency_phone || 'غير متوفر';
        sub.textContent = '📱 ' + phoneDisplay + (s.home_address ? ' • 📍 ' + s.home_address : '');
        titleWrap.append(nm, sub);

        var lastBdg = document.createElement('span');
        lastBdg.className = s.call_reminder_last_by_admin_at
          ? 'shrink-0 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-black text-[#0A4D68]'
          : 'shrink-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-black text-amber-900';
        lastBdg.textContent = s.call_reminder_last_by_admin_at
          ? ('✓ آخر تذكير: ' + fmtDt(s.call_reminder_last_by_admin_at))
          : '⏳ لم يُذكّر بعد';
        top.append(titleWrap, lastBdg);
        card.appendChild(top);

        // الأدوية المسجلة
        var medsList = medsBySenior[s.id] || [];
        var medsBox = document.createElement('div');
        medsBox.className = 'rounded-xl border border-[#D8E9F8] bg-[#F8FBFF] p-2.5 space-y-1';
        var medsTitle = document.createElement('p');
        medsTitle.className = 'text-xs font-black text-[#0A4D68]';
        medsTitle.textContent = '💊 الأدوية المسجّلة (' + medsList.length + ')';
        medsBox.appendChild(medsTitle);

        if (medsList.length) {
          medsList.forEach(function (m) {
            var mp = document.createElement('p');
            mp.className = 'text-[11px] font-bold text-[#243B4D]';
            mp.textContent = '• ' + m.name + (m.dosage ? (' — ' + m.dosage) : '');
            medsBox.appendChild(mp);
          });
        } else {
          var noMed = document.createElement('p');
          noMed.className = 'text-[11px] font-bold text-rose-700';
          noMed.textContent = 'لا توجد أدوية نشطة حالياً.';
          medsBox.appendChild(noMed);
        }
        card.appendChild(medsBox);

        // المواعيد القادمة
        var apptsList = apptsBySenior[s.id] || [];
        if (apptsList.length) {
          var apBox = document.createElement('div');
          apBox.className = 'rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 space-y-1';
          var apTitle = document.createElement('p');
          apTitle.className = 'text-xs font-black text-amber-950';
          apTitle.textContent = '📅 المواعيد الطبية القادمة (' + apptsList.length + ')';
          apBox.appendChild(apTitle);
          apptsList.slice(0, 4).forEach(function (a) {
            var ap = document.createElement('p');
            ap.className = 'text-[11px] font-bold text-amber-900';
            ap.textContent = '• ' + a.title + ' — ' + fmtDt(a.appt_at) + (a.location ? (' (' + a.location + ')') : '') + (a.fasting_required ? ' [صيام]' : '');
            apBox.appendChild(ap);
          });
          card.appendChild(apBox);
        }

        // أزرار الإجراءات
        var actions = document.createElement('div');
        actions.className = 'flex flex-wrap items-center gap-2 pt-1';

        var liveBtn = document.createElement('button');
        liveBtn.type = 'button';
        liveBtn.className = 'cgLiveCallCardBtn rounded-xl bg-sky-700 px-3 py-1.5 text-xs font-black text-white';
        liveBtn.textContent = '🎙️ مكالمة نت';
        liveBtn.addEventListener('click', function () {
          if (window.CgLiveCall) window.CgLiveCall.startCall(s.id, s.display_name || 'المريض');
        });
        actions.appendChild(liveBtn);

        var telNum = cleanPhone(s.senior_phone || s.emergency_phone);
        if (telNum) {
          var callA = document.createElement('a');
          callA.href = 'tel:' + telNum;
          callA.className = 'rounded-xl bg-[#0A4D68] px-3 py-1.5 text-xs font-black text-white';
          callA.textContent = '📞 اتصال هاتفي';
          actions.appendChild(callA);
        }

        var waNum = cleanWaPhone(s.senior_phone || s.emergency_phone);
        if (waNum) {
          var medSummary = medsList.map(function (m) { return m.name + (m.dosage ? ' (' + m.dosage + ')' : ''); }).join('، ');
          var waText = 'مرحباً ' + (s.display_name || '') + '، تذكير من إدارة SoinsDar بموعد أدويتك: ' + (medSummary || 'يرجى مراجعة جدول الأدوية في التطبيق.');
          var waA = document.createElement('a');
          waA.href = 'https://wa.me/' + waNum + '?text=' + encodeURIComponent(waText);
          waA.target = '_blank';
          waA.rel = 'noopener noreferrer';
          waA.className = 'rounded-xl border border-emerald-400 bg-emerald-50 px-3 py-1.5 text-xs font-black text-emerald-900';
          waA.textContent = '💬 واتساب';
          actions.appendChild(waA);
        }

        var ringBtn = document.createElement('button');
        ringBtn.type = 'button';
        ringBtn.className = 'rounded-xl border border-amber-400 bg-amber-50 px-3 py-1.5 text-xs font-black text-amber-950';
        ringBtn.textContent = '🔔 رنين عن بُعد';
        ringBtn.addEventListener('click', async function () {
          ringBtn.disabled = true;
          try {
            var firstMed = medsList[0];
            var ins = await S.client.from('med_remote_rings').insert({
              senior_id: s.id,
              medication_id: firstMed ? firstMed.id : null,
              medication_name: firstMed ? firstMed.name : 'تذكير من الإدارة',
              dosage: firstMed ? (firstMed.dosage || '') : 'حان موعد الدواء',
              triggered_by_user_id: user ? user.id : null,
              triggered_by_name: 'إدارة SoinsDar'
            });
            if (ins.error) throw ins.error;
            showAdmToast('✓ تم إرسال رنين التذكير لهاتف ' + (s.display_name || 'المريض'));
          } catch (err) {
            showAdmToast('⚠️ تعذر إرسال الرنين: ' + ((err && err.message) || 'خطأ'));
          } finally {
            ringBtn.disabled = false;
          }
        });
        actions.appendChild(ringBtn);

        var doneBtn = document.createElement('button');
        doneBtn.type = 'button';
        doneBtn.className = 'rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-black text-white';
        doneBtn.textContent = '✓ تم التذكير الآن';
        doneBtn.addEventListener('click', async function () {
          doneBtn.disabled = true;
          try {
            var nowIso = new Date().toISOString();
            var uRes = await S.client
              .from('senior_profiles')
              .update({ call_reminder_last_by_admin_at: nowIso })
              .eq('id', s.id);
            if (uRes.error) throw uRes.error;
            try {
              await S.client.from('admin_call_reminder_logs').insert({
                senior_id: s.id,
                admin_email: (user && user.email) || '',
                channel: 'phone',
                note: 'تذكير هاتفي من الإدارة'
              });
            } catch (_) {}
            showAdmToast('✓ تم توثيق التذكير لـ ' + (s.display_name || 'المريض'));
            await renderCallDesk();
          } catch (err) {
            showAdmToast('⚠️ تعذر التوثيق: ' + ((err && err.message) || 'خطأ'));
            doneBtn.disabled = false;
          }
        });
        actions.appendChild(doneBtn);

        card.appendChild(actions);
        box.appendChild(card);
      });
    } catch (err) {
      box.replaceChildren();
      var fErr = document.createElement('div');
      fErr.className = 'cg-card p-4 text-xs font-black text-rose-700';
      fErr.textContent = '⚠️ حدث خطأ غير متوقع: ' + ((err && err.message) || '');
      box.appendChild(fErr);
    }
  }

  function initDesk() {
    var btn = injectTabButton();
    if (!btn) return;

    btn.addEventListener('click', function () {
      setTabButtonState(true);
      renderCallDesk();
    });

    document.addEventListener('click', function (e) {
      if (e.target.closest('[data-adm-tab]') || e.target.closest('#admSosDeskTabBtn')) {
        setTabButtonState(false);
      }
    });

    var searchInp = $('admSearchInp');
    if (searchInp) {
      searchInp.addEventListener('input', function () {
        if (isDeskActive) renderCallDesk();
      });
    }
    var refBtn = $('admRefreshBtn');
    if (refBtn) {
      refBtn.addEventListener('click', function () {
        if (isDeskActive) setTimeout(renderCallDesk, 350);
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      try { initDesk(); } catch (_) {}
    });
  } else {
    try { initDesk(); } catch (_) {}
  }
})();