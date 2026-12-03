'use strict';
  const S = window.CG_SHARED;
  const $ = S.$;
  let user = null;
  let seniorProfile = null;
  let seniorId = null;
  let meds = [];
  let appts = [];
  let takenMap = new Map();
  let alertedMedKeys = new Set();
  let preAlertedMedKeys = new Set();
  let lastMedDayStr = S.getLocalDateStr();
  let alertedApptIds = new Set();
  const WATER_SLOTS = ['08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00'];
  function getWaterSlotInfo() {
    const now = new Date();
    const mins = now.getHours() * 60 + now.getMinutes();
    let idx = -1;
    for (let i = 0; i < WATER_SLOTS.length; i++) {
      const [h, m] = WATER_SLOTS[i].split(':').map(Number);
      if (mins >= h * 60 + m) idx = i;
    }
    const slotKey = idx >= 0 ? WATER_SLOTS[idx] : null;
    const slotStartMins = idx >= 0 ? (Number(slotKey.split(':')[0]) * 60) : null;
    const nextSlot = (idx + 1 < WATER_SLOTS.length) ? WATER_SLOTS[idx + 1] : WATER_SLOTS[0];
    return { idx, slotKey, slotStartMins, mins, nextSlot };
  }
  function getTakenWaterSlots() {
    const today = S.getLocalDateStr();
    try {
      const raw = JSON.parse(localStorage.getItem('cg_v2_water_slots_' + (seniorId || 'x')) || '{}');
      return raw.date === today && Array.isArray(raw.slots) ? raw.slots : [];
    } catch (_) { return []; }
  }
  function markCurrentWaterSlotTaken() {
    const today = S.getLocalDateStr();
    const { slotKey } = getWaterSlotInfo();
    if (!slotKey) return false;
    const list = getTakenWaterSlots();
    if (list.includes(slotKey)) return false;
    list.push(slotKey);
    try { localStorage.setItem('cg_v2_water_slots_' + (seniorId || 'x'), JSON.stringify({ date: today, slots: list })); } catch (_) {}
    return true;
  }
  let activeDueAppt = null;
  let activeDueIds = [];
  let isMedDuePreview = false;
  let dmChannel = 'family';
  let mrTab = 'active';

  function switchTab(t) {
    $('secHome').classList.toggle('hidden', t !== 'home');
    $('secMeds').classList.toggle('hidden', t !== 'meds');
    $('secAppts').classList.toggle('hidden', t !== 'appts');
    $('secMsgs').classList.toggle('hidden', t !== 'msgs');
    $('secSettings').classList.toggle('hidden', t !== 'settings');
    $('navHome').className = 'flex flex-col items-center gap-0.5 ' + (t === 'home' ? 'text-[#0A4D68]' : 'text-[#4A657A]');
    $('navMeds').className = 'flex flex-col items-center gap-0.5 ' + (t === 'meds' ? 'text-[#0A4D68]' : 'text-[#4A657A]');
    $('navAppts').className = 'flex flex-col items-center gap-0.5 ' + (t === 'appts' ? 'text-[#0A4D68]' : 'text-[#4A657A]');
    $('navMsgs').className = 'flex flex-col items-center gap-0.5 ' + (t === 'msgs' ? 'text-[#0A4D68]' : 'text-[#4A657A]');
    $('navSet').className = 'flex flex-col items-center gap-0.5 ' + (t === 'settings' ? 'text-[#0A4D68]' : 'text-[#4A657A]');
    if (t === 'appts') loadAppts();
    if (t === 'msgs') {
      if ($('tileMsgsBadge')) $('tileMsgsBadge').classList.add('hidden');
      if (seniorId) { try { localStorage.setItem('cg_v2_msgs_seen_at_' + seniorId, new Date().toISOString()); } catch (_) {} }
      loadDirectMessages();
      if (seniorId && user) S.client.from('care_direct_messages').update({ read_at: new Date().toISOString() }).eq('senior_id', seniorId).neq('sender_user_id', user.id).is('read_at', null).then(() => refreshUnreadBadge()).catch(() => {});
    }
  }

  function applyTexts() {
    const isFr = S.getLang() === 'fr';
    $('langBtn').textContent = isFr ? 'عربي' : 'FR';
    if ($('srSpaceLbl')) $('srSpaceLbl').textContent = isFr ? 'Espace Senior' : 'فضاء المسنّ';
    if ($('srVoiceRingFamilyBtn')) $('srVoiceRingFamilyBtn').textContent = isFr ? '🎙️ Envoyer un vocal avec sonnerie directe à la famille' : '🎙️ أرسل صوتاً برنين مباشر للعائلة';
    $('hdrSub').textContent = (isFr ? 'La maison du bien-être • ' : 'رعايتهم تجمعنا • ') + S.CONFIG.VERSION + ' (v296)';
    $('greetPrefix').textContent = isFr ? 'Bonjour,' : 'مرحباً،';
    if ($('statusBarLbl')) $('statusBarLbl').textContent = isFr ? 'État du téléphone & batterie' : 'حالة الهاتف والبطارية';
    $('checkInLbl').textContent = isFr ? 'Je vais bien' : 'أنا بخير';
    $('tileMedsLbl').textContent = isFr ? 'Médicaments' : 'الأدوية';
    $('tileSosLbl').textContent = isFr ? 'Urgence' : 'الطوارئ';
    $('tileSosSub').textContent = isFr ? 'Appel rapide & SOS' : 'اتصال سريع وSOS';
    $('tileMsgsSub').textContent = isFr ? 'Famille & Infirmier' : 'العائلة والممرض';
    $('tileNurseLbl').textContent = isFr ? 'Infirmier' : 'طلب ممرض';
    $('tileNurseSub').textContent = isFr ? 'Demander une visite' : 'أقرب ممرض متاح';
    $('tileMsgsLbl').textContent = isFr ? 'Messages' : 'الرسائل';
    $('navHomeLbl').textContent = isFr ? 'Accueil' : 'الرئيسية';
    $('navMedsLbl').textContent = isFr ? 'Méds' : 'الأدوية';
    $('navApptsLbl').textContent = isFr ? 'RDV' : 'المواعيد';
    $('tileApptsLbl').textContent = isFr ? 'Rendez-vous & Examens' : 'المواعيد الطبية والفحوصات';
    $('apptsHeading').textContent = isFr ? '📅 Rendez-vous & Examens médicaux' : '📅 المواعيد الطبية والفحوصات';
    $('apptFastingLbl').textContent = isFr ? '🍽️ À jeun requis avant le RDV' : '🍽️ يتطلب صياماً قبل الموعد (تحليل على الريق)';
    $('addApptBtn').textContent = isFr ? '+ Enregistrer le rendez-vous' : '+ حفظ الموعد الطبي';
    $('navMsgsLbl').textContent = isFr ? 'Messages' : 'الرسائل';
    $('navSetLbl').textContent = isFr ? 'Paramètres' : 'الإعدادات';
    $('fnSub').textContent = isFr ? 'Demande envoyée au 1er infirmier vérifié à Gabès' : 'يرسل طلبك لأقرب ممرض موثق متاح في ولاية قابس';
    $('fnBcTitle').textContent = isFr ? '⚡ 1er infirmier disponible' : '⚡ طلب أقرب ممرض متاح الآن';
    $('fnBcSub').textContent = isFr ? 'Envoyé à tous — le 1er qui accepte vient' : 'يرسل الطلب للجميع — أول ممرض يقبل يحضر إليك';
    if ($('openMyReqsBtn').lastElementChild) $('openMyReqsBtn').lastElementChild.textContent = isFr ? 'Demandes' : 'طلباتي';
    if ($('openProfileBtn').lastElementChild) $('openProfileBtn').lastElementChild.textContent = isFr ? 'Profil' : 'بياناتي';
    $('medsHeading').textContent = isFr ? '💊 Programme des médicaments' : '💊 جدول الأدوية اليومي';
    $('addMedBtn').textContent = isFr ? '+ Ajouter' : '+ إضافة دواء';
    $('rxPhotoLbl').textContent = isFr ? '📷 Importer depuis une photo d\'ordonnance' : '📷 إضافة الأدوية من صورة الوصفة أو العلبة';
    $('rxAnalyzeBtn').textContent = isFr ? '✨ Lire avec l\'IA' : '✨ قراءة الأدوية بالذكاء الاصطناعي';
    $('rxSaveAllBtn').textContent = isFr ? '✓ Enregistrer la sélection' : '✓ حفظ الأدوية المحددة في الجدول';
    $('chFamBtn').textContent = isFr ? '💚 Famille' : '💚 العائلة';
    $('chNurseBtn').textContent = isFr ? '🩺 Infirmier' : '🩺 الممرض';
    $('dmInput').placeholder = isFr ? 'Écrivez votre message ici...' : 'اكتب رسالتك هنا...';
    $('dmSendBtn').textContent = isFr ? 'Envoyer' : 'إرسال';
    $('setHeading').textContent = isFr ? '⚙️ Paramètres & Alertes' : '⚙️ الإعدادات والتنبيهات';
    $('waterLbl').textContent = isFr ? 'Eau bue aujourd\'hui' : 'شرب الماء اليوم';
    $('testVoiceBtn').textContent = isFr ? '🔊 Tester le rappel vocal' : '🔊 تجربة التذكير الصوتي';
    $('ringtoneBtn').textContent = isFr ? '🔔 Sonnerie d\'alerte' : '🔔 نغمة التنبيه';
    if (!$('pushBtn').textContent.includes('✓')) $('pushBtn').textContent = isFr ? '📲 Activer les notifications' : '📲 تفعيل إشعارات الخلفية';
    $('testNativeCallAlarmBtn').textContent = isFr ? '📞 Tester l\'appel médicament (5s)' : '📞 تجربة منبّه «مكالمة الدواء» بعد 5 ثوانٍ';
    $('editProfSetBtn').textContent = isFr ? '👤 Modifier profil & photo' : '👤 تحديث معلومات المسنّ والصورة';
    $('exportReportBtn').textContent = isFr ? '📥 Exporter le bilan santé (PDF)' : '📥 تصدير التقرير الصحي (PDF / HTML)';
    $('switchRoleBtn').textContent = isFr ? '🔄 Changer de rôle' : '🔄 تغيير الدور';
    $('signOutBtn').textContent = isFr ? '🚪 Déconnexion' : '🚪 تسجيل الخروج';
    $('deleteAccountBtn').textContent = isFr ? '🗑️ Supprimer mes données' : '🗑️ حذف بياناتي وحسابي نهائياً';
    $('setQrTitle').textContent = isFr ? '📷 Partager SoinsDar par QR Code' : '📷 شارك تطبيق SoinsDar عبر QR Code';
    $('setQrSub').textContent = isFr ? 'Scannez avec un autre téléphone pour ouvrir l\'app' : 'امسح الكود بهاتف آخر لفتح التطبيق مباشرة';
    if ($('openEmCardBtn')) {
      const lbl = $('openEmCardBtn').lastElementChild || $('openEmCardBtn');
      lbl.textContent = isFr ? 'Urgences' : 'الإسعاف';
    }
    if (typeof seniorProfile !== 'undefined' && seniorProfile) {
      if (typeof renderSeniorHeader === 'function') renderSeniorHeader();
      try {
        const cachedCi = localStorage.getItem('cg_v2_last_checkin_' + seniorId);
        if (cachedCi && $('lastCheckInTxt') && typeof formatCheckInText === 'function') {
          $('lastCheckInTxt').textContent = formatCheckInText(cachedCi);
        }
      } catch (_) {}
    }
    if ($('setApkLbl')) $('setApkLbl').textContent = isFr ? 'Télécharger l\'application (Android APK)' : 'تحميل التطبيق على الهاتف (APK)';
    if ($('fallDetectLbl')) $('fallDetectLbl').textContent = isFr ? '🛡️ Détection de chute automatique' : '🛡️ كشف السقوط التلقائي';
    if (typeof syncFallBtnUI === 'function') syncFallBtnUI();
    if ($('testFallBtn')) $('testFallBtn').textContent = isFr ? '⚠️ Tester l\'alerte chute (25s)' : '⚠️ تجربة تنبيه السقوط (عدّ تنازلي 25 ثانية)';
    document.querySelectorAll('.tile-arrow').forEach((el) => { el.textContent = isFr ? '→' : '←'; });
    const opts = $('fnGenderSel').options;
    if (opts && opts.length >= 3) {
      opts[0].textContent = isFr ? '🤝 Peu importe (Homme ou Femme)' : '🤝 لا يهم (ممرض أو ممرضة)';
      opts[1].textContent = isFr ? '👩‍⚕️ Infirmière uniquement' : '👩‍⚕️ ممرضة فقط';
      opts[2].textContent = isFr ? '👨‍⚕️ Infirmier uniquement' : '👨‍⚕️ ممرض فقط';
    }
  }

  async function ensureSenior() {
    const { data: rows } = await S.client.from('senior_profiles').select('*').eq('user_id', user.id).limit(1);
    if (rows && rows[0]) {
      seniorProfile = rows[0];
    } else {
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      const rnd = new Uint8Array(6);
      (window.crypto || window.msCrypto).getRandomValues(rnd);
      const code = 'CG-' + Array.from(rnd, (b) => chars[b % chars.length]).join('');
      const name = (user.user_metadata && user.user_metadata.full_name) || 'المسنّ';
      const { data: ins, error: insErr } = await S.client.from('senior_profiles').insert({ user_id: user.id, display_name: name, registration_number: code }).select('*').single();
      if (insErr || !ins) {
        const fb = $('checkInFeedback');
        if (fb) { fb.textContent = S.getLang() === 'fr' ? '⚠️ Erreur de chargement du profil — réessayez.' : '⚠️ تعذر تهيئة الملف الشخصي — تحقق من الإنترنت وأعد المحاولة.'; fb.classList.remove('hidden'); }
        return;
      }
      seniorProfile = ins;
    }
    if (!seniorProfile) return;
    seniorId = seniorProfile.id;
    renderSeniorHeader();
    loadLastCheckIn();
    loadApprovedFamilyBadge();
  }

  function formatCheckInText(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const isFr = S.getLang() === 'fr';
    const t = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const sameDay = d.toDateString() === new Date().toDateString();
    const dt = sameDay ? '' : (d.toLocaleDateString([], { day: '2-digit', month: '2-digit' }) + ' • ');
    return isFr ? `✓ Dernière confirmation : ${dt}${t}` : `✓ آخر تأكيد: ${dt}${t}`;
  }

  async function loadLastCheckIn() {
    if (!seniorId) return;
    const lsKey = 'cg_v2_last_checkin_' + seniorId;
    try {
      const cached = localStorage.getItem(lsKey);
      if (cached) $('lastCheckInTxt').textContent = formatCheckInText(cached);
    } catch (_) {}
    try {
      const { data } = await S.client
        .from('safety_checkins')
        .select('checked_in_at')
        .eq('senior_id', seniorId)
        .order('checked_in_at', { ascending: false })
        .limit(1);
      if (data && data[0] && data[0].checked_in_at) {
        try { localStorage.setItem(lsKey, data[0].checked_in_at); } catch (_) {}
        $('lastCheckInTxt').textContent = formatCheckInText(data[0].checked_in_at);
      }
    } catch (_) {}
  }

  const MED_TAG_FR = {
    'لا توجد حساسية': 'Aucune allergie',
    'حساسية البنسلين': 'Allergie à la pénicilline',
    'حساسية الأسبرين / المسكنات': 'Allergie aspirine / antalgiques',
    'حساسية مضادات حيوية أخرى': 'Allergie autres antibiotiques',
    'حساسية غذائية': 'Allergie alimentaire',
    'غير متأكد / أخرى': 'Incertain / Autre',
    'لا توجد أمراض مزمنة': 'Aucune maladie chronique',
    'ارتفاع ضغط الدم': 'Hypertension artérielle',
    'السكري': 'Diabète',
    'أمراض القلب': 'Maladies cardiaques',
    'الربو / الحساسية التنفسية': 'Asthme / Allergie respiratoire',
    'ألزهايمر / ضعف الذاكرة': 'Alzheimer / Troubles de la mémoire',
    'غير متأكد / أمراض أخرى': 'Incertain / Autres maladies'
  };
  function translateMedicalTags(val, isFr) {
    if (!val) return val;
    if (!isFr) return val;
    return String(val).split(/[،,]/).map((s) => {
      const t = s.trim();
      return MED_TAG_FR[t] || t;
    }).filter(Boolean).join(', ');
  }

  function renderSeniorHeader() {
    if (!seniorProfile) return;
    const isFr = S.getLang() === 'fr';
    $('heroName').textContent = seniorProfile.display_name || (isFr ? 'Senior' : 'المسنّ');
    $('myCodeTxt').textContent = seniorProfile.registration_number || 'CG------';
    const mr = $('heroMedRows');
    if (mr) {
      mr.replaceChildren();
      const addHRow = (icon, lbl, val, cls) => {
        if (!val) return;
        const d = document.createElement('div');
        d.className = `rounded-xl px-2.5 py-1 text-[11px] flex items-start gap-1 ${cls}`;
        const k = document.createElement('span'); k.className = 'shrink-0 font-black'; k.textContent = `${icon} ${lbl}:`;
        const v = document.createElement('span'); v.className = 'min-w-0 flex-1 font-bold break-words'; v.dir = 'auto'; v.textContent = val;
        d.append(k, v);
        mr.appendChild(d);
      };
      const pType = getPatientType();
      addHRow(pType === 'patient' ? '🩺' : '👴', isFr ? 'Statut' : 'الصفة', pType === 'patient' ? (isFr ? 'Patient' : 'مريض') : (isFr ? 'Senior' : 'كبير سنّ'), 'bg-[#E8F4FD] text-[#0A4D68] border border-[#B6D8F2]');
      addHRow('🩸', isFr ? 'Groupe' : 'فصيلة الدم', seniorProfile.blood_type, 'bg-rose-50 text-rose-900 border border-rose-200');
      addHRow('⚠️', isFr ? 'Allergies' : 'الحساسية', translateMedicalTags(seniorProfile.allergies, isFr), 'bg-amber-50 text-amber-950 border border-amber-200');
      addHRow('🩺', isFr ? 'Maladies' : 'الأمراض', translateMedicalTags(seniorProfile.conditions, isFr), 'bg-emerald-50 text-[#0A4D68] border border-emerald-200');
      if (!mr.childNodes.length) {
        const sp = document.createElement('span');
        sp.className = 'inline-block rounded-full bg-white border border-[#CFE3F5] px-2.5 py-0.5 text-[11px] font-extrabold text-[#0B2538]';
        sp.textContent = '🛡️ ' + (isFr ? 'Fiche médicale' : 'البطاقة الطبية');
        mr.appendChild(sp);
      }
    }
    const av = $('heroAvatar');
    av.replaceChildren();
    if (seniorProfile.avatar_url) {
      const img = document.createElement('img');
      img.src = seniorProfile.avatar_url; img.className = 'h-full w-full object-cover';
      av.appendChild(img);
    } else {
      av.textContent = (seniorProfile.display_name || 'م').charAt(0).toUpperCase();
    }
    const today = S.getLocalDateStr();
    const takenSlots = getTakenWaterSlots();
    const wCnt = Math.max(takenSlots.length, seniorProfile.water_date === today ? (seniorProfile.water_count || 0) : 0);
    const { slotKey, nextSlot } = getWaterSlotInfo();
    if (!slotKey) {
      $('waterVal').textContent = `${wCnt} / 8 (` + (isFr ? `prochain ${nextSlot}` : `الموعد ${nextSlot}`) + ')';
    } else if (takenSlots.includes(slotKey)) {
      $('waterVal').textContent = `${wCnt} / 8 ✓ (` + (isFr ? `prochain ${nextSlot}` : `التالي ${nextSlot}`) + ')';
    } else {
      $('waterVal').textContent = `${wCnt} / 8 (` + (isFr ? `valider ${slotKey}` : `تأكيد ${slotKey}`) + ')';
    }
    if (seniorProfile.emergency_phone && S.safeTelHref(seniorProfile.emergency_phone)) {
      $('callEmFamLink').href = S.safeTelHref(seniorProfile.emergency_phone);
      $('callEmFamLink').classList.remove('hidden');
    }
  }

  async function loadMeds() {
    if (!seniorId) return;
    const todayStart = S.getLocalDayStartIso();
    let mRes = await S.client.from('medications').select('id, name, dosage, is_active, pill_image_url, voice_note_url, stock_count, added_by_name, added_by_role, updated_by_name, updated_by_role, updated_at').eq('senior_id', seniorId).order('created_at', { ascending: false });
    if (mRes.error) {
      mRes = await S.client.from('medications').select('id, name, dosage, is_active, pill_image_url').eq('senior_id', seniorId).order('created_at', { ascending: false });
    }
    if (mRes.error) {
      mRes = await S.client.from('medications').select('id, name, dosage, is_active').eq('senior_id', seniorId).order('created_at', { ascending: false });
    }
    if (mRes.error && /is_active/i.test(mRes.error.message || '')) {
      mRes = await S.client.from('medications').select('id, name, dosage').eq('senior_id', seniorId).order('created_at', { ascending: false });
    }
    const { data: logRows } = await S.client.from('medication_logs').select('medication_id, status, logged_at').eq('senior_id', seniorId).gte('logged_at', todayStart);
    const _lpm = getLocalPillMap();
    meds = (mRes.data || []).filter((x) => x.is_active !== false).map((x) => {
      if (!x.pill_image_url && _lpm[x.id]) x.pill_image_url = _lpm[x.id];
      return x;
    });
    takenMap = new Map();
    (logRows || []).forEach((l) => {
      if (l.status === 'taken') takenMap.set(l.medication_id, l.logged_at || new Date().toISOString());
    });
    renderMeds();
    syncNativeMedAlarms();
    loadSeniorMedAudit();
  }
  async function loadSeniorMedAudit() {
    const box = $('srMedAuditList');
    if (!box || !seniorId) return;
    const isFr = S.getLang() === 'fr';
    try {
      const { data } = await S.client.from('med_change_logs').select('medication_name, action, actor_name, actor_role, details, created_at').eq('senior_id', seniorId).order('created_at', { ascending: false }).limit(20);
      box.replaceChildren();
      if (!data || !data.length) {
        const p = document.createElement('p');
        p.className = 'text-[11px] text-[#4A657A]';
        p.textContent = isFr ? 'Aucune modification enregistrée.' : 'لا توجد تغييرات مسجّلة بعد.';
        box.appendChild(p);
        return;
      }
      const actMap = isFr
        ? { added: 'Ajout', edited: 'Modification', deleted: 'Suppression', restocked: 'Stock', photo: 'Photo', voice: 'Voix' }
        : { added: 'إضافة', edited: 'تعديل', deleted: 'حذف', restocked: 'تحديث الحبات', photo: 'صورة الحبة', voice: 'صوت التذكير' };
      data.forEach((lg) => {
        const row = document.createElement('div');
        row.className = 'rounded-xl bg-[#F2F8FF] border border-[#DCEBF8] px-2.5 py-1.5';
        const roleLbl = lg.actor_role === 'family' ? (isFr ? 'Famille' : 'العائلة') : (isFr ? 'Senior' : 'المسنّ');
        const ts = lg.created_at ? new Date(lg.created_at).toLocaleString([], { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
        row.textContent = `✍️ ${lg.actor_name} (${roleLbl}) — ${actMap[lg.action] || lg.action}: ${lg.medication_name}${lg.details ? ' (' + lg.details + ')' : ''}${ts ? ' • ' + ts : ''}`;
        box.appendChild(row);
      });
    } catch (_) {}
  }


  const APPT_META = {
    doctor: { icon: '🩺', ar: 'عيادة طبية', fr: 'Consultation' },
    labs: { icon: '🧪', ar: 'تحاليل طبية', fr: 'Analyses' },
    xray: { icon: '🩻', ar: 'أشعة / سكانير', fr: 'Radiologie' },
    ecg: { icon: '❤️', ar: 'تخطيط قلب', fr: 'ECG / Écho' },
    physio: { icon: '🦵', ar: 'علاج طبيعي', fr: 'Kinésithérapie' },
    vaccine: { icon: '💉', ar: 'تلقيح / حقنة', fr: 'Vaccin / Injection' },
    vision: { icon: '👁️', ar: 'عيون / أسنان / سمع', fr: 'Ophtalmo / Dentiste' },
    cnam: { icon: '🪪', ar: 'تجديد CNAM', fr: 'Renouvellement CNAM' }
  };

  async function loadAppts() {
    if (!seniorId) return;
    try {
      const { data, error } = await S.client
        .from('medical_appointments')
        .select('*')
        .eq('senior_id', seniorId)
        .eq('status', 'upcoming')
        .order('appt_at', { ascending: true })
        .limit(40);
      if (!error && Array.isArray(data)) appts = data;
    } catch (_) {}
    renderAppts();
    syncNativeApptAlarms();
  }

  function renderAppts() {
    const isFr = S.getLang() === 'fr';
    const now = Date.now();
    const todayStartMs = new Date(S.getLocalDayStartIso()).getTime();
    const upcoming = appts.filter((a) => new Date(a.appt_at).getTime() >= todayStartMs);
    if ($('tileApptsCount')) $('tileApptsCount').textContent = String(upcoming.length);
    if ($('tileApptsSub')) {
      if (upcoming[0]) {
        const dt = new Date(upcoming[0].appt_at);
        const m = APPT_META[upcoming[0].appt_type] || APPT_META.doctor;
        $('tileApptsSub').textContent = `${m.icon} ${upcoming[0].title} • ${dt.toLocaleDateString([], { day: '2-digit', month: '2-digit' })} ${dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
      } else {
        $('tileApptsSub').textContent = isFr ? 'Consultation, analyses, radio, ECG...' : 'عيادة، تحاليل، أشعة، تخطيط قلب...';
      }
    }
    const box = $('apptsList');
    if (!box) return;
    box.replaceChildren();
    if (!upcoming.length) {
      const emp = document.createElement('div');
      emp.className = 'cg-card p-6 text-center text-xs font-bold text-[#4A657A]';
      emp.textContent = isFr ? 'Aucun rendez-vous médical à venir.' : 'لا توجد مواعيد طبية قادمة حالياً.';
      box.appendChild(emp);
      return;
    }
    upcoming.forEach((a) => {
      const m = APPT_META[a.appt_type] || APPT_META.doctor;
      const dt = new Date(a.appt_at);
      const card = document.createElement('div');
      card.className = 'cg-card p-3.5 space-y-2';
      const top = document.createElement('div');
      top.className = 'flex items-start justify-between gap-2';
      const left = document.createElement('div');
      left.className = 'min-w-0 flex-1 space-y-0.5';
      const badge = document.createElement('span');
      badge.className = 'inline-block rounded-full bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-[10px] font-black text-indigo-900';
      badge.textContent = `${m.icon} ${isFr ? m.fr : m.ar}`;
      const ttl = document.createElement('p');
      ttl.className = 'text-sm font-black text-[#0B2538] break-words';
      ttl.textContent = a.title;
      const meta = document.createElement('p');
      meta.className = 'text-xs font-bold text-[#0A4D68]';
      meta.textContent = `🗓️ ${dt.toLocaleDateString([], { weekday: 'short', day: '2-digit', month: '2-digit' })} • 🕒 ${dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` + (a.location ? ` • 📍 ${a.location}` : '');
      left.append(badge, ttl, meta);
      if (a.fasting_required) {
        const fp = document.createElement('p');
        fp.className = 'inline-block rounded-lg bg-amber-100 px-2 py-0.5 text-[10px] font-black text-amber-950';
        fp.textContent = isFr ? '🍽️ À jeun requis' : '🍽️ صائم قبل الموعد';
        left.appendChild(fp);
      }
      const isApptDue = Date.now() >= (dt.getTime() - 30 * 60000);
      const statusBadge = document.createElement('span');
      statusBadge.className = isApptDue
        ? 'shrink-0 rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-[10px] font-black text-amber-950'
        : 'shrink-0 rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[10px] font-black text-slate-600';
      statusBadge.textContent = isApptDue ? (isFr ? '⏰ En cours' : '⏰ حان الموعد') : (isFr ? '⏳ À venir' : '⏳ قادم');
      top.append(left, statusBadge);
      card.appendChild(top);

      const actRow = document.createElement('div');
      actRow.className = 'flex items-center justify-between gap-3 pt-2 border-t border-[#DCEBF8]';
      if (isApptDue) {
        const doneBtn = document.createElement('button');
        doneBtn.type = 'button';
        doneBtn.className = 'tap-btn rounded-xl bg-[#0A4D68] px-4 py-1.5 text-xs font-black text-white';
        doneBtn.textContent = isFr ? '✓ Fait' : '✓ تم الحضور';
        doneBtn.addEventListener('click', async () => {
          await S.client.from('medical_appointments').update({ status: 'done' }).eq('id', a.id);
          loadAppts();
        });
        actRow.appendChild(doneBtn);
      } else {
        const waitHint = document.createElement('span');
        waitHint.className = 'text-[11px] font-bold text-[#4A657A]';
        waitHint.textContent = isFr ? '🔒 Validation disponible à l\'heure du RDV' : '🔒 يتفعّل زر «تم» عند حلول الموعد';
        actRow.appendChild(waitHint);
      }
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] font-black text-rose-800';
      delBtn.textContent = isFr ? '🗑️ Supprimer' : '🗑️ حذف';
      let apptDelArmed = false, apptDelTmr = null;
      delBtn.addEventListener('click', async () => {
        if (!apptDelArmed) {
          apptDelArmed = true;
          delBtn.textContent = isFr ? 'Confirmer ?' : 'تأكيد؟';
          delBtn.className = 'rounded-xl bg-rose-600 px-2.5 py-1 text-xs font-black text-white';
          apptDelTmr = setTimeout(() => {
            apptDelArmed = false;
            delBtn.textContent = '🗑️';
            delBtn.className = 'rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-black text-rose-800';
          }, 4000);
          return;
        }
        if (apptDelTmr) clearTimeout(apptDelTmr);
        await S.client.from('medical_appointments').delete().eq('id', a.id);
        loadAppts();
      });
      actRow.appendChild(delBtn);
      card.appendChild(actRow);
      box.appendChild(card);
    });
  }

  function getNativeRingChannel() {
    const k = localStorage.getItem(S.CONFIG.RINGTONE_KEY) || 'loud_phone';
        if (k === 'classic_bell' || k === 'piano_melody' || k === 'morning_harp') return 'careguard_bell_v3';
    return 'careguard_med_call_v3';
  }
  function getNativeSoundName() {
    const k = localStorage.getItem(S.CONFIG.RINGTONE_KEY) || 'loud_phone';
    const map = {
      loud_phone: 'careguard_ringtone',
      classic_bell: 'careguard_bell',
      piano_melody: 'careguard_piano',
      morning_harp: 'careguard_harp',
      high_clarity: 'careguard_clarity',
      warm_chime: 'careguard_chime',
      gentle_flute: 'careguard_flute',
      digital_beep: 'careguard_digital',
      crystal_pulse: 'careguard_crystal'
    };
    return map[k] || 'careguard_ringtone';
  }

  async function syncNativeApptAlarms() {
    const Cap = window.Capacitor;
    if (!Cap || typeof Cap.isNativePlatform !== 'function' || !Cap.isNativePlatform()) return;
    const LN = Cap.Plugins && Cap.Plugins.LocalNotifications;
    if (!LN) return;
    try {
      const pend = await withNativeTimeout(LN.getPending(), 3000, 'getPending').catch(() => null);
      if (pend && pend.notifications && pend.notifications.length) {
        const oldIds = pend.notifications.filter((n) => n.id >= 3000 && n.id < 4000).map((n) => ({ id: n.id }));
        if (oldIds.length) await LN.cancel({ notifications: oldIds });
      }
      const toSched = [];
      const now = Date.now();
      appts.slice(0, 15).forEach((a, idx) => {
        const ts = new Date(a.appt_at).getTime();
        const m = APPT_META[a.appt_type] || APPT_META.doctor;
        const r24 = ts - 24 * 3600000;
        const r2 = ts - 2 * 3600000;
        if (ts > now + 10000) {
          toSched.push({ id: 3500 + idx, title: `📞 حان وقت موعدك الطبي — SoinsDar`, body: `${m.icon} ${a.title}`, channelId: getNativeRingChannel(), schedule: { at: new Date(ts), allowWhileIdle: true }, extra: { kind: 'appt', apptId: a.id, apptTitle: a.title, apptType: a.appt_type, apptLoc: a.location || '', apptAt: a.appt_at, fasting: !!a.fasting_required } });
        }
        if (r24 > now + 60000) {
          toSched.push({ id: 3000 + idx * 2, title: `📅 تذكير بموعد غداً — SoinsDar`, body: `${m.icon} ${a.title}`, channelId: getNativeRingChannel(), schedule: { at: new Date(r24), allowWhileIdle: true } });
        }
        if (r2 > now + 60000) {
          toSched.push({ id: 3001 + idx * 2, title: `⏰ موعدك بعد ساعتين — SoinsDar`, body: `${m.icon} ${a.title}${a.fasting_required ? ' (صائم)' : ''}`, channelId: getNativeRingChannel(), schedule: { at: new Date(r2), allowWhileIdle: true } });
        }
      });
      const NativeAlarm = Cap.Plugins && Cap.Plugins.SoinsDarAlarm;
      let usedDedicatedAppt = false;
      if (NativeAlarm && typeof NativeAlarm.scheduleAlarms === 'function') {
        const nativeAppts = toSched.map((n) => ({
          id: n.id,
          group: 'appt',
          triggerAtMs: n.schedule && n.schedule.at ? new Date(n.schedule.at).getTime() : 0,
          title: n.title || 'موعد طبي — SoinsDar',
          body: n.body || '',
          sound: getNativeSoundName(),
          kind: 'appt'
        })).filter((x) => x.triggerAtMs > Date.now() + 1000);
        await withNativeTimeout(NativeAlarm.scheduleAlarms({ group: 'appt', alarms: nativeAppts }), 4000, 'native_appt_schedule');
        usedDedicatedAppt = true;
      }
      if (!usedDedicatedAppt && toSched.length) await withNativeTimeout(LN.schedule({ notifications: toSched }), 4000, 'appt_schedule');
    } catch (_) {}
  }

  async function logMedChange(medId, medName, action, details) {
    if (!seniorId || !medName) return;
    const actorName = (seniorProfile && seniorProfile.display_name) || (user && user.user_metadata && user.user_metadata.full_name) || 'المسنّ';
    try {
      await S.client.from('med_change_logs').insert({
        senior_id: seniorId,
        medication_id: medId || null,
        medication_name: medName,
        action,
        actor_user_id: user && user.id ? user.id : null,
        actor_name: actorName,
        actor_role: 'senior',
        details: details || null
      });
    } catch (_) {}
  }
  function fmtMedAttr(m, isFr) {
    const aName = m.added_by_name || '';
    const uName = m.updated_by_name || '';
    const aRole = m.added_by_role === 'family' ? (isFr ? 'Famille' : 'العائلة') : (m.added_by_role === 'senior' ? (isFr ? 'Senior' : 'المسنّ') : '');
    const uRole = m.updated_by_role === 'family' ? (isFr ? 'Famille' : 'العائلة') : (m.updated_by_role === 'senior' ? (isFr ? 'Senior' : 'المسنّ') : '');
    const parts = [];
    if (aName) parts.push((isFr ? 'Ajouté par : ' : 'أضافه: ') + aName + (aRole ? ' (' + aRole + ')' : ''));
    if (uName && (uName !== aName || m.updated_by_role !== m.added_by_role)) {
      parts.push((isFr ? 'Modifié par : ' : 'عدّله: ') + uName + (uRole ? ' (' + uRole + ')' : ''));
    }
    return parts.join(' • ');
  }
  function getLocalPillMap() {
    try { return JSON.parse(localStorage.getItem('cg_v2_pill_imgs') || '{}') || {}; } catch (_) { return {}; }
  }
  function saveLocalPillImg(medId, dataUrl) {
    if (!medId || !dataUrl) return;
    try {
      const mp = getLocalPillMap();
      mp[medId] = dataUrl;
      localStorage.setItem('cg_v2_pill_imgs', JSON.stringify(mp));
    } catch (_) {}
  }
  let pendingNewPillPhoto = '';
  function compressPillImg(file) {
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
  function isPillPhotosEnabled() {
    if (seniorProfile && typeof seniorProfile.show_pill_photos === 'boolean') return seniorProfile.show_pill_photos;
    return localStorage.getItem('cg_v2_show_pill_photos') !== '0';
  }
  function syncPillPhotoToggleUI() {
    const on = isPillPhotosEnabled();
    const isFr = S.getLang() === 'fr';
    if ($('pillPhotoToggleLbl')) $('pillPhotoToggleLbl').textContent = isFr ? '📷 Photo du comprimé au rappel' : '📷 عرض صورة الحبة مع منبّه الدواء';
    if ($('pillPhotoToggleState')) {
      $('pillPhotoToggleState').className = on ? 'rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-black text-white' : 'rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-black text-slate-700';
      $('pillPhotoToggleState').textContent = on ? (isFr ? 'Activé ✓' : 'مفعّل ✓') : (isFr ? 'Désactivé' : 'متوقف');
    }
  }
  let activeMedVoiceAudio = null;
  let activeMedVoiceTimer = null;
  let voiceCallSilenceUntil = 0;
  function silenceAllOtherAlertsForVoiceCall() {
    voiceCallSilenceUntil = Date.now() + 25000;
    window.__cgSuppressNextFcmRingUntil = Date.now() + 25000;
    try { S.stopRingtone(); } catch (_) {}
    try { stopMedVoiceAudio(); } catch (_) {}
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (_) {}
    try { if ($('apptDueModal')) $('apptDueModal').classList.add('hidden'); } catch (_) {}
  }
  function stopMedVoiceAudio() {
    if (activeMedVoiceTimer) { clearTimeout(activeMedVoiceTimer); activeMedVoiceTimer = null; }
    if (activeMedVoiceAudio) {
      try { activeMedVoiceAudio.pause(); activeMedVoiceAudio.currentTime = 0; } catch (_) {}
      activeMedVoiceAudio = null;
    }
  }
  function playMedVoiceOrTts(medList, fallbackTts) {
    stopMedVoiceAudio();
    const withVoice = (medList || []).find((m) => m && m.voice_note_url);
    if (withVoice && withVoice.voice_note_url) {
      activeMedVoiceTimer = setTimeout(() => {
        activeMedVoiceTimer = null;
        if ($('medDueModal') && $('medDueModal').classList.contains('hidden')) return;
        try { S.stopRingtone(); } catch (_) {}
        setTimeout(() => {
          if ($('medDueModal') && $('medDueModal').classList.contains('hidden')) return;
          if (S.isRingtonePlaying && S.isRingtonePlaying()) { try { S.stopRingtone(); } catch (_) {} }
          try {
            const au = new Audio(withVoice.voice_note_url);
            activeMedVoiceAudio = au;
            window.__cgActiveVoiceAudio = au;
            au.onended = () => { if (activeMedVoiceAudio === au) activeMedVoiceAudio = null; };
            au.onerror = () => {
              if (activeMedVoiceAudio === au) activeMedVoiceAudio = null;
            };
            const pr = au.play();
            if (pr && typeof pr.catch === 'function') {
              pr.catch(() => {});
            }
          } catch (_) {}
        }, 450);
      }, 3000);
      return;
    }
    if (fallbackTts) {
      activeMedVoiceTimer = setTimeout(() => {
        activeMedVoiceTimer = null;
        if ($('medDueModal') && $('medDueModal').classList.contains('hidden')) return;
        try { S.stopRingtone(); } catch (_) {}
        setTimeout(() => S.speakText(fallbackTts), 200);
      }, 2800);
    }
  }
  function isAutoMedRemindersEnabled() { return true; }
  function syncMedAutoModeUI() {}
  function showMedDueModalVisuals(dueList, fallbackName, fallbackTime, isVoiceCall) {
    const isFr = S.getLang() === 'fr';
    if ($('medDueCallTag')) $('medDueCallTag').textContent = isVoiceCall
      ? (isFr ? '🎙️ Appel vocal direct de la famille • SoinsDar' : '🎙️ صوت مباشر من العائلة • SoinsDar')
      : (isFr ? '📞 Rappel médicament • SoinsDar' : '📞 مكالمة تذكير بالدواء • SoinsDar');
    if ($('medDueHeading')) $('medDueHeading').textContent = isVoiceCall
      ? (isFr ? 'Message vocal de la famille' : 'رسالة صوتية مباشرة من العائلة')
      : (isFr ? 'Il est temps de prendre votre médicament !' : 'حان وقت الدواء!');
    if ($('medDueTakeBtn')) $('medDueTakeBtn').textContent = isVoiceCall
      ? (isFr ? '✓ Message écouté — Fermer' : '✓ سمعت الصوت — إغلاق')
      : (isFr ? '📞 ✓ J\'ai pris mon médicament' : '📞 ✓ أخذت دوائي الآن');
    if ($('medDueSnoozeBtn')) $('medDueSnoozeBtn').classList.toggle('hidden', !!isVoiceCall);
    $('medDueName').textContent = fallbackName;
    $('medDueTime').textContent = fallbackTime;
    const imgEl = $('medDuePillImg'), icEl = $('medDueIcon');
    const withPhoto = (isPillPhotosEnabled() || (dueList || []).some((m) => m && m._forceShowPhoto)) ? (dueList || []).find((m) => m && m.pill_image_url) : null;
    if (imgEl && icEl) {
      if (withPhoto && withPhoto.pill_image_url) {
        imgEl.onerror = () => { imgEl.style.display = 'none'; imgEl.classList.add('hidden'); icEl.style.display = 'flex'; icEl.classList.remove('hidden'); };
        imgEl.src = withPhoto.pill_image_url;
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
    }
    const withVoice = (dueList || []).find((m) => m && m.voice_note_url);
    const pvBtn = $('medDuePlayVoiceBtn');
    if (pvBtn) {
      pvBtn.classList.toggle('hidden', !(withVoice && withVoice.voice_note_url));
      pvBtn.textContent = isFr ? '🔊 Écouter le message vocal' : '🔊 سماع صوت العائلة';
      pvBtn.onclick = () => {
        if (!withVoice || !withVoice.voice_note_url) return;
        stopMedVoiceAudio();
        try { S.stopRingtone(); } catch (_) {}
        try {
          const au = new Audio(withVoice.voice_note_url);
          activeMedVoiceAudio = au;
          au.onended = () => { if (activeMedVoiceAudio === au) activeMedVoiceAudio = null; };
          au.play().catch(() => {});
        } catch (_) {}
      };
    }
    $('medDueModal').classList.remove('hidden');
  }

  async function decrementPillStocks(medIds) {
    if (!seniorId || !Array.isArray(medIds) || !medIds.length) return;
    const isFr = S.getLang() === 'fr';
    const today = S.getLocalDateStr();
    let changed = false;
    for (const id of medIds) {
      const m = meds.find((x) => x.id === id);
      if (!m || m.stock_count === null || m.stock_count === undefined || m.stock_count === '') continue;
      const cur = Number(m.stock_count);
      if (!Number.isFinite(cur) || cur <= 0) continue;
      const nxt = Math.max(0, cur - 1);
      m.stock_count = nxt;
      changed = true;
      try { await S.client.from('medications').update({ stock_count: nxt }).eq('id', m.id); } catch (_) {}
      if (nxt <= 3) {
        const refKey = `cg_v2_refill_${m.id}_${today}`;
        let alreadySent = false;
        try { alreadySent = localStorage.getItem(refKey) === '1'; } catch (_) {}
        if (!alreadySent) {
          try { localStorage.setItem(refKey, '1'); } catch (_) {}
          const sName = (seniorProfile && seniorProfile.display_name) || (isFr ? 'Senior' : 'المسنّ');
          const msg = isFr
            ? `💊 Stock faible pour "${m.name}" chez ${sName} (${nxt} comprimé(s) restant(s)) — pensez au renouvellement`
            : `💊 قارب دواء "${m.name}" على النفاد لدى ${sName} (المتبقي: ${nxt} حبة) — يرجى التزود من المستوصف أو الصيدلية`;
          try {
            await S.client.from('alerts').insert({
              senior_id: seniorId,
              alert_type: 'med_refill',
              severity: nxt === 0 ? 'critical' : 'warning',
              status: 'open',
              message: msg
            });
          } catch (_) {}
        }
      }
    }
    if (changed) renderMeds();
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
  function isMedDueNow(m) {
    const match = String((m && m.dosage) || '').match(/(\d{1,2}):(\d{2})/);
    if (!match) return true;
    const h = Number(match[1]), mn = Number(match[2]);
    if (!Number.isFinite(h) || !Number.isFinite(mn)) return true;
    const now = new Date();
    return (now.getHours() * 60 + now.getMinutes()) >= (h * 60 + mn);
  }