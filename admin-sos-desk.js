/* SoinsDar — الوحدة 2 (معزولة): تبويب فرز استغاثات الإدارة (طبي أم عائلي) */
(function () {
  'use strict';

  var SOS_TAB_ID = 'admSosDeskTabBtn';
  var isSosActive = false;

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

  function showAdmToast(msg) {
    var t = $('admToast');
    if (!t) return;
    t.textContent = msg;
    t.classList.remove('hidden');
    setTimeout(function () { try { t.classList.add('hidden'); } catch (_) {} }, 3800);
  }

  function setTabState(active) {
    var btn = $(SOS_TAB_ID);
    if (!btn) return;
    isSosActive = !!active;
    if (active) {
      document.querySelectorAll('[data-adm-tab], #admCallDeskTabBtn').forEach(function (b) {
        if (b !== btn) b.className = 'rounded-xl text-[#334E63] py-2 text-xs font-extrabold';
      });
      btn.className = 'rounded-xl bg-rose-700 text-white py-2 text-xs font-black';
    } else {
      btn.className = 'rounded-xl text-rose-800 py-2 text-xs font-black';
    }
  }

  function injectTabBtn() {
    if ($(SOS_TAB_ID)) return $(SOS_TAB_ID);
    var firstTab = document.querySelector('[data-adm-tab]');
    if (!firstTab || !firstTab.parentElement) return null;

    var btn = document.createElement('button');
    btn.id = SOS_TAB_ID;
    btn.type = 'button';
    btn.className = 'rounded-xl text-rose-800 py-2 text-xs font-black';
    btn.textContent = '🩺 فرز الاستغاثات';
    firstTab.parentElement.appendChild(btn);
    return btn;
  }

  var STATUS_LABEL = {
    open: '🔴 مفتوح (بانتظار المعالجة)',
    dispatched_medical: '🚑 تم التوجيه الطبي/التمريضي',
    dispatched_family: '💛 تم التوجيه العائلي',
    resolved: '✓ مغلق'
  };

  async function renderSosDesk() {
    var box = $('admList');
    var S = (window.CG_SHARED || window.CareGuard);
    if (!box || !S || !S.client) return;

    box.replaceChildren();
    var ld = document.createElement('div');
    ld.className = 'cg-card p-4 text-center text-xs font-black text-[#0A4D68]';
    ld.textContent = '⏳ جاري تحميل استغاثات الإدارة وتقييماتها...';
    box.appendChild(ld);

    try {
      var res = await S.client
        .from('admin_sos_triage')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(150);

      if (res.error) {
        box.replaceChildren();
        var err = document.createElement('div');
        err.className = 'cg-card p-4 text-xs font-black text-rose-700';
        err.textContent = /does not exist|schema cache|not found/i.test(res.error.message || '')
          ? ('⚠️ يرجى تنفيذ ملف careguard_admin_sos_triage.sql في Supabase أولاً (' + res.error.message + ')')
          : ('⚠️ خطأ Supabase: ' + (res.error.message || JSON.stringify(res.error)));
        box.appendChild(err);
        return;
      }

      var rows = (res.data || []).slice().sort(function (a, b) {
        var ao = a.status === 'open' ? 0 : 1;
        var bo = b.status === 'open' ? 0 : 1;
        if (ao !== bo) return ao - bo;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });

      var q = ($('admSearchInp') && $('admSearchInp').value || '').trim().toLowerCase();
      if (q) {
        rows = rows.filter(function (r) {
          return [r.senior_name, r.senior_phone, r.emergency_phone, r.symptoms, r.patient_note, r.ai_reason]
            .filter(Boolean).join(' ').toLowerCase().includes(q);
        });
      }

      box.replaceChildren();
      if (!rows.length) {
        var empty = document.createElement('div');
        empty.className = 'cg-card p-4 text-center text-xs font-bold text-[#4A657A]';
        empty.textContent = 'لا توجد رسائل استغاثة مسجّلة حالياً.';
        box.appendChild(empty);
        return;
      }

      rows.forEach(function (r) {
        var isMed = r.triage_level === 'medical';
        var card = document.createElement('div');
        card.className = 'cg-card p-3.5 space-y-2 border-2 ' + (isMed ? 'border-rose-400 bg-rose-50/40' : 'border-amber-300 bg-amber-50/30');

        var top = document.createElement('div');
        top.className = 'flex items-start justify-between gap-2';

        var left = document.createElement('div');
        var nm = document.createElement('p');
        nm.className = 'text-sm font-black text-[#0B2538]';
        nm.textContent = (isMed ? '🚨 ' : '💛 ') + (r.senior_name || 'مريض / مسنّ');
        var dt = document.createElement('p');
        dt.className = 'text-[11px] font-bold text-[#4A657A]';
        dt.textContent = '🕒 ' + fmtDt(r.created_at) + ' • ' + (STATUS_LABEL[r.status] || r.status);
        left.append(nm, dt);

        var bdg = document.createElement('span');
        bdg.className = isMed
          ? 'shrink-0 rounded-full bg-rose-600 px-2.5 py-0.5 text-[10px] font-black text-white'
          : 'shrink-0 rounded-full bg-amber-500 px-2.5 py-0.5 text-[10px] font-black text-white';
        bdg.textContent = isMed ? 'تدخل طبي عاجل' : 'تدخل عائلي';
        top.append(left, bdg);
        card.appendChild(top);

        var details = document.createElement('div');
        details.className = 'rounded-xl bg-white/90 border border-[#E2ECF6] p-2.5 space-y-1 text-[11px] font-bold text-[#243B4D]';
        if (r.symptoms) {
          var sp = document.createElement('p');
          sp.textContent = '🩺 الأعراض: ' + r.symptoms;
          details.appendChild(sp);
        }
        if (r.patient_note) {
          var np = document.createElement('p');
          np.textContent = '💬 الملاحظة: ' + r.patient_note;
          details.appendChild(np);
        }
        if (r.ai_reason) {
          var rp = document.createElement('p');
          rp.className = 'text-[#0A4D68]';
          rp.textContent = '🤖 التقييم الأوّلي: ' + r.ai_reason;
          details.appendChild(rp);
        }
        if (r.recommended_action) {
          var ap = document.createElement('p');
          ap.className = 'font-black';
          ap.textContent = '📌 التوصية: ' + r.recommended_action;
          details.appendChild(ap);
        }
        card.appendChild(details);

        var acts = document.createElement('div');
        acts.className = 'flex flex-wrap items-center gap-2 pt-1';

        if (r.senior_id) {
          var liveSosBtn = document.createElement('button');
          liveSosBtn.type = 'button';
          liveSosBtn.className = 'cgLiveCallSosBtn rounded-xl bg-sky-700 px-3 py-1.5 text-xs font-black text-white';
          liveSosBtn.textContent = '🎙️ مكالمة نت';
          liveSosBtn.addEventListener('click', function () {
            if (window.CgLiveCall) window.CgLiveCall.startCall(r.senior_id, r.senior_name || 'المريض');
          });
          acts.appendChild(liveSosBtn);
        }

        var sPh = cleanPhone(r.senior_phone);
        if (sPh) {
          var a1 = document.createElement('a');
          a1.href = 'tel:' + sPh;
          a1.className = 'rounded-xl bg-[#0A4D68] px-3 py-1.5 text-xs font-black text-white';
          a1.textContent = '📞 اتصال بالمريض';
          acts.appendChild(a1);
        }

        var ePh = cleanPhone(r.emergency_phone);
        if (ePh) {
          var a2 = document.createElement('a');
          a2.href = 'tel:' + ePh;
          a2.className = 'rounded-xl border border-amber-400 bg-amber-50 px-3 py-1.5 text-xs font-black text-amber-950';
          a2.textContent = '👨‍👩‍👧 اتصال بالعائلة';
          acts.appendChild(a2);
        }

        async function updateStatus(nextStatus, label) {
          try {
            var patch = { status: nextStatus };
            if (nextStatus === 'resolved') patch.resolved_at = new Date().toISOString();
            var u = await S.client.from('admin_sos_triage').update(patch).eq('id', r.id);
            if (u.error) throw u.error;
            showAdmToast('✓ تم تحديث الحالة: ' + label);
            await renderSosDesk();
          } catch (e) {
            showAdmToast('⚠️ تعذر التحديث: ' + ((e && e.message) || 'خطأ'));
          }
        }

        if (r.status !== 'dispatched_medical' && r.status !== 'resolved') {
          var bMed = document.createElement('button');
          bMed.type = 'button';
          bMed.className = 'rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-black text-white';
          bMed.textContent = '🚑 توجيه طبي';
          bMed.addEventListener('click', function () { updateStatus('dispatched_medical', 'توجيه طبي'); });
          acts.appendChild(bMed);
        }

        if (r.status !== 'dispatched_family' && r.status !== 'resolved') {
          var bFam = document.createElement('button');
          bFam.type = 'button';
          bFam.className = 'rounded-xl border border-amber-400 bg-white px-3 py-1.5 text-xs font-black text-amber-900';
          bFam.textContent = '💛 توجيه عائلي';
          bFam.addEventListener('click', function () { updateStatus('dispatched_family', 'توجيه عائلي'); });
          acts.appendChild(bFam);
        }

        if (r.status !== 'resolved') {
          var bRes = document.createElement('button');
          bRes.type = 'button';
          bRes.className = 'rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-black text-white';
          bRes.textContent = '✓ إغلاق';
          bRes.addEventListener('click', function () { updateStatus('resolved', 'تم الإغلاق'); });
          acts.appendChild(bRes);
        }

        card.appendChild(acts);
        box.appendChild(card);
      });
    } catch (err) {
      box.replaceChildren();
      var fe = document.createElement('div');
      fe.className = 'cg-card p-4 text-xs font-black text-rose-700';
      fe.textContent = '⚠️ خطأ: ' + ((err && err.message) || '');
      box.appendChild(fe);
    }
  }

  function initSosDesk() {
    var btn = injectTabBtn();
    if (!btn) return;

    btn.addEventListener('click', function () {
      setTabState(true);
      renderSosDesk();
    });

    document.addEventListener('click', function (e) {
      if (e.target.closest('[data-adm-tab]') || e.target.closest('#admCallDeskTabBtn')) {
        setTabState(false);
      }
    });

    var searchInp = $('admSearchInp');
    if (searchInp) {
      searchInp.addEventListener('input', function () {
        if (isSosActive) renderSosDesk();
      });
    }
    var refBtn = $('admRefreshBtn');
    if (refBtn) {
      refBtn.addEventListener('click', function () {
        if (isSosActive) setTimeout(renderSosDesk, 350);
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      try { initSosDesk(); } catch (_) {}
    });
  } else {
    try { initSosDesk(); } catch (_) {}
  }
})();