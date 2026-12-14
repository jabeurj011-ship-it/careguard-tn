/* SoinsDar — وحدة معزولة: كراء الأجهزة الطبية (أكسجين، أسرّة طبية، كراسي متحركة...) */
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

  function isFamilyPage() { return !!document.getElementById('famThinkBar'); }
  function isAdminPage() { return !!document.getElementById('admList') || !!document.getElementById('kpiAlerts'); }
  function isSeniorPage() { return !!document.getElementById('secSettings') && !isFamilyPage() && !isAdminPage(); }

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

  var EQ_TYPES = [
    { val: 'oxygen_concentrator', ar: '🫁 مكثّف أو قارورة أكسجين', fr: '🫁 Concentrateur / Bouteille O2' },
    { val: 'hospital_bed', ar: '🛏️ سرير طبي لكبار السنّ', fr: '🛏️ Lit médicalisé' },
    { val: 'wheelchair', ar: '♿ كرسي متحرك', fr: '♿ Fauteuil roulant' },
    { val: 'anti_bedsore_mattress', ar: '🛌 مرتبة طبية مضادة للتقرّحات', fr: '🛌 Matelas anti-escarres' },
    { val: 'walker_crutches', ar: '🦯 مشّاية أو عكازات طبية', fr: '🦯 Déambulateur / Béquilles' },
    { val: 'nebulizer', ar: '💨 جهاز استنشاق / ترويض تنفسي', fr: '💨 Nébuliseur / Aérosol' },
    { val: 'other', ar: '🧰 أخرى (اكتب اسم الجهاز)', fr: '🧰 Autre (préciser)' }
  ];

  var DURATIONS = [
    { val: 'day', ar: 'يومي', fr: 'Journalier' },
    { val: 'week', ar: 'أسبوعي', fr: 'Hebdomadaire' },
    { val: 'month', ar: 'شهري', fr: 'Mensuel' },
    { val: 'open', ar: 'مدة مفتوحة', fr: 'Durée ouverte' }
  ];

  function eqLabel(t) {
    var fr = isFr();
    var found = EQ_TYPES.find(function (x) { return x.val === t; });
    return found ? (fr ? found.fr : found.ar) : (t || '');
  }

  function durLabel(d) {
    var fr = isFr();
    var found = DURATIONS.find(function (x) { return x.val === d; });
    return found ? (fr ? found.fr : found.ar) : (d || '');
  }

  function findReqBlocker(rows) {
    var active = (rows || []).find(function (r) { return r.status === 'pending' || r.status === 'accepted'; });
    if (active) return { type: 'active', req: active };
    var unrated = (rows || []).find(function (r) { return r.status === 'completed' && !r.rating; });
    if (unrated) return { type: 'unrated', req: unrated };
    return null;
  }

  function ensureRequestModal() {
    if (state.modal) return state.modal;

    var ov = document.createElement('div');
    ov.id = 'cgEqReqModal';
    ov.className = 'hidden fixed inset-0 z-[94] flex items-end sm:items-center justify-center bg-slate-950/75 p-3';

    var box = document.createElement('div');
    box.className = 'w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl border-2 border-[#0A4D68] space-y-3';

    var hdr = document.createElement('div');
    hdr.className = 'flex items-center justify-between gap-2';
    var h3 = document.createElement('h3');
    h3.className = 'text-base font-black text-[#0A4D68]';
    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'rounded-xl bg-slate-100 px-3 py-1 text-xs font-black text-slate-700';
    closeBtn.textContent = '✕';
    hdr.append(h3, closeBtn);

    var warn = document.createElement('p');
    warn.className = 'rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-[11px] font-bold text-[#0A4D68]';

    var typeSel = document.createElement('select');
    typeSel.className = 'w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm font-bold text-[#0B2538]';

    var otherTypeInp = document.createElement('input');
    otherTypeInp.type = 'text';
    otherTypeInp.className = 'hidden w-full rounded-xl border-2 border-sky-300 bg-sky-50/40 px-3 py-2.5 text-sm font-bold text-[#0B2538]';
    function toggleOtherInp() {
      if (typeSel.value === 'other') otherTypeInp.classList.remove('hidden');
      else otherTypeInp.classList.add('hidden');
    }
    typeSel.addEventListener('change', toggleOtherInp);

    var durSel = document.createElement('select');
    durSel.className = 'w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm font-bold text-[#0B2538]';

    var phoneInp = document.createElement('input');
    phoneInp.type = 'tel';
    phoneInp.className = 'w-full rounded-xl border border-[#CBD5E1] px-3 py-2.5 text-sm font-bold';

    var addrRow = document.createElement('div');
    addrRow.className = 'flex gap-2';
    var addrInp = document.createElement('input');
    addrInp.type = 'text';
    addrInp.className = 'flex-1 rounded-xl border border-[#CBD5E1] px-3 py-2.5 text-sm font-bold';
    var gpsBtn = document.createElement('button');
    gpsBtn.type = 'button';
    gpsBtn.className = 'tap-btn rounded-xl border border-sky-300 bg-sky-50 px-3 py-2 text-xs font-black text-sky-900 shrink-0';
    addrRow.append(addrInp, gpsBtn);

    var notesInp = document.createElement('textarea');
    notesInp.rows = 2;
    notesInp.className = 'w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm font-bold';

    var submitBtn = document.createElement('button');
    submitBtn.type = 'button';
    submitBtn.className = 'tap-btn w-full rounded-2xl bg-[#0A4D68] py-3 text-sm font-black text-white shadow';

    var statusBox = document.createElement('div');
    statusBox.className = 'space-y-2 pt-2 border-t border-slate-200';

    box.append(hdr, warn, typeSel, otherTypeInp, durSel, phoneInp, addrRow, notesInp, submitBtn, statusBox);
    ov.appendChild(box);
    document.body.appendChild(ov);

    closeBtn.addEventListener('click', function () { ov.classList.add('hidden'); });
    ov.addEventListener('click', function (e) { if (e.target === ov) ov.classList.add('hidden'); });

    gpsBtn.addEventListener('click', function () {
      if (!navigator.geolocation) return;
      gpsBtn.textContent = '⏳';
      navigator.geolocation.getCurrentPosition(
        function (pos) {
          state.coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          gpsBtn.textContent = '✓ GPS';
        },
        function () { gpsBtn.textContent = '📍 GPS'; },
        { enableHighAccuracy: true, timeout: 9000 }
      );
    });

    function syncLabels() {
      var fr = isFr();
      h3.textContent = fr ? '🛏️ Location d’équipements médicaux' : '🛏️ كراء الأجهزة الطبية';
      warn.textContent = fr
        ? 'ℹ️ Plateforme de mise en relation avec des loueurs agréés. Le réglage d’oxygène suit l’ordonnance médicale.'
        : 'ℹ️ التطبيق وسيط تنسيق مع مزوّدي الأجهزة المرخّصين؛ ضبط أجهزة الأكسجين يتم وفق وصفة الطبيب.';
      phoneInp.placeholder = fr ? '📞 Téléphone de contact' : '📞 رقم الهاتف للتواصل';
      addrInp.placeholder = fr ? '📍 Adresse de livraison (Gabès...)' : '📍 عنوان التوصيل (قابس...)';
      gpsBtn.textContent = state.coords.lat ? '✓ GPS' : '📍 GPS';
      otherTypeInp.placeholder = fr ? '🧰 Nom de l’équipement médical souhaité *' : '🧰 اكتب اسم الجهاز الطبي المطلوب *';
      notesInp.placeholder = fr ? '📝 Détails (débit O2, taille, étage...)' : '📝 ملاحظات (قوة الأكسجين، الطابق، تفاصيل...)';
      submitBtn.textContent = fr ? '🛏️ Envoyer la demande' : '🛏️ إرسال طلب الكراء';

      var curType = typeSel.value || 'oxygen_concentrator';
      typeSel.innerHTML = '';
      EQ_TYPES.forEach(function (t) {
        var o = document.createElement('option');
        o.value = t.val;
        o.textContent = fr ? t.fr : t.ar;
        typeSel.appendChild(o);
      });
      typeSel.value = curType;
      toggleOtherInp();

      var curDur = durSel.value || 'week';
      durSel.innerHTML = '';
      DURATIONS.forEach(function (d) {
        var o = document.createElement('option');
        o.value = d.val;
        o.textContent = (fr ? 'Durée : ' : 'المدة: ') + (fr ? d.fr : d.ar);
        durSel.appendChild(o);
      });
      durSel.value = curDur;
    }

    async function loadMyEqRequests() {
      if (!state.S || !state.user) return;
      var fr = isFr();
      var q = state.S.client.from('equipment_requests').select('*').order('created_at', { ascending: false }).limit(5);
      q = (state.seniorId && state.user && state.user.id) ? q.or('senior_id.eq.' + state.seniorId + ',user_id.eq.' + state.user.id) : (state.seniorId ? q.eq('senior_id', state.seniorId) : q.eq('user_id', state.user.id));
      var res = await q;
      statusBox.innerHTML = '';
      var rows = res.data || [];
      var blocker = findReqBlocker(rows);

      var fields = [typeSel, otherTypeInp, durSel, phoneInp, addrInp, gpsBtn, notesInp, submitBtn];
      if (blocker) {
        fields.forEach(function (el) { el.disabled = true; });
        submitBtn.classList.add('opacity-50');
        var bNote = document.createElement('p');
        bNote.className = 'rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] font-black text-amber-950';
        bNote.textContent = blocker.type === 'active'
          ? (fr ? '⏳ Demande en cours : annulez-la ou terminez-la avant d’en créer une autre.' : '⏳ لديك طلب نشط: يمكنك إلغاؤه أو إتمامه قبل إرسال طلب جديد.')
          : (fr ? '⭐ Évaluez votre dernière commande (1 à 5⭐) avant d’en envoyer une nouvelle.' : '⭐ قيّم الطلب السابق (1 إلى 5 نجوم) لفتح إرسال طلب جديد.');
        statusBox.appendChild(bNote);
      } else {
        fields.forEach(function (el) { el.disabled = false; });
        submitBtn.classList.remove('opacity-50');
      }

      if (!rows.length) {
        var empty = document.createElement('p');
        empty.className = 'text-xs font-bold text-slate-500 text-center';
        empty.textContent = fr ? 'Aucune demande récente.' : 'لا توجد طلبات كراء سابقة.';
        statusBox.appendChild(empty);
        return;
      }

      var pendIds = rows.filter(function (r) { return r.status === 'pending'; }).map(function (r) { return r.id; });
      var quotesByReq = {};
      if (pendIds.length) {
        var qRes = await state.S.client.from('equipment_quotes').select('*').in('request_id', pendIds).order('created_at', { ascending: true });
        (qRes.data || []).forEach(function (qt) {
          if (!quotesByReq[qt.request_id]) quotesByReq[qt.request_id] = [];
          quotesByReq[qt.request_id].push(qt);
        });
      }

      rows.forEach(function (r) {
        var row = document.createElement('div');
        row.className = 'rounded-2xl border border-slate-200 bg-slate-50 p-3 space-y-1.5';
        var stTxt = r.status === 'completed' ? (fr ? '✓ Livré / Terminé' : '✓ تم التسليم')
          : r.status === 'accepted' ? (fr ? '🚚 Accepté' : '🚚 تم القبول')
          : r.status === 'cancelled' ? (fr ? '✖️ Annulé' : '✖️ ملغى')
          : (fr ? '⏳ En attente' : '⏳ قيد الانتظار');
        var p1 = document.createElement('p');
        p1.className = 'text-xs font-black text-[#0A4D68]';
        p1.textContent = eqLabel(r.equipment_type) + ' • ' + durLabel(r.rental_duration) + ' — ' + stTxt;
        row.appendChild(p1);

        if (r.provider_name) {
          var p2 = document.createElement('p');
          p2.className = 'text-[11px] font-black text-emerald-800';
          p2.textContent = (fr ? '🏪 Fournisseur choisi : ' : '🏪 المزوّد المختار: ') + r.provider_name + (r.chosen_price ? (' — ' + r.chosen_price) : '') + (r.provider_phone ? (' (' + r.provider_phone + ')') : '');
          row.appendChild(p2);
        }
        if (r.status === 'pending') {
          var qList = quotesByReq[r.id] || [];
          var qWrap = document.createElement('div');
          qWrap.className = 'space-y-1.5 pt-1';
          if (!qList.length) {
            var waitQ = document.createElement('p');
            waitQ.className = 'text-[11px] font-bold text-amber-800';
            waitQ.textContent = fr ? '⏳ En attente des devis des fournisseurs...' : '⏳ بانتظار عروض الأسعار من مزوّدي الأجهزة...';
            qWrap.appendChild(waitQ);
          } else {
            var qHdr = document.createElement('p');
            qHdr.className = 'text-[11px] font-black text-[#0A4D68]';
            qHdr.textContent = fr ? ('💰 Offres reçues (' + qList.length + ') :') : ('💰 عروض الأسعار الواردة (' + qList.length + ') — اختر الأنسب:');
            qWrap.appendChild(qHdr);
            qList.forEach(function (qt) {
              var qCard = document.createElement('div');
              qCard.className = 'rounded-xl border border-emerald-200 bg-white p-2.5 flex items-center justify-between gap-2';
              var qInfo = document.createElement('div');
              qInfo.className = 'min-w-0 flex-1';
              qInfo.innerHTML = '<p class="text-xs font-black text-[#0A4D68]">🏪 ' + escapeHtml(qt.provider_name) + ' — <span class="text-emerald-700">' + escapeHtml(qt.price_dt) + '</span></p><p class="text-[11px] font-bold text-slate-600">⏱️ ' + escapeHtml(qt.duration_note) + (qt.notes ? (' • ' + escapeHtml(qt.notes)) : '') + '</p>';
              var pickBtn = document.createElement('button');
              pickBtn.type = 'button';
              pickBtn.className = 'tap-btn rounded-xl bg-emerald-600 px-3 py-1.5 text-[11px] font-black text-white shrink-0';
              pickBtn.textContent = fr ? '✓ Choisir' : '✓ اختيار';
              pickBtn.addEventListener('click', async function () {
                pickBtn.disabled = true;
                var up = await state.S.client.from('equipment_requests').update({
                  status: 'accepted',
                  provider_user_id: qt.provider_user_id,
                  provider_name: qt.provider_name,
                  provider_phone: qt.provider_phone || null,
                  chosen_price: qt.price_dt + ' (' + qt.duration_note + ')',
                  updated_at: new Date().toISOString()
                }).eq('id', r.id).eq('status', 'pending').select('id').maybeSingle();
                if (!up.error && up.data) {
                  await state.S.client.from('equipment_quotes').update({ status: 'chosen' }).eq('id', qt.id);
                }
                await loadMyEqRequests();
              });
              qCard.append(qInfo, pickBtn);
              qWrap.appendChild(qCard);
            });
          }
          row.appendChild(qWrap);
        }

        if (r.trip_pin && (r.status === 'pending' || r.status === 'accepted')) {
          var pinP = document.createElement('p');
          pinP.className = 'rounded-lg bg-amber-50 border border-amber-200 px-2 py-1 text-[11px] font-black text-amber-950';
          pinP.textContent = (fr ? '🔐 Code PIN (à donner à la livraison) : ' : '🔐 كود التسليم (أعطه للمزوّد عند الاستلام): ') + r.trip_pin;
          row.appendChild(pinP);

          var cancelBtn = document.createElement('button');
          cancelBtn.type = 'button';
          cancelBtn.className = 'tap-btn w-full rounded-xl border border-rose-300 bg-rose-50 py-1.5 text-[11px] font-black text-rose-800';
          cancelBtn.textContent = fr ? '✖️ Annuler cette demande' : '✖️ إلغاء هذا الطلب';
          cancelBtn.addEventListener('click', async function () {
            cancelBtn.disabled = true;
            await state.S.client.from('equipment_requests').update({ status: 'cancelled', updated_at: new Date().toISOString() }).eq('id', r.id);
            await loadMyEqRequests();
          });
          row.appendChild(cancelBtn);
        }

        if (r.status === 'completed' && !r.rating) {
          var rateWrap = document.createElement('div');
          rateWrap.className = 'flex items-center gap-1 pt-1';
          for (var s = 1; s <= 5; s++) {
            (function (stars) {
              var sb = document.createElement('button');
              sb.type = 'button';
              sb.className = 'rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-black text-amber-950';
              sb.textContent = stars + '⭐';
              sb.addEventListener('click', async function () {
                await state.S.client.from('equipment_requests').update({ rating: stars, updated_at: new Date().toISOString() }).eq('id', r.id);
                await loadMyEqRequests();
              });
              rateWrap.appendChild(sb);
            })(s);
          }
          row.appendChild(rateWrap);
        }
        statusBox.appendChild(row);
      });
    }

    submitBtn.addEventListener('click', async function () {
      var fr = isFr();
      var ph = String(phoneInp.value || '').trim();
      var addr = String(addrInp.value || '').trim();
      var eqType = typeSel.value || 'oxygen_concentrator';
      if (eqType === 'other') {
        var customEq = String(otherTypeInp.value || '').trim();
        if (!customEq) { alert(fr ? 'Précisez le nom de l’équipement.' : 'يرجى كتابة اسم الجهاز الطبي المطلوب.'); otherTypeInp.focus(); return; }
        eqType = '🧰 ' + customEq;
      }
      if (!ph) { alert(fr ? 'Entrez le téléphone.' : 'أدخل رقم الهاتف.'); return; }
      submitBtn.disabled = true;
      try {
        var ins = await state.S.client.from('equipment_requests').insert({
          senior_id: state.seniorId || null,
          user_id: state.user.id,
          requester_role: state.role || 'family',
          requester_name: state.requesterName || null,
          senior_name: state.seniorName || null,
          phone: ph,
          equipment_type: eqType,
          rental_duration: durSel.value || 'week',
          city: 'قابس',
          pickup_address: addr || null,
          pickup_lat: state.coords.lat,
          pickup_lng: state.coords.lng,
          notes: String(notesInp.value || '').trim() || null,
          trip_pin: String(Math.floor(1000 + Math.random() * 9000)),
          status: 'pending'
        });
        if (ins.error) throw ins.error;
        notesInp.value = '';
        otherTypeInp.value = '';
        await loadMyEqRequests();
      } catch (err) {
        alert('⚠️ ' + ((err && err.message) || 'Erreur'));
      } finally {
        submitBtn.disabled = false;
      }
    });

    state.modal = { ov: ov, phoneInp: phoneInp, syncLabels: syncLabels, loadMyEqRequests: loadMyEqRequests };
    return state.modal;
  }

  function openEqModal() {
    var m = ensureRequestModal();
    m.syncLabels();
    if (state.phone && !m.phoneInp.value) m.phoneInp.value = state.phone;
    m.ov.classList.remove('hidden');
    m.loadMyEqRequests();
  }

  function injectClientButton() {

    var knownEqQuoteIds = new Set(), eqQuotesBooted = false;
    function updateEqBadge(cnt) {
      var b = document.getElementById('cgSeniorEqBtn') || document.getElementById('cgFamEqBtn');
      if (!b) return;
      var old = document.getElementById('cgEqQuoteBadge');
      if (old) old.remove();
      if (cnt > 0) {
        var sp = document.createElement('span');
        sp.id = 'cgEqQuoteBadge';
        sp.className = 'inline-block mr-1.5 rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-black text-white animate-pulse';
        sp.textContent = '💰 ' + cnt + ' عرض سعر';
        b.appendChild(sp);
      }
    }
    async function checkEqQuotesBg() {
      try {
        var q = state.S.client.from('equipment_requests').select('id, status').eq('status', 'pending').order('created_at', { ascending: false }).limit(5);
        q = (state.seniorId && state.user && state.user.id) ? q.or('senior_id.eq.' + state.seniorId + ',user_id.eq.' + state.user.id) : (state.seniorId ? q.eq('senior_id', state.seniorId) : q.eq('user_id', state.user.id));
        var rRes = await q;
        var pendIds = (rRes.data || []).map(function (r) { return r.id; });
        if (!pendIds.length) { updateEqBadge(0); eqQuotesBooted = true; return; }
        var qRes = await state.S.client.from('equipment_quotes').select('id, request_id, provider_name, price_dt, duration_note').in('request_id', pendIds);
        var qRows = qRes.data || [];
        updateEqBadge(qRows.length);
        var newOnes = eqQuotesBooted ? qRows.filter(function (qt) { return !knownEqQuoteIds.has(qt.id); }) : [];
        var isFirstWithQuotes = !eqQuotesBooted && qRows.length > 0;
        qRows.forEach(function (qt) { knownEqQuoteIds.add(qt.id); });
        eqQuotesBooted = true;
        if (newOnes.length || isFirstWithQuotes) {
          var sample = newOnes[0] || qRows[0];
          try { if (navigator.vibrate) navigator.vibrate([300, 150, 300]); } catch (_) {}
          try { if (state.S && typeof state.S.playStrongRingtone === 'function') { state.S.playStrongRingtone(); setTimeout(function () { try { state.S.stopRingtone(); } catch (_) {} }, 3000); } } catch (_) {}
          var st = document.getElementById('cgQuoteAlertStack');
          if (!st) { st = document.createElement('div'); st.id = 'cgQuoteAlertStack'; st.className = 'fixed top-3 left-4 right-4 z-[96] mx-auto max-w-md flex flex-col gap-2 pointer-events-none'; document.body.appendChild(st); }
          var ex = document.getElementById('cgEqQuoteBanner'); if (ex) ex.remove();
          var ban = document.createElement('button');
          ban.id = 'cgEqQuoteBanner'; ban.type = 'button';
          ban.className = 'pointer-events-auto w-full rounded-2xl border-2 border-emerald-500 bg-emerald-600 px-4 py-3 text-xs font-black text-white shadow-2xl text-center';
          ban.textContent = '🛏️ وصل عرض سعر لجهاز طبي: ' + sample.price_dt + ' — اضغط هنا للموافقة';
          ban.addEventListener('click', function () { ban.remove(); openEqModal(); });
          st.appendChild(ban);
          setTimeout(function () { try { ban.remove(); } catch (_) {} }, 12000);
          if (!modal.classList.contains('hidden')) loadMyEqRequests();
        }
      } catch (_) {}
    }
    setTimeout(checkEqQuotesBg, 1000);
    if (state.S && typeof state.S.onAppResume === 'function') { state.S.onAppResume(checkEqQuotesBg); }
    state.S.client.channel('cg-eq-quotes-client-' + state.user.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'equipment_quotes' }, function () {
        checkEqQuotesBg();
        if (!modal.classList.contains('hidden')) loadMyEqRequests();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'equipment_requests' }, function () {
        checkEqQuotesBg();
        if (!modal.classList.contains('hidden')) loadMyEqRequests();
      })
      .subscribe();
    setInterval(function () {
      checkEqQuotesBg();
      if (!modal.classList.contains('hidden')) loadMyEqRequests();
    }, 10000);

    if (isFamilyPage()) {
      var anchor = document.getElementById('cgFamAmbBtn') || document.getElementById('cgFamVideoCallBtn') || document.getElementById('famThinkBar');
      if (!anchor || document.getElementById('cgFamEqBtn')) return;
      var btn = document.createElement('button');
      btn.id = 'cgFamEqBtn';
      btn.type = 'button';
      btn.className = 'tap-btn w-full rounded-2xl border-2 border-[#0A4D68] bg-sky-50 px-4 py-3 text-sm font-black text-[#0A4D68] shadow-sm mt-2';
      function syncF() { btn.textContent = isFr() ? '🛏️ Louer un équipement médical' : '🛏️ كراء أجهزة طبية (أكسجين، أسرّة...)'; }
      syncF();
      btn.addEventListener('click', openEqModal);
      anchor.parentNode.insertBefore(btn, anchor.nextSibling);
      try { new MutationObserver(syncF).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] }); } catch (_) {}
    } else if (isSeniorPage()) {
      var tileNurse = document.getElementById('tileFindNurse');
      if (tileNurse && !document.getElementById('cgSeniorEqBtn')) {
        var grid = tileNurse.parentNode;
        var sBtn = document.createElement('button');
        sBtn.id = 'cgSeniorEqBtn';
        sBtn.type = 'button';
        sBtn.className = 'tap-btn flex flex-col justify-between rounded-[24px] border border-sky-200 bg-sky-50 p-4 text-start shadow-sm min-h-[136px]';
        sBtn.innerHTML =
          '<div class="text-3xl leading-none">🛏️</div>' +
          '<div class="flex items-end justify-between gap-1.5 pt-2">' +
            '<div class="min-w-0">' +
              '<h3 id="cgSeniorEqTitle" class="text-base font-black text-[#0A4D68]">كراء الأجهزة الطبية</h3>' +
              '<p id="cgSeniorEqSub" class="text-xs font-bold text-[#334E63]">أكسجين، أسرّة، كراسي</p>' +
            '</div>' +
            '<span class="tile-arrow flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sky-200/80 text-xs font-black text-sky-900">←</span>' +
          '</div>';
        function syncS() {
          var t = document.getElementById('cgSeniorEqTitle');
          var sub = document.getElementById('cgSeniorEqSub');
          if (t) t.textContent = isFr() ? 'Équipement médical' : 'كراء الأجهزة الطبية';
          if (sub) sub.textContent = isFr() ? 'Oxygène, lits, fauteuils' : 'أكسجين، أسرّة، كراسي';
        }
        syncS();
        sBtn.addEventListener('click', openEqModal);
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
    if (!nav || !box || document.getElementById('tabEqAdmin')) return;
    var tabBar = nav.parentNode;

    var tabBtn = document.createElement('button');
    tabBtn.id = 'tabEqAdmin';
    tabBtn.type = 'button';
    tabBtn.className = 'rounded-xl text-[#334E63] py-2 text-xs font-extrabold';
    tabBtn.textContent = '🛏️ الأجهزة الطبية';
    tabBar.appendChild(tabBtn);

    async function loadAdminEq() {
      document.querySelectorAll('[data-adm-tab], #admCallDeskTabBtn, #admSosDeskTabBtn, #cgAdmAmbTabBtn, #tabKineAdmin').forEach(function (b) {
        b.className = 'rounded-xl text-[#334E63] py-2 text-xs font-extrabold';
      });
      tabBtn.className = 'rounded-xl bg-[#0A4D68] text-white py-2 text-xs font-black';
      box.innerHTML = '<p class="text-xs font-bold text-[#4A657A]">⏳ جاري تحميل الأجهزة الطبية...</p>';

      var pRes, rRes, emailMap;
      try {
        [pRes, rRes, emailMap] = await Promise.all([
          state.S.client.from('equipment_providers').select('*').order('created_at', { ascending: false }).limit(50),
          state.S.client.from('equipment_requests').select('*').order('created_at', { ascending: false }).limit(50),
          fetchAdminEmailsMap(state.S)
        ]);
      } catch (err) {
        box.innerHTML = '<div class="cg-card p-4 text-xs font-black text-rose-800">⚠️ تعذر تحميل الأجهزة الطبية: ' + escapeHtml((err && err.message) || err) + '</div>';
        return;
      }
      box.innerHTML = '<div class="cg-card p-4 space-y-2"><h2 class="text-sm font-black text-[#0A4D68]">🛏️ مزوّدو الأجهزة الطبية</h2><div id="eqAdmProvList" class="space-y-2"></div></div><div class="cg-card p-4 space-y-2"><h2 class="text-sm font-black text-[#0A4D68]">📦 طلبات كراء الأجهزة</h2><div id="eqAdmReqList" class="space-y-2"></div></div>';
      var pBox = document.getElementById('eqAdmProvList');
      var rBox = document.getElementById('eqAdmReqList');

      (pRes.data || []).forEach(function (p) {
        var isApp = p.verification_status === 'approved' && p.is_active;
        var d = document.createElement('div');
        d.className = 'rounded-2xl border p-3.5 space-y-2 ' + (p.verification_status === 'pending' ? 'border-amber-300 bg-amber-50/40' : isApp ? 'border-emerald-200 bg-emerald-50/20' : 'border-slate-200 bg-slate-50');
        var hd = document.createElement('div');
        hd.className = 'flex items-center justify-between gap-2';
        var nm = document.createElement('span');
        nm.className = 'text-xs font-black text-[#0A4D68]';
        nm.textContent = '🏪 ' + (p.company_name || p.full_name || '—');
        var st = document.createElement('span');
        st.className = 'rounded-full px-2.5 py-0.5 text-xs font-black ' + (isApp ? 'bg-emerald-100 text-emerald-900' : p.verification_status === 'rejected' ? 'bg-rose-100 text-rose-900' : 'bg-amber-100 text-amber-950');
        st.textContent = isApp ? '✓ مفعّل' : p.verification_status === 'rejected' ? '✖️ مرفوض' : '⏳ بانتظار المراجعة';
        hd.append(nm, st);

        var info = document.createElement('div');
        info.className = 'rounded-xl border border-slate-200 bg-white p-2.5 space-y-1 text-[11px] font-bold text-[#334E63]';
        var em = emailMap[p.user_id] || '—';
        info.innerHTML =
          '<p>👤 المسؤول: <span class="font-black">' + escapeHtml(p.full_name || '—') + '</span></p>' +
          '<p>📧 البريد: <span dir="ltr" class="font-black text-[#0A4D68]">' + escapeHtml(em) + '</span></p>' +
          '<p>📞 الهاتف: <a dir="ltr" class="font-black text-[#0A4D68] underline" href="tel:' + escapeHtml(String(p.phone || '').replace(/[^\d+]/g, '')) + '">' + escapeHtml(p.phone || '—') + '</a> • 📍 المدينة: ' + escapeHtml(p.city || 'قابس') + '</p>' +
          '<p>🪪 المعرّف / السجل: <span class="font-black">' + escapeHtml(p.license_number || '—') + '</span></p>' +
          '<p>🕒 تاريخ الانضمام: <span dir="ltr">' + escapeHtml(fmtAdminDate(p.created_at)) + '</span></p>';

        d.append(hd, info);
        if (p.store_photo) {
          var im = document.createElement('img');
          im.className = 'h-24 rounded-xl border object-cover cursor-pointer';
          (async function (imgEl, rawSrc) {
            var resolved = (state.S && state.S.resolveStorageUrl) ? await state.S.resolveStorageUrl(rawSrc) : rawSrc;
            imgEl.src = resolved;
            imgEl.addEventListener('click', function () { openSafeImagePopup(resolved); });
          })(im, p.store_photo);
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
            var ok = await adminUpdateProviderRow(state.S, 'equipment_providers', p.id, { verification_status: 'approved', is_active: true });
            if (ok) loadAdminEq();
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
            var ok = await adminUpdateProviderRow(state.S, 'equipment_providers', p.id, { verification_status: 'rejected', is_active: false });
            if (ok) loadAdminEq();
            else { rejB.disabled = false; rejB.textContent = '✖️ رفض / إيقاف'; }
          });
          row.appendChild(rejB);
        }
        d.appendChild(row);
        pBox.appendChild(d);
      });
      if (!(pRes.data || []).length) pBox.innerHTML = '<p class="text-xs font-bold text-slate-500">لا يوجد مزوّدون مسجلون بعد.</p>';

      (rRes.data || []).forEach(function (r) {
        var d = document.createElement('div');
        d.className = 'rounded-2xl border border-slate-200 bg-white p-3 space-y-1';
        d.innerHTML = '<p class="text-xs font-black text-[#0A4D68]">' + escapeHtml(eqLabel(r.equipment_type)) + ' • ' + escapeHtml(r.senior_name || r.requester_name || 'مريض') + ' (' + escapeHtml(r.status) + ')</p><p class="text-[11px] font-bold text-slate-600">📞 ' + escapeHtml(r.phone || '') + ' • 📍 ' + escapeHtml(r.pickup_address || r.city || '') + '</p>';
        if (r.status !== 'cancelled') {
          var cBtn = document.createElement('button');
          cBtn.type = 'button';
          cBtn.className = 'tap-btn rounded-lg bg-rose-100 px-2.5 py-1 text-[11px] font-black text-rose-900';
          cBtn.textContent = '✖️ إلغاء الطلب';
          cBtn.addEventListener('click', async function () {
            await state.S.client.from('equipment_requests').update({ status: 'cancelled', updated_at: new Date().toISOString() }).eq('id', r.id);
            loadAdminEq();
          });
          d.appendChild(cBtn);
        }
        rBox.appendChild(d);
      });
      if (!(rRes.data || []).length) rBox.innerHTML = '<p class="text-xs font-bold text-slate-500">لا توجد طلبات كراء بعد.</p>';
    }

    tabBtn.addEventListener('click', loadAdminEq);
  }

  async function initEquipment() {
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
    document.addEventListener('DOMContentLoaded', function () { try { initEquipment(); } catch (_) {} });
  } else {
    try { initEquipment(); } catch (_) {}
  }
})();
