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

  var KINE_TYPES = [
    { v: 'motor_rehab', ar: '🦵 علاج طبيعي حركي ومفاصل', fr: '🦵 Rééducation motrice' },
    { v: 'stroke_avc', ar: '🧠 تأهيل بعد جلطة (AVC)', fr: '🧠 Rééducation post-AVC' },
    { v: 'respiratory', ar: '🫁 علاج طبيعي تنفسي', fr: '🫁 Kiné respiratoire' },
    { v: 'post_op', ar: '🦴 علاج طبيعي بعد كسر أو عملية', fr: '🦴 Post-opératoire / fracture' },
    { v: 'massage', ar: '💆 تدليك طبي وإرخاء عضلي', fr: '💆 Massage thérapeutique' }
  ];

  var SESSIONS = [
    { v: '1', ar: 'حصة واحدة', fr: '1 séance' },
    { v: '5', ar: '5 حصص', fr: '5 séances' },
    { v: '10', ar: '10 حصص', fr: '10 séances' },
    { v: '20', ar: '20 حصة (برنامج كامل)', fr: '20 séances' },
    { v: 'other', ar: '✏️ أخرى (تحديد عدد الحصص)', fr: '✏️ Autre (préciser le nombre)' }
  ];

  var GENDERS = [
    { v: 'any', ar: '👥 لا يهم جنس الأخصائي', fr: '👥 Peu importe le genre' },
    { v: 'male', ar: '👨 أخصائي (رجل)', fr: '👨 Kinésithérapeute (Homme)' },
    { v: 'female', ar: '👩 أخصائية (امرأة)', fr: '👩 Kinésithérapeute (Femme)' }
  ];

  var state = {
    S: null,
    user: null,
    role: '',
    seniorId: null,
    seniorName: '',
    requesterName: '',
    phone: '',
    coords: { lat: null, lng: null },
    modal: null
  };

  function isFr() { return document.documentElement.lang === 'fr'; }
  function isAdminPage() { return !!document.getElementById('admList') || !!document.getElementById('kpiAlerts'); }
  function isFamilyPage() { return !!document.getElementById('famThinkBar'); }
  function isSeniorPage() { return !!document.getElementById('secSettings') && !isFamilyPage() && !isAdminPage(); }

  function kineLabel(v) {
    var f = KINE_TYPES.find(function (x) { return x.v === v; });
    return f ? (isFr() ? f.fr : f.ar) : v;
  }

  function genPin() {
    return String(Math.floor(1000 + Math.random() * 9000));
  }

  function ensureRequestModal() {
    if (state.modal) return state.modal;

    var ov = document.createElement('div');
    ov.id = 'cgKineModal';
    ov.className = 'hidden fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 p-3';

    var box = document.createElement('div');
    box.className = 'flex max-h-[92vh] w-full max-w-lg flex-col gap-2.5 overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl border border-[#CFE3F5]';

    var hdr = document.createElement('div');
    hdr.className = 'shrink-0 flex items-center justify-between gap-2';
    var h3 = document.createElement('h3');
    h3.className = 'text-base font-black text-[#0A4D68]';
    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'rounded-xl bg-slate-100 px-3 py-1 text-xs font-black text-slate-700';
    closeBtn.textContent = '✕';
    hdr.append(h3, closeBtn);

    var warn = document.createElement('p');
    warn.className = 'shrink-0 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-[11px] font-bold text-[#0A4D68]';

    var typeSel = document.createElement('select');
    typeSel.className = 'shrink-0 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm font-bold';

    var sessSel = document.createElement('select');
    sessSel.className = 'shrink-0 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm font-bold';

    var customSessInp = document.createElement('input');
    customSessInp.type = 'number';
    customSessInp.min = '1';
    customSessInp.max = '200';
    customSessInp.inputMode = 'numeric';
    customSessInp.className = 'hidden shrink-0 w-full rounded-xl border border-[#0A4D68]/40 bg-sky-50/40 px-3 py-2.5 text-sm font-bold';
    sessSel.addEventListener('change', function () {
      if (sessSel.value === 'other') {
        customSessInp.classList.remove('hidden');
        customSessInp.focus();
      } else {
        customSessInp.classList.add('hidden');
      }
    });

    var genSel = document.createElement('select');
    genSel.className = 'shrink-0 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm font-bold';

    var phoneInp = document.createElement('input');
    phoneInp.type = 'tel';
    phoneInp.dir = 'ltr';
    phoneInp.className = 'shrink-0 w-full rounded-xl border border-[#CBD5E1] px-3 py-2.5 text-sm font-bold';

    var addrRow = document.createElement('div');
    addrRow.className = 'shrink-0 flex gap-2';
    var addrInp = document.createElement('input');
    addrInp.type = 'text';
    addrInp.className = 'flex-1 rounded-xl border border-[#CBD5E1] px-3 py-2.5 text-sm font-bold';
    var gpsBtn = document.createElement('button');
    gpsBtn.type = 'button';
    gpsBtn.className = 'tap-btn rounded-xl border border-teal-300 bg-teal-50 px-3 py-2 text-xs font-black text-teal-900 shrink-0';
    addrRow.append(addrInp, gpsBtn);

    var notesInp = document.createElement('textarea');
    notesInp.rows = 3;
    notesInp.className = 'shrink-0 min-h-[76px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm font-bold';

    var submitBtn = document.createElement('button');
    submitBtn.type = 'button';
    submitBtn.className = 'shrink-0 tap-btn w-full rounded-2xl bg-[#0A4D68] py-3 text-sm font-black text-white shadow';

    var statusBox = document.createElement('div');
    statusBox.className = 'shrink-0 space-y-2 pt-2 border-t border-slate-200';

    box.append(hdr, warn, typeSel, sessSel, customSessInp, genSel, phoneInp, addrRow, notesInp, submitBtn, statusBox);
    ov.appendChild(box);
    document.body.appendChild(ov);

    closeBtn.addEventListener('click', function () { ov.classList.add('hidden'); });
    ov.addEventListener('click', function (e) { if (e.target === ov) ov.classList.add('hidden'); });

    function syncLabels() {
      var fr = isFr();
      h3.textContent = fr ? '🦵 Demander un kinésithérapeute' : '🦵 طلب أخصائي علاج طبيعي (كيني)';
      warn.textContent = fr
        ? '🛡️ Votre identité reste masquée jusqu\'à ce que vous choisissiez une offre.'
        : '🛡️ تبقى هويتك وهاتفك مخفيين عن الجميع حتى تختار العرض الأنسب.';
      phoneInp.placeholder = fr ? 'Téléphone * (+216 ...)' : 'رقم الهاتف للتواصل * (+216 ...)';
      addrInp.placeholder = fr ? 'Quartier / Adresse à Gabès' : 'الحي أو العنوان في قابس *';
      gpsBtn.textContent = fr ? '📍 GPS' : '📍 موقعي';
      customSessInp.placeholder = fr ? 'Nombre de séances souhaité (ex: 12)' : 'اكتب عدد الحصص المطلوبة (مثلاً: 12)';
      notesInp.placeholder = fr ? 'Détails médicaux (AVC, fracture, ordonnance...)' : 'تفاصيل الحالة (جلطة، كسر، وصفة طبية...)';
      submitBtn.textContent = fr ? '📨 Demander des devis' : '📨 إرسال الطلب واستقبال عروض الأسعار';

      typeSel.innerHTML = '';
      KINE_TYPES.forEach(function (it) {
        var o = document.createElement('option');
        o.value = it.v;
        o.textContent = fr ? it.fr : it.ar;
        typeSel.appendChild(o);
      });
      sessSel.innerHTML = '';
      SESSIONS.forEach(function (it) {
        var o = document.createElement('option');
        o.value = it.v;
        o.textContent = fr ? it.fr : it.ar;
        sessSel.appendChild(o);
      });
      genSel.innerHTML = '';
      GENDERS.forEach(function (it) {
        var o = document.createElement('option');
        o.value = it.v;
        o.textContent = fr ? it.fr : it.ar;
        genSel.appendChild(o);
      });
    }

    gpsBtn.addEventListener('click', function () {
      if (!navigator.geolocation) return;
      gpsBtn.disabled = true;
      navigator.geolocation.getCurrentPosition(
        function (pos) {
          state.coords.lat = pos.coords.latitude;
          state.coords.lng = pos.coords.longitude;
          gpsBtn.textContent = '✓ GPS';
          gpsBtn.disabled = false;
        },
        function () { gpsBtn.disabled = false; },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    });

    async function loadMyKineRequests() {
      if (!state.S || !state.user) return;
      statusBox.innerHTML = '';
      var q = state.S.client.from('kine_requests').select('*').order('created_at', { ascending: false }).limit(5);
      q = (state.seniorId && state.user && state.user.id) ? q.or('senior_id.eq.' + state.seniorId + ',user_id.eq.' + state.user.id) : (state.seniorId ? q.eq('senior_id', state.seniorId) : q.eq('user_id', state.user.id));
      var res = await q;
      var rows = res.data || [];
      if (!rows.length) return;

      var title = document.createElement('p');
      title.className = 'text-xs font-black text-[#0A4D68]';
      title.textContent = isFr() ? '📋 Vos demandes de kinésithérapie' : '📋 طلبات العلاج الطبيعي الخاصة بك';
      statusBox.appendChild(title);

      for (var i = 0; i < rows.length; i++) {
        (function (r) {
          var card = document.createElement('div');
          card.className = 'rounded-2xl border border-[#CFE3F5] bg-[#F8FBFF] p-3 space-y-2';
          var head = document.createElement('p');
          head.className = 'text-xs font-black text-[#0A4D68]';
          head.textContent = kineLabel(r.kine_type) + ' • ' + (r.sessions_count || '1') + ' حصة (' + r.status + ')';
          card.appendChild(head);

          if (r.status === 'accepted') {
            var info = document.createElement('p');
            info.className = 'text-xs font-bold text-emerald-900 bg-emerald-50 rounded-xl p-2';
            info.textContent = '✅ الأخصائي: ' + (r.provider_name || '') + ' • 📞 ' + (r.provider_phone || '') + ' • السعر: ' + (r.chosen_price || '') + ' • 🔐 رمز التأكيد: ' + (r.trip_pin || '');
            card.appendChild(info);
          } else if (r.status === 'pending') {
            var qWrap = document.createElement('div');
            qWrap.className = 'space-y-1.5';
            card.appendChild(qWrap);
            state.S.client.from('kine_quotes').select('*').eq('request_id', r.id).order('created_at', { ascending: true }).then(function (qRes) {
              var quotes = qRes.data || [];
              if (!quotes.length) {
                qWrap.innerHTML = '<p class="text-[11px] font-bold text-slate-500">⏳ في انتظار عروض أخصائيي العلاج الطبيعي...</p>';
                return;
              }
              quotes.forEach(function (q) {
                var qRow = document.createElement('div');
                qRow.className = 'flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-white p-2';
                var qTxt = document.createElement('div');
                qTxt.className = 'min-w-0';
                qTxt.innerHTML = '<p class="text-xs font-black text-[#0A4D68]">💰 ' + escapeHtml(q.price_dt) + ' • ⏱️ ' + escapeHtml(q.eta_note) + '</p><p class="text-[11px] font-bold text-slate-600">' + escapeHtml(q.provider_name) + (q.notes ? ' — ' + escapeHtml(q.notes) : '') + '</p>';
                var pickBtn = document.createElement('button');
                pickBtn.type = 'button';
                pickBtn.className = 'tap-btn shrink-0 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-black text-white';
                pickBtn.textContent = '✓ اختيار';
                pickBtn.addEventListener('click', async function () {
                  pickBtn.disabled = true;
                  var up = await state.S.client.from('kine_requests').update({
                    status: 'accepted',
                    provider_user_id: q.provider_user_id,
                    provider_name: q.provider_name,
                    provider_phone: q.provider_phone || '',
                    chosen_price: q.price_dt,
                    updated_at: new Date().toISOString()
                  }).eq('id', r.id).eq('status', 'pending').select('id').maybeSingle();
                  if (!up.error && up.data) {
                    await state.S.client.from('kine_quotes').update({ status: 'chosen' }).eq('id', q.id);
                  }
                  loadMyKineRequests();
                });
                qRow.append(qTxt, pickBtn);
                qWrap.appendChild(qRow);
              });
            });
          }

          if (r.status === 'pending') {
            var cancelBtn = document.createElement('button');
            cancelBtn.type = 'button';
            cancelBtn.className = 'tap-btn rounded-xl bg-rose-100 px-3 py-1 text-[11px] font-black text-rose-900';
            cancelBtn.textContent = '✖️ إلغاء الطلب';
            cancelBtn.addEventListener('click', async function () {
              await state.S.client.from('kine_requests').update({ status: 'cancelled', updated_at: new Date().toISOString() }).eq('id', r.id);
              loadMyKineRequests();
            });
            card.appendChild(cancelBtn);
          }

          statusBox.appendChild(card);
        })(rows[i]);
      }
    }

    submitBtn.addEventListener('click', async function () {
      var phone = phoneInp.value.trim() || state.phone;
      var addr = addrInp.value.trim();
      if (!phone || !addr) {
        alert(isFr() ? 'Veuillez saisir le téléphone et l\'adresse.' : 'يرجى إدخال رقم الهاتف والعنوان.');
        return;
      }
      var sessionsVal = sessSel.value;
      if (sessionsVal === 'other') {
        var customNum = parseInt(String(customSessInp.value || '').trim(), 10);
        if (!customNum || customNum < 1) {
          alert(isFr() ? 'Veuillez saisir le nombre de séances souhaité.' : 'يرجى كتابة عدد الحصص المطلوبة.');
          customSessInp.focus();
          return;
        }
        sessionsVal = String(customNum);
      }
      submitBtn.disabled = true;
      try {
        var res = await state.S.client.from('kine_requests').insert({
          senior_id: state.seniorId || null,
          user_id: state.user.id,
          requester_role: state.role || 'senior',
          requester_name: state.requesterName || 'مريض',
          senior_name: state.seniorName || state.requesterName || 'مريض',
          phone: phone,
          kine_type: typeSel.value,
          sessions_count: sessionsVal,
          preferred_gender: genSel.value,
          city: 'قابس',
          pickup_address: addr,
          pickup_lat: state.coords.lat,
          pickup_lng: state.coords.lng,
          notes: notesInp.value.trim(),
          trip_pin: genPin(),
          status: 'pending'
        });
        if (res.error) throw res.error;
        notesInp.value = '';
        customSessInp.value = '';
        await loadMyKineRequests();
      } catch (err) {
        alert('⚠️ ' + ((err && err.message) || 'Erreur'));
      } finally {
        submitBtn.disabled = false;
      }
    });

    state.modal = { ov: ov, phoneInp: phoneInp, syncLabels: syncLabels, loadMyKineRequests: loadMyKineRequests };
    return state.modal;
  }

  function openKineModal() {
    var m = ensureRequestModal();
    m.syncLabels();
    if (state.phone && !m.phoneInp.value) m.phoneInp.value = state.phone;
    m.ov.classList.remove('hidden');
    m.loadMyKineRequests();
  }

  function injectClientButton() {

    var knownKineQuoteIds = new Set(), kineQuotesBooted = false;
    function updateKineBadge(cnt) {
      var b = document.getElementById('cgSeniorKineBtn') || document.getElementById('cgFamKineBtn');
      if (!b) return;
      var old = document.getElementById('cgKineQuoteBadge');
      if (old) old.remove();
      if (cnt > 0) {
        var sp = document.createElement('span');
        sp.id = 'cgKineQuoteBadge';
        sp.className = 'inline-block mr-1.5 rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-black text-white animate-pulse';
        sp.textContent = '💰 ' + cnt + ' عرض سعر';
        b.appendChild(sp);
      }
    }
    async function checkKineQuotesBg() {
      try {
        var q = state.S.client.from('kine_requests').select('id, status').eq('status', 'pending').order('created_at', { ascending: false }).limit(5);
        q = (state.seniorId && state.user && state.user.id) ? q.or('senior_id.eq.' + state.seniorId + ',user_id.eq.' + state.user.id) : (state.seniorId ? q.eq('senior_id', state.seniorId) : q.eq('user_id', state.user.id));
        var rRes = await q;
        var pendIds = (rRes.data || []).map(function (r) { return r.id; });
        if (!pendIds.length) { updateKineBadge(0); kineQuotesBooted = true; return; }
        var qRes = await state.S.client.from('kine_quotes').select('id, request_id, provider_name, price_dt, eta_note').in('request_id', pendIds);
        var qRows = qRes.data || [];
        updateKineBadge(qRows.length);
        var newOnes = kineQuotesBooted ? qRows.filter(function (qt) { return !knownKineQuoteIds.has(qt.id); }) : [];
        var isFirstWithQuotes = !kineQuotesBooted && qRows.length > 0;
        qRows.forEach(function (qt) { knownKineQuoteIds.add(qt.id); });
        kineQuotesBooted = true;
        if (newOnes.length || isFirstWithQuotes) {
          var sample = newOnes[0] || qRows[0];
          try { if (navigator.vibrate) navigator.vibrate([300, 150, 300]); } catch (_) {}
          try { if (state.S && typeof state.S.playStrongRingtone === 'function') { state.S.playStrongRingtone(); setTimeout(function () { try { state.S.stopRingtone(); } catch (_) {} }, 3000); } } catch (_) {}
          var st = document.getElementById('cgQuoteAlertStack');
          if (!st) { st = document.createElement('div'); st.id = 'cgQuoteAlertStack'; st.className = 'fixed top-3 left-4 right-4 z-[96] mx-auto max-w-md flex flex-col gap-2 pointer-events-none'; document.body.appendChild(st); }
          var ex = document.getElementById('cgKineQuoteBanner'); if (ex) ex.remove();
          var ban = document.createElement('button');
          ban.id = 'cgKineQuoteBanner'; ban.type = 'button';
          ban.className = 'pointer-events-auto w-full rounded-2xl border-2 border-emerald-500 bg-emerald-600 px-4 py-3 text-xs font-black text-white shadow-2xl text-center';
          ban.textContent = '🦵 وصل عرض سعر للعلاج الطبيعي: ' + sample.price_dt + ' — اضغط هنا للموافقة';
          ban.addEventListener('click', function () { ban.remove(); openKineModal(); });
          st.appendChild(ban);
          setTimeout(function () { try { ban.remove(); } catch (_) {} }, 12000);
          if (!modal.classList.contains('hidden')) loadMyKineRequests();
        }
      } catch (_) {}
    }
    setTimeout(checkKineQuotesBg, 1000);
    if (state.S && typeof state.S.onAppResume === 'function') { state.S.onAppResume(checkKineQuotesBg); }
    state.S.client.channel('cg-kine-quotes-client-' + state.user.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'kine_quotes' }, function () {
        checkKineQuotesBg();
        if (!modal.classList.contains('hidden')) loadMyKineRequests();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'kine_requests' }, function () {
        checkKineQuotesBg();
        if (!modal.classList.contains('hidden')) loadMyKineRequests();
      })
      .subscribe();
    setInterval(function () {
      checkKineQuotesBg();
      if (!modal.classList.contains('hidden')) loadMyKineRequests();
    }, 10000);

    if (isFamilyPage()) {
      var anchor = document.getElementById('cgFamEqBtn') || document.getElementById('cgFamAmbBtn') || document.getElementById('cgFamVideoCallBtn') || document.getElementById('famThinkBar');
      if (!anchor || document.getElementById('cgFamKineBtn')) return;
      var btn = document.createElement('button');
      btn.id = 'cgFamKineBtn';
      btn.type = 'button';
      btn.className = 'tap-btn w-full rounded-2xl border-2 border-teal-700 bg-teal-50 px-4 py-3 text-sm font-black text-teal-900 shadow-sm mt-2';
      function syncF() { btn.textContent = isFr() ? '🦵 Kinésithérapie à domicile' : '🦵 طلب علاج طبيعي في المنزل (كيني)'; }
      syncF();
      btn.addEventListener('click', openKineModal);
      anchor.parentNode.insertBefore(btn, anchor.nextSibling);
      try { new MutationObserver(syncF).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] }); } catch (_) {}
    } else if (isSeniorPage()) {
      var tileNurse = document.getElementById('tileFindNurse');
      if (tileNurse && !document.getElementById('cgSeniorKineBtn')) {
        var grid = tileNurse.parentNode;
        var sBtn = document.createElement('button');
        sBtn.id = 'cgSeniorKineBtn';
        sBtn.type = 'button';
        sBtn.className = 'tap-btn flex flex-col justify-between rounded-[24px] border border-teal-200 bg-teal-50 p-4 text-start shadow-sm min-h-[136px]';
        sBtn.innerHTML =
          '<div class="text-3xl leading-none">🦵</div>' +
          '<div class="flex items-end justify-between gap-1.5 pt-2">' +
            '<div class="min-w-0">' +
              '<h3 id="cgSeniorKineTitle" class="text-base font-black text-[#0A4D68]">علاج طبيعي</h3>' +
              '<p id="cgSeniorKineSub" class="text-xs font-bold text-[#334E63]">كيني في البيت</p>' +
            '</div>' +
            '<span class="tile-arrow flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-200/80 text-xs font-black text-teal-900">←</span>' +
          '</div>';
        function syncS() {
          var t = document.getElementById('cgSeniorKineTitle');
          var sub = document.getElementById('cgSeniorKineSub');
          if (t) t.textContent = isFr() ? 'Kinésithérapie' : 'علاج طبيعي';
          if (sub) sub.textContent = isFr() ? 'Kiné à domicile' : 'كيني في البيت';
        }
        syncS();
        sBtn.addEventListener('click', openKineModal);
        grid.appendChild(sBtn);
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

  function injectAdminTab() {
    var nav = document.querySelector('[data-adm-tab="alerts"]');
    var box = document.getElementById('admList');
    if (!nav || !box || document.getElementById('tabKineAdmin')) return;
    var tabBar = nav.parentNode;

    var tabBtn = document.createElement('button');
    tabBtn.id = 'tabKineAdmin';
    tabBtn.type = 'button';
    tabBtn.className = 'rounded-xl text-[#334E63] py-2 text-xs font-extrabold';
    tabBtn.textContent = '🦵 العلاج الطبيعي';
    tabBar.appendChild(tabBtn);

    async function loadAdminKine() {
      document.querySelectorAll('[data-adm-tab], #admCallDeskTabBtn, #admSosDeskTabBtn, #cgAdmAmbTabBtn, #tabEqAdmin').forEach(function (b) {
        b.className = 'rounded-xl text-[#334E63] py-2 text-xs font-extrabold';
      });
      tabBtn.className = 'rounded-xl bg-[#0A4D68] text-white py-2 text-xs font-black';
      box.innerHTML = '<p class="text-xs font-bold text-[#4A657A]">⏳ جاري تحميل العلاج الطبيعي...</p>';

      var pRes, rRes, emailMap;
      try {
        [pRes, rRes, emailMap] = await Promise.all([
          state.S.client.from('kine_providers').select('*').order('created_at', { ascending: false }).limit(50),
          state.S.client.from('kine_requests').select('*').order('created_at', { ascending: false }).limit(50),
          fetchAdminEmailsMap(state.S)
        ]);
      } catch (err) {
        box.innerHTML = '<div class="cg-card p-4 text-xs font-black text-rose-800">⚠️ تعذر تحميل العلاج الطبيعي: ' + escapeHtml((err && err.message) || err) + '</div>';
        return;
      }
      box.innerHTML = '<div class="cg-card p-4 space-y-2"><h2 class="text-sm font-black text-[#0A4D68]">🦵 أخصائيو العلاج الطبيعي</h2><div id="kineAdmProvList" class="space-y-2"></div></div><div class="cg-card p-4 space-y-2"><h2 class="text-sm font-black text-[#0A4D68]">📋 طلبات العلاج الطبيعي</h2><div id="kineAdmReqList" class="space-y-2"></div></div>';
      var pBox = document.getElementById('kineAdmProvList');
      var rBox = document.getElementById('kineAdmReqList');

      (pRes.data || []).forEach(function (p) {
        var isApp = p.verification_status === 'approved' && p.is_active;
        var d = document.createElement('div');
        d.className = 'rounded-2xl border p-3.5 space-y-2 ' + (p.verification_status === 'pending' ? 'border-amber-300 bg-amber-50/40' : isApp ? 'border-emerald-200 bg-emerald-50/20' : 'border-slate-200 bg-slate-50');
        var hd = document.createElement('div');
        hd.className = 'flex items-center justify-between gap-2';
        var nm = document.createElement('span');
        nm.className = 'text-xs font-black text-[#0A4D68]';
        nm.textContent = '🦵 ' + (p.full_name || '—') + (p.gender === 'female' ? ' (أخصائية)' : ' (أخصائي)');
        var st = document.createElement('span');
        st.className = 'rounded-full px-2.5 py-0.5 text-xs font-black ' + (isApp ? 'bg-emerald-100 text-emerald-900' : p.verification_status === 'rejected' ? 'bg-rose-100 text-rose-900' : 'bg-amber-100 text-amber-950');
        st.textContent = isApp ? '✓ مفعّل' : p.verification_status === 'rejected' ? '✖️ مرفوض' : '⏳ بانتظار المراجعة';
        hd.append(nm, st);

        var info = document.createElement('div');
        info.className = 'rounded-xl border border-slate-200 bg-white p-2.5 space-y-1 text-[11px] font-bold text-[#334E63]';
        var em = emailMap[p.user_id] || '—';
        info.innerHTML =
          '<p>🩺 التخصص: <span class="font-black">' + escapeHtml(p.specialty || 'علاج طبيعي') + '</span></p>' +
          '<p>📧 البريد: <span dir="ltr" class="font-black text-[#0A4D68]">' + escapeHtml(em) + '</span></p>' +
          '<p>📞 الهاتف: <a dir="ltr" class="font-black text-[#0A4D68] underline" href="tel:' + escapeHtml(String(p.phone || '').replace(/[^\d+]/g, '')) + '">' + escapeHtml(p.phone || '—') + '</a> • 📍 المدينة: ' + escapeHtml(p.city || 'قابس') + '</p>' +
          '<p>🪪 رقم الشهادة / الترخيص: <span class="font-black">' + escapeHtml(p.license_number || '—') + '</span></p>' +
          '<p>🕒 تاريخ الانضمام: <span dir="ltr">' + escapeHtml(fmtAdminDate(p.created_at)) + '</span></p>';

        d.append(hd, info);
        if (p.license_photo) {
          var im = document.createElement('img');
          im.className = 'h-24 rounded-xl border object-cover cursor-pointer';
          (async function (imgEl, rawSrc) {
            var resolved = (state.S && state.S.resolveStorageUrl) ? await state.S.resolveStorageUrl(rawSrc) : rawSrc;
            imgEl.src = resolved;
            imgEl.addEventListener('click', function () { openSafeImagePopup(resolved); });
          })(im, p.license_photo);
          d.appendChild(im);
        }
        var row = document.createElement('div');
        row.className = 'flex gap-2';
        if (!isApp) {
          var appB = document.createElement('button');
          appB.type = 'button';
          appB.className = 'tap-btn rounded-xl bg-emerald-600 px-3 py-1.5 text-[11px] font-black text-white';
          appB.textContent = '✓ اعتماد وتفعيل';
          appB.addEventListener('click', async function () {
            appB.disabled = true;
            appB.textContent = '⏳ جاري التفعيل...';
            var ok = await adminUpdateProviderRow(state.S, 'kine_providers', p.id, { verification_status: 'approved', is_active: true });
            if (ok) loadAdminKine();
            else { appB.disabled = false; appB.textContent = '✓ اعتماد وتفعيل'; }
          });
          row.appendChild(appB);
        }
        if (p.verification_status !== 'rejected') {
          var rejB = document.createElement('button');
          rejB.type = 'button';
          rejB.className = 'tap-btn rounded-xl bg-rose-600 px-3 py-1.5 text-[11px] font-black text-white';
          rejB.textContent = '✖️ رفض / إيقاف';
          rejB.addEventListener('click', async function () {
            rejB.disabled = true;
            rejB.textContent = '⏳...';
            var ok = await adminUpdateProviderRow(state.S, 'kine_providers', p.id, { verification_status: 'rejected', is_active: false });
            if (ok) loadAdminKine();
            else { rejB.disabled = false; rejB.textContent = '✖️ رفض / إيقاف'; }
          });
          row.appendChild(rejB);
        }
        d.appendChild(row);
        pBox.appendChild(d);
      });
      if (!(pRes.data || []).length) pBox.innerHTML = '<p class="text-xs font-bold text-slate-500">لا يوجد أخصائيو علاج طبيعي مسجلون بعد.</p>';

      (rRes.data || []).forEach(function (r) {
        var d = document.createElement('div');
        d.className = 'rounded-2xl border border-slate-200 bg-white p-3 space-y-1';
        d.innerHTML = '<p class="text-xs font-black text-[#0A4D68]">' + escapeHtml(kineLabel(r.kine_type)) + ' (' + escapeHtml(r.sessions_count || '1') + ' حصة) • ' + escapeHtml(r.senior_name || r.requester_name || 'مريض') + ' (' + escapeHtml(r.status) + ')</p><p class="text-[11px] font-bold text-slate-600">📞 ' + escapeHtml(r.phone || '') + ' • 📍 ' + escapeHtml(r.pickup_address || r.city || '') + '</p>';
        if (r.status !== 'cancelled') {
          var cBtn = document.createElement('button');
          cBtn.type = 'button';
          cBtn.className = 'tap-btn rounded-lg bg-rose-100 px-2.5 py-1 text-[11px] font-black text-rose-900';
          cBtn.textContent = '✖️ إلغاء الطلب';
          cBtn.addEventListener('click', async function () {
            await state.S.client.from('kine_requests').update({ status: 'cancelled', updated_at: new Date().toISOString() }).eq('id', r.id);
            loadAdminKine();
          });
          d.appendChild(cBtn);
        }
        rBox.appendChild(d);
      });
      if (!(rRes.data || []).length) rBox.innerHTML = '<p class="text-xs font-bold text-slate-500">لا توجد طلبات علاج طبيعي بعد.</p>';
    }

    tabBtn.addEventListener('click', loadAdminKine);
  }

  async function initKine() {
    var S = (window.CG_SHARED || window.CareGuard);
    if (!S || !S.client || typeof S.getSessionUser !== 'function') return;
    state.S = S;
    var user = null;
    try { user = await S.getSessionUser(); } catch (_) {}
    if (!user) return;
    state.user = user;

    if (isAdminPage()) {
      injectAdminTab();
      return;
    }

    if (isFamilyPage()) {
      state.role = 'family';
      var lk = await S.client.from('senior_care_links').select('senior_id, requester_name, requester_phone, senior_profiles(display_name)').eq('requester_user_id', user.id).eq('role_type', 'family').eq('status', 'approved').order('created_at', { ascending: false }).limit(1);
      var row = lk.data && lk.data[0];
      if (row) {
        state.seniorId = row.senior_id;
        state.seniorName = (row.senior_profiles && row.senior_profiles.display_name) || '';
        state.requesterName = row.requester_name || '';
        state.phone = row.requester_phone || '';
      }
      injectClientButton();
    } else if (isSeniorPage()) {
      state.role = 'senior';
      var sp = await S.client.from('senior_profiles').select('id, display_name, senior_phone, emergency_phone').eq('user_id', user.id).order('created_at', { ascending: false }).limit(1);
      var sRow = sp.data && sp.data[0];
      if (sRow) {
        state.seniorId = sRow.id;
        state.seniorName = sRow.display_name || '';
        state.requesterName = sRow.display_name || '';
        state.phone = sRow.senior_phone || sRow.emergency_phone || '';
      }
      injectClientButton();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { try { initKine(); } catch (_) {} });
  } else {
    try { initKine(); } catch (_) {}
  }
})();