/* SoinsDar — الوحدة 5 (معزولة): خدمة طلب سيارة إسعاف خاصة (للمسنّ والعائلة والإدارة) */
(function () {
  'use strict';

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

    // Form fields
    var form = document.createElement('div');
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

    card.append(hdr, emBox, form, histWrap);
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

    async function loadHistory() {
      var box = document.getElementById('cgAmbHistory');
      if (!box) return;
      var fr = isFr();
      try {
        var q = S.client.from('ambulance_requests').select('*').order('created_at', { ascending: false }).limit(5);
        if (ctx.seniorId) q = q.eq('senior_id', ctx.seniorId);
        else q = q.eq('user_id', user.id);
        var res = await q;
        var list = res.data || [];
        box.innerHTML = '';
        if (!list.length) return;
        var h = document.createElement('p');
        h.className = 'text-xs font-black text-[#0A4D68]';
        h.textContent = fr ? '📋 Vos dernières demandes' : '📋 آخر طلبات الإسعاف';
        box.appendChild(h);
        list.forEach(function (r) {
          var row = document.createElement('div');
          row.className = 'rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs space-y-1';
          var st = statusInfo(r.status);
          var top = document.createElement('div');
          top.className = 'flex items-center justify-between gap-2';
          var dest = document.createElement('span');
          dest.className = 'font-black text-[#0B2538]';
          dest.textContent = '🏥 ' + (r.destination || '');
          var badge = document.createElement('span');
          badge.className = 'rounded-full px-2 py-0.5 text-[10px] font-black ' + st.cls;
          badge.textContent = st.label;
          top.append(dest, badge);
          var meta = document.createElement('p');
          meta.className = 'text-[11px] font-bold text-[#4A657A]';
          meta.textContent = transportLabel(r.transport_type) + ' • ' + fmtDate(r.created_at);
          row.append(top, meta);
          if (r.provider_name) {
            var prov = document.createElement('p');
            prov.className = 'text-[11px] font-black text-emerald-800';
            prov.textContent = (fr ? '🚑 Chauffeur / Société : ' : '🚑 المستجيب: ') + r.provider_name + (r.provider_phone ? (' (' + r.provider_phone + ')') : '');
            row.appendChild(prov);
          }
          if (r.trip_pin && (r.status === 'pending' || r.status === 'dispatched')) {
            var pinP = document.createElement('p');
            pinP.className = 'rounded-lg bg-amber-50 border border-amber-200 px-2 py-1 text-[11px] font-black text-amber-950';
            pinP.textContent = (fr ? '🔐 Code PIN (à donner au chauffeur) : ' : '🔐 كود التنفيذ (أعطه للسائق عند الوصول): ') + r.trip_pin;
            row.appendChild(pinP);
          }
          if (r.status === 'completed') {
            if (r.rating) {
              var rated = document.createElement('p');
              rated.className = 'text-[11px] font-black text-amber-700';
              rated.textContent = (fr ? '⭐ Votre évaluation : ' : '⭐ تقييمك للخدمة: ') + r.rating + '/5';
              row.appendChild(rated);
            } else {
              var rateBox = document.createElement('div');
              rateBox.className = 'flex items-center gap-1 pt-1';
              var rLbl = document.createElement('span');
              rLbl.className = 'text-[11px] font-black text-[#0A4D68]';
              rLbl.textContent = fr ? 'Évaluer :' : 'قيّم الخدمة:';
              rateBox.appendChild(rLbl);
              [1, 2, 3, 4, 5].forEach(function (stVal) {
                var sb = document.createElement('button');
                sb.type = 'button';
                sb.className = 'rounded-lg border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-black text-amber-900';
                sb.textContent = stVal + '⭐';
                sb.addEventListener('click', async function () {
                  await S.client.from('ambulance_requests').update({ rating: stVal }).eq('id', r.id);
                  showMsg(fr ? '✓ Merci pour votre évaluation !' : '✓ شكراً لتقييمك!');
                  loadHistory();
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
        sBtn.className = 'tap-btn flex w-full items-center justify-between gap-3 rounded-[24px] border-2 border-rose-300 bg-rose-50 px-4 py-3.5 text-start shadow-sm';
        var txtWrap = document.createElement('div');
        var h3 = document.createElement('h3');
        h3.className = 'text-base font-black text-rose-950';
        var sub = document.createElement('p');
        sub.className = 'text-xs font-extrabold text-rose-800';
        txtWrap.append(h3, sub);
        var arr = document.createElement('span');
        arr.className = 'flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rose-200 text-sm font-black text-rose-950';
        arr.textContent = '🚑';
        sBtn.append(txtWrap, arr);
        var syncS = function () {
          var fr = isFr();
          h3.textContent = fr ? 'Demander une ambulance privée' : 'طلب سيارة إسعاف خاصة';
          sub.textContent = fr ? 'Transfert patient (ou urgence 190 / 198)' : 'نقل مريض من المنزل للمصحة أو المستشفى';
        };
        syncS();
        sBtn.addEventListener('click', openModal);
        if (grid && grid.parentNode) {
          grid.parentNode.insertBefore(sBtn, grid.nextSibling);
        }
        try { new MutationObserver(syncS).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] }); } catch (_) {}
      }
    }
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
      document.querySelectorAll('[data-adm-tab], #admCallDeskTabBtn, #admSosDeskTabBtn').forEach(function (b) {
        b.className = 'rounded-xl text-[#334E63] py-2 text-xs font-extrabold';
      });
      tabBtn.className = 'rounded-xl bg-[#0A4D68] text-white py-2 text-xs font-black';
      box.innerHTML = '<p class="text-xs font-bold text-[#4A657A]">⏳ جاري تحميل طلبات سيارات الإسعاف...</p>';

      try {
        var provRes = await S.client.from('ambulance_providers').select('*').order('created_at', { ascending: false }).limit(50);
        var provs = (!provRes.error && provRes.data) ? provRes.data : [];
        var res = await S.client.from('ambulance_requests').select('*').order('created_at', { ascending: false }).limit(100);
        if (res.error) throw res.error;
        var list = res.data || [];
        var pendingProv = provs.filter(function (p) { return p.verification_status === 'pending'; }).length;
        var pendingCnt = list.filter(function (x) { return x.status === 'pending'; }).length + pendingProv;
        tabBtn.textContent = pendingCnt > 0 ? ('🚑 الإسعاف (' + pendingCnt + ')') : '🚑 الإسعاف';

        box.innerHTML = '';
        if (provs.length) {
          var pHead = document.createElement('p');
          pHead.className = 'text-xs font-black text-[#0A4D68]';
          pHead.textContent = '🪪 ملفات توثيق شركات وسائقي الإسعاف (' + provs.length + ')';
          box.appendChild(pHead);
          provs.forEach(function (pr) {
            var pc = document.createElement('div');
            pc.className = 'cg-card p-3.5 space-y-2 ' + (pr.verification_status === 'pending' ? 'border-amber-300 bg-amber-50/40' : '');
            var pt = document.createElement('div');
            pt.className = 'flex items-center justify-between gap-2';
            var pn = document.createElement('span');
            pn.className = 'text-xs font-black text-[#0A4D68]';
            pn.textContent = '🚑 ' + (pr.full_name || pr.company_name || '') + ' (' + (pr.company_name || '') + ')';
            var ps = document.createElement('span');
            ps.className = 'rounded-full px-2 py-0.5 text-[10px] font-black ' + (pr.verification_status === 'approved' ? 'bg-emerald-100 text-emerald-900' : pr.verification_status === 'rejected' ? 'bg-rose-100 text-rose-900' : 'bg-amber-100 text-amber-950');
            ps.textContent = pr.verification_status === 'approved' ? '✓ مفعّل' : pr.verification_status === 'rejected' ? '✖️ مرفوض' : '⏳ بانتظار المراجعة';
            pt.append(pn, ps);

            var pm = document.createElement('p');
            pm.className = 'text-[11px] font-bold text-[#334E63]';
            pm.textContent = '📞 ' + (pr.phone || '') + ' • 🚘 لوحة: ' + (pr.plate_number || '—') + ' • 🪪 رخصة: ' + (pr.license_number || '—') + ' • 📍 ' + (pr.city || '');

            var imgs = document.createElement('div');
            imgs.className = 'grid grid-cols-4 gap-1.5';
            [pr.vehicle_photo_1, pr.vehicle_photo_2, pr.vehicle_photo_3, pr.license_photo].forEach(function (src) {
              if (!src) return;
              var im = document.createElement('img');
              im.src = src;
              im.className = 'h-14 w-full rounded-lg object-cover border border-slate-200 cursor-pointer';
              im.addEventListener('click', function () {
                var w = window.open('', '_blank');
                if (w) { w.document.write('<img src="' + src + '" style="max-width:100%;height:auto;" />'); }
              });
              imgs.appendChild(im);
            });

            var pActs = document.createElement('div');
            pActs.className = 'flex gap-2';
            if (pr.verification_status !== 'approved') {
              var okB = document.createElement('button');
              okB.type = 'button';
              okB.className = 'rounded-xl bg-emerald-600 px-3 py-1.5 text-[11px] font-black text-white';
              okB.textContent = '✓ تفعيل الحساب';
              okB.addEventListener('click', async function () {
                await S.client.from('ambulance_providers').update({ verification_status: 'approved', is_active: true, updated_at: new Date().toISOString() }).eq('id', pr.id);
                renderAmbulanceTab();
              });
              pActs.appendChild(okB);
            }
            if (pr.verification_status !== 'rejected') {
              var rejB = document.createElement('button');
              rejB.type = 'button';
              rejB.className = 'rounded-xl bg-rose-600 px-3 py-1.5 text-[11px] font-black text-white';
              rejB.textContent = '✖️ رفض / إيقاف';
              rejB.addEventListener('click', async function () {
                await S.client.from('ambulance_providers').update({ verification_status: 'rejected', is_active: false, updated_at: new Date().toISOString() }).eq('id', pr.id);
                renderAmbulanceTab();
              });
              pActs.appendChild(rejB);
            }

            pc.append(pt, pm, imgs, pActs);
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
