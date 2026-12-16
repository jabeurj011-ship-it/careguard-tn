/* SoinsDar — Unified Shared Module v217 (Core + Audio/Push + Chat/Media + Ads) */
(function () {
  'use strict';

  // ==================== 1. CORE ====================
const CONFIG = {
    VERSION: 'v2.6-TN',
    SUPABASE_URL: 'https://jobzviplbwfdoyrdrblt.supabase.co',
    SUPABASE_ANON_KEY: 'sb_publishable_Q8uQO_x9qrTEbohCi99Gpw__A2lo-Gi',
    LANG_KEY: 'cg_v2_lang',
    ROLE_KEY: 'cg_v2_role',
    RINGTONE_KEY: 'cg_v2_ringtone_preset',
    SENTRY_DSN: ''
  };

  let sbClient = null;
  try {
    if (window.supabase && typeof window.supabase.createClient === 'function') {
      sbClient = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, { auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true } });
    }
  } catch (_) {}

  const $ = (id) => document.getElementById(id);

  function getLang() {
    try { return localStorage.getItem(CONFIG.LANG_KEY) === 'fr' ? 'fr' : 'ar'; } catch (_) { return 'ar'; }
  }
  function setLang(lang) {
    const clean = lang === 'fr' ? 'fr' : 'ar';
    try { localStorage.setItem(CONFIG.LANG_KEY, clean); } catch (_) {}
    document.documentElement.lang = clean;
    document.documentElement.dir = clean === 'fr' ? 'ltr' : 'rtl';
    return clean;
  }
  function applyDocDir() {
    const l = getLang();
    document.documentElement.lang = l;
    document.documentElement.dir = l === 'fr' ? 'ltr' : 'rtl';
    return l;
  }

  function getRole() {
    try { return localStorage.getItem(CONFIG.ROLE_KEY) || ''; } catch (_) { return ''; }
  }
  function setRole(role) {
    try {
      if (role) localStorage.setItem(CONFIG.ROLE_KEY, role);
      else localStorage.removeItem(CONFIG.ROLE_KEY);
    } catch (_) {}
  }
  function rolePageUrl(role) {
    if (role === 'senior') return './senior.html';
    if (role === 'family') return './family.html';
    if (role === 'nurse' || role === 'center') return './nurse.html';
    return './index.html';
  }

  async function getSessionUser() {
    if (!sbClient) return null;
    try {
      const { data } = await sbClient.auth.getSession();
      return (data && data.session && data.session.user) || null;
    } catch (_) {
      return null;
    }
  }

  async function requireAuth(expectedRoles) {
    const user = await getSessionUser();
    if (!user) {
      window.location.href = './index.html';
      return null;
    }
    const role = getRole();
    if (Array.isArray(expectedRoles) && expectedRoles.length && !expectedRoles.includes(role)) {
      window.location.href = rolePageUrl(role);
      return null;
    }
    return user;
  }

  async function signOut() {
    setRole('');
    if (sbClient) {
      try { await sbClient.auth.signOut(); } catch (_) {}
    }
    window.location.href = './index.html';
  }

  function safeTelHref(raw) {
    const clean = String(raw || '').replace(/[^\d+]/g, '');
    return clean.length >= 6 ? 'tel:' + clean : '';
  }

  function normalizeTnPhone(raw) {
    const digits = String(raw || '').replace(/\D/g, '');
    if (digits.startsWith('216') && digits.length === 11) {
      const local = digits.slice(3);
      return `+216 ${local.slice(0, 2)} ${local.slice(2, 5)} ${local.slice(5)}`;
    }
    if (digits.length === 8 && /^[234579]\d{7}$/.test(digits)) {
      return `+216 ${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5)}`;
    }
    return null;
  }

  function haversineMeters(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const toRad = (d) => (d * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }


  const TN_GOVERNORATES = [
    { id: 'Tunis', ar: 'تونس', lat: 36.8065, lng: 10.1815 },
    { id: 'Ariana', ar: 'أريانة', lat: 36.8665, lng: 10.1647 },
    { id: 'Ben Arous', ar: 'بن عروس', lat: 36.7531, lng: 10.2189 },
    { id: 'Manouba', ar: 'منوبة', lat: 36.8101, lng: 10.0956 },
    { id: 'Nabeul', ar: 'نابل', lat: 36.4561, lng: 10.7376 },
    { id: 'Zaghouan', ar: 'زغوان', lat: 36.4029, lng: 10.1429 },
    { id: 'Bizerte', ar: 'بنزرت', lat: 37.2744, lng: 9.8739 },
    { id: 'Béja', ar: 'باجة', lat: 36.7256, lng: 9.1817 },
    { id: 'Jendouba', ar: 'جندوبة', lat: 36.5011, lng: 8.7802 },
    { id: 'Kef', ar: 'الكاف', lat: 36.1742, lng: 8.7049 },
    { id: 'Siliana', ar: 'سليانة', lat: 36.0850, lng: 9.3708 },
    { id: 'Sousse', ar: 'سوسة', lat: 35.8256, lng: 10.6369 },
    { id: 'Monastir', ar: 'المنستير', lat: 35.7643, lng: 10.8113 },
    { id: 'Mahdia', ar: 'المهدية', lat: 35.5047, lng: 11.0622 },
    { id: 'Sfax', ar: 'صفاقس', lat: 34.7406, lng: 10.7603 },
    { id: 'Kairouan', ar: 'القيروان', lat: 35.6781, lng: 10.0963 },
    { id: 'Kasserine', ar: 'القصرين', lat: 35.1676, lng: 8.8365 },
    { id: 'Sidi Bouzid', ar: 'سيدي بوزيد', lat: 35.0382, lng: 9.4849 },
    { id: 'Gabès', ar: 'قابس', lat: 33.8815, lng: 10.0982 },
    { id: 'Médenine', ar: 'مدنين', lat: 33.3549, lng: 10.5055 },
    { id: 'Tataouine', ar: 'تطاوين', lat: 32.9297, lng: 10.4518 },
    { id: 'Gafsa', ar: 'قفصة', lat: 34.4250, lng: 8.7842 },
    { id: 'Tozeur', ar: 'توزر', lat: 33.9197, lng: 8.1335 },
    { id: 'Kebili', ar: 'قبلي', lat: 33.7044, lng: 8.9690 }
  ];

  const GABES_DELEGATION_ANCHORS = [
    { id: 'Gabès', lat: 33.8915, lng: 9.7963 },  // El Hamma
    { id: 'Gabès', lat: 33.9917, lng: 9.9611 },  // Oudhref / Métouia
    { id: 'Gabès', lat: 34.1833, lng: 9.6167 },  // Menzel El Habib
    { id: 'Gabès', lat: 33.6214, lng: 10.2922 }, // Mareth
    { id: 'Gabès', lat: 33.5400, lng: 10.3700 }, // Zarat / Arram
    { id: 'Gabès', lat: 33.4650, lng: 10.1300 }, // Toujane
    { id: 'Gabès', lat: 33.5444, lng: 9.9667 }   // Matmata
  ];

  function detectTnGovernorate(lat, lng) {
    const la = Number(lat), lo = Number(lng);
    if (!Number.isFinite(la) || !Number.isFinite(lo)) return '';
    let best = '', bestD = Infinity;
    for (const g of TN_GOVERNORATES.concat(GABES_DELEGATION_ANCHORS)) {
      const d = haversineMeters(la, lo, g.lat, g.lng);
      if (d < bestD) { bestD = d; best = g.id; }
    }
    return bestD <= 180000 ? best : '';
  }

  function normGov(val) {
    const raw = String(val || '').trim();
    const base = raw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (!base) return '';
    const g = TN_GOVERNORATES.find((x) => x.id.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') === base || x.ar === raw);
    return g ? g.id.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') : base;
  }

  function formatGovLabel(val) {
    const n = normGov(val);
    if (!n) return '';
    const g = TN_GOVERNORATES.find((x) => normGov(x.id) === n || x.ar === String(val || '').trim());
    if (!g) return String(val || '');
    return getLang() === 'fr' ? g.id : g.ar;
  }

  function getLocalDateStr(d) {
    const dt = d || new Date();
    return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
  }

  function getLocalDayStartIso() {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.toISOString();
  }


  function openFeedbackModal(user, role, displayName) {
    const isFr = getLang() === 'fr';
    const ex = document.getElementById('cgFeedbackModal');
    if (ex) ex.remove();
    const wrap = document.createElement('div');
    wrap.id = 'cgFeedbackModal';
    wrap.className = 'fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 p-4';
    const card = document.createElement('div');
    card.className = 'w-full max-w-md rounded-3xl border border-[#CFE3F5] bg-[#FFFFFF] p-5 shadow-2xl space-y-3';
    const hdr = document.createElement('div');
    hdr.className = 'flex items-center justify-between';
    const h3 = document.createElement('h3');
    h3.className = 'text-base font-black text-[#0A4D68]';
    h3.textContent = isFr ? '📩 Contacter SoinsDar / Signaler' : '📩 مراسلة الإدارة / إبلاغ أو اقتراح';
    const cls = document.createElement('button');
    cls.type = 'button';
    cls.className = 'rounded-xl px-2.5 py-1 text-lg font-black text-slate-600';
    cls.textContent = '✕';
    cls.addEventListener('click', () => wrap.remove());
    hdr.append(h3, cls);

    const sel = document.createElement('select');
    sel.className = 'w-full rounded-xl border border-[#C2DBF0] bg-white px-3 py-2.5 text-xs font-black text-[#0B2538]';
    [
      ['suggestion', isFr ? '💡 Suggestion / Amélioration' : '💡 اقتراح أو فكرة لتطوير التطبيق'],
      ['violation', isFr ? '🚨 Signaler un abus / infraction' : '🚨 الإبلاغ عن مخالفة أو سوء استخدام'],
      ['bug', isFr ? '🛠️ Signaler un problème technique' : '🛠️ الإبلاغ عن عطل تقني'],
      ['support', isFr ? '💬 Message à l\'administration' : '💬 رسالة مباشرة لإدارة التطبيق']
    ].forEach(([val, lbl]) => {
      const o = document.createElement('option');
      o.value = val; o.textContent = lbl;
      sel.appendChild(o);
    });

    const ta = document.createElement('textarea');
    ta.rows = 4;
    ta.placeholder = isFr ? 'Écrivez votre message ou signalement ici...' : 'اكتب رسالتك أو تفاصيل البلاغ أو الاقتراح هنا...';
    ta.className = 'w-full rounded-xl border border-[#C2DBF0] bg-white p-3 text-xs font-bold text-[#0B2538]';

    const st = document.createElement('p');
    st.className = 'hidden text-center text-xs font-extrabold';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tap-btn w-full rounded-2xl bg-[#0A4D68] px-4 py-2.5 text-sm font-black text-white';
    btn.textContent = isFr ? '📤 Envoyer à l\'administration' : '📤 إرسال إلى إدارة التطبيق';
    btn.addEventListener('click', async () => {
      const msg = ta.value.trim();
      if (!msg) {
        st.className = 'text-center text-xs font-extrabold text-rose-800';
        st.textContent = isFr ? '⚠️ Écrivez un message d\'abord.' : '⚠️ يرجى كتابة نص الرسالة أولاً.';
        st.classList.remove('hidden');
        return;
      }
      btn.disabled = true;
      btn.textContent = isFr ? '⏳ Envoi...' : '⏳ جاري الإرسال...';
      try {
        if (!sbClient || !user) throw new Error('no_auth');
        const { error } = await sbClient.from('app_feedback').insert({
          user_id: user.id,
          user_role: role || 'user',
          user_name: displayName || (user.user_metadata && user.user_metadata.full_name) || user.email || 'مستخدم',
          category: sel.value,
          message: msg
        });
        if (error) throw error;
        st.className = 'text-center text-xs font-extrabold text-[#0A4D68]';
        st.textContent = isFr ? '✅ Message envoyé à l\'équipe SoinsDar !' : '✅ تم إرسال رسالتك إلى إدارة التطبيق بنجاح!';
        st.classList.remove('hidden');
        setTimeout(() => wrap.remove(), 1800);
      } catch (e) {
        btn.disabled = false;
        btn.textContent = isFr ? '📤 Envoyer à l\'administration' : '📤 إرسال إلى إدارة التطبيق';
        st.className = 'text-center text-xs font-extrabold text-rose-800';
        st.textContent = '⚠️ ' + ((e && e.message) || (isFr ? 'Erreur d\'envoi' : 'تعذر الإرسال'));
        st.classList.remove('hidden');
      }
    });

    card.append(hdr, sel, ta, st, btn);
    wrap.appendChild(card);
    document.body.appendChild(wrap);
  }

  function showOnboardingModal(role, userId, forceOpen) {
    const uid = userId || 'anon';
    const key = 'cg_v3_onboarded_' + String(role || 'senior') + '_' + uid;
    if (!forceOpen) {
      try {
        if (localStorage.getItem(key) === '1') return;
      } catch (_) {}
    }
    if (document.getElementById('cgOnboardModal')) return;

    const isFr = getLang() === 'fr';
    const content = {
      senior: {
        title: isFr ? '👋 Bienvenue sur SoinsDar !' : '👋 مرحباً بك في تطبيق SoinsDar',
        sub: isFr ? 'Toutes vos fonctionnalités de santé, d\'appel et de sécurité :' : 'دليلك المحدّث لجميع خدمات التطبيق خطوة بخطوة:',
        steps: isFr ? [
          ['👤 Profil & Santé', 'Appuyez sur « Profil » pour enregistrer nom, téléphone, groupe sanguin, allergies, maladies et position GPS du domicile.'],
          ['💊 Médicaments, Photo & Délégation', 'Ajoutez vos médicaments (ou scannez une ordonnance IA), affichez la photo du comprimé et déléguez un proche si besoin.'],
          ['📞 Rappel par l\'administration & Vocal', 'Dans Paramètres, activez en un clic le rappel téléphonique (après ajout d\'au moins 1 médicament), envoyez un message vocal ou appelez l\'administration par Internet.'],
          ['📹 Appel vidéo avec la famille', 'Passez et recevez des appels vidéo directs avec votre famille, en plus des messages texte, photo et audio.'],
          ['🚨 SOS intelligent, Chute & Rapport 21h', 'Envoyez une alerte SOS évaluée à l\'administration (urgence médicale ou soutien familial), utilisez 190/198, détection de chute et rapport quotidien à 21h00.'],
          ['🩺 Infirmier & Rendez-vous', 'Demandez un infirmier disponible (Gabès) et enregistrez vos rendez-vous médicaux dans RDV.']
        ] : [
          ['👤 الملف الصحي وبيانات المسنّ', 'اضغط «بياناتي» لإدخال الاسم، الهاتف، الطوارئ، فصيلة الدم، الحساسية، الأمراض المزمنة وموقع المنزل (GPS).'],
          ['💊 الأدوية، صورة الحبة وتفويض العائلة', 'أضف أدويتك أو صوّر الوصفة بالذكاء الاصطناعي مع عرض صورة الحبة، ويمكنك تفويض فرد واحد من العائلة لإدارتها.'],
          ['📞 التذكير الهاتفي والرسالة الصوتية للإدارة', 'من «الإعدادات» فعّل خدمة التذكير الهاتفي من الإدارة (بعد تسجيل دواء واحد على الأقل)، أو أرسل رسالة صوتية مسجّلة، أو أجرِ مكالمة صوتية مباشرة عبر الإنترنت.'],
          ['📹 مكالمة الفيديو المباشرة والرسائل', 'تواصل مع عائلتك بمكالمة فيديو مباشرة بالصوت والصورة، أو عبر الرسائل النصية والصوتية والصور.'],
          ['🚨 الطوارئ الذكية، السقوط وتقرير 21:00', 'أرسل استغاثة للإدارة مع فرز أوّلي (تدخل طبي أم عائلي)، واستخدم أزرار 190/198، كشف السقوط، تتبع مغادرة المنزل، والتقرير اليومي الساعة 21:00.'],
          ['🩺 طلب ممرض والمواعيد الطبية', 'اطلب أقرب ممرض متاح في قابس، وسجّل مواعيد الطبيب والتحاليل في تبويب «المواعيد».']
        ]
      },
      family: {
        title: isFr ? '👋 Bienvenue dans l\'Espace Famille !' : '👋 مرحباً بك في فضاء العائلة',
        sub: isFr ? 'Suivez et appelez votre proche facilement :' : 'كيف تتابع قريبك وتتواصل معه:',
        steps: isFr ? [
          ['🔗 Lier votre proche', 'Entrez le code à 6 chiffres du senior et votre téléphone international pour suivre ses médicaments, sa batterie et son état.'],
          ['💛 Toujours là & Appel vidéo', 'Envoyez une notification « Toujours là », déclenchez une sonnerie vocale à distance ou lancez un appel vidéo direct avec le senior.'],
          ['💊 Délégation & Scanner IA', 'Si le senior vous délègue (1 seul proche), gérez ses médicaments et scannez toute ordonnance par caméra IA avec historique.'],
          ['🚨 Alertes, Sorties & Rapport 21h00', 'Recevez les alertes SOS, médicaments manqués, sortie du domicile (Google Maps) et le rapport quotidien à 21h00.'],
          ['🩺 Demander un infirmier (Gabès)', 'Envoyez une demande directe au premier infirmier vérifié disponible à Gabès, suivez le code de visite et évaluez.']
        ] : [
          ['🔗 ربط المسنّ بالرمز', 'أدخل رمز قريبك المكوّن من 6 أرقام ورقم هاتفك لمتابعة أدويته وبطارية هاتفه وتأكيداته اليومية.'],
          ['💛 ديما في البال ومكالمة الفيديو', 'أرسل نبضة «ديما في البال»، أو رنيناً صوتياً عن بُعد، أو افتح مكالمة فيديو مباشرة بالصوت والصورة مع المسنّ.'],
          ['💊 تعديل الأدوية وكاميرا الوصفات (للمفوَّض)', 'عند تفويضك من المسنّ (شخص واحد فقط)، أضف وعدّل الأدوية وصوّر الوصفات بالذكاء الاصطناعي مع حفظ السجل.'],
          ['🚨 التنبيهات، الاستغاثات وتقرير 21:00', 'استلم تنبيهات الدواء والاستغاثة وخروج المنزل على خريطة Maps، مع تقرير يومي الساعة 21:00 لكل مسنّ.'],
          ['🩺 طلب أقرب ممرض (قابس)', 'أرسل طلب زيارة لممرض موثّق في قابس، وتابع الزيارة برمز التحقق ثم قيّمها.']
        ]
      },
      nurse: {
        title: isFr ? '👋 Bienvenue dans l\'Espace Infirmier !' : '👋 مرحباً بك في فضاء الممرض',
        sub: isFr ? 'Voici comment démarrer sur SoinsDar :' : 'كيف تبدأ العمل واستقبال الطلبات:',
        steps: isFr ? [
          ['⚙️ Compléter votre profil', 'Ouvrez « Mon profil », ajoutez photo, diplôme, spécialité, gouvernorat, position GPS et téléphone.'],
          ['🩺 Accepter les demandes (5 km)', 'Dans « Demandes », recevez les visites de votre gouvernorat avec alerte sonore et itinéraire Google Maps.'],
          ['🔐 Code visite, Clôturer & Évaluer', 'Confirmez la visite avec le code du patient, cliquez sur « Réalisée » puis évaluez pour débloquer les suivantes.'],
          ['🔗 Suivi régulier & Alertes SOS', 'Liez un patient régulier via son code à 6 chiffres pour suivre ses médicaments et ses alertes médicales urgentes.']
        ] : [
          ['⚙️ إكمال الملف المهني والتوثيق', 'افتح «ملفي» وأضف صورتك، شهادتك، ولايتك، موقعك (GPS) ورقم هاتفك للظهور في دليل الممرضين.'],
          ['🩺 استقبال الطلبات القريبة (5 كم)', 'في «الطلبات» تصلك طلبات ولايتك مع إشعار صوتي فوري؛ اقبل الطلب واتبع المسار عبر Google Maps.'],
          ['🔐 رمز الزيارة، الإنهاء والتقييم', 'أكّد الوصول برمز الزيارة، وبعد الإتمام اضغط «تم التنفيذ» ثم قيّم المستفيد لتُفتح الطلبات الجديدة.'],
          ['🔗 المتابعة الدورية والتنبيهات الطبية', 'اربط مريضاً دائماً برمزه الرقمي لمتابعة أدويته وتنبيهات الاستغاثة الطبية العاجلة.']
        ]
      }
    };
    const cfg = content[role] || content.senior;

    const wrap = document.createElement('div');
    wrap.id = 'cgOnboardModal';
    wrap.className = 'fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 p-4 backdrop-blur-sm';

    const card = document.createElement('div');
    card.className = 'w-full max-w-md max-h-[88vh] overflow-y-auto rounded-3xl border-2 border-[#B6D8F2] bg-[#FFFFFF] p-5 shadow-2xl space-y-3.5';

    const hdr = document.createElement('div');
    hdr.className = 'text-center space-y-1';
    const h3 = document.createElement('h3');
    h3.className = 'text-lg font-black text-[#0A4D68]';
    h3.textContent = cfg.title;
    const sub = document.createElement('p');
    sub.className = 'text-xs font-bold text-[#4A657A]';
    sub.textContent = cfg.sub;
    hdr.append(h3, sub);

    const list = document.createElement('div');
    list.className = 'space-y-2.5';
    cfg.steps.forEach(([t, d]) => {
      const item = document.createElement('div');
      item.className = 'rounded-2xl border border-[#CFE3F5] bg-[#F2F8FF] p-3 space-y-1';
      const it = document.createElement('p');
      it.className = 'text-xs font-black text-[#0A4D68]';
      it.textContent = t;
      const idesc = document.createElement('p');
      idesc.className = 'text-xs font-bold leading-relaxed text-[#0B2538]';
      idesc.textContent = d;
      item.append(it, idesc);
      list.appendChild(item);
    });

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tap-btn w-full rounded-2xl bg-[#0A4D68] px-4 py-3 text-sm font-black text-white shadow-md';
    btn.textContent = isFr ? '✓ J\'ai compris l\'application' : '✓ فهمت التطبيق';
    btn.addEventListener('click', () => {
      try { localStorage.setItem(key, '1'); } catch (_) {}
      wrap.remove();
    });

    card.append(hdr, list, btn);
    wrap.appendChild(card);
    document.body.appendChild(wrap);
  }


  applyDocDir();

  // ==================== 2. AUDIO & PUSH ====================
let activeAudio = null;
  let activeStopTimer = null;
  const wavCache = {};
  let fcmInitialized = false;

  function unlockAudioOnce() {
    try {
      if (window.__cgAudioCtx && window.__cgAudioCtx.state === 'suspended') window.__cgAudioCtx.resume().catch(() => {});
      if (!window.__cgAudioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) window.__cgAudioCtx = new AC();
      }
      if (window.__cgAudioCtx && window.__cgAudioCtx.state === 'suspended') {
        window.__cgAudioCtx.resume().catch(() => {});
      }
    } catch (_) {}
  }
  if (typeof window !== 'undefined') {
    ['pointerdown', 'touchstart', 'click'].forEach((ev) => {
      window.addEventListener(ev, unlockAudioOnce, { passive: true });
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') unlockAudioOnce();
    });
  }

  const RINGTONE_STUDIO = [
    { id: 'loud_phone', group: 'alarm', icon: '📞', ar: 'رنين هاتف كلاسيكي قوي', fr: 'Sonnerie téléphone classique', descAr: 'رنين واضح ومسموع من بعيد', descFr: 'Sonnerie forte et claire' },
    { id: 'family_call', icon: '📱', ar: 'رنّة مكالمة عائلية دافئة', fr: 'Appel familial chaleureux', descAr: 'نغمة مكالمة لطيفة وواضحة', descFr: 'Sonnerie d\'appel douce et claire' },
    { id: 'marimba_calm', icon: '🎵', ar: 'نغمة مريمبا عصرية', fr: 'Marimba moderne', descAr: 'نغمات خشبية مريحة للأذن', descFr: 'Notes de marimba agréables' },
    { id: 'classic_bell', icon: '🔔', ar: 'جرس دواء هادئ', fr: 'Carillon médicament doux', descAr: 'نغمة جرس لطيفة ومريحة', descFr: 'Mélodie douce et apaisante' },
    { id: 'piano_melody', icon: '🎹', ar: 'معزوفة بيانو دافئة', fr: 'Mélodie piano chaleureuse', descAr: 'نغمات بيانو واضحة وراقية', descFr: 'Notes de piano harmonieuses' },
    { id: 'morning_harp', icon: '🕊️', ar: 'رنّة صباحية لطيفة', fr: 'Harpe matinale douce', descAr: 'أوتار هادئة لتنبيه الصباح', descFr: 'Accords doux pour le matin' },
    { id: 'morning_breeze', icon: '🌿', ar: 'نسيم الصباح الهادئ', fr: 'Brise matinale douce', descAr: 'تدرّج موسيقي مريح ومبهج', descFr: 'Mélodie douce et apaisante' },
    { id: 'high_clarity', group: 'alarm', icon: '📢', ar: 'منبّه عالي الوضوح', fr: 'Alerte haute clarté', descAr: 'مناسب لضعاف السمع دون إزعاج', descFr: 'Idéal pour malentendants' },
    { id: 'warm_chime', icon: '🎶', ar: 'أجراس شرقية دافئة', fr: 'Carillon oriental chaleureux', descAr: 'نغمة أجراس دافئة ومميّزة', descFr: 'Carillon chaleureux et distinct' },
    { id: 'gentle_flute', icon: '🪈', ar: 'ناي هادئ ومريح', fr: 'Flûte douce et apaisante', descAr: 'لحن ناي لطيف غير مزعج', descFr: 'Mélodie douce de flûte' },
    { id: 'digital_beep', group: 'alarm', icon: '⌚', ar: 'منبّه رقمي متدرّج', fr: 'Bip numérique progressif', descAr: 'رنّات رقمية واضحة ومتكرّرة', descFr: 'Bips numériques nets' },
    { id: 'crystal_pulse', icon: '✨', ar: 'نبض كريستالي واضح', fr: 'Impulsion cristalline claire', descAr: 'نغمة متألّقة سهلة السماع', descFr: 'Accord cristallin facile à entendre' },
    { id: 'nokia_classic', icon: '📲', ar: 'نغمة نوكيا الكلاسيكية', fr: 'Sonnerie Nokia classique', descAr: 'اللحن الكلاسيكي الشهير بوضوح عالٍ', descFr: 'Mélodie classique reconnaissable' },
    { id: 'retro_poly', icon: '☎️', ar: 'رنّة هاتف قديم مزدوجة', fr: 'Téléphone rétro double son', descAr: 'رنين هاتف منزلي قديم ومحبّب', descFr: 'Sonnerie rétro chaleureuse' },
    { id: 'soft_oud', icon: '🪕', ar: 'تقسيم عود شرقي هادئ', fr: 'Luth oriental doux', descAr: 'أوتار عود دافئة ومريحة للسمع', descFr: 'Notes de oud douces et calmes' },
    { id: 'galaxy_chime', icon: '🌟', ar: 'رنّة حديثة مشرقة', fr: 'Carillon moderne lumineux', descAr: 'تدرّج نغمات عصرية لطيفة', descFr: 'Mélodie moderne et claire' },
    { id: 'urgent_siren', group: 'alarm', icon: '🚨', ar: 'منبّه طوارئ حاد وقوي', fr: 'Alarme urgente forte', descAr: 'نغمة حادة وعالية للطوارئ والاستغاثة', descFr: 'Alarme puissante pour urgences' }
  ];

  function buildPresetWavUrl(mode) {
    if (wavCache[mode]) return wavCache[mode];
    const sr = 16000;
    const durSec = 6.0;
    const numSamples = Math.floor(sr * durSec);
    const buf = new ArrayBuffer(44 + numSamples * 2);
    const v = new DataView(buf);
    const writeStr = (off, str) => { for (let i = 0; i < str.length; i++) v.setUint8(off + i, str.charCodeAt(i)); };
    writeStr(0, 'RIFF');
    v.setUint32(4, 36 + numSamples * 2, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    v.setUint32(16, 16, true);
    v.setUint16(20, 1, true);
    v.setUint16(22, 1, true);
    v.setUint32(24, sr, true);
    v.setUint32(28, sr * 2, true);
    v.setUint16(32, 2, true);
    v.setUint16(34, 16, true);
    writeStr(36, 'data');
    v.setUint32(40, numSamples * 2, true);

    for (let i = 0; i < numSamples; i++) {
      const t = i / sr;
      let s = 0;
      if (mode === 'urgent_siren') {
        const cyc = t % 0.8;
        const on = cyc < 0.34 || (cyc >= 0.42 && cyc < 0.76);
        if (on) {
          const f = cyc < 0.34 ? 960 : 1280;
          s = 0.88 * (0.7 * Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(2 * Math.PI * f * 2 * t));
        }
      } else if (mode === 'nokia_classic') {
        const cyc = t % 3.2;
        const seq = [
          [1318.51, 0.00, 0.14], [1174.66, 0.14, 0.14], [739.99, 0.28, 0.28], [830.61, 0.56, 0.28],
          [1108.73, 0.84, 0.14], [987.77, 0.98, 0.14], [587.33, 1.12, 0.28], [659.25, 1.40, 0.28],
          [987.77, 1.68, 0.14], [880.00, 1.82, 0.14], [554.37, 1.96, 0.28], [659.25, 2.24, 0.28],
          [880.00, 2.52, 0.50]
        ];
        for (let k = 0; k < seq.length; k++) {
          const [f, st, dur] = seq[k];
          if (cyc >= st && cyc < st + dur) {
            const lt = cyc - st;
            const env = Math.sin(Math.min(1, lt / 0.015) * Math.PI * 0.5) * Math.exp(-lt * 3.8);
            s = env * (0.68 * Math.sin(2 * Math.PI * f * t) + 0.24 * Math.sin(2 * Math.PI * f * 2 * t) + 0.08 * Math.sin(2 * Math.PI * f * 3 * t));
            break;
          }
        }
      } else if (mode === 'retro_poly') {
        const cyc = t % 2.2;
        const on = (cyc < 0.42) || (cyc >= 0.56 && cyc < 0.98);
        if (on) {
          const mod = 0.65 + 0.35 * Math.sin(2 * Math.PI * 22 * t);
          s = 0.55 * mod * (Math.sin(2 * Math.PI * 440 * t) + Math.sin(2 * Math.PI * 480 * t));
        }
      } else if (mode === 'soft_oud') {
        const cyc = t % 2.8;
        const notes = [293.66, 311.13, 369.99, 392.0, 440.0, 392.0, 369.99, 293.66];
        const idx = Math.min(7, Math.floor(cyc / 0.32));
        const lt = cyc - idx * 0.32;
        const env = cyc < 2.56 ? Math.exp(-lt * 4.5) : 0;
        const f = notes[idx];
        s = env * (0.62 * Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(2 * Math.PI * f * 2 * t) + 0.13 * Math.sin(2 * Math.PI * f * 3 * t));
      } else if (mode === 'galaxy_chime') {
        const cyc = t % 2.4;
        const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
        const idx = Math.min(5, Math.floor(cyc / 0.28));
        const lt = cyc - idx * 0.28;
        const env = cyc < 2.0 ? (Math.sin(Math.min(1, lt / 0.03) * Math.PI * 0.5) * Math.exp(-lt * 3.6)) : 0;
        const f = notes[idx];
        s = env * (0.72 * Math.sin(2 * Math.PI * f * t) + 0.22 * Math.sin(2 * Math.PI * f * 2 * t));
      } else if (mode === 'family_call') {
        const cyc = t % 2.0;
        const notes = [659.25, 783.99, 987.77, 1318.51];
        const idx = Math.min(3, Math.floor(cyc / 0.24));
        const localT = cyc - idx * 0.24;
        const env = cyc < 1.35 ? (Math.sin(Math.min(1, localT / 0.04) * Math.PI * 0.5) * Math.exp(-localT * 3.2)) : 0;
        const f = notes[idx];
        s = env * (0.7 * Math.sin(2 * Math.PI * f * t) + 0.22 * Math.sin(2 * Math.PI * f * 2 * t));
      } else if (mode === 'marimba_calm') {
        const cyc = t % 1.6;
        const notes = [523.25, 659.25, 783.99, 659.25, 1046.5];
        const idx = Math.min(4, Math.floor(cyc / 0.25));
        const localT = cyc - idx * 0.25;
        const env = cyc < 1.35 ? Math.exp(-localT * 6.5) : 0;
        const f = notes[idx];
        s = env * (0.85 * Math.sin(2 * Math.PI * f * t) + 0.15 * Math.sin(2 * Math.PI * f * 4 * t) * Math.exp(-localT * 18));
      } else if (mode === 'morning_breeze') {
        const cyc = t % 2.8;
        const notes = [392.0, 493.88, 587.33, 783.99, 659.25];
        const idx = Math.min(4, Math.floor(cyc / 0.45));
        const localT = cyc - idx * 0.45;
        const env = cyc < 2.4 ? (Math.sin(Math.min(1, localT / 0.08) * Math.PI * 0.5) * Math.exp(-localT * 2.4)) : 0;
        const f = notes[idx];
        s = env * (0.72 * Math.sin(2 * Math.PI * f * t) + 0.2 * Math.sin(2 * Math.PI * f * 1.5 * t));
      } else if (mode === 'classic_bell') {
        const cyc = t % 1.5;
        const notes = [523.25, 659.25, 783.99, 1046.5];
        const idx = Math.min(3, Math.floor(cyc / 0.28));
        const localT = cyc - idx * 0.28;
        const env = cyc < 1.25 ? Math.exp(-localT * 4.5) : 0;
        const f = notes[idx];
        s = env * (0.75 * Math.sin(2 * Math.PI * f * t) + 0.2 * Math.sin(2 * Math.PI * f * 2 * t));
      } else if (mode === 'piano_melody') {
        const cyc = t % 2.4;
        const notes = [523.25, 587.33, 659.25, 783.99, 659.25, 1046.5];
        const idx = Math.min(5, Math.floor(cyc / 0.36));
        const localT = cyc - idx * 0.36;
        const env = cyc < 2.2 ? Math.exp(-localT * 3.8) : 0;
        const f = notes[idx];
        s = env * (0.65 * Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(2 * Math.PI * f * 2 * t) + 0.1 * Math.sin(2 * Math.PI * f * 3 * t));
      } else if (mode === 'morning_harp') {
        const cyc = t % 2.0;
        const notes = [440, 554.37, 659.25, 880, 1108.73];
        const idx = Math.min(4, Math.floor(cyc / 0.22));
        const localT = cyc - idx * 0.22;
        const env = cyc < 1.7 ? Math.exp(-localT * 3.0) : 0;
        const f = notes[idx];
        s = env * (0.7 * Math.sin(2 * Math.PI * f * t) + 0.2 * Math.sin(2 * Math.PI * f * 2 * t));
      } else if (mode === 'high_clarity') {
        const cyc = t % 1.2;
        const pulse = (cyc < 0.22) || (cyc >= 0.32 && cyc < 0.54) || (cyc >= 0.64 && cyc < 0.86);
        if (pulse) s = 0.9 * (0.6 * Math.sin(2 * Math.PI * 1174.66 * t) + 0.4 * Math.sin(2 * Math.PI * 1760 * t));
      } else if (mode === 'warm_chime') {
        const cyc = t % 2.4;
        const notes = [587.33, 739.99, 880, 1108.73, 1174.66];
        const idx = Math.min(4, Math.floor(cyc / 0.34));
        const localT = cyc - idx * 0.34;
        const env = cyc < 2.1 ? Math.exp(-localT * 2.8) : 0;
        const f = notes[idx];
        s = env * (0.65 * Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(2 * Math.PI * f * 2 * t) + 0.1 * Math.sin(2 * Math.PI * f * 0.5 * t));
      } else if (mode === 'gentle_flute') {
        const cyc = t % 2.6;
        const notes = [523.25, 659.25, 587.33, 783.99];
        const idx = Math.min(3, Math.floor(cyc / 0.55));
        const localT = cyc - idx * 0.55;
        const env = cyc < 2.2 ? Math.sin(Math.min(1, localT / 0.55) * Math.PI) * 0.85 : 0;
        const vib = 1 + 0.008 * Math.sin(2 * Math.PI * 5.5 * t);
        const f = notes[idx] * vib;
        s = env * (0.8 * Math.sin(2 * Math.PI * f * t) + 0.15 * Math.sin(2 * Math.PI * f * 2 * t));
      } else if (mode === 'digital_beep') {
        const cyc = t % 1.4;
        const on = (cyc < 0.14) || (cyc >= 0.22 && cyc < 0.36) || (cyc >= 0.44 && cyc < 0.58) || (cyc >= 0.66 && cyc < 0.82);
        if (on) s = 0.85 * Math.sin(2 * Math.PI * 1567.98 * t);
      } else if (mode === 'crystal_pulse') {
        const cyc = t % 1.8;
        const notes = [659.25, 880, 1046.5, 1318.51];
        const idx = Math.min(3, Math.floor(cyc / 0.28));
        const localT = cyc - idx * 0.28;
        const env = cyc < 1.55 ? Math.exp(-localT * 3.6) : 0;
        const f = notes[idx];
        s = env * (0.65 * Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(2 * Math.PI * f * 2 * t));
      } else {
        const cyc = t % 2.2;
        if (cyc < 1.4 && (Math.floor(cyc * 16) % 2 === 0 || cyc < 0.7)) {
          s = 0.85 * (0.55 * Math.sin(2 * Math.PI * 740 * t) + 0.45 * Math.sin(2 * Math.PI * 987.77 * t));
        }
      }
      const clamped = Math.max(-1, Math.min(1, s));
      v.setInt16(44 + i * 2, clamped * 32767, true);
    }
    const url = URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
    wavCache[mode] = url;
    return url;
  }

  function renderRingtoneStudio(containerEl, onPicked) {
    if (!containerEl) return;
    const isFr = getLang() === 'fr';
    let cur = localStorage.getItem(CONFIG.RINGTONE_KEY) || 'loud_phone';
    if (cur === 'urgent_alarm') { cur = 'loud_phone'; try { localStorage.setItem(CONFIG.RINGTONE_KEY, 'loud_phone'); } catch (_) {} }
    containerEl.replaceChildren();
    const groups = [
      { key: 'melody', titleAr: '🎵 نغمات هادئة وكلاسيكية', titleFr: '🎵 Sonneries mélodieuses & classiques' },
      { key: 'alarm', titleAr: '🚨 منبّهات حادّة وقوية', titleFr: '🚨 Alarmes fortes & urgentes' }
    ];
    groups.forEach((grp) => {
      const items = RINGTONE_STUDIO.filter((r) => (r.group || 'melody') === grp.key);
      if (!items.length) return;
      const hdr = document.createElement('p');
      hdr.className = 'pt-1.5 pb-0.5 text-[11px] font-black text-[#0A4D68]';
      hdr.textContent = isFr ? grp.titleFr : grp.titleAr;
      containerEl.appendChild(hdr);
      items.forEach((r) => {
      const isActive = cur === r.id;
      const row = document.createElement('div');
      row.className = isActive
        ? 'flex items-center justify-between gap-2 rounded-2xl border-2 border-[#0A4D68] bg-[#E8F4FD] p-2.5'
        : 'flex items-center justify-between gap-2 rounded-2xl border border-[#CFE3F5] bg-white p-2.5';
      const info = document.createElement('div');
      info.className = 'min-w-0 flex-1';
      const ttl = document.createElement('p');
      ttl.className = 'text-xs font-black text-[#0B2538] truncate';
      ttl.textContent = `${r.icon} ${isFr ? r.fr : r.ar}`;
      const sub = document.createElement('p');
      sub.className = 'text-[10px] font-bold text-[#4A657A] truncate';
      sub.textContent = isFr ? r.descFr : r.descAr;
      info.append(ttl, sub);

      const btns = document.createElement('div');
      btns.className = 'flex items-center gap-1.5 shrink-0';
      const playB = document.createElement('button');
      playB.type = 'button';
      playB.className = 'tap-btn rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-black text-amber-950';
      playB.textContent = '▶️';
      playB.addEventListener('click', () => playStrongRingtone(r.id));

      const pickB = document.createElement('button');
      pickB.type = 'button';
      pickB.className = isActive
        ? 'tap-btn rounded-xl bg-[#0A4D68] px-2.5 py-1.5 text-[11px] font-black text-white'
        : 'tap-btn rounded-xl border border-[#0A4D68]/30 bg-white px-2.5 py-1.5 text-[11px] font-black text-[#0A4D68]';
      pickB.textContent = isActive ? (isFr ? '✓ Choisi' : '✓ مختارة') : (isFr ? 'Choisir' : 'اختيار');
      pickB.addEventListener('click', () => {
        localStorage.setItem(CONFIG.RINGTONE_KEY, r.id);
        playStrongRingtone(r.id);
        renderRingtoneStudio(containerEl, onPicked);
        if (onPicked) onPicked(r.id);
      });
      btns.append(playB, pickB);
      row.append(info, btns);
      containerEl.appendChild(row);
      });
    });
  }

  let ringtoneEpoch = 0;
  let activeSynthOscs = [];
  function stopRingtone() {
    ringtoneEpoch++;
    if (speechRestoreTimer) { clearTimeout(speechRestoreTimer); speechRestoreTimer = null; }
    if (activeStopTimer) { clearTimeout(activeStopTimer); activeStopTimer = null; }
    if (activeAudio) {
      try { activeAudio.muted = true; activeAudio.volume = 0; activeAudio.pause(); activeAudio.currentTime = 0; } catch (_) {}
      activeAudio = null;
    }
    if (activeSynthOscs.length) {
      activeSynthOscs.forEach((o) => { try { o.stop(); o.disconnect(); } catch (_) {} });
      activeSynthOscs = [];
    }
    if (window.__cgActiveVoiceAudio) {
      try { window.__cgActiveVoiceAudio.pause(); window.__cgActiveVoiceAudio.currentTime = 0; } catch (_) {}
      window.__cgActiveVoiceAudio = null;
    }
    try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (_) {}
    try {
      if (window.__cgAudioCtx && window.__cgAudioCtx.state === 'running') {
        window.__cgAudioCtx.suspend().catch(() => {});
      }
    } catch (_) {}
    try {
      const Cap = window.Capacitor;
      const NA = Cap && typeof Cap.isNativePlatform === 'function' && Cap.isNativePlatform() && Cap.Plugins && Cap.Plugins.SoinsDarAlarm;
      if (NA && typeof NA.stopAlarm === 'function') NA.stopAlarm().catch(() => {});
    } catch (_) {}
  }
  async function playStrongRingtone(overrideMode) {
    const myEpoch = ++ringtoneEpoch;
    try {
      const Cap = window.Capacitor;
      const NA = Cap && Cap.isNativePlatform && Cap.isNativePlatform() && Cap.Plugins && Cap.Plugins.SoinsDarAlarm;
      if (!overrideMode && NA && typeof NA.isInCall === 'function') {
        const st = await Promise.race([NA.isInCall(), new Promise((r) => setTimeout(() => r(null), 600))]);
        if (myEpoch !== ringtoneEpoch) return;
        if (st && st.inCall) return;
      }
    } catch (_) {}
    if (myEpoch !== ringtoneEpoch) return;
    stopRingtone();
    const playEpoch = ringtoneEpoch;
    unlockAudioOnce();
    if (navigator.vibrate) { try { navigator.vibrate([500, 200, 500, 200, 700]); } catch (_) {} }
    const cleanOverride = (typeof overrideMode === 'string') ? overrideMode : '';
    let preset = cleanOverride || localStorage.getItem(CONFIG.RINGTONE_KEY) || 'loud_phone';
    if (preset === 'urgent_alarm') { preset = 'loud_phone'; try { localStorage.setItem(CONFIG.RINGTONE_KEY, 'loud_phone'); } catch (_) {} }
    const customUrl = localStorage.getItem('cg_v2_custom_ringtone_url') || '';
    const srcUrl = (preset === 'custom_file' && customUrl) ? customUrl : buildPresetWavUrl(preset);
    try {
      const curAud = new Audio(srcUrl);
      activeAudio = curAud;
      curAud.volume = 1.0;
      curAud.play().catch((err) => {
        if (playEpoch !== ringtoneEpoch || activeAudio !== curAud) return;
        if (err && err.name === 'AbortError') return;
        playSynth(preset);
      });
      activeStopTimer = setTimeout(stopRingtone, 9000);
    } catch (_) {
      if (playEpoch === ringtoneEpoch) playSynth(preset);
    }
  }
  function playSynth(mode) {
    try {
      unlockAudioOnce();
      const ctx = window.__cgAudioCtx;
      if (!ctx) return;
      const now = ctx.currentTime;
      const bursts = 6;
      for (let i = 0; i < bursts; i++) {
        const t = now + i * 0.42;
        const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
        o1.type = 'sine';
        o2.type = 'triangle';
        o1.frequency.setValueAtTime(mode === 'classic_bell' ? 523.25 : 587.33, t);
        o2.frequency.setValueAtTime(mode === 'classic_bell' ? 659.25 : 783.99, t);
        g.gain.setValueAtTime(0.55, t);
        g.gain.exponentialRampToValueAtTime(0.015, t + 0.36);
        o1.connect(g); o2.connect(g); g.connect(ctx.destination);
        activeSynthOscs.push(o1, o2);
        o1.start(t); o2.start(t); o1.stop(t + 0.38); o2.stop(t + 0.38);
      }
    } catch (_) {}
  }

  let speechRestoreTimer = null;
  function pauseRingtoneForSpeech(estimatedMs) {
    if (speechRestoreTimer) { clearTimeout(speechRestoreTimer); speechRestoreTimer = null; }
    const aud = activeAudio;
    let wasActive = false;
    if (aud) {
      wasActive = !aud.paused;
      try { aud.muted = true; aud.volume = 0; aud.pause(); } catch (_) {}
    }
    const restore = () => {
      if (speechRestoreTimer) { clearTimeout(speechRestoreTimer); speechRestoreTimer = null; }
      if (activeAudio && activeAudio === aud && wasActive) {
        try {
          activeAudio.muted = false;
          activeAudio.volume = 1.0;
          activeAudio.play().catch(() => {});
        } catch (_) {}
      }
    };
    speechRestoreTimer = setTimeout(restore, estimatedMs || 6500);
    return restore;
  }

  // Arabic / French TTS (Native Android TTS in APK + reliable Web Speech fallback)
  function speakWeb(text, onDoneCb) {
    if (!('speechSynthesis' in window) || !text) { if (onDoneCb) onDoneCb(); return; }
    try {
      const ss = window.speechSynthesis;
      const isFr = getLang() === 'fr';
      const go = () => {
        try {
          if (ss.paused) ss.resume();
          const u = new SpeechSynthesisUtterance(String(text));
          const want = isFr ? 'fr' : 'ar';
          const voices = ss.getVoices ? ss.getVoices() : [];
          const matched = voices.find((x) => x.lang && x.lang.toLowerCase().startsWith(want));
          if (matched) { u.voice = matched; u.lang = matched.lang; }
          else u.lang = isFr ? 'fr-FR' : 'ar-SA';
          u.rate = 0.92; u.volume = 1.0;
          const done = () => { if (onDoneCb) onDoneCb(); };
          u.onend = done;
          u.onerror = done;
          ss.speak(u);
        } catch (_) { if (onDoneCb) onDoneCb(); }
      };
      if (ss.speaking || ss.pending) {
        ss.cancel();
        setTimeout(go, 150);
        return;
      }
      go();
    } catch (_) { if (onDoneCb) onDoneCb(); }
  }

  function normalizeSpeechText(text) {
    let s = String(text || '');
    if (getLang() === 'fr') {
      s = s.replace(/soinsdar/gi, "Soins d'art");
      s = s.replace(/\bDr\.?\s+/gi, 'Docteur ');
    } else {
      s = s.replace(/(^|[\s:،])د[\.\/]?\s+(?=[\u0600-\u06FF])/g, '$1الدُّكْتُورُ ');
      s = s.replace(/(^|[\s:،])د\.([\u0600-\u06FF])/g, '$1الدُّكْتُورُ $2');
      s = s.replace(/\bDr\.?\s*/gi, 'الدُّكْتُورُ ');
    }
    return s;
  }

  function speakText(text) {
    if (!text) return;
    const clean = normalizeSpeechText(text);
    const estMs = Math.min(9000, Math.max(3500, clean.length * 115));
    const restore = pauseRingtoneForSpeech(estMs);
    try {
      const Cap = window.Capacitor;
      const NA = Cap && typeof Cap.isNativePlatform === 'function' && Cap.isNativePlatform() && Cap.Plugins && Cap.Plugins.SoinsDarAlarm;
      if (NA && typeof NA.speak === 'function') {
        NA.speak({ text: clean, lang: getLang() })
          .then(() => { setTimeout(restore, Math.min(7000, Math.max(3000, clean.length * 100))); })
          .catch(() => speakWeb(clean, restore));
        return;
      }
    } catch (_) {}
    speakWeb(clean, restore);
  }

  // Web Push Subscribe / Unsubscribe Toggle
  function urlB64ToU8(base64String) {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = atob(base64);
    const out = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) out[i] = rawData.charCodeAt(i);
    return out;
  }

  async function toggleWebPush(user) {
    const isFr = getLang() === 'fr';
    if (!sbClient || !user) return { ok: false, active: false };
    const Cap = window.Capacitor;
    if (Cap && typeof Cap.isNativePlatform === 'function' && Cap.isNativePlatform()) {
      try {
        const rName = getRole() || 'nurse';
        const isMuted = localStorage.getItem('cg_push_muted') === '1';
        const wasOn = localStorage.getItem('cg_v2_' + rName + '_alerts_on') === '1';
        if (!isMuted && wasOn) {
          localStorage.setItem('cg_push_muted', '1');
          try { await sbClient.from('fcm_tokens').delete().eq('user_id', user.id).eq('role', rName); } catch (_) {}
        
  // Optional Sentry Real-User Error Tracking (active automatically once CONFIG.SENTRY_DSN is set)
  if (CONFIG.SENTRY_DSN && typeof window !== 'undefined' && !window.__cgSentryLoaded) {
    window.__cgSentryLoaded = true;
    try {
      const s = document.createElement('script');
      s.src = 'https://browser.sentry-cdn.com/8.30.0/bundle.min.js';
      s.crossOrigin = 'anonymous';
      s.onload = () => {
        if (window.Sentry && typeof window.Sentry.init === 'function') {
          window.Sentry.init({ dsn: CONFIG.SENTRY_DSN, release: 'soinsdar-tn@2.6', tracesSampleRate: 0.1 });
        }
      };
      document.head.appendChild(s);
    } catch (_) {}
  }

  return { ok: true, active: false, native: true };
        }
        localStorage.removeItem('cg_push_muted');
        const NA = Cap.Plugins && Cap.Plugins.SoinsDarAlarm;
        const LN = Cap.Plugins && Cap.Plugins.LocalNotifications;
        if (LN && typeof LN.requestPermissions === 'function') await LN.requestPermissions();
        fcmInitialized = false;
        await initNativeFcm(user.id, rName);
        if (NA && typeof NA.openAlarmPermissions === 'function') await NA.openAlarmPermissions();
        alert(isFr ? '✅ Alertes en arrière-plan activées sur Android.' : '✅ تم تفعيل تنبيهات الخلفية على تطبيق الأندرويد.');
        return { ok: true, active: true, native: true };
      } catch (_) {
        return { ok: false, active: false };
      }
    }
    if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      alert(isFr ? 'Push non supporté sur ce navigateur.' : 'إشعارات الخلفية غير مدعومة في هذا المتصفح.');
      return { ok: false, active: false };
    }
    const reg = await navigator.serviceWorker.ready;
    const existing = await reg.pushManager.getSubscription();
    if (existing && localStorage.getItem('cg_push_muted') !== '1') {
      const ep = existing.endpoint;
      await existing.unsubscribe().catch(() => {});
      try { await sbClient.from('push_subscriptions').delete().eq('user_id', user.id).eq('endpoint', ep); } catch (_) {}
      localStorage.setItem('cg_push_muted', '1');
      return { ok: true, active: false };
    }
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        alert(isFr ? 'Activez les notifications dans Chrome.' : 'يرجى تفعيل الإشعارات من إعدادات Chrome.');
        return { ok: false, active: false };
      }
      const res = await fetch(CONFIG.SUPABASE_URL + '/functions/v1/notify-alerts-ts?vapid=1');
      const json = await res.json();
      if (json && json.publicKey) {
        const sub = existing || await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlB64ToU8(json.publicKey)
        });
        const raw = sub.toJSON();
        await sbClient.from('push_subscriptions').upsert({
          user_id: user.id,
          endpoint: raw.endpoint,
          p256dh: raw.keys && raw.keys.p256dh ? raw.keys.p256dh : '',
          auth: raw.keys && raw.keys.auth ? raw.keys.auth : ''
        }, { onConflict: 'endpoint' });
      }
      localStorage.removeItem('cg_push_muted');
      return { ok: true, active: true };
    } catch (e) {
      if (Notification.permission === 'granted') {
        localStorage.removeItem('cg_push_muted');
        return { ok: true, active: true };
      }
      alert((isFr ? '⚠️ Erreur notifications : ' : '⚠️ تعذر تفعيل الإشعارات: ') + ((e && e.message) || ''));
      return { ok: false, active: false };
    }
  }


  // Shared Voice Message Recorder (MediaRecorder -> dataURL) & Message Bubble Renderer

  async function initNativeFcm(userId, role) {
    if (fcmInitialized || !userId) return;
    try {
      const Cap = window.Capacitor;
      const PN = Cap && Cap.Plugins && Cap.Plugins.PushNotifications;
      if (!Cap || !Cap.isNativePlatform || !Cap.isNativePlatform() || !PN) return;
      fcmInitialized = true;
      const perm = await PN.checkPermissions();
      if (perm.receive !== 'granted') {
        const req = await PN.requestPermissions();
        if (req.receive !== 'granted') return;
      }
      PN.addListener('registration', async (token) => {
        if (!token || !token.value) return;
        try {
          await sbClient.from('fcm_tokens').upsert({
            user_id: userId,
            role: role || getRole() || 'family',
            token: token.value,
            platform: 'android',
            updated_at: new Date().toISOString()
          }, { onConflict: 'user_id,token' });
        } catch (_) {}
      });
      PN.addListener('pushNotificationReceived', (notif) => {
        const d = (notif && notif.data) || {};
        const suppressed = window.__cgSuppressNextFcmRingUntil && Date.now() < window.__cgSuppressNextFcmRingUntil;
        const isRemoteRingPush = d.kind === 'med_remote_ring';
        if (!suppressed && !isRemoteRingPush) {
          try { playStrongRingtone(); } catch (_) {}
        }
        try { if (typeof window.CG_ON_FCM_PUSH === 'function') window.CG_ON_FCM_PUSH(notif); } catch (_) {}
      });
      PN.addListener('pushNotificationActionPerformed', (action) => {
        try { if (typeof window.CG_ON_FCM_OPEN === 'function') window.CG_ON_FCM_OPEN(action); } catch (_) {}
      });
      await PN.register();
    } catch (_) {}
  }

  // ==================== 3. CHAT & MEDIA ====================
