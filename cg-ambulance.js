/* SoinsDar — الوحدة 5 (معزولة): خدمة طلب سيارة إسعاف خاصة (للمسنّ والعائلة والإدارة) */
(function () {
  'use strict';
  function escapeHtml(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
  function openSafeImagePopup(src) {
    var s = String(src || '').trim();
    if (!/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(s) && !/^https:\/\//i.test(s)) return;
    var w = window.open('', '_blank', 'noopener');
    if (!w || !w.document) return;
    w.document.title = 'SoinsDar — صورة التوثيق';
    w.document.body.style.margin = '0';
    w.document.body.style.background = '#0f172a';
    w.document.body.style.display = 'flex';
    w.document.body.style.justifyContent = 'center';
    w.document.body.style.alignItems = 'center';
    w.document.body.style.minHeight = '100vh';
    var img = w.document.createElement('img');
    img.src = s;
    img.style.maxWidth = '100%';
    img.style.height = 'auto';
    w.document.body.appendChild(img);
  }

  function isFr() {
    return String(document.documentElement.lang || '').toLowerCase().startsWith('fr');
  }
  function isAdminPage() {
    return !!document.getElementById('admList') || !!document.getElementById('kpiAlerts');
  }
  function isFamilyPage() {
    return !!document.getElementById('famThinkBar');
  }
  function isSeniorPage() {
    return !!document.getElementById('secSettings') && !isFamilyPage() && !isAdminPage();
  }

  function showMsg(txt) {
    try {
      var box = document.getElementById('toastBox') || document.getElementById('srToast') || document.getElementById('famToast') || document.getElementById('admToast');
      if (box) {
        box.textContent = txt;
        box.classList.remove('hidden');
        setTimeout(function () { try { box.classList.add('hidden'); } catch (_) {} }, 4200);
        return;
      }
    } catch (_) {}
    try { alert(txt); } catch (_) {}
  }

  function fmtDate(iso) {
    try {
      return new Date(iso).toLocaleString(isFr() ? 'fr-TN' : 'ar-TN', {
        year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
      });
    } catch (_) { return String(iso || ''); }
  }

  function transportLabel(t) {
    var fr = isFr();
    if (t === 'wheelchair') return fr ? '♿ Fauteuil roulant' : '♿ كرسي متحرك';
    if (t === 'oxygen') return fr ? '🫧 Avec oxygène' : '🫧 مجهز بأكسجين';
    return fr ? '🛏️ Patient stable' : '🛏️ مريض مستقر';
  }

  function statusInfo(st) {
    var fr = isFr();
    if (st === 'dispatched') return { label: fr ? '🚑 En cours' : '🚑 جاري التوجيه', cls: 'bg-sky-100 text-sky-900' };
    if (st === 'completed') return { label: fr ? '✓ Terminé' : '✓ تم النقل', cls: 'bg-emerald-100 text-emerald-900' };
    if (st === 'cancelled') return { label: fr ? '✖️ Annulé' : '✖️ ملغى', cls: 'bg-slate-200 text-slate-700' };
    return { label: fr ? '⏳ En attente' : '⏳ بانتظار التأكيد', cls: 'bg-amber-100 text-amber-950' };
  }

  async function resolveContext(S, user) {
    var ctx = { seniorId: null, seniorName: '', phone: '', address: '', role: isFamilyPage() ? 'family' : 'senior', actorName: '' };
    if (isFamilyPage()) {
      try {
        var fRes = await S.client.from('senior_care_links')
          .select('senior_id, requester_name, senior_profiles(id, display_name, senior_phone, emergency_phone, home_address, is_archived)')
          .eq('requester_user_id', user.id)
          .eq('role_type', 'family')
          .eq('status', 'approved')
          .order('created_at', { ascending: false });
        if (fRes.error && /is_archived/i.test(fRes.error.message || '')) {
          fRes = await S.client.from('senior_care_links')
            .select('senior_id, requester_name, senior_profiles(id, display_name, senior_phone, emergency_phone, home_address)')
            .eq('requester_user_id', user.id)
            .eq('role_type', 'family')
            .eq('status', 'approved')
            .order('created_at', { ascending: false });
        }
        var rows = (fRes.data || []).filter(function (r) { return r.senior_profiles && !r.senior_profiles.is_archived; });
        var link = rows[0] || (fRes.data || [])[0];
        if (link && link.senior_profiles) {
          ctx.seniorId = link.senior_profiles.id;
          ctx.seniorName = link.senior_profiles.display_name || '';
          ctx.phone = link.senior_profiles.senior_phone || link.senior_profiles.emergency_phone || '';
          ctx.address = link.senior_profiles.home_address || '';
          ctx.actorName = link.requester_name || '';
        }
      } catch (_) {}
    } else {
      try {
        var sRes = await S.client.from('senior_profiles')
          .select('id, display_name, senior_phone, emergency_phone, home_address')
          .eq('user_id', user.id)
          .limit(1)
          .maybeSingle();
        if (sRes.data) {
          ctx.seniorId = sRes.data.id;
          ctx.seniorName = sRes.data.display_name || '';
          ctx.phone = sRes.data.senior_phone || sRes.data.emergency_phone || '';
          ctx.address = sRes.data.home_address || '';
          ctx.actorName = sRes.data.display_name || '';
        }
      } catch (_) {}
    }
    return ctx;
  }

  function ensureModal() {
    var existing = document.getElementById('cgAmbulanceModal');
    if (existing) return existing;

    var ov = document.createElement('div');
    ov.id = 'cgAmbulanceModal';
    ov.className = 'hidden fixed inset-0 z-[92] flex items-end sm:items-center justify-center bg-slate-900/70 p-3';

    var card = document.createElement('div');
    card.className = 'w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl border border-[#CFE3F5] space-y-3';

    var hdr = document.createElement('div');
    hdr.className = 'flex items-center justify-between gap-2';
    var h3 = document.createElement('h3');
    h3.id = 'cgAmbTitle';
    h3.className = 'text-base font-black text-[#0A4D68]';
    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'rounded-xl px-3 py-1 text-lg font-black text-slate-600';
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', function () { ov.classList.add('hidden'); });
    hdr.append(h3, closeBtn);

    // Emergency 190 / 198 banner
    var emBox = document.createElement('div');
    emBox.className = 'rounded-2xl border-2 border-rose-300 bg-rose-50 p-3 space-y-2';
    var emTxt = document.createElement('p');
    emTxt.id = 'cgAmbEmTxt';
    emTxt.className = 'text-xs font-black text-rose-900';
    var emBtns = document.createElement('div');
    emBtns.className = 'grid grid-cols-2 gap-2';
    var a190 = document.createElement('a');
    a190.href = 'tel:190';
    a190.className = 'tap-btn rounded-xl bg-rose-600 py-2 text-center text-xs font-black text-white';
    a190.textContent = '🚑 190 (SAMU)';
    var a198 = document.createElement('a');
    a198.href = 'tel:198';
    a198.className = 'tap-btn rounded-xl bg-amber-600 py-2 text-center text-xs font-black text-white';
    a198.textContent = '🚒 198';
    emBtns.append(a190, a198);
    emBox.append(emTxt, emBtns);

    var formLock = document.createElement('div');
    formLock.id = 'cgAmbFormLock';
    formLock.className = 'hidden rounded-2xl border-2 border-amber-300 bg-amber-50 p-3 text-xs font-black text-amber-950 leading-relaxed';

    // Form fields
    var form = document.createElement('div');
    form.id = 'cgAmbForm';
    form.className = 'space-y-2.5';

    var selType = document.createElement('select');
    selType.id = 'cgAmbType';
    selType.className = 'w-full rounded-xl border border-[#C2DBF0] bg-[#F8FBFF] px-3 py-2.5 text-sm font-bold text-[#0B2538]';

    var selUrg = document.createElement('select');
    selUrg.id = 'cgAmbUrgency';
    selUrg.className = 'w-full rounded-xl border border-[#C2DBF0] bg-[#F8FBFF] px-3 py-2.5 text-sm font-bold text-[#0B2538]';

    var inpPhone = document.createElement('input');
    inpPhone.id = 'cgAmbPhone';
    inpPhone.type = 'tel';
    inpPhone.className = 'w-full rounded-xl border border-[#C2DBF0] bg-[#F8FBFF] px-3 py-2.5 text-sm font-bold text-[#0B2538]';

    var addrRow = document.createElement('div');
    addrRow.className = 'flex gap-2';
    var inpAddr = document.createElement('input');
    inpAddr.id = 'cgAmbAddr';
    inpAddr.type = 'text';
    inpAddr.className = 'flex-1 rounded-xl border border-[#C2DBF0] bg-[#F8FBFF] px-3 py-2.5 text-sm font-bold text-[#0B2538]';
    var gpsBtn = document.createElement('button');
    gpsBtn.id = 'cgAmbGpsBtn';
    gpsBtn.type = 'button';
    gpsBtn.className = 'tap-btn shrink-0 rounded-xl border border-[#0A4D68] bg-[#E8F4FD] px-3 py-2 text-xs font-black text-[#0A4D68]';
    addrRow.append(inpAddr, gpsBtn);

    var gpsStatus = document.createElement('p');
    gpsStatus.id = 'cgAmbGpsStatus';
    gpsStatus.className = 'hidden text-[11px] font-bold text-emerald-700';

    var inpDest = document.createElement('input');
    inpDest.id = 'cgAmbDest';
    inpDest.type = 'text';
    inpDest.className = 'w-full rounded-xl border border-[#C2DBF0] bg-[#F8FBFF] px-3 py-2.5 text-sm font-bold text-[#0B2538]';

    var inpNotes = document.createElement('textarea');
    inpNotes.id = 'cgAmbNotes';
    inpNotes.rows = 2;
    inpNotes.className = 'w-full rounded-xl border border-[#C2DBF0] bg-[#F8FBFF] px-3 py-2 text-sm font-bold text-[#0B2538]';

    var sendBtn = document.createElement('button');
    sendBtn.id = 'cgAmbSendBtn';
    sendBtn.type = 'button';
    sendBtn.className = 'tap-btn w-full rounded-2xl bg-[#0A4D68] py-3.5 text-sm font-black text-white shadow-md';

    form.append(selType, selUrg, inpPhone, addrRow, gpsStatus, inpDest, inpNotes, sendBtn);

    var histWrap = document.createElement('div');
    histWrap.id = 'cgAmbHistory';
    histWrap.className = 'space-y-2 pt-2 border-t border-slate-200';

    card.append(hdr, emBox, formLock, form, histWrap);
    ov.appendChild(card);
    document.body.appendChild(ov);
    return ov;
  }

  async function initClientModal(S, user) {
    var ctx = await resolveContext(S, user);
    var coords = { lat: null, lng: null };
    var modal = ensureModal();

    function syncTexts() {
      var fr = isFr();
      document.getElementById('cgAmbTitle').textContent = fr ? '🚑 Demander une ambulance privée' : '🚑 طلب سيارة إسعاف خاصة';
      document.getElementById('cgAmbEmTxt').textContent = fr
        ? '⚠️ Urgence vitale ? Appelez immédiatement le 190 ou 198 :'
        : '⚠️ حالة حرجة أو مستعجلة؟ اتصل فوراً بالطوارئ (190 أو 198):';

      var selType = document.getElementById('cgAmbType');
      var curT = selType.value || 'standard';
      selType.innerHTML = '';
      [
        ['standard', fr ? '🛏️ Transport standard (patient stable)' : '🛏️ نقل عادي (مريض مستقر)'],
        ['wheelchair', fr ? '♿ Avec fauteuil roulant' : '♿ نقل بكرسي متحرك'],
        ['oxygen', fr ? '🫧 Ambulance équipée d\'oxygène' : '🫧 سيارة مجهزة بأكسجين']
      ].forEach(function (opt) {
        var o = document.createElement('option');
        o.value = opt[0]; o.textContent = opt[1];
        selType.appendChild(o);
      });
      selType.value = curT;

      var selUrg = document.getElementById('cgAmbUrgency');
      var curU = selUrg.value || 'scheduled';
      selUrg.innerHTML = '';
      [
        ['scheduled', fr ? '📅 Rendez-vous / transfert programmé' : '📅 موعد أو نقل مبرمج'],
        ['urgent_non_critical', fr ? '⏱️ Rapide (non critique)' : '⏱️ مستعجل (حالة مستقرة)']
      ].forEach(function (opt) {
        var o = document.createElement('option');
        o.value = opt[0]; o.textContent = opt[1];
        selUrg.appendChild(o);
      });
      selUrg.value = curU;

      document.getElementById('cgAmbPhone').placeholder = fr ? '📞 Téléphone de contact' : '📞 رقم الهاتف للتواصل';
      document.getElementById('cgAmbAddr').placeholder = fr ? '📍 Adresse de départ' : '📍 عنوان الانطلاق';
      document.getElementById('cgAmbGpsBtn').textContent = fr ? '📍 GPS' : '📍 موقعي';
      document.getElementById('cgAmbDest').placeholder = fr ? '🏥 Destination (Hôpital / Clinique...)' : '🏥 الوجهة (المستشفى / المصحة...)';
      document.getElementById('cgAmbNotes').placeholder = fr ? '📝 Remarques (étage, état du patient...)' : '📝 ملاحظات (الطابق، حالة المريض...)';
      document.getElementById('cgAmbSendBtn').textContent = fr ? '🚑 Envoyer la demande d\'ambulance' : '🚑 إرسال طلب سيارة الإسعاف';
    }

    function findReqBlocker(list) {
      return (list || []).find(function (r) {
        if (r.status === 'pending' || r.status === 'dispatched') return true;
        if ((r.status === 'completed' || r.status === 'cancelled') && !r.rating) return true;
        return false;
      }) || null;
    }

    async function fetchMyRequests() {
      var q = S.client.from('ambulance_requests').select('*').order('created_at', { ascending: false }).limit(10);
      if (ctx.seniorId && user && user.id) q = q.or('senior_id.eq.' + ctx.seniorId + ',user_id.eq.' + user.id);
      else if (ctx.seniorId) q = q.eq('senior_id', ctx.seniorId);
      else if (user && user.id) q = q.eq('user_id', user.id);
      var res = await q;
      return res.data || [];
    }

    async function loadHistory() {
      var box = document.getElementById('cgAmbHistory');
      var formEl = document.getElementById('cgAmbForm');
      var lockEl = document.getElementById('cgAmbFormLock');
      if (!box) return;
      var fr = isFr();
      try {
        var list = await fetchMyRequests();
        var blocker = findReqBlocker(list);
        if (lockEl && formEl) {
          if (blocker) {
            formEl.classList.add('hidden');
            lockEl.classList.remove('hidden');
            lockEl.innerHTML = '';
            var lockTxt = document.createElement('p');
            lockEl.appendChild(lockTxt);
            if (blocker.status === 'pending' || blocker.status === 'dispatched') {
              lockTxt.textContent = fr
                ? '🔒 Vous avez déjà une demande active. Annulez-la et évaluez-la pour en créer une nouvelle :'
                : '🔒 لديك طلب إسعاف جارٍ حالياً. يمكنك إلغاؤه الآن ثم تقييمه لتسجيل طلب جديد:';
              var quickCancel = document.createElement('button');
              quickCancel.type = 'button';
              quickCancel.className = 'tap-btn mt-2 w-full rounded-xl bg-rose-600 py-2.5 text-xs font-black text-white shadow-sm';
              quickCancel.textContent = fr ? '✖️ Annuler la demande en cours' : '✖️ إلغاء الطلب الحالي';
              quickCancel.addEventListener('click', async function () {
                quickCancel.disabled = true;
                var up = await S.client.from('ambulance_requests').update({
                  status: 'cancelled',
                  updated_at: new Date().toISOString()
                }).eq('id', blocker.id);
                if (up.error) {
                  showMsg((fr ? '⚠️ Erreur: ' : '⚠️ تعذر الإلغاء: ') + up.error.message);
                  quickCancel.disabled = false;
                  return;
                }
                showMsg(fr ? '✓ Demande annulée. Évaluez-la maintenant pour débloquer un nouvel envoi.' : '✓ تم إلغاء الطلب. قيّمه الآن لفتح طلب جديد.');
                await loadHistory();
              });
              lockEl.appendChild(quickCancel);
            } else {
              lockTxt.textContent = fr
                ? '⭐ Évaluez votre dernière demande pour débloquer un nouvel envoi :'
                : '⭐ قيّم طلبك السابق (المكتمل أو الملغى) الآن لفتح نموذج الطلب الجديد:';
              var qRate = document.createElement('div');
              qRate.className = 'flex flex-wrap gap-1.5 mt-2';
              [1, 2, 3, 4, 5].forEach(function (stVal) {
                var sb = document.createElement('button');
                sb.type = 'button';
                sb.className = 'tap-btn flex-1 rounded-xl border border-amber-400 bg-white py-2 text-xs font-black text-amber-900';
                sb.textContent = stVal + '⭐';
                sb.addEventListener('click', async function () {
                  var upR = await S.client.from('ambulance_requests').update({
                    rating: stVal,
                    updated_at: new Date().toISOString()
                  }).eq('id', blocker.id);
                  if (upR.error) { showMsg((fr ? '⚠️ Erreur: ' : '⚠️ تعذر التقييم: ') + upR.error.message); return; }
                  showMsg(fr ? '✓ Merci ! Vous pouvez maintenant envoyer une nouvelle demande.' : '✓ شكراً لتقييمك! يمكنك الآن إرسال طلب جديد.');
                  await loadHistory();
                });
                qRate.appendChild(sb);
              });
              lockEl.appendChild(qRate);
            }
          } else {
            lockEl.classList.add('hidden');
            formEl.classList.remove('hidden');
          }
        }

        box.innerHTML = '';
        if (!list.length) return;
        var h = document.createElement('p');
        h.className = 'text-xs font-black text-[#0A4D68]';
        h.textContent = fr ? '📋 Vos dernières demandes' : '📋 آخر طلبات الإسعاف';
        box.appendChild(h);
        var pendIds = list.filter(function (r) { return r.status === 'pending'; }).map(function (r) { return r.id; });
        var quotesByReq = {};
        if (pendIds.length) {
          var qRes = await S.client.from('ambulance_quotes').select('*').in('request_id', pendIds).order('created_at', { ascending: true });
          (qRes.data || []).forEach(function (qt) {
            if (!quotesByReq[qt.request_id]) quotesByReq[qt.request_id] = [];
            quotesByReq[qt.request_id].push(qt);
          });
        }
        list.forEach(function (r) {
          var row = document.createElement('div');
          row.className = 'rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs space-y-1.5';
          var st = statusInfo(r.status);
          var top = document.createElement('div');
          top.className = 'flex items-center justify-between gap-2';
          var dest = document.createElement('span');
          dest.className = 'font-black text-[#0B2538]';
          dest.textContent = '🏥 ' + (r.destination || '');
          var badge = document.createElement('span');
          badge.className = 'rounded-full px-2 py-0.5 text-xs font-black ' + st.cls;
          badge.textContent = st.label;
          top.append(dest, badge);
          var meta = document.createElement('p');
          meta.className = 'text-[11px] font-bold text-[#4A657A]';
          meta.textContent = transportLabel(r.transport_type) + ' • ' + fmtDate(r.created_at);
          row.append(top, meta);
          if (r.provider_name) {
            var prov = document.createElement('p');
            prov.className = 'text-[11px] font-black text-emerald-800';
            prov.textContent = (fr ? '🚑 Ambulance choisie : ' : '🚑 الإسعاف المختار: ') + r.provider_name + (r.chosen_price ? (' — ' + r.chosen_price) : '') + (r.provider_phone ? (' (' + r.provider_phone + ')') : '');
            row.appendChild(prov);
          }
          if (r.status === 'pending') {
            var qList = quotesByReq[r.id] || [];
            var qWrap = document.createElement('div');
            qWrap.className = 'space-y-1.5 pt-1';
            if (!qList.length) {
              var wQ = document.createElement('p');
              wQ.className = 'text-[11px] font-bold text-amber-800';
              wQ.textContent = fr ? '⏳ En attente des prix des ambulances...' : '⏳ بانتظار عروض الأسعار من سيارات الإسعاف...';
              qWrap.appendChild(wQ);
            } else {
              var qHdr = document.createElement('p');
              qHdr.className = 'text-[11px] font-black text-[#0A4D68]';
              qHdr.textContent = fr ? ('💰 Devis reçus (' + qList.length + ') :') : ('💰 عروض الإسعاف الواردة (' + qList.length + ') — اختر الأنسب:');
              qWrap.appendChild(qHdr);
              qList.forEach(function (qt) {
                var qCard = document.createElement('div');
                qCard.className = 'rounded-xl border border-emerald-200 bg-white p-2 flex items-center justify-between gap-2';
                var qInfo = document.createElement('div');
                qInfo.className = 'min-w-0 flex-1';
                qInfo.innerHTML = '<p class="text-xs font-black text-[#0A4D68]">🚑 ' + escapeHtml(qt.provider_name) + ' — <span class="text-emerald-700">' + escapeHtml(qt.price_dt) + '</span></p><p class="text-[11px] font-bold text-slate-600">⏱️ ' + escapeHtml(qt.eta_note) + (qt.notes ? (' • ' + escapeHtml(qt.notes)) : '') + '</p>';
                var pickB = document.createElement('button');
                pickB.type = 'button';
                pickB.className = 'tap-btn rounded-xl bg-emerald-600 px-3 py-1.5 text-[11px] font-black text-white shrink-0';
                pickB.textContent = fr ? '✓ Choisir' : '✓ اختيار';
                pickB.addEventListener('click', async function () {
                  pickB.disabled = true;
                  var up = await S.client.from('ambulance_requests').update({
                    status: 'dispatched',
                    provider_user_id: qt.provider_user_id,
                    provider_name: qt.provider_name,
                    provider_phone: qt.provider_phone || null,
                    chosen_price: qt.price_dt + ' (' + qt.eta_note + ')',
                    updated_at: new Date().toISOString()
                  }).eq('id', r.id).eq('status', 'pending').select('id').maybeSingle();
                  if (up.error) { showMsg('⚠️ ' + up.error.message); pickB.disabled = false; return; }
                  if (!up.data) { showMsg(fr ? '⚠️ Demande déjà attribuée.' : '⚠️ تم اختيار عرض لهذا الطلب مسبقاً.'); await loadHistory(); return; }
                  await S.client.from('ambulance_quotes').update({ status: 'chosen' }).eq('id', qt.id);
                  showMsg(fr ? '✓ Ambulance choisie !' : '✓ تم اختيار سيارة الإسعاف! أظهر كود التنفيذ للسائق عند الوصول.');
                  await loadHistory();
                });
                qCard.append(qInfo, pickB);
                qWrap.appendChild(qCard);
              });
            }
            row.appendChild(qWrap);
          }
          if (r.trip_pin && (r.status === 'pending' || r.status === 'dispatched')) {
            var pinP = document.createElement('p');
            pinP.className = 'rounded-lg bg-amber-50 border border-amber-200 px-2 py-1 text-[11px] font-black text-amber-950';
            pinP.textContent = (fr ? '🔐 Code PIN (à donner au chauffeur) : ' : '🔐 كود التنفيذ (أعطه للسائق عند الوصول): ') + r.trip_pin;
            row.appendChild(pinP);

            var cancelBtn = document.createElement('button');
            cancelBtn.type = 'button';
            cancelBtn.className = 'tap-btn w-full rounded-xl border border-rose-300 bg-rose-50 py-1.5 text-[11px] font-black text-rose-800';
            cancelBtn.textContent = fr ? '✖️ Annuler cette demande' : '✖️ إلغاء هذا الطلب';
            cancelBtn.addEventListener('click', async function () {
              cancelBtn.disabled = true;
              var up = await S.client.from('ambulance_requests').update({
                status: 'cancelled',
                updated_at: new Date().toISOString()
              }).eq('id', r.id);
              if (up.error) {
                showMsg((fr ? '⚠️ Erreur: ' : '⚠️ تعذر الإلغاء: ') + up.error.message);
                cancelBtn.disabled = false;
                return;
              }
              showMsg(fr ? '✓ Demande annulée. Veuillez l\'évaluer pour débloquer un nouvel envoi.' : '✓ تم إلغاء الطلب. يرجى تقييمه الآن لإتاحة طلب جديد.');
              await loadHistory();
            });
            row.appendChild(cancelBtn);
          }
          if (r.status === 'completed' || r.status === 'cancelled') {
            if (r.rating) {
              var rated = document.createElement('p');
              rated.className = 'text-[11px] font-black text-amber-700';
              rated.textContent = (fr ? '⭐ Votre évaluation : ' : '⭐ تقييمك: ') + r.rating + '/5';
              row.appendChild(rated);
            } else {
              var rateBox = document.createElement('div');
              rateBox.className = 'flex flex-wrap items-center gap-1 pt-1';
              var rLbl = document.createElement('span');
              rLbl.className = 'text-[11px] font-black text-[#0A4D68]';
              rLbl.textContent = fr ? 'Évaluer (obligatoire) :' : 'التقييم (إلزامي لطلب جديد):';
              rateBox.appendChild(rLbl);
              [1, 2, 3, 4, 5].forEach(function (stVal) {
                var sb = document.createElement('button');
                sb.type = 'button';
                sb.className = 'rounded-lg border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-black text-amber-900';
                sb.textContent = stVal + '⭐';
                sb.addEventListener('click', async function () {
                  var upR = await S.client.from('ambulance_requests').update({
                    rating: stVal,
                    updated_at: new Date().toISOString()
                  }).eq('id', r.id);
                  if (upR.error) {
                    showMsg((fr ? '⚠️ Erreur: ' : '⚠️ تعذر التقييم: ') + upR.error.message);
                    return;
                  }
                  showMsg(fr ? '✓ Merci pour votre évaluation !' : '✓ شكراً لتقييمك! يمكنك الآن إرسال طلب جديد.');
                  await loadHistory();
                });
                rateBox.appendChild(sb);
              });
              row.appendChild(rateBox);
            }
          }
          box.appendChild(row);
        });
      } catch (_) {}
    }

    function openModal() {
      syncTexts();
      var pEl = document.getElementById('cgAmbPhone');
      var aEl = document.getElementById('cgAmbAddr');
      if (!pEl.value && ctx.phone) pEl.value = ctx.phone;
      if (!aEl.value && ctx.address) aEl.value = ctx.address;
      modal.classList.remove('hidden');
      loadHistory();
    }

    document.getElementById('cgAmbGpsBtn').addEventListener('click', function () {
      var fr = isFr();
      var stEl = document.getElementById('cgAmbGpsStatus');
      if (!navigator.geolocation) {
        showMsg(fr ? 'GPS non disponible.' : 'خدمة الموقع غير متاحة.');
        return;
      }
      stEl.classList.remove('hidden');
      stEl.textContent = fr ? '⏳ Localisation GPS...' : '⏳ جاري تحديد الموقع...';
      navigator.geolocation.getCurrentPosition(
        function (pos) {
          coords.lat = pos.coords.latitude;
          coords.lng = pos.coords.longitude;
          stEl.textContent = (fr ? '✓ Position GPS capturée : ' : '✓ تم التقاط الإحداثيات: ') + coords.lat.toFixed(5) + ', ' + coords.lng.toFixed(5);
        },
        function () {
          stEl.textContent = fr ? '⚠️ Autorisez le GPS ou saisissez l\'adresse.' : '⚠️ تعذر التقاط GPS، يرجى كتابة العنوان يدوياً.';
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    });

    document.getElementById('cgAmbSendBtn').addEventListener('click', async function () {
      var fr = isFr();
      var phone = String(document.getElementById('cgAmbPhone').value || '').trim();
      var addr = String(document.getElementById('cgAmbAddr').value || '').trim();
      var dest = String(document.getElementById('cgAmbDest').value || '').trim();
      var notes = String(document.getElementById('cgAmbNotes').value || '').trim();
      var tType = document.getElementById('cgAmbType').value || 'standard';
      var urg = document.getElementById('cgAmbUrgency').value || 'scheduled';

      if (!phone) { showMsg(fr ? '⚠️ Entrez un numéro de téléphone.' : '⚠️ يرجى إدخال رقم الهاتف.'); return; }
      if (!dest) { showMsg(fr ? '⚠️ Entrez la destination.' : '⚠️ يرجى إدخال الوجهة (المستشفى أو المصحة).'); return; }

      var btn = document.getElementById('cgAmbSendBtn');
      btn.disabled = true;
      try {
        var existingList = await fetchMyRequests();
        if (findReqBlocker(existingList)) {
          showMsg(fr ? '🔒 Annulez et évaluez d\'abord votre demande précédente.' : '🔒 لا يمكن تسجيل طلبين معاً؛ يرجى إلغاء الطلب القديم وتقييمه أولاً.');
          await loadHistory();
          btn.disabled = false;
          return;
        }
        var ins = await S.client.from('ambulance_requests').insert({
          senior_id: ctx.seniorId,
          user_id: user.id,
          requester_role: ctx.role,
          requester_name: ctx.actorName || (fr ? 'Utilisateur' : 'مستخدم'),
          senior_name: ctx.seniorName || (fr ? 'Senior' : 'المسنّ'),
          phone: phone,
          transport_type: tType,
          urgency: urg,
          pickup_address: addr || null,
          pickup_lat: coords.lat,
          pickup_lng: coords.lng,
          destination: dest,
          notes: notes || null,
          trip_pin: String(Math.floor(1000 + Math.random() * 9000)),
          status: 'pending'
        });
        if (ins.error) throw ins.error;
        document.getElementById('cgAmbDest').value = '';
        document.getElementById('cgAmbNotes').value = '';
        showMsg(fr ? '✓ Demande d\'ambulance envoyée !' : '✓ تم إرسال طلب سيارة الإسعاف بنجاح!');
        await loadHistory();
      } catch (err) {
        var msg = (err && err.message) || '';
        if (/does not exist|schema cache|42P01/i.test(msg)) {
          showMsg(fr ? 'Exécutez careguard_ambulance.sql dans Supabase : ' + msg : 'يرجى تنفيذ ملف careguard_ambulance.sql في Supabase أولاً: ' + msg);
        } else {
          showMsg((fr ? '⚠️ Erreur: ' : '⚠️ تعذر الإرسال: ') + msg);
        }
      } finally {
        btn.disabled = false;
      }
    });


    var knownAmbQuoteIds = new Set(), ambQuotesBooted = false;
    function updateAmbLauncherBadge(cnt) {
      var b = document.getElementById('cgAmbLaunchBtn');
      if (!b) return;
      var old = document.getElementById('cgAmbQuoteBadge');
      if (old) old.remove();
      if (cnt > 0) {
        var sp = document.createElement('span');
        sp.id = 'cgAmbQuoteBadge';
        sp.className = 'inline-block mr-1.5 rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-black text-white animate-pulse';
        sp.textContent = '💰 ' + cnt + ' عرض سعر';
        b.appendChild(sp);
      }
    }
    function getQuoteStack() {
      var st = document.getElementById('cgQuoteAlertStack');
      if (!st) {
        st = document.createElement('div');
        st.id = 'cgQuoteAlertStack';
        st.className = 'fixed top-3 left-4 right-4 z-[96] mx-auto max-w-md flex flex-col gap-2 pointer-events-none';
        document.body.appendChild(st);
      }
      return st;
    }
    function showAmbQuoteBanner(text) {
      var ex = document.getElementById('cgQuoteAlertBanner');
      if (ex) ex.remove();
      var ban = document.createElement('button');
      ban.id = 'cgQuoteAlertBanner';
      ban.type = 'button';
      ban.className = 'pointer-events-auto w-full rounded-2xl border-2 border-emerald-500 bg-emerald-600 px-4 py-3 text-xs font-black text-white shadow-2xl text-center';
      ban.textContent = text + ' — اضغط هنا للموافقة';
      ban.addEventListener('click', function () { ban.remove(); openModal(); });
      getQuoteStack().appendChild(ban);
      setTimeout(function () { try { ban.remove(); } catch (_) {} }, 12000);
    }
    async function checkAmbQuotesBackground() {
      try {
        var q = S.client.from('ambulance_requests').select('id, status').eq('status', 'pending').order('created_at', { ascending: false }).limit(5);
        if (ctx.seniorId && user && user.id) q = q.or('senior_id.eq.' + ctx.seniorId + ',user_id.eq.' + user.id);
        else if (ctx.seniorId) q = q.eq('senior_id', ctx.seniorId);
        else if (user && user.id) q = q.eq('user_id', user.id);
        var rRes = await q;
        var pendIds = (rRes.data || []).map(function (r) { return r.id; });
        if (!pendIds.length) { updateAmbLauncherBadge(0); ambQuotesBooted = true; return; }
        var qRes = await S.client.from('ambulance_quotes').select('id, request_id, provider_name, price_dt, eta_note').in('request_id', pendIds);
        var qRows = qRes.data || [];
        updateAmbLauncherBadge(qRows.length);
        var newOnes = ambQuotesBooted ? qRows.filter(function (qt) { return !knownAmbQuoteIds.has(qt.id); }) : [];
        var isFirstWithQuotes = !ambQuotesBooted && qRows.length > 0;
        qRows.forEach(function (qt) { knownAmbQuoteIds.add(qt.id); });
        ambQuotesBooted = true;
        if (newOnes.length || isFirstWithQuotes) {
          var sample = newOnes[0] || qRows[0];
          try { if (navigator.vibrate) navigator.vibrate([300, 150, 300]); } catch (_) {}
          try { if (S && typeof S.playStrongRingtone === 'function') { S.playStrongRingtone(); setTimeout(function () { try { S.stopRingtone(); } catch (_) {} }, 3000); } } catch (_) {}
          showAmbQuoteBanner('🚑 وصل عرض سعر لسيارة الإسعاف: ' + sample.price_dt + ' (' + sample.eta_note + ')');
          if (!modal.classList.contains('hidden')) loadHistory();
        }
      } catch (_) {}
    }
    setTimeout(checkAmbQuotesBackground, 900);
    if (S && typeof S.onAppResume === 'function') { S.onAppResume(checkAmbQuotesBackground); }
    S.client.channel('cg-amb-quotes-client-' + (user ? user.id : 'u'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ambulance_quotes' }, function () {
        checkAmbQuotesBackground();
        if (!modal.classList.contains('hidden')) loadHistory();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ambulance_requests' }, function () {
        checkAmbQuotesBackground();
        if (!modal.classList.contains('hidden')) loadHistory();
      })
      .subscribe();
    setInterval(function () {
      checkAmbQuotesBackground();
      if (!modal.classList.contains('hidden')) loadHistory();
    }, 10000);

    // Inject launcher button
    if (isFamilyPage()) {
      var thinkBar = document.getElementById('famThinkBar');
      if (thinkBar && !document.getElementById('cgAmbLaunchBtn')) {
        var fBtn = document.createElement('button');
        fBtn.id = 'cgAmbLaunchBtn';
        fBtn.type = 'button';
        fBtn.className = 'tap-btn w-full rounded-2xl border-2 border-rose-400 bg-rose-50 px-4 py-3 text-sm font-black text-rose-950 shadow-sm mt-2';
        var syncF = function () {
          fBtn.textContent = isFr() ? '🚑 Demander une ambulance privée' : '🚑 طلب سيارة إسعاف خاصة للمسنّ';
        };
        syncF();
        fBtn.addEventListener('click', openModal);
        thinkBar.parentNode.insertBefore(fBtn, thinkBar.nextSibling);
        try { new MutationObserver(syncF).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] }); } catch (_) {}
      }
    } else if (isSeniorPage()) {
      var tileNurse = document.getElementById('tileFindNurse');
      if (tileNurse && !document.getElementById('cgAmbLaunchBtn')) {
        var grid = tileNurse.parentNode;
        var sBtn = document.createElement('button');
        sBtn.id = 'cgAmbLaunchBtn';
        sBtn.type = 'button';
        sBtn.className = 'tap-btn flex flex-col justify-between rounded-[24px] border border-rose-200 bg-rose-50 p-4 text-start shadow-sm min-h-[136px]';
        var topIc = document.createElement('div');
        topIc.className = 'text-3xl leading-none';
        topIc.textContent = '🚑';
        var botRow = document.createElement('div');
        botRow.className = 'flex items-end justify-between gap-1.5 pt-2';
        var txtWrap = document.createElement('div');
        txtWrap.className = 'min-w-0';
        var h3 = document.createElement('h3');
        h3.className = 'text-base font-black text-rose-950';
        var sub = document.createElement('p');
        sub.className = 'text-xs font-bold text-rose-800';
        txtWrap.append(h3, sub);
        var arr = document.createElement('span');
        arr.className = 'tile-arrow flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-rose-200/80 text-xs font-black text-rose-900';
        arr.textContent = '←';
        botRow.append(txtWrap, arr);
        sBtn.append(topIc, botRow);
        var syncS = function () {
          var fr = isFr();
          h3.textContent = fr ? 'Ambulance privée' : 'سيارة إسعاف خاصة';
          sub.textContent = fr ? 'Transport patient' : 'طلب نقل مريض';
        };
        syncS();
        sBtn.addEventListener('click', openModal);
        if (grid) grid.appendChild(sBtn);
        try { new MutationObserver(syncS).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] }); } catch (_) {}
      }
    }
  }


  function fmtAdminDate(iso) {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleString('ar-TN', {
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit'
      });
    } catch (_) { return String(iso); }
  }

  async function fetchAdminEmailsMap(S) {
    var map = {};
    try {
      var res = await S.client.rpc('get_admin_user_emails');
      if (res && !res.error && Array.isArray(res.data)) {
        res.data.forEach(function (x) {
          if (x && x.user_id && x.email) map[x.user_id] = x.email;
        });
      }
    } catch (_) {}
    return map;
  }

  async function adminUpdateProviderRow(S, table, rowId, fields) {
    var payload = Object.assign({}, fields, { updated_at: new Date().toISOString() });
    var res = await S.client.from(table).update(payload).eq('id', rowId).select();
    if (res.error && /updated_at/i.test(res.error.message || '')) {
      var fallback = Object.assign({}, fields);
      res = await S.client.from(table).update(fallback).eq('id', rowId).select();
    }
    if (res.error) {
      alert('⚠️ تعذر تحديث حالة المزوّد: ' + (res.error.message || 'خطأ غير معروف'));
      return false;
    }
    if (!res.data || !res.data.length) {
      alert('⚠️ لم يتم تعديل السجل في قاعدة البيانات. تأكد من صلاحيات الإدارة (is_cg_admin) في Supabase.');
      return false;
    }
    return true;
  }

  async function initAdminAmbulanceDesk(S) {
    var nav = document.querySelector('[data-adm-tab="alerts"]');
    if (!nav || document.getElementById('cgAdmAmbTabBtn')) return;
    var tabBar = nav.parentNode;

    var tabBtn = document.createElement('button');
    tabBtn.id = 'cgAdmAmbTabBtn';
    tabBtn.type = 'button';
    tabBtn.className = 'rounded-xl text-[#334E63] py-2 text-xs font-extrabold';
    tabBtn.textContent = '🚑 الإسعاف';
    tabBar.appendChild(tabBtn);

    var box = document.getElementById('admList');
    if (!box) return;

    async function renderAmbulanceTab() {
      document.querySelectorAll('[data-adm-tab], #admCallDeskTabBtn, #admSosDeskTabBtn, #tabEqAdmin, #tabKineAdmin').forEach(function (b) {
        b.className = 'rounded-xl text-[#334E63] py-2 text-xs font-extrabold';
      });
      tabBtn.className = 'rounded-xl bg-[#0A4D68] text-white py-2 text-xs font-black';
      box.innerHTML = '<p class="text-xs font-bold text-[#4A657A]">⏳ جاري تحميل طلبات سيارات الإسعاف...</p>';

      try {
        var [provRes, emailMap] = await Promise.all([
          S.client.from('ambulance_providers').select('*').order('created_at', { ascending: false }).limit(50),
          fetchAdminEmailsMap(S)
        ]);
        var provs = (!provRes.error && provRes.data) ? provRes.data : [];
        var repRes = await S.client.from('ambulance_false_reports').select('*').order('created_at', { ascending: false }).limit(50);
        var falseReps = (!repRes.error && repRes.data) ? repRes.data : [];
        var res = await S.client.from('ambulance_requests').select('*').order('created_at', { ascending: false }).limit(100);
        if (res.error) throw res.error;
        var list = res.data || [];
        var pendingProv = provs.filter(function (p) { return p.verification_status === 'pending'; }).length;
        var pendingRep = falseReps.filter(function (frp) { return frp.admin_status === 'pending'; }).length;
        var pendingCnt = list.filter(function (x) { return x.status === 'pending'; }).length + pendingProv + pendingRep;
        tabBtn.textContent = pendingCnt > 0 ? ('🚑 الإسعاف (' + pendingCnt + ')') : '🚑 الإسعاف';

        box.innerHTML = '';

        if (falseReps.length) {
          var frHead = document.createElement('p');
          frHead.className = 'text-xs font-black text-rose-800 pt-2';
          frHead.textContent = '🚨 سجل البلاغات الكاذبة والمضللة (' + falseReps.length + ')';
          box.appendChild(frHead);

          var confirmedCounts = {};
          falseReps.forEach(function (x) {
            if (x.admin_status === 'confirmed') {
              var k = x.reported_user_id || x.reported_phone || x.reported_name || '';
              if (k) confirmedCounts[k] = (confirmedCounts[k] || 0) + 1;
            }
          });

          falseReps.forEach(function (frp) {
            var fc = document.createElement('div');
            fc.className = 'cg-card p-3.5 space-y-1.5 border-rose-300 bg-rose-50/40';
            var ft = document.createElement('div');
            ft.className = 'flex items-center justify-between gap-2';
            var fn = document.createElement('span');
            fn.className = 'text-xs font-black text-rose-900';
            var key = frp.reported_user_id || frp.reported_phone || frp.reported_name || '';
            var cnt = confirmedCounts[key] || 0;
            fn.textContent = '👤 ' + (frp.reported_name || 'مستخدم') + (cnt > 0 ? (' (مخالفات مثبتة: ' + cnt + ')') : '');
            var fst = document.createElement('span');
            fst.className = 'rounded-full px-2 py-0.5 text-xs font-black ' +
              (frp.admin_status === 'confirmed' ? 'bg-rose-600 text-white' : frp.admin_status === 'dismissed' ? 'bg-slate-200 text-slate-700' : 'bg-amber-100 text-amber-950');
            fst.textContent = frp.admin_status === 'confirmed' ? '⚠️ مثبت في الإدارة' : frp.admin_status === 'dismissed' ? 'مرفوض' : '⏳ قيد المراجعة';
            ft.append(fn, fst);

            var fm = document.createElement('p');
            fm.className = 'text-[11px] font-bold text-[#334E63]';
            fm.textContent = '📞 ' + (frp.reported_phone || '—') + ' • السبب: ' + (frp.reason || '') + (frp.notes ? (' • 📝 ' + frp.notes) : '');
            var fp = document.createElement('p');
            fp.className = 'text-xs font-bold text-[#4A657A]';
            fp.textContent = 'المبلّغ: ' + (frp.reporter_name || 'سائق') + ' • ' + fmtDate(frp.created_at);

            var fActs = document.createElement('div');
            fActs.className = 'flex gap-2 pt-1';
            if (frp.admin_status !== 'confirmed') {
              var cBtn = document.createElement('button');
              cBtn.type = 'button';
              cBtn.className = 'rounded-xl bg-rose-600 px-3 py-1.5 text-[11px] font-black text-white';
              cBtn.textContent = '⚠️ تثبيت البلاغ الكاذب في الإدارة';
              cBtn.addEventListener('click', async function () {
                await S.client.from('ambulance_false_reports').update({ admin_status: 'confirmed' }).eq('id', frp.id);
                renderAmbulanceTab();
              });
              fActs.appendChild(cBtn);
            }
            if (frp.admin_status !== 'dismissed') {
              var dBtn = document.createElement('button');
              dBtn.type = 'button';
              dBtn.className = 'rounded-xl bg-slate-200 px-3 py-1.5 text-[11px] font-black text-slate-800';
              dBtn.textContent = '✖️ رفض';
              dBtn.addEventListener('click', async function () {
                await S.client.from('ambulance_false_reports').update({ admin_status: 'dismissed' }).eq('id', frp.id);
                renderAmbulanceTab();
              });
              fActs.appendChild(dBtn);
            }
            fc.append(ft, fm, fp, fActs);
            box.appendChild(fc);
          });
        }

        if (provs.length) {
          var pHead = document.createElement('p');
          pHead.className = 'text-xs font-black text-[#0A4D68]';
          pHead.textContent = '🪪 ملفات توثيق شركات وسائقي الإسعاف (' + provs.length + ')';
          box.appendChild(pHead);
          provs.forEach(function (pr) {
            var isApp = pr.verification_status === 'approved' && pr.is_active;
            var pc = document.createElement('div');
            pc.className = 'cg-card p-3.5 space-y-2 ' + (pr.verification_status === 'pending' ? 'border-amber-300 bg-amber-50/40' : isApp ? 'border-emerald-200 bg-emerald-50/20' : '');
            var pt = document.createElement('div');
            pt.className = 'flex items-center justify-between gap-2';
            var pn = document.createElement('span');
            pn.className = 'text-xs font-black text-[#0A4D68]';
            pn.textContent = '🚑 ' + (pr.full_name || pr.company_name || '—') + (pr.company_name ? (' (' + pr.company_name + ')') : '');
            var ps = document.createElement('span');
            ps.className = 'rounded-full px-2.5 py-0.5 text-xs font-black ' + (isApp ? 'bg-emerald-100 text-emerald-900' : pr.verification_status === 'rejected' ? 'bg-rose-100 text-rose-900' : 'bg-amber-100 text-amber-950');
            ps.textContent = isApp ? '✓ مفعّل' : pr.verification_status === 'rejected' ? '✖️ مرفوض' : '⏳ بانتظار المراجعة';
            pt.append(pn, ps);

            var infoGrid = document.createElement('div');
            infoGrid.className = 'rounded-xl border border-slate-200 bg-white/90 p-2.5 space-y-1 text-[11px] font-bold text-[#334E63]';
            var em = emailMap[pr.user_id] || '—';
            infoGrid.innerHTML =
              '<p>📧 البريد: <span dir="ltr" class="font-black text-[#0A4D68]">' + escapeHtml(em) + '</span></p>' +
              '<p>📞 الهاتف: <a dir="ltr" class="font-black text-[#0A4D68] underline" href="tel:' + escapeHtml(String(pr.phone || '').replace(/[^\d+]/g, '')) + '">' + escapeHtml(pr.phone || '—') + '</a> • 📍 الولاية: ' + escapeHtml(pr.city || 'قابس') + '</p>' +
              '<p>🚘 لوحة السيارة: <span class="font-black">' + escapeHtml(pr.plate_number || '—') + '</span> • 🪪 رقم الرخصة: <span class="font-black">' + escapeHtml(pr.license_number || '—') + '</span></p>' +
              '<p>🕒 تاريخ الانضمام: <span dir="ltr">' + escapeHtml(fmtAdminDate(pr.created_at)) + '</span></p>';

            var imgs = document.createElement('div');
            imgs.className = 'grid grid-cols-4 gap-1.5';
            [
              { src: pr.vehicle_photo_1, lbl: 'أمام السيارة' },
              { src: pr.vehicle_photo_2, lbl: 'جانب السيارة' },
              { src: pr.vehicle_photo_3, lbl: 'الداخل' },
              { src: pr.license_photo, lbl: 'الرخصة' }
            ].forEach(function (item) {
              if (!item.src) return;
              var wrap = document.createElement('div');
              wrap.className = 'text-center space-y-0.5';
              var im = document.createElement('img');
              im.className = 'h-14 w-full rounded-lg object-cover border border-slate-200 cursor-pointer';
              (async function (imgEl, rawSrc) {
                var resolved = (S && S.resolveStorageUrl) ? await S.resolveStorageUrl(rawSrc) : rawSrc;
                imgEl.src = resolved;
                imgEl.addEventListener('click', function () { openSafeImagePopup(resolved); });
              })(im, item.src);
              var cap = document.createElement('span');
              cap.className = 'block text-xs font-bold text-slate-500';
              cap.textContent = item.lbl;
              wrap.append(im, cap);
              imgs.appendChild(wrap);
            });

            var pActs = document.createElement('div');
            pActs.className = 'flex gap-2';
            if (!isApp) {
              var okB = document.createElement('button');
              okB.type = 'button';
              okB.className = 'tap-btn rounded-xl bg-emerald-600 px-3 py-1.5 text-[11px] font-black text-white';
              okB.textContent = '✓ اعتماد وتفعيل';
              okB.addEventListener('click', async function () {
                okB.disabled = true;
                okB.textContent = '⏳ جاري التفعيل...';
                var ok = await adminUpdateProviderRow(S, 'ambulance_providers', pr.id, { verification_status: 'approved', is_active: true });
                if (ok) renderAmbulanceTab();
                else { okB.disabled = false; okB.textContent = '✓ اعتماد وتفعيل'; }
              });
              pActs.appendChild(okB);
            }
            if (pr.verification_status !== 'rejected') {
              var rejB = document.createElement('button');
              rejB.type = 'button';
              rejB.className = 'tap-btn rounded-xl bg-rose-600 px-3 py-1.5 text-[11px] font-black text-white';
              rejB.textContent = '✖️ رفض / إيقاف';
              rejB.addEventListener('click', async function () {
                rejB.disabled = true;
                rejB.textContent = '⏳...';
                var ok = await adminUpdateProviderRow(S, 'ambulance_providers', pr.id, { verification_status: 'rejected', is_active: false });
                if (ok) renderAmbulanceTab();
                else { rejB.disabled = false; rejB.textContent = '✖️ رفض / إيقاف'; }
              });
              pActs.appendChild(rejB);
            }

            pc.append(pt, infoGrid, imgs, pActs);
            box.appendChild(pc);
          });
        }

        var rHead = document.createElement('p');
        rHead.className = 'text-xs font-black text-[#0A4D68] pt-2';
        rHead.textContent = '🚨 طلبات النقل الواردة (' + list.length + ')';
        box.appendChild(rHead);

        if (!list.length) {
          var empty = document.createElement('div');
          empty.className = 'cg-card p-4 text-xs font-bold text-[#4A657A]';
          empty.textContent = 'لا توجد طلبات سيارات إسعاف حالياً.';
          box.appendChild(empty);
          return;
        }
        list.forEach(function (r) {
          var st = statusInfo(r.status);
          var c = document.createElement('div');
          c.className = 'cg-card p-3.5 space-y-2 ' + (r.status === 'pending' ? 'border-rose-300 bg-rose-50/40' : '');

          var top = document.createElement('div');
          top.className = 'flex flex-wrap items-center justify-between gap-2';
          var who = document.createElement('span');
          who.className = 'text-xs font-black text-[#0A4D68]';
          who.textContent = '👴 ' + (r.senior_name || r.requester_name || 'مريض') + (r.requester_role === 'family' ? ' (بطلب من العائلة)' : '');
          var badge = document.createElement('span');
          badge.className = 'rounded-full px-2.5 py-0.5 text-[11px] font-black ' + st.cls;
          badge.textContent = st.label;
          top.append(who, badge);

          var info = document.createElement('p');
          info.className = 'text-xs font-bold text-[#0B2538]';
          info.textContent = transportLabel(r.transport_type) + ' • 🏥 الوجهة: ' + (r.destination || '');

          var addr = document.createElement('p');
          addr.className = 'text-[11px] font-bold text-[#4A657A]';
          addr.textContent = '📍 الانطلاق: ' + (r.pickup_address || 'غير محدد') + (r.notes ? (' • 📝 ' + r.notes) : '') + ' • ' + fmtDate(r.created_at);

          var actions = document.createElement('div');
          actions.className = 'flex flex-wrap gap-2 pt-1';

          if (r.phone) {
            var tel = document.createElement('a');
            tel.href = 'tel:' + String(r.phone).replace(/\s+/g, '');
            tel.className = 'rounded-xl border border-[#B6D8F2] bg-white px-3 py-1.5 text-[11px] font-black text-[#0A4D68]';
            tel.textContent = '📞 ' + r.phone;
            actions.appendChild(tel);
          }
          if (r.pickup_lat && r.pickup_lng) {
            var mapA = document.createElement('a');
            mapA.href = 'https://maps.google.com/?q=' + r.pickup_lat + ',' + r.pickup_lng;
            mapA.target = '_blank';
            mapA.rel = 'noopener';
            mapA.className = 'rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-[11px] font-black text-emerald-900';
            mapA.textContent = '🗺️ الخريطة';
            actions.appendChild(mapA);
          }

          if (r.status === 'pending' || r.status === 'dispatched') {
            if (r.status === 'pending') {
              var dispBtn = document.createElement('button');
              dispBtn.type = 'button';
              dispBtn.className = 'rounded-xl bg-sky-600 px-3 py-1.5 text-[11px] font-black text-white';
              dispBtn.textContent = '🚑 جاري التوجيه';
              dispBtn.addEventListener('click', async function () {
                await S.client.from('ambulance_requests').update({ status: 'dispatched', updated_at: new Date().toISOString() }).eq('id', r.id);
                renderAmbulanceTab();
              });
              actions.appendChild(dispBtn);
            }
            var doneBtn = document.createElement('button');
            doneBtn.type = 'button';
            doneBtn.className = 'rounded-xl bg-emerald-600 px-3 py-1.5 text-[11px] font-black text-white';
            doneBtn.textContent = '✓ تم النقل';
            doneBtn.addEventListener('click', async function () {
              await S.client.from('ambulance_requests').update({ status: 'completed', updated_at: new Date().toISOString() }).eq('id', r.id);
              renderAmbulanceTab();
            });
            actions.appendChild(doneBtn);
          }
          if (r.status !== 'cancelled') {
            var admCancelBtn = document.createElement('button');
            admCancelBtn.type = 'button';
            admCancelBtn.className = 'rounded-xl bg-rose-600 px-3 py-1.5 text-[11px] font-black text-white';
            admCancelBtn.textContent = '✖️ إلغاء المهمة';
            admCancelBtn.addEventListener('click', async function () {
              admCancelBtn.disabled = true;
              var up = await S.client.from('ambulance_requests').update({
                status: 'cancelled',
                updated_at: new Date().toISOString()
              }).eq('id', r.id);
              if (up.error) {
                showMsg('⚠️ تعذر إلغاء المهمة: ' + up.error.message);
                admCancelBtn.disabled = false;
                return;
              }
              showMsg('✓ تم إلغاء مهمة الإسعاف من الإدارة.');
              renderAmbulanceTab();
            });
            actions.appendChild(admCancelBtn);
          }

          c.append(top, info, addr, actions);
          box.appendChild(c);
        });
      } catch (err) {
        box.innerHTML = '<div class="cg-card p-4 text-xs font-bold text-rose-700">يرجى تنفيذ ملف careguard_ambulance.sql في Supabase أولاً.</div>';
      }
    }

    tabBtn.addEventListener('click', renderAmbulanceTab);
    document.addEventListener('click', function (e) {
      if (e.target.closest('[data-adm-tab]') || e.target.closest('#admCallDeskTabBtn') || e.target.closest('#admSosDeskTabBtn')) {
        tabBtn.className = 'rounded-xl text-[#334E63] py-2 text-xs font-extrabold';
      }
    });
  }

  async function init() {
    var S = (window.CG_SHARED || window.CareGuard);
    if (!S || !S.client || typeof S.getSessionUser !== 'function') return;
    var user = null;
    try { user = await S.getSessionUser(); } catch (_) {}
    if (!user) return;
    if (isAdminPage()) {
      await initAdminAmbulanceDesk(S);
    } else {
      await initClientModal(S, user);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { try { init(); } catch (_) {} });
  } else {
    try { init(); } catch (_) {}
  }
})();
