/* SoinsDar — Core Module (Config, Supabase, Auth, Lang, Geo, Onboarding, Feedback) */
(function () {
  'use strict';

  const CONFIG = {
    VERSION: 'v2.6-TN',
    SUPABASE_URL: 'https://jobzviplbwfdoyrdrblt.supabase.co',
    SUPABASE_ANON_KEY: 'sb_publishable_Q8uQO_x9qrTEbohCi99Gpw__A2lo-Gi',
    LANG_KEY: 'cg_v2_lang',
    ROLE_KEY: 'cg_v2_role',
    RINGTONE_KEY: 'cg_v2_ringtone_preset'
  };

  let sbClient = null;
  if (window.supabase && typeof window.supabase.createClient === 'function') {
    sbClient = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, { auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true } });
  }

  const $ = (id) => document.getElementById(id);

  function getLang() {
    return localStorage.getItem(CONFIG.LANG_KEY) === 'fr' ? 'fr' : 'ar';
  }
  function setLang(lang) {
    const clean = lang === 'fr' ? 'fr' : 'ar';
    localStorage.setItem(CONFIG.LANG_KEY, clean);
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
    return localStorage.getItem(CONFIG.ROLE_KEY) || '';
  }
  function setRole(role) {
    if (role) localStorage.setItem(CONFIG.ROLE_KEY, role);
    else localStorage.removeItem(CONFIG.ROLE_KEY);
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

  // 3 Built-in Loud WAV Ringtones + Custom Audio + First-Gesture Audio Unlock
  let activeAudio = null;
  let activeStopTimer = null;
  const wavCache = {};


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
    const key = 'cg_v2_onboarded_' + String(role || 'senior') + '_' + uid;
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
        sub: isFr ? 'Voici comment utiliser votre espace en quelques étapes simples :' : 'دليلك السريع لاستخدام التطبيق خطوة بخطوة:',
        steps: isFr ? [
          ['👤 Profil & Données santé', 'Appuyez sur « Profil » ou « Modifier mes informations » pour enregistrer le nom, téléphone, groupe sanguin, allergies et la position GPS du domicile.'],
          ['💊 Médicaments', 'Ouvrez l\'onglet Méds pour ajouter vos médicaments et heures (ou photographiez votre ordonnance). Le réveil sonne même écran fermé.'],
          ['📅 Rendez-vous', 'Enregistrez vos visites médicales et analyses dans RDV avec le nom du médecin et le lieu.'],
          ['🚨 Sécurité & Famille', 'Appuyez chaque jour sur « Je vais bien », utilisez SOS en cas d\'urgence et partagez votre code (CG-...) avec votre famille.'],
          ['🩺 Infirmier & Messages', 'Demandez un infirmier à domicile, discutez avec vos proches et choisissez votre sonnerie dans Paramètres.']
        ] : [
          ['👤 تسجيل بيانات المسنّ والملف الصحي', 'اضغط «بياناتي» أو «تحديث معلومات المسنّ والصورة» لإدخال الاسم، رقم الهاتف، الطوارئ، فصيلة الدم، الحساسية وموقع المنزل (GPS).'],
          ['💊 تسجيل الأدوية والمنبّه', 'افتح تبويب «الأدوية» وأضف اسم الدواء ووقته (أو صوّر الوصفة الطبية لقراءتها تلقائياً)؛ وسيرنّ المنبّه في موعده حتى عند إغلاق الهاتف.'],
          ['📅 المواعيد الطبية', 'سجّل مواعيد الطبيب والتحاليل في تبويب «المواعيد» مع إدخال اسم الطبيب والمكان لتصلك التذكيرات.'],
          ['💚 الطمأنة والطوارئ', 'اضغط يومياً على «أنا بخير» لطمأنة عائلتك، وشارك رمزك (CG-...) معهم، واستخدم زر النجدة (SOS) عند الطوارئ.'],
          ['🩺 طلب ممرض والرسائل', 'يمكنك طلب ممرض للبيت ومراسلة العائلة أو الممرض واختيار نغمتك المفضّلة من الإعدادات.']
        ]
      },
      family: {
        title: isFr ? '👋 Bienvenue dans l\'Espace Famille !' : '👋 مرحباً بك في فضاء العائلة',
        sub: isFr ? 'Suivez la santé de votre proche facilement :' : 'كيف تتابع قريبك وتطمئن عليه:',
        steps: isFr ? [
          ['🔗 Lier votre proche', 'Entrez le code du senior (CG-...) en haut et choisissez votre lien de parenté pour suivre ses médicaments, sa batterie et son état.'],
          ['🚨 Alertes & Sortie', 'Consultez les alertes actives (médicaments manqués, sortie du domicile avec carte Maps).'],
          ['🩺 Demander un infirmier', 'Envoyez une demande au premier infirmier disponible ou choisissez dans l\'annuaire, puis évaluez la visite.']
        ] : [
          ['🔗 ربط المسنّ بالرمز', 'أدخل رمز قريبك (CG-...) في أعلى الصفحة واختر صلة القرابة لمتابعة أدويته وبطارية هاتفه وتأكيداته اليومية.'],
          ['🚨 التنبيهات والخروج من المنزل', 'راقب التنبيهات والأدوية الفائتة أو الخروج عن محيط المنزل مع رابط الموقع على الخريطة.'],
          ['🩺 طلب ممرض', 'اطلب أقرب ممرض متاح أو اختر من الدليل، ولا تنسَ تقييم الخدمة بعد انتهائها.']
        ]
      },
      nurse: {
        title: isFr ? '👋 Bienvenue dans l\'Espace Infirmier !' : '👋 مرحباً بك في فضاء الممرض',
        sub: isFr ? 'Voici comment démarrer sur SoinsDar :' : 'كيف تبدأ العمل واستقبال الطلبات:',
        steps: isFr ? [
          ['⚙️ Compléter votre profil', 'Ouvrez « Mon profil », ajoutez votre photo, spécialité, gouvernorat, position GPS et téléphone pour apparaître dans l\'annuaire.'],
          ['🩺 Accepter les demandes', 'Dans « Demandes », vous voyez les visites ouvertes dans votre gouvernorat (rayon 5 km). Acceptez et suivez Google Maps.'],
          ['✅ Clôturer & Évaluer', 'À la fin de la visite, cliquez sur « Réalisée » puis évaluez le patient pour débloquer les nouvelles demandes.'],
          ['🔗 Suivi régulier', 'Vous pouvez lier un patient régulier via son code (CG-...) depuis l\'Accueil.']
        ] : [
          ['⚙️ إكمال الملف المهني', 'افتح تبويب «ملفي» وأضف صورتك الشخصية، ولايتك، وموقعك (GPS) ورقم هاتفك لتظهر في دليل الممرضين.'],
          ['🩺 استقبال الطلبات القريبة', 'في تبويب «الطلبات» تظهر طلبات ولايتك في محيط 5 كم؛ اقبل الطلب واتبع المسار عبر Google Maps.'],
          ['✅ إنهاء الزيارة والتقييم', 'بعد إتمام الزيارة اضغط «تم التنفيذ» ثم قيّم المستفيد لتُفتح لك الطلبات الجديدة.'],
          ['🔗 ربط المتابعة الدورية', 'يمكنك ربط مريض دائم عبر رمزه (CG-...) من تبويب «الرئيسية» لمتابعة أدويته وتنبيهاته.']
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

  window.CG_SHARED = Object.assign(window.CG_SHARED || {}, {
    CONFIG, $, client: sbClient,
    getLang, setLang, applyDocDir, getRole, setRole, rolePageUrl,
    getSessionUser, requireAuth, signOut, safeTelHref, normalizeTnPhone,
    haversineMeters, getLocalDateStr, getLocalDayStartIso,
    TN_GOVERNORATES, detectTnGovernorate, normGov, formatGovLabel,
    openFeedbackModal, showOnboardingModal
  });
})();