function attachVoiceRecorder(btn, onRecorded) {
    if (!btn) return;
    let rec = null, chunks = [], stream = null, active = false;
    btn.addEventListener('click', async () => {
      const isFr = getLang() === 'fr';
      if (active && rec) {
        active = false;
        try { rec.stop(); } catch (_) {}
        btn.className = 'tap-btn rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm font-black text-[#0A4D68]';
        btn.textContent = '🎤';
        return;
      }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        alert(isFr ? 'Microphone non supporté.' : 'الميكروفون غير مدعوم في هذا المتصفح.');
        return;
      }
      try {
        const Cap = window.Capacitor;
        const NA = Cap && typeof Cap.isNativePlatform === 'function' && Cap.isNativePlatform() && Cap.Plugins && Cap.Plugins.SoinsDarAlarm;
        if (NA && typeof NA.requestMicPermission === 'function') {
          const mp = await NA.requestMicPermission();
          if (mp && mp.granted === false) throw new Error('mic_denied');
        }
        if (stream) { try { stream.getTracks().forEach((t) => t.stop()); } catch (_) {} stream = null; }
        if (window.__cgAudioCtx) {
          try { await window.__cgAudioCtx.close(); } catch (_) {}
          window.__cgAudioCtx = null;
        }
        try {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch (firstErr) {
          if (firstErr && (firstErr.name === 'NotReadableError' || firstErr.name === 'AbortError' || String(firstErr.message || '').includes('audio source'))) {
            await new Promise((r) => setTimeout(r, 300));
            try {
              stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
            } catch (secErr) {
              if (navigator.mediaDevices && typeof navigator.mediaDevices.enumerateDevices === 'function') {
                const devs = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput' && d.deviceId);
                let picked = null;
                for (const d of devs) {
                  if (/bluetooth|hands-free|sco/i.test(d.label || '')) continue;
                  try {
                    picked = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: d.deviceId }, echoCancellation: false } });
                    if (picked) break;
                  } catch (_) {}
                }
                if (picked) stream = picked;
                else throw secErr;
              } else {
                throw secErr;
              }
            }
          } else {
            throw firstErr;
          }
        }
        const mime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : (MediaRecorder.isTypeSupported('audio/mp4') ? 'audio/mp4' : '');
        rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
        chunks = [];
        rec.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };
        rec.onstop = () => {
          try { stream.getTracks().forEach((t) => t.stop()); } catch (_) {}
          const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
          const reader = new FileReader();
          reader.onload = () => { if (onRecorded) onRecorded(String(reader.result || '')); };
          reader.readAsDataURL(blob);
        };
        rec.start();
        active = true;
        btn.className = 'tap-btn rounded-xl bg-rose-600 px-3 py-2 text-sm font-black text-white animate-pulse';
        btn.textContent = '⏹️';
      } catch (err) {
        const isBusy = err && (err.name === 'NotReadableError' || String(err.message || '').includes('audio source'));
        const msg = (err && err.name === 'NotAllowedError')
          ? (isFr ? 'Autorisez le microphone dans les paramètres.' : 'يرجى السماح بالوصول إلى الميكروفون من إعدادات الهاتف/المتصفح.')
          : isBusy
            ? (isFr ? 'Micro occupé par une autre application ou un accessoire Bluetooth. Fermez-les et réessayez.' : 'الميكروفون مشغول بتطبيق آخر أو سماعة بلوتوث، أو يحتاج إذن الميكروفون من إعدادات الهاتف.')
            : ((isFr ? 'Micro indisponible: ' : 'تعذر تشغيل الميكروفون: ') + ((err && err.message) || (err && err.name) || ''));
        alert(msg);
      }
    });
  }

  function formatChatTimestamp(iso) {
    if (!iso) return '';
    try {
      const dt = new Date(iso);
      const isFr = getLang() === 'fr';
      const locale = isFr ? 'fr-TN' : 'ar-TN';
      const dayPart = dt.toLocaleDateString(locale, { weekday: 'long', day: '2-digit', month: '2-digit' });
      const timePart = dt.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hour12: false });
      return `${dayPart} • ${timePart}`;
    } catch (_) {
      return '';
    }
  }

  async function purgeExpiredChatMessages(seniorId, channel) {
    if (!seniorId) return;
    try {
      const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      let q = sbClient.from('care_direct_messages').delete().eq('senior_id', seniorId).lt('created_at', cutoff);
      if (channel) q = q.eq('channel', channel);
      await q;
    } catch (_) {}
  }

  function renderChatMessageEl(m, myUid) {
    const mine = m.sender_user_id === myUid;
    const d = document.createElement('div');
    d.className = mine
      ? 'rounded-2xl bg-emerald-50 border border-emerald-200 p-2.5 space-y-1.5 text-xs font-bold text-[#0B2538]'
      : 'rounded-2xl bg-white border border-slate-200 p-2.5 space-y-1.5 text-xs font-bold text-[#0B2538]';
    const hdr = document.createElement('div');
    hdr.className = 'flex items-center justify-between gap-2 text-[11px] font-black text-[#0A4D68]';
    const isFr = getLang() === 'fr';
    const roleTag = m.sender_role === 'nurse' ? (isFr ? '🩺 Infirmier' : '🩺 الممرض')
      : (m.sender_role === 'family' ? (isFr ? '👨‍👩‍👧 Famille' : '👨‍👩‍👧 العائلة')
      : (m.sender_role === 'senior' ? (isFr ? '👴 Senior' : '👴 المسنّ') : ''));
    const nm = document.createElement('span'); nm.textContent = (m.sender_name || '') + (roleTag ? ` (${roleTag})` : '');
    if (m.created_at && (Date.now() - new Date(m.created_at).getTime() > 24 * 60 * 60 * 1000)) {
      const exp = document.createElement('div'); exp.className = 'hidden'; return exp;
    }
    const tm = document.createElement('span'); tm.className = 'text-[#4A657A]';
    tm.textContent = formatChatTimestamp(m.created_at);
    hdr.append(nm, tm);
    d.appendChild(hdr);
    if (m.message_text && String(m.message_text).startsWith('__IMG__:')) {
      const imgUrl = String(m.message_text).slice(8);
      if (/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(imgUrl)) {
        const im = document.createElement('img');
        im.src = imgUrl;
        im.alt = 'صورة';
        im.className = 'max-h-56 w-auto rounded-xl border border-[#CFE3F5] object-contain bg-white cursor-pointer';
        im.addEventListener('click', () => {
          const ov = document.createElement('div');
          ov.className = 'fixed inset-0 z-50 flex items-center justify-center bg-slate-900/85 p-4';
          const big = document.createElement('img');
          big.src = imgUrl;
          big.className = 'max-h-[85vh] max-w-full rounded-2xl shadow-2xl';
          ov.appendChild(big);
          ov.addEventListener('click', () => ov.remove());
          document.body.appendChild(ov);
        });
        d.appendChild(im);
      }
    } else if (m.message_text) {
      const p = document.createElement('p'); p.className = 'text-xs font-bold break-words';
      p.textContent = m.message_text;
      d.appendChild(p);
    }
    if (m.audio_data) {
      const aud = document.createElement('audio');
      aud.controls = true; aud.src = m.audio_data;
      aud.className = 'w-full h-9';
      d.appendChild(aud);
    }
    return d;
  }

  // Register Service Worker
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }



  function attachImagePicker(btnEl, onPicked) {
    if (!btnEl) return;
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    inp.className = 'sr-only';
    document.body.appendChild(inp);
    btnEl.addEventListener('click', () => inp.click());
    inp.addEventListener('change', () => {
      const f = inp.files && inp.files[0];
      inp.value = '';
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        const im = new Image();
        im.onload = () => {
          const maxD = 720;
          const sc = Math.min(1, maxD / Math.max(im.width || 1, im.height || 1));
          const w = Math.max(1, Math.round(im.width * sc));
          const h = Math.max(1, Math.round(im.height * sc));
          const cv = document.createElement('canvas');
          cv.width = w; cv.height = h;
          cv.getContext('2d').drawImage(im, 0, 0, w, h);
          if (onPicked) onPicked(cv.toDataURL('image/jpeg', 0.72));
        };
        im.src = String(r.result || '');
      };
      r.readAsDataURL(f);
    });
  }

  // ==================== 4. ADS & ANNOUNCEMENTS ====================


  let annRealtimeStarted = false;

  function parseAdImages(raw) {
    if (!raw) return [];
    const str = String(raw).trim();
    if (!str) return [];
    if (str.startsWith('[')) {
      try {
        const arr = JSON.parse(str);
        if (Array.isArray(arr)) return arr.map((x) => String(x || '').trim()).filter(Boolean);
      } catch (_) {}
    }
    return [str];
  }

  function renderInlineAdSlider(ads, uid) {
    if (!ads || !ads.length) return;
    const host = document.querySelector('main');
    if (!host) return;
    const sig = ads.map((a) => `${a.id}:${a.title || ''}:${a.message || ''}:${a.link_url || ''}:${a.image_url || ''}`).join('|');
    const old = $('cgAdSliderWrap');
    if (old && old.dataset.sig === sig && old.dataset.uid === String(uid || 'anon')) return;
    if (old) old.remove();
    if (window.__cgAdSliderTimer) {
      clearInterval(window.__cgAdSliderTimer);
      window.__cgAdSliderTimer = null;
    }

    const isFr = getLang() === 'fr';
    const wrap = document.createElement('section');
    wrap.id = 'cgAdSliderWrap';
    wrap.dataset.sig = sig;
    wrap.dataset.uid = String(uid || 'anon');
    wrap.className = 'space-y-2';

    const card = document.createElement('div');
    card.className = 'relative overflow-hidden rounded-[24px] border-2 border-[#D49B2A] bg-gradient-to-br from-[#FFFDF8] via-white to-[#FFF1F3] shadow-md cursor-pointer';

    // Top row: Crimson-gold ribbon on start + counter
    const topStrip = document.createElement('div');
    topStrip.className = 'flex items-center justify-between gap-2';

    const ribbon = document.createElement('div');
    ribbon.className = 'inline-flex items-center gap-1.5 rounded-bl-2xl border-b-2 border-l-2 border-[#FBBF24] bg-gradient-to-l from-[#991B1B] via-[#DC2626] to-[#B91C1C] px-4 py-1 text-xs font-black text-white shadow';
    ribbon.textContent = isFr ? '📢 Annonce' : '📢 إعلان';

    const counter = document.createElement('span');
    counter.className = 'px-3 text-[11px] font-black text-[#991B1B]';
    topStrip.append(ribbon, counter);

    // Body row: Text + Megaphone illustration
    const bodyRow = document.createElement('div');
    bodyRow.className = 'flex items-center justify-between gap-2 px-3.5 pt-2 pb-1.5';

    const txtCol = document.createElement('div');
    txtCol.className = 'min-w-0 flex-1 space-y-1';
    const ttl = document.createElement('p');
    ttl.className = 'text-sm sm:text-base font-black text-[#0B2538] leading-snug truncate';
    const msg = document.createElement('p');
    msg.className = 'text-xs font-bold text-[#1E3A5F] leading-relaxed line-clamp-2';
    txtCol.append(ttl, msg);

    const megaSvg = document.createElement('div');
    megaSvg.className = 'shrink-0 opacity-90';
    megaSvg.setAttribute('aria-hidden', 'true');
    megaSvg.innerHTML = '<svg class="h-14 w-14 sm:h-16 sm:w-16" viewBox="0 0 64 64" fill="none"><path d="M14 26L44 14V44L14 34V26Z" fill="#E2E8F0" stroke="#94A3B8" stroke-width="2"/><path d="M44 14C48 14 50 20 50 29C50 38 48 44 44 44V14Z" fill="#DC2626"/><path d="M14 25H10C8 25 7 27 7 30C7 33 8 35 10 35H14V25Z" fill="#DC2626"/><path d="M18 35L22 48H16L13 35" fill="#B91C1C"/><path d="M53 20L59 16M54 29H61M53 38L59 42" stroke="#EF4444" stroke-width="3" stroke-linecap="round"/></svg>';

    bodyRow.append(txtCol, megaSvg);

    // Bottom buttons row inside card: تواصل + التفاصيل + pulse icon
    const actBar = document.createElement('div');
    actBar.className = 'flex items-center justify-between gap-2 px-3.5 pb-3 pt-1';

    const btnsGroup = document.createElement('div');
    btnsGroup.className = 'flex flex-wrap items-center gap-2';

    const cta = document.createElement('a');
    cta.target = '_blank';
    cta.rel = 'noopener noreferrer';
    cta.className = 'hidden tap-btn inline-flex items-center gap-1 rounded-full border-2 border-[#FBBF24] bg-gradient-to-b from-[#EF4444] via-[#DC2626] to-[#991B1B] px-4 py-1.5 text-xs font-black text-white shadow-md whitespace-nowrap';
    cta.textContent = isFr ? '🔗 Ouvrir' : '🔗 تواصل';

    const detBtn = document.createElement('button');
    detBtn.type = 'button';
    detBtn.className = 'tap-btn inline-flex items-center gap-1 rounded-full border-2 border-[#D49B2A] bg-gradient-to-b from-white to-[#F1F5F9] px-3.5 py-1.5 text-xs font-black text-[#0A4D68] shadow-sm whitespace-nowrap';
    detBtn.textContent = isFr ? '👁️ Détails' : '👁️ التفاصيل';

    btnsGroup.append(cta, detBtn);

    const heartPulse = document.createElement('span');
    heartPulse.className = 'text-base leading-none select-none';
    heartPulse.textContent = '💓';

    actBar.append(btnsGroup, heartPulse);

    // Bottom red-gold accent line
    const bottomWave = document.createElement('div');
    bottomWave.className = 'h-1.5 w-full bg-gradient-to-l from-[#991B1B] via-[#DC2626] to-[#D49B2A]';

    card.append(topStrip, bodyRow, actBar, bottomWave);

    // External bottom navigation row (circular arrows + red active dot)
    const navRow = document.createElement('div');
    navRow.className = 'flex items-center justify-between px-1';
    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'tap-btn flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-sm font-black text-[#0B2538] shadow';
    prevBtn.textContent = '›';
    const dotsWrap = document.createElement('div');
    dotsWrap.className = 'flex items-center justify-center gap-1.5';
    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'tap-btn flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-sm font-black text-[#0B2538] shadow';
    nextBtn.textContent = '‹';
    navRow.append(prevBtn, dotsWrap, nextBtn);

    wrap.append(card);
    if (ads.length > 1) wrap.append(navRow);

    host.insertBefore(wrap, host.firstChild);

    let cur = 0;
    const viewedInSession = window.__cgSliderViewed || (window.__cgSliderViewed = new Set());
    let currentAnn = null;

    function openSliderAdModal(ann) {
      if (!ann || $('cgAnnModal')) return;
      const modal = document.createElement('div');
      modal.id = 'cgAnnModal';
      modal.className = 'fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm p-4';
      const mCard = document.createElement('div');
      mCard.className = 'w-full max-w-md max-h-[90vh] overflow-y-auto rounded-[28px] border-2 border-[#D49B2A] bg-slate-900 p-5 sm:p-6 shadow-2xl space-y-4 text-center text-white';

      const topBar = document.createElement('div');
      topBar.className = 'flex items-center justify-between gap-2';
      const badge = document.createElement('span');
      badge.className = 'inline-block rounded-full bg-gradient-to-l from-[#991B1B] to-[#DC2626] border border-[#FBBF24] px-3.5 py-1 text-xs font-black text-white';
      badge.textContent = isFr ? '📢 Annonce SoinsDar' : '📢 إعلان من إدارة SoinsDar';
      const clsTop = document.createElement('button');
      clsTop.type = 'button';
      clsTop.className = 'rounded-xl bg-slate-800 px-2.5 py-1 text-sm font-black text-slate-200';
      clsTop.textContent = '✕';
      clsTop.addEventListener('click', () => modal.remove());
      topBar.append(badge, clsTop);

      const mTtl = document.createElement('h3');
      mTtl.className = 'text-xl sm:text-2xl font-black text-white leading-snug';
      mTtl.textContent = ann.title || '';

      mCard.append(topBar, mTtl);
      const mImgs = parseAdImages(ann.image_url);
      if (mImgs.length) {
        const gal = document.createElement('div');
        gal.className = 'space-y-2.5';
        mImgs.forEach((srcUrl) => {
          const mImg = document.createElement('img');
          mImg.src = srcUrl;
          mImg.alt = ann.title || 'Ad';
          mImg.className = 'w-full max-h-[44vh] rounded-2xl object-contain bg-[#F2F8FF] border border-[#CFE3F5] mx-auto';
          gal.appendChild(mImg);
        });
        mCard.appendChild(gal);
      }
      const mBody = document.createElement('p');
      mBody.dir = 'auto';
      mBody.className = 'rounded-2xl border border-slate-700 bg-slate-800 p-4 text-sm sm:text-base font-extrabold text-white leading-relaxed whitespace-pre-line text-start';
      mBody.textContent = ann.message || '';
      mCard.appendChild(mBody);

      if (ann.link_url) {
        const mCta = document.createElement('a');
        mCta.href = ann.link_url;
        mCta.target = '_blank';
        mCta.rel = 'noopener noreferrer';
        mCta.className = 'tap-btn inline-flex w-full items-center justify-center gap-2 rounded-full border-2 border-[#FBBF24] bg-gradient-to-b from-[#EF4444] to-[#991B1B] px-5 py-3 text-base font-black text-white shadow-md';
        mCta.textContent = isFr ? '🔗 Ouvrir le lien / Contacter' : '🔗 فتح الرابط / التواصل الآن';
        mCta.addEventListener('click', () => {
          try { sbClient.rpc('increment_ann_click', { p_id: ann.id }).then(() => {}).catch(() => {}); } catch (_) {}
        });
        mCard.appendChild(mCta);
      }

      const mTm = document.createElement('p');
      mTm.className = 'text-xs font-bold text-slate-400';
      mTm.textContent = formatChatTimestamp(ann.created_at);

      const okBtn = document.createElement('button');
      okBtn.type = 'button';
      okBtn.className = 'tap-btn w-full rounded-full bg-[#0A4D68] px-4 py-3 text-sm font-black text-white shadow';
      okBtn.textContent = isFr ? '✓ Fermer' : '✓ إغلاق';
      okBtn.addEventListener('click', () => modal.remove());

      mCard.append(mTm, okBtn);
      modal.appendChild(mCard);
      modal.addEventListener('click', (ev) => {
        if (ev.target === modal) modal.remove();
      });
      document.body.appendChild(modal);
    }

    cta.addEventListener('click', (e) => {
      e.stopPropagation();
      if (currentAnn && currentAnn.id) {
        try { sbClient.rpc('increment_ann_click', { p_id: currentAnn.id }).then(() => {}).catch(() => {}); } catch (_) {}
      }
    });
    detBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openSliderAdModal(currentAnn);
    });
    card.addEventListener('click', () => openSliderAdModal(currentAnn));

    function showSlide(idx) {
      cur = ((idx % ads.length) + ads.length) % ads.length;
      currentAnn = ads[cur];
      if (!currentAnn) return;

      if (!viewedInSession.has(currentAnn.id)) {
        viewedInSession.add(currentAnn.id);
        try { sbClient.rpc('increment_ann_view', { p_id: currentAnn.id }).then(() => {}).catch(() => {}); } catch (_) {}
      }

      ttl.textContent = currentAnn.title || '';
      msg.textContent = currentAnn.message || '';
      counter.textContent = ads.length > 1 ? `${cur + 1}/${ads.length}` : '';

      const slideImgs = parseAdImages(currentAnn.image_url);
      if (slideImgs.length) {
        detBtn.textContent = isFr ? `🖼️ Détails (${slideImgs.length})` : `🖼️ التفاصيل (${slideImgs.length})`;
      } else {
        detBtn.textContent = isFr ? '👁️ التفاصيل' : '👁️ التفاصيل';
      }

      if (currentAnn.link_url) {
        cta.href = currentAnn.link_url;
        cta.classList.remove('hidden');
      } else {
        cta.classList.add('hidden');
      }

      if (ads.length > 1) {
        dotsWrap.replaceChildren();
        ads.forEach((_, di) => {
          const d = document.createElement('button');
          d.type = 'button';
          d.setAttribute('aria-label', String(di + 1));
          d.className = di === cur ? 'h-2.5 w-6 rounded-full bg-[#DC2626] transition-all' : 'h-2.5 w-2.5 rounded-full bg-slate-300 transition-all';
          d.addEventListener('click', () => showSlide(di));
          dotsWrap.appendChild(d);
        });
      }
    }

    prevBtn.addEventListener('click', () => showSlide(cur - 1));
    nextBtn.addEventListener('click', () => showSlide(cur + 1));

    showSlide(0);
    if (ads.length > 1) {
      window.__cgAdSliderTimer = setInterval(() => showSlide(cur + 1), 4500);
      wrap.addEventListener('mouseenter', () => {
        if (window.__cgAdSliderTimer) { clearInterval(window.__cgAdSliderTimer); window.__cgAdSliderTimer = null; }
      });
      wrap.addEventListener('mouseleave', () => {
        if (!window.__cgAdSliderTimer) window.__cgAdSliderTimer = setInterval(() => showSlide(cur + 1), 4500);
      });
    }
  }

  async function showActiveAnnouncement(role, userId, region) {
    if (!sbClient || !role) return;
    if (!annRealtimeStarted && userId && typeof sbClient.channel === 'function') {
      annRealtimeStarted = true;
      try {
        sbClient.channel('cg_ann_rt_' + userId)
          .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'app_announcements' }, (payload) => {
            const r = payload && payload.new;
            if (!r || !r.is_active) return;
            if (r.target_user_id && r.target_user_id !== userId) return;
            if (!r.target_user_id && r.target_role && r.target_role !== 'all' && r.target_role !== role) return;
            setTimeout(() => showActiveAnnouncement(role, userId, region), 150);
          })
          .subscribe();
      } catch (_) {}
    }
    try {
      const uid = userId || 'anon';
      let { data, error } = await sbClient
        .from('app_announcements')
        .select('id, title, message, target_role, target_region, target_user_id, target_user_name, image_url, link_url, expires_at, is_permanent, created_at')
        .eq('is_active', true)
        .in('target_role', ['all', role])
        .order('created_at', { ascending: false })
        .limit(15);
      if (error) {
        ({ data, error } = await sbClient
          .from('app_announcements')
          .select('id, title, message, target_role, created_at')
          .eq('is_active', true)
          .in('target_role', ['all', role])
          .order('created_at', { ascending: false })
          .limit(10));
      }
      if (error || !data || !data.length) return;
      const nowMs = Date.now();
      const userGov = normGov(region || '');
      const eligible = data.filter((ann) => {
        if (ann.target_user_id && ann.target_user_id !== uid) return false;
        if (ann.expires_at && new Date(ann.expires_at).getTime() <= nowMs) return false;
        if (!ann.target_user_id) {
          const tr = normGov(ann.target_region || 'all');
          if (tr && tr !== 'all' && userGov && tr !== userGov) return false;
        }
        return true;
      });

      // Render non-intrusive rotating Ad Slider at top of <main> for all active public ads + cache for 0ms next open
      const sliderAds = eligible.filter((a) => !a.target_user_id);
      if (!/admin\.html/i.test(location.pathname || '')) {
        try {
          const cacheKey = 'cg_slider_cache_' + role;
          if (sliderAds.length) {
            localStorage.setItem(cacheKey, JSON.stringify(sliderAds.slice(0, 10)));
            renderInlineAdSlider(sliderAds, uid);
          } else {
            localStorage.removeItem(cacheKey);
            const old = $('cgAdSliderWrap');
            if (old) old.remove();
          }
        } catch (_) {}
      }

      // Smart modal filter: all unseen private messages + at most 1 unseen public ad per open
      const rawUnseen = eligible.filter((ann) => {
        try {
          if (ann.is_permanent) return sessionStorage.getItem(`cg_v2_sess_ann_${uid}_${ann.id}`) !== '1';
          return localStorage.getItem(`cg_v2_seen_ann_${uid}_${ann.id}`) !== '1';
        } catch (_) { return true; }
      });
      const privUnseen = rawUnseen.filter((a) => !!(a.target_user_id && a.target_user_id === uid));
      const pubUnseen = rawUnseen.filter((a) => !a.target_user_id);
      let pickedPub = [];
      if (pubUnseen.length) {
        let rotIdx = 0;
        try {
          rotIdx = parseInt(localStorage.getItem(`cg_ad_rot_${uid}`) || '0', 10) || 0;
          localStorage.setItem(`cg_ad_rot_${uid}`, String((rotIdx + 1) % pubUnseen.length));
        } catch (_) {}
        pickedPub = [pubUnseen[rotIdx % pubUnseen.length]];
      }
      const unseen = privUnseen.concat(pickedPub);
      if (!unseen.length || $('cgAnnModal')) return;

      const isFr = getLang() === 'fr';
      let idx = 0;
      const renderAnnAt = (i) => {
        const ann = unseen[i];
        if (!ann) return;
        try { sbClient.rpc('increment_ann_view', { p_id: ann.id }).then(() => {}).catch(() => {}); } catch (_) {}
        const old = $('cgAnnModal');
        if (old) old.remove();
        const seenKey = `cg_v2_seen_ann_${uid}_${ann.id}`;
        const sessKey = `cg_v2_sess_ann_${uid}_${ann.id}`;
        const wrap = document.createElement('div');
        wrap.id = 'cgAnnModal';
        const isPriv = !!(ann.target_user_id && ann.target_user_id === uid);
        wrap.className = isPriv
          ? 'fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 backdrop-blur-sm p-4'
          : 'fixed inset-0 z-50 flex items-stretch justify-center bg-slate-900';
        if (isPriv) {
          try { playStrongRingtone(); } catch (_) {}
          try { if (navigator.vibrate) navigator.vibrate([300, 150, 300]); } catch (_) {}
        }
        const card = document.createElement('div');
        card.className = isPriv
          ? 'w-full max-w-md max-h-[92vh] overflow-y-auto rounded-[28px] border-2 border-amber-400 bg-slate-900 p-6 shadow-2xl space-y-4 text-center text-white'
          : 'w-full min-h-full overflow-y-auto bg-slate-900 p-6 sm:p-8 flex flex-col justify-between gap-5 text-center text-white';
        const iconWrap = document.createElement('div');
        iconWrap.className = isPriv
          ? 'mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-400 text-slate-950 shadow'
          : 'mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-400 text-slate-950 shadow';
        iconWrap.innerHTML = '<svg class="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2"><path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 01-3.46 0"/></svg>';
        const badge = document.createElement('p');
        badge.className = isPriv
          ? 'inline-block rounded-full bg-amber-400 px-3.5 py-1 text-xs font-black text-slate-950'
          : 'inline-block rounded-full bg-sky-400 px-4 py-1 text-xs font-black text-slate-950';
        const cntTxt = unseen.length > 1 ? ` (${i + 1}/${unseen.length})` : '';
        badge.textContent = (isPriv
          ? (isFr ? '📩 Message privé de SoinsDar' : '📩 رسالة خاصة من إدارة SoinsDar')
          : (isFr ? 'Annonce SoinsDar' : 'إعلان من إدارة SoinsDar')) + cntTxt;
        const ttl = document.createElement('h3');
        ttl.className = isPriv ? 'text-xl font-black text-white leading-snug' : 'text-3xl font-black text-white leading-snug';
        ttl.textContent = ann.title || '';
        card.append(iconWrap, badge, ttl);
        const annImgs = parseAdImages(ann.image_url);
        if (annImgs.length) {
          annImgs.forEach((srcUrl) => {
            const img = document.createElement('img');
            img.src = srcUrl;
            img.alt = ann.title || 'Ad';
            img.className = isPriv ? 'w-full max-h-48 rounded-2xl object-cover border border-amber-400' : 'w-full max-h-[45vh] rounded-2xl object-contain bg-[#F2F8FF] border border-[#CFE3F5] mx-auto';
            card.appendChild(img);
          });
        }
        const body = document.createElement('p');
        body.dir = 'auto';
        body.className = isPriv
          ? 'rounded-2xl border border-slate-700 bg-slate-800 p-4 text-lg font-extrabold text-white leading-relaxed whitespace-pre-line text-start'
          : 'rounded-2xl border border-slate-700 bg-slate-800 p-5 text-xl font-extrabold text-white leading-relaxed whitespace-pre-line text-start';
        body.textContent = ann.message || '';
        card.appendChild(body);
        if (ann.link_url) {
          const cta = document.createElement('a');
          cta.href = ann.link_url;
          cta.target = '_blank';
          cta.rel = 'noopener noreferrer';
          cta.className = 'tap-btn inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-400 px-5 py-3.5 text-lg font-black text-slate-950 shadow-md';
          cta.textContent = isFr ? '🔗 Ouvrir le lien / Contacter' : '🔗 فتح الرابط / التواصل الآن';
          cta.addEventListener('click', () => {
            try { sbClient.rpc('increment_ann_click', { p_id: ann.id }).then(() => {}).catch(() => {}); } catch (_) {}
          });
          card.appendChild(cta);
        }
        const tm = document.createElement('p');
        tm.className = 'text-xs font-bold text-slate-300';
        tm.textContent = formatChatTimestamp(ann.created_at);
        const okBtn = document.createElement('button');
        okBtn.type = 'button';
        okBtn.className = 'tap-btn w-full rounded-2xl bg-amber-400 px-4 py-4 text-lg font-black text-slate-950 shadow-md';
        okBtn.textContent = (i + 1 < unseen.length) ? (isFr ? 'Suivant' : 'التالي') : (isFr ? 'Compris' : 'حسناً، فهمت');
        okBtn.addEventListener('click', () => {
          try { stopRingtone(); } catch (_) {}
          try {
            if (ann.is_permanent) sessionStorage.setItem(sessKey, '1');
            else localStorage.setItem(seenKey, '1');
          } catch (_) {}
          wrap.remove();
          if (i + 1 < unseen.length) renderAnnAt(i + 1);
        });
        card.append(tm, okBtn);
        wrap.appendChild(card);
        document.body.appendChild(wrap);
      };
      renderAnnAt(idx);
    } catch (_) {}
  }

  (function autoStartNativeBackgroundService() {
    try {
      if (localStorage.getItem('cg_bg_guard_off') === '1') return;
      enableWakeLock();
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.ready.then((reg) => {
          if (reg && reg.periodicSync && typeof reg.periodicSync.register === 'function') {
            reg.periodicSync.register('soinsdar-bg-sync', { minInterval: 15 * 60 * 1000 }).catch(() => {});
          }
        }).catch(() => {});
      }
      const Cap = window.Capacitor;
      const isNat = !!(Cap && typeof Cap.isNativePlatform === 'function' && Cap.isNativePlatform());
      const NA = isNat && Cap.Plugins && Cap.Plugins.SoinsDarAlarm;
      if (NA && typeof NA.startBackgroundGuard === 'function') {
        NA.startBackgroundGuard().catch(function () {});
      }
    } catch (_) {}
  })();


  function showToast(msg) {
    try {
      const text = String(msg || '').trim();
      if (!text || !document.body) return;
      let box = document.getElementById('cgGlobalToast');
      if (!box) {
        box = document.createElement('div');
        box.id = 'cgGlobalToast';
        box.setAttribute('role', 'status');
        box.setAttribute('aria-live', 'polite');
        box.style.cssText = 'position:fixed;top:14px;left:16px;right:16px;z-index:9999;max-width:440px;margin:0 auto;padding:12px 16px;border-radius:18px;border:2px solid #0A4D68;background:#F2F8FF;color:#0B2538;font-weight:800;font-size:13px;line-height:1.5;text-align:center;box-shadow:0 12px 28px rgba(10,77,104,0.22);';
        document.body.appendChild(box);
      }
      box.textContent = text;
      box.style.display = 'block';
      clearTimeout(box._t);
      box._t = setTimeout(() => { box.style.display = 'none'; }, 4800);
    } catch (_) {}
  }
  if (typeof window !== 'undefined' && !window.__cgAlertReplaced) {
    window.__cgAlertReplaced = true;
    window._nativeAlert = window.alert ? window.alert.bind(window) : null;
    window.alert = function (msg) { showToast(msg); };
  }


  async function uploadVerificationPhoto(userId, tag, dataUrlOrPath) {
    const val = String(dataUrlOrPath || '').trim();
    if (!val) return '';
    if (!/^data:image\//i.test(val)) return val;
    if (!sbClient || !userId) return val;
    try {
      const parts = val.split(',');
      const mimeMatch = parts[0].match(/data:(image\/[^;]+)/i);
      const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
      const bin = atob(parts[1] || '');
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      const blob = new Blob([arr], { type: mime });
      const ext = mime.includes('png') ? 'png' : 'jpg';
      const path = `${userId}/${tag}_${Date.now()}.${ext}`;
      const up = await sbClient.storage.from('verification-docs').upload(path, blob, { upsert: true, contentType: mime });
      if (up && !up.error) return 'storage:verification-docs/' + path;
    } catch (_) {}
    return val;
  }

  async function resolveStorageUrl(val) {
    const s = String(val || '').trim();
    if (!s) return '';
    if (s.startsWith('storage:verification-docs/') && sbClient) {
      try {
        const path = s.slice('storage:verification-docs/'.length);
        const res = await sbClient.storage.from('verification-docs').createSignedUrl(path, 3600);
        if (res && res.data && res.data.signedUrl) return res.data.signedUrl;
      } catch (_) {}
    }
    return s;
  }


  const _resumeCallbacks = [];
  function onAppResume(fn) {
    if (typeof fn !== 'function') return;
    _resumeCallbacks.push(fn);
    if (!window.__cgResumeBound) {
      window.__cgResumeBound = true;
      const fireAll = () => {
        if (document.visibilityState === 'hidden') return;
        _resumeCallbacks.forEach((cb) => { try { cb(); } catch (_) {} });
      };
      document.addEventListener('visibilitychange', fireAll);
      window.addEventListener('focus', fireAll);
      window.addEventListener('online', fireAll);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.addEventListener('message', (ev) => {
          if (ev && ev.data && ev.data.type === 'CG_PUSH_ALERT') fireAll();
        });
      }
    }
  }

  let _wakeLock = null;
  async function keepScreenAwake() {
    try {
      if ('wakeLock' in navigator && document.visibilityState === 'visible') {
        _wakeLock = await navigator.wakeLock.request('screen');
      }
    } catch (_) {}
  }
  onAppResume(() => { if (_wakeLock === null && window.__cgWantWakeLock) keepScreenAwake(); });
  function enableWakeLock() {
    window.__cgWantWakeLock = true;
    keepScreenAwake();
  }


  async function triggerProviderAlert(opts) {
    const o = opts || {};
    const title = String(o.title || '🔔 SOINSDAR — طلب جديد');
    const body = String(o.body || 'لديك طلب خدمة جديد بانتظار عرضك.');
    const tag = String(o.tag || 'soinsdar-provider-alert');
    const url = String(o.url || window.location.pathname || './');
    const playSound = o.sound !== false;
    const doVibrate = o.vibrate !== false;

    if (doVibrate && navigator.vibrate) {
      try { navigator.vibrate([500, 200, 500, 200, 700]); } catch (_) {}
    }

    if (playSound && document.visibilityState !== 'hidden') {
      try {
        playStrongRingtone();
        setTimeout(() => { try { stopRingtone(); } catch (_) {} }, 4500);
      } catch (_) {}
    }

    // Native Android APK (Capacitor) notification + sound
    try {
      const Cap = window.Capacitor;
      const isNat = !!(Cap && typeof Cap.isNativePlatform === 'function' && Cap.isNativePlatform());
      if (isNat && Cap.Plugins && Cap.Plugins.LocalNotifications) {
        const LN = Cap.Plugins.LocalNotifications;
        await LN.schedule({
          notifications: [{
            id: Math.floor(Date.now() % 2147483000),
            title,
            body,
            schedule: { at: new Date(Date.now() + 250) },
            sound: 'careguard_urgent.wav',
            smallIcon: 'ic_stat_soinsdar',
            iconColor: '#0A4D68',
            extra: { url }
          }]
        }).catch(() => {});
      }
    } catch (_) {}

    // Web / PWA Service Worker background notification (works even when tab is minimized on Android Chrome)
    try {
      if ('Notification' in window && Notification.permission === 'granted') {
        if ('serviceWorker' in navigator) {
          const reg = await navigator.serviceWorker.ready;
          if (reg && typeof reg.showNotification === 'function') {
            await reg.showNotification(title, {
              body,
              icon: './icon-192.png',
              badge: './icon-192.png',
              tag,
              renotify: true,
              requireInteraction: true,
              vibrate: [500, 200, 500, 200, 700],
              data: { url }
            });
            return;
          }
        }
        new Notification(title, { body, icon: './icon-192.png', tag });
      }
    } catch (_) {}
  }

  async function enableProviderBackgroundAlerts(user, role) {
    if (!user || !user.id) return;
    try { localStorage.removeItem('cg_bg_guard_off'); } catch (_) {}
    try { enableWakeLock(); } catch (_) {}

    // 1. Native Android APK: start foreground service + register FCM token + LocalNotifications permission
    try {
      const Cap = window.Capacitor;
      const isNat = !!(Cap && typeof Cap.isNativePlatform === 'function' && Cap.isNativePlatform());
      if (isNat) {
        const NA = Cap.Plugins && Cap.Plugins.SoinsDarAlarm;
        const LN = Cap.Plugins && Cap.Plugins.LocalNotifications;
        if (LN && typeof LN.requestPermissions === 'function') {
          await LN.requestPermissions().catch(() => {});
        }
        if (NA && typeof NA.startBackgroundGuard === 'function') {
          NA.startBackgroundGuard().catch(() => {});
        }
        await initNativeFcm(user.id, role || getRole() || 'provider');
        return;
      }
    } catch (_) {}

    // 2. Web / PWA: subscribe to Web Push if permission granted or not explicitly muted
    try {
      if ('Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window) {
        if (Notification.permission === 'granted' && localStorage.getItem('cg_push_muted') !== '1') {
          const reg = await navigator.serviceWorker.ready;
          const existing = await reg.pushManager.getSubscription();
          if (!existing) {
            const res = await fetch(CONFIG.SUPABASE_URL + '/functions/v1/notify-alerts-ts?vapid=1');
            const json = await res.json();
            if (json && json.publicKey) {
              const sub = await reg.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: urlB64ToU8(json.publicKey)
              });
              const raw = sub.toJSON();
              await sbClient.from('push_subscriptions').upsert({
                user_id: user.id,
                endpoint: raw.endpoint,
                p256dh: raw.keys && raw.keys.p256dh ? raw.keys.p256dh : '',
                auth: raw.keys && raw.keys.auth ? raw.keys.auth : ''
              }, { onConflict: 'endpoint' });
            }
          }
        }
      }
    } catch (_) {}
  }


  // Live Online Presence for Admin Dashboard
  (function initOnlinePresence() {
    if (!sbClient) return;
    let presCh = null;
    let trackedUid = null;
    async function joinPresence() {
      try {
        const u = await getSessionUser();
        if (!u || !u.id) return;
        if (presCh && trackedUid === u.id) {
          try {
            await presCh.track({
              user_id: u.id,
              role: getRole() || 'visitor',
              email: u.email || '',
              page: (window.location.pathname.split('/').pop() || 'index.html'),
              online_at: new Date().toISOString()
            });
          } catch (_) {}
          return;
        }
        trackedUid = u.id;
        presCh = sbClient.channel('cg-online-presence', { config: { presence: { key: u.id } } });
        presCh.subscribe(async (status) => {
          if (status === 'SUBSCRIBED') {
            try {
              await presCh.track({
                user_id: u.id,
                role: getRole() || 'visitor',
                email: u.email || '',
                page: (window.location.pathname.split('/').pop() || 'index.html'),
                online_at: new Date().toISOString()
              });
            } catch (_) {}
          }
        });
      } catch (_) {}
    }
    setTimeout(joinPresence, 900);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') joinPresence();
    });
  })();

  (function bootInstantCachedSlider() {
    const p = (location.pathname || '').toLowerCase();
    if (/admin\.html|archive\.html|adhkar\.html|stories\.html|privacy\.html|index\.html/.test(p)) return;
    const roleGuess = p.includes('family') ? 'family'
      : p.includes('nurse') ? 'nurse'
      : p.includes('senior') ? 'senior'
      : '';
    if (!roleGuess) return;
    const run = () => {
      try {
        const raw = localStorage.getItem('cg_slider_cache_' + roleGuess);
        if (!raw) return;
        const arr = JSON.parse(raw);
        const nowMs = Date.now();
        const valid = (Array.isArray(arr) ? arr : []).filter((a) => a && (!a.expires_at || new Date(a.expires_at).getTime() > nowMs));
        if (valid.length && !$('cgAdSliderWrap')) renderInlineAdSlider(valid, 'cached');
      } catch (_) {}
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run, { once: true });
    else run();
  })();

  (function trackAppVisit() {
    if (!sbClient) return;
    const page = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
    if (page === 'admin.html') return;
    try { if (localStorage.getItem('cg_ignore_analytics') === '1') return; } catch (_) {}
    try { if (localStorage.getItem('cg_ignore_analytics') === '1') return; } catch (_) {}
    try {
      const sKey = 'cg_v_logged_' + page;
      if (sessionStorage.getItem(sKey) === '1') return;
      sessionStorage.setItem(sKey, '1');
      let did = localStorage.getItem('cg_vid');
      if (!did) {
        did = 'v_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
        localStorage.setItem('cg_vid', did);
      }
      const ua = navigator.userAgent || '';
      const dtype = window.Capacitor ? 'APK'
        : /android/i.test(ua) ? 'Android'
        : /iphone|ipad|ipod/i.test(ua) ? 'iOS'
        : 'Desktop';
      setTimeout(async () => {
        try {
          let uid = null;
          try {
            const { data } = await sbClient.auth.getSession();
            uid = data && data.session && data.session.user ? data.session.user.id : null;
          } catch (_) {}
          await sbClient.from('app_visits').insert({
            device_id: did,
            user_id: uid,
            page: page,
            device_type: dtype
          });
        } catch (_) {}
      }, 600);
    } catch (_) {}
  })();

  window.CG_SHARED = {
    showToast, onAppResume, enableWakeLock, uploadVerificationPhoto, resolveStorageUrl,
    triggerProviderAlert, enableProviderBackgroundAlerts,
    CONFIG, $, client: sbClient,
    getLang, setLang, applyDocDir, getRole, setRole, rolePageUrl,
    getSessionUser, requireAuth, signOut, safeTelHref, normalizeTnPhone,
    haversineMeters, getLocalDateStr, getLocalDayStartIso,
    TN_GOVERNORATES, detectTnGovernorate, normGov, formatGovLabel,
    openFeedbackModal, showOnboardingModal,
    playStrongRingtone, renderRingtoneStudio, RINGTONE_STUDIO,
    stopRingtone, isRingtonePlaying: () => !!(activeAudio && !activeAudio.paused) || activeSynthOscs.length > 0, speakText, toggleWebPush, initNativeFcm,
    attachVoiceRecorder, renderChatMessageEl, attachImagePicker,
    formatChatTimestamp, purgeExpiredChatMessages,
    showActiveAnnouncement
  };
})();
