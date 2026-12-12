/* SoinsDar — الوحدة 2 (معزولة): استغاثة موجهة للإدارة مع فرز أوّلي (تدخل طبي أم عائلي) */
(function () {
  'use strict';

  function isFrLang() {
    return String(document.documentElement.lang || '').toLowerCase().startsWith('fr');
  }

  var SYMPTOMS = [
    { id: 'chest', ar: 'ألم بالصدر', fr: 'Douleur poitrine', urgent: true },
    { id: 'breath', ar: 'ضيق تنفس', fr: 'Essoufflement', urgent: true },
    { id: 'fall', ar: 'دوخة أو سقوط', fr: 'Vertige / Chute', urgent: true },
    { id: 'sugar', ar: 'اضطراب سكر/ضغط', fr: 'Tension / Glycémie', urgent: true },
    { id: 'meds', ar: 'مشكلة في الدواء', fr: 'Question médicament', urgent: false },
    { id: 'family', ar: 'حاجة لمساعدة عائلية', fr: 'Besoin aide familiale', urgent: false }
  ];

  function localFallbackTriage(selectedIds, note, fr) {
    var txt = (note || '').toLowerCase();
    var hasUrgentChip = selectedIds.some(function (id) {
      var found = SYMPTOMS.find(function (s) { return s.id === id; });
      return found && found.urgent;
    });
    var urgentRegex = /(صدر|تنفس|اختناق|إغماء|اغماء|سقوط|وقعت|نزيف|دم|قلب|شلل|حرارة|سخونة|دوخة شديدة|سكر|ضغط|poitrine|respir|chute|malaise|saignement|coeur|tension|glyc)/i;
    var isMedical = hasUrgentChip || urgentRegex.test(txt);

    if (isMedical) {
      return {
        level: 'medical',
        reason: fr
          ? 'Symptômes pouvant nécessiter une évaluation médicale ou infirmière rapide.'
          : 'أعراض قد تستدعي تقييماً طبياً أو تمريضياً عاجلاً.',
        action: fr
          ? 'Appelez le 190 si la douleur/gêne est intense. L\'administration et l\'infirmier ont été alertés.'
          : 'اتصل بـ 190 فوراً إذا كانت الأعراض شديدة. تم إشعار الإدارة والممرض والعائلة.'
      };
    }
    return {
      level: 'family',
      reason: fr
        ? 'Situation orientée vers un soutien familial ou un suivi administratif.'
        : 'حالة تستدعي متابعة عائلية أو تواصلاً إدارياً هادئاً.',
      action: fr
        ? 'Votre famille et l\'administration ont reçu la demande pour vous contacter rapidement.'
        : 'تم توجيه التنبيه للعائلة وإدارة التطبيق للتواصل معك ومساعدتك.'
    };
  }

  function parseAiJson(raw) {
    if (!raw) return null;
    try {
      var m = String(raw).match(/\{[\s\S]*\}/);
      if (!m) return null;
      var obj = JSON.parse(m[0]);
      if (obj && (obj.level === 'medical' || obj.level === 'family')) return obj;
    } catch (_) {}
    return null;
  }

  async function evaluateWithAi(S, selectedLabels, selectedIds, note, profile, fr) {
    var fallback = localFallbackTriage(selectedIds, note, fr);
    try {
      var langName = fr ? 'français' : 'العربية';
      var prompt = [
        'Tu es un assistant de pré-triage (non diagnostique) pour une application tunisienne de soins aux seniors (SoinsDar).',
        'Classe cette alerte en exactement ONE level: "medical" (nécessite intervention médicale/infirmière urgente ou 190) OU "family" (soutien familial, oubli médicament, accompagnement, solitude).',
        'Réponds UNIQUEMENT en JSON valide sans texte autour: {"level":"medical"|"family","reason":"phrase courte en ' + langName + '","action":"conseil court en ' + langName + '"}',
        'Symptômes sélectionnés: ' + (selectedLabels.join(', ') || 'Aucun'),
        'Note du patient: ' + (note || 'Aucune'),
        'Antécédents/Maladies: ' + ((profile && profile.conditions) || 'Non précisé'),
        'Allergies: ' + ((profile && profile.allergies) || 'Non précisé')
      ].join('\n');

      var timeoutP = new Promise(function (resolve) { setTimeout(function () { resolve(null); }, 7500); });
      var invP = S.client.functions.invoke('gemini-proxy', { body: { prompt: prompt } }).catch(function () { return null; });
      var res = await Promise.race([invP, timeoutP]);
      var txt = res && res.data && (res.data.text || res.data.reply || res.data.result);
      var parsed = parseAiJson(txt);
      if (parsed) {
        return {
          level: parsed.level,
          reason: String(parsed.reason || fallback.reason).slice(0, 240),
          action: String(parsed.action || fallback.action).slice(0, 280)
        };
      }
    } catch (_) {}
    return fallback;
  }

  function buildSosTriageUI() {
    var modal = document.getElementById('sosModal');
    if (!modal || document.getElementById('cgSosTriageBox')) return null;
    var card = modal.querySelector('.max-w-md') || modal.firstElementChild;
    if (!card) return null;

    var box = document.createElement('div');
    box.id = 'cgSosTriageBox';
    box.className = 'rounded-2xl border-2 border-[#B6D8F2] bg-[#F2F8FF] p-3 space-y-2';

    var title = document.createElement('p');
    title.id = 'cgSosTriageTitle';
    title.className = 'text-xs font-black text-[#0A4D68]';

    var chipsWrap = document.createElement('div');
    chipsWrap.className = 'flex flex-wrap gap-1.5';
    var selected = {};

    SYMPTOMS.forEach(function (sym) {
      var b = document.createElement('button');
      b.type = 'button';
      b.dataset.symId = sym.id;
      b.className = 'rounded-xl border border-[#C2DBF0] bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#0B2538]';
      b.addEventListener('click', function () {
        selected[sym.id] = !selected[sym.id];
        b.className = selected[sym.id]
          ? 'rounded-xl border-2 border-[#0A4D68] bg-[#0A4D68] px-2.5 py-1 text-[11px] font-black text-white'
          : 'rounded-xl border border-[#C2DBF0] bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#0B2538]';
      });
      chipsWrap.appendChild(b);
    });

    var noteInp = document.createElement('textarea');
    noteInp.id = 'cgSosTriageNote';
    noteInp.rows = 2;
    noteInp.className = 'w-full rounded-xl border border-[#C2DBF0] bg-white px-3 py-2 text-xs font-bold text-[#0B2538]';

    var sendBtn = document.createElement('button');
    sendBtn.id = 'cgSosTriageSendBtn';
    sendBtn.type = 'button';
    sendBtn.className = 'tap-btn w-full rounded-xl bg-[#0A4D68] px-3 py-2.5 text-xs font-black text-white';

    var resBox = document.createElement('div');
    resBox.id = 'cgSosTriageResult';
    resBox.className = 'hidden rounded-xl p-2.5 text-xs font-bold space-y-1';

    var disclaimer = document.createElement('p');
    disclaimer.id = 'cgSosTriageDisclaimer';
    disclaimer.className = 'text-[10px] font-bold text-[#4A657A] leading-snug';

    box.append(title, chipsWrap, noteInp, sendBtn, resBox, disclaimer);

    var anchor = document.getElementById('sosMsg') || card.querySelector('.grid');
    if (anchor && anchor.parentNode === card) {
      card.insertBefore(box, anchor);
    } else {
      card.appendChild(box);
    }

    return {
      box: box, title: title, chipsWrap: chipsWrap, selected: selected,
      noteInp: noteInp, sendBtn: sendBtn, resBox: resBox, disclaimer: disclaimer
    };
  }

  async function initSosTriage() {
    var S = (window.CG_SHARED || window.CareGuard);
    if (!S || !S.client || typeof S.getSessionUser !== 'function') return;

    var ui = buildSosTriageUI();
    if (!ui) return;

    var user = null;
    try { user = await S.getSessionUser(); } catch (_) {}
    if (!user) return;

    var profile = null;
    try {
      var pRes = await S.client
        .from('senior_profiles')
        .select('id, display_name, senior_phone, emergency_phone, conditions, allergies')
        .eq('user_id', user.id)
        .limit(1)
        .maybeSingle();
      profile = pRes.data || null;
    } catch (_) {}

    function syncLang() {
      var fr = isFrLang();
      ui.title.textContent = fr
        ? '🩺 Alerte à l\'administration (évaluation rapide)'
        : '🩺 استغاثة لإدارة التطبيق (مع تقييم الحالة)';
      ui.noteInp.placeholder = fr
        ? 'Décrivez brièvement ce que vous ressentez...'
        : 'اكتب باختصار ما تشعر به أو سبب الطلب...';
      ui.sendBtn.textContent = fr
        ? '🩺 Envoyer à l\'administration & évaluer'
        : '🩺 إرسال استغاثة للإدارة وتقييم الحالة';
      ui.disclaimer.textContent = fr
        ? 'ℹ️ Pré-évaluation d\'aide uniquement : en cas de danger immédiat, appelez le 190.'
        : 'ℹ️ تقييم مساعِد أوّلي فقط: في الحالات الخطيرة اتصل فوراً بـ 190.';
      ui.chipsWrap.querySelectorAll('button').forEach(function (b) {
        var sym = SYMPTOMS.find(function (s) { return s.id === b.dataset.symId; });
        if (sym) b.textContent = fr ? sym.fr : sym.ar;
      });
    }

    ui.sendBtn.addEventListener('click', async function () {
      var fr = isFrLang();
      var selectedIds = Object.keys(ui.selected).filter(function (k) { return ui.selected[k]; });
      var selectedLabels = selectedIds.map(function (id) {
        var sym = SYMPTOMS.find(function (s) { return s.id === id; });
        return sym ? (fr ? sym.fr : sym.ar) : id;
      });
      var note = (ui.noteInp.value || '').trim();

      if (!selectedIds.length && !note) {
        ui.resBox.className = 'rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-xs font-black text-amber-950';
        ui.resBox.textContent = fr
          ? 'Veuillez choisir un symptôme ou écrire une courte note.'
          : 'يرجى اختيار سبب الاستغاثة أو كتابة ملاحظة قصيرة أولاً.';
        ui.resBox.classList.remove('hidden');
        return;
      }

      ui.sendBtn.disabled = true;
      ui.sendBtn.textContent = fr ? '⏳ Évaluation en cours...' : '⏳ جاري تقييم الحالة وإرسال الاستغاثة...';
      try {
        var evalRes = await evaluateWithAi(S, selectedLabels, selectedIds, note, profile, fr);
        var isMed = evalRes.level === 'medical';

        // 1) حفظ في جدول فرز الإدارة
        var insTriage = await S.client.from('admin_sos_triage').insert({
          senior_id: profile ? profile.id : null,
          user_id: user.id,
          senior_name: (profile && profile.display_name) || (fr ? 'Senior' : 'المسنّ'),
          senior_phone: (profile && profile.senior_phone) || '',
          emergency_phone: (profile && profile.emergency_phone) || '',
          symptoms: selectedLabels.join(' • '),
          patient_note: note,
          triage_level: evalRes.level,
          ai_reason: evalRes.reason,
          recommended_action: evalRes.action,
          status: 'open'
        });
        if (insTriage.error && !/admin_sos_triage/i.test(insTriage.error.message || '')) {
          throw insTriage.error;
        }

        // 2) إدراج تنبيه في جدول alerts الموجود أصلاً
        if (profile && profile.id) {
          var badgeTxt = isMed ? '🚨 تدخل طبي عاجل' : '💛 تدخل عائلي / متابعة';
          var fullMsg = badgeTxt + ' — ' + (profile.display_name || 'المسنّ') + ': ' +
            [selectedLabels.join('، '), note].filter(Boolean).join(' | ') +
            ' (' + evalRes.reason + ')';
          try {
            await S.client.from('alerts').insert({
              senior_id: profile.id,
              alert_type: 'sos',
              severity: isMed ? 'critical' : 'warning',
              status: 'open',
              message: fullMsg
            });
          } catch (_) {}

          // 3) إشعار القنوات المناسبة
          try {
            var msgs = [{ senior_id: profile.id, sender_user_id: user.id, sender_name: profile.display_name || 'المسنّ', sender_role: 'senior', channel: 'family', message_text: fullMsg }];
            if (isMed) {
              msgs.push({ senior_id: profile.id, sender_user_id: user.id, sender_name: profile.display_name || 'المسنّ', sender_role: 'senior', channel: 'nurse', message_text: fullMsg });
            }
            await S.client.from('care_direct_messages').insert(msgs);
          } catch (_) {}
        }

        // 4) عرض النتيجة للمسن
        ui.resBox.replaceChildren();
        ui.resBox.className = isMed
          ? 'rounded-xl border-2 border-rose-400 bg-rose-50 p-2.5 text-xs font-bold text-rose-950 space-y-1'
          : 'rounded-xl border-2 border-amber-400 bg-amber-50 p-2.5 text-xs font-bold text-amber-950 space-y-1';

        var h = document.createElement('p');
        h.className = 'font-black';
        h.textContent = isMed
          ? (fr ? '🚨 Orientation : Intervention médicale / infirmière urgente' : '🚨 التقييم الأوّلي: يستدعي تدخلاً طبياً / تمريضياً عاجلاً')
          : (fr ? '💛 Orientation : Suivi familial & administration' : '💛 التقييم الأوّلي: يستدعي تدخلاً عائلياً ومتابعة');

        var rP = document.createElement('p');
        rP.textContent = evalRes.reason;
        var aP = document.createElement('p');
        aP.className = 'font-black';
        aP.textContent = evalRes.action;

        ui.resBox.append(h, rP, aP);
        ui.resBox.classList.remove('hidden');

        // إبراز زر 190 إذا كانت الحالة طبية
        var btn190 = document.getElementById('sos190Btn');
        if (btn190 && isMed) {
          btn190.classList.add('ring-4', 'ring-rose-400', 'animate-pulse');
        }
      } catch (err) {
        ui.resBox.className = 'rounded-xl border border-rose-300 bg-rose-50 p-2.5 text-xs font-black text-rose-900';
        ui.resBox.textContent = fr
          ? 'Erreur d\'envoi. Utilisez le bouton SOS rouge ou appelez le 190.'
          : 'تعذر الإرسال، استخدم زر SOS الأحمر أو اتصل بـ 190 مباشرة.';
        ui.resBox.classList.remove('hidden');
      } finally {
        ui.sendBtn.disabled = false;
        syncLang();
      }
    });

    try {
      var obs = new MutationObserver(function () { syncLang(); });
      obs.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    } catch (_) {}

    syncLang();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      try { initSosTriage(); } catch (_) {}
    });
  } else {
    try { initSosTriage(); } catch (_) {}
  }
})();