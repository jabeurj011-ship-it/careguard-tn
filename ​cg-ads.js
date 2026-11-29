/* SoinsDar — Commercial Ads & Floating Announcements Module */
(function () {
  'use strict';
  const S = window.CG_SHARED || {};
  const $ = S.$, sbClient = S.client;
  const getLang = S.getLang, normGov = S.normGov, formatChatTimestamp = S.formatChatTimestamp;

  async function showActiveAnnouncement(role, userId, region) {
    if (!sbClient || !role) return;
    try {
      const uid = userId || 'anon';
      let { data, error } = await sbClient
        .from('app_announcements')
        .select('id, title, message, target_role, target_region, image_url, link_url, expires_at, is_permanent, created_at')
        .eq('is_active', true)
        .in('target_role', ['all', role])
        .order('created_at', { ascending: false })
        .limit(10);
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
      const unseen = data.filter((ann) => {
        if (ann.expires_at && new Date(ann.expires_at).getTime() <= nowMs) return false;
        const tr = normGov(ann.target_region || 'all');
        if (tr && tr !== 'all' && userGov && tr !== userGov) return false;
        try {
          if (ann.is_permanent) return sessionStorage.getItem(`cg_v2_sess_ann_${uid}_${ann.id}`) !== '1';
          return localStorage.getItem(`cg_v2_seen_ann_${uid}_${ann.id}`) !== '1';
        } catch (_) { return true; }
      });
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
        wrap.className = 'fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-sm p-4';
        const card = document.createElement('div');
        card.className = 'w-full max-w-md max-h-[90vh] overflow-y-auto rounded-[28px] border-2 border-[#0EA5E9]/40 bg-white p-5 shadow-2xl space-y-3 text-center';
        const iconWrap = document.createElement('div');
        iconWrap.className = 'mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E8F4FD] text-[#0A4D68]';
        iconWrap.innerHTML = '<svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2"><path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 01-3.46 0"/></svg>';
        const badge = document.createElement('p');
        badge.className = 'inline-block rounded-full bg-[#E8F4FD] px-3 py-1 text-[11px] font-black text-[#0A4D68]';
        const cntTxt = unseen.length > 1 ? ` (${i + 1}/${unseen.length})` : '';
        badge.textContent = (isFr ? 'Annonce SoinsDar' : 'إعلان من إدارة SoinsDar') + cntTxt;
        const ttl = document.createElement('h3');
        ttl.className = 'text-lg font-black text-[#0B2538]';
        ttl.textContent = ann.title || '';
        card.append(iconWrap, badge, ttl);
        if (ann.image_url) {
          const img = document.createElement('img');
          img.src = ann.image_url;
          img.alt = ann.title || 'Ad';
          img.className = 'w-full max-h-48 rounded-2xl object-cover border border-[#CFE3F5]';
          card.appendChild(img);
        }
        const body = document.createElement('p');
        body.dir = 'auto';
        body.className = 'rounded-2xl bg-[#F2F8FF] p-3.5 text-sm font-bold text-[#0B2538] leading-relaxed whitespace-pre-line text-start';
        body.textContent = ann.message || '';
        card.appendChild(body);
        if (ann.link_url) {
          const cta = document.createElement('a');
          cta.href = ann.link_url;
          cta.target = '_blank';
          cta.rel = 'noopener noreferrer';
          cta.className = 'tap-btn inline-flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-emerald-500 bg-emerald-50 px-4 py-2.5 text-sm font-black text-emerald-900';
          cta.textContent = isFr ? '🔗 Ouvrir le lien / Contacter' : '🔗 فتح الرابط / التواصل الآن';
          cta.addEventListener('click', () => {
            try { sbClient.rpc('increment_ann_click', { p_id: ann.id }).then(() => {}).catch(() => {}); } catch (_) {}
          });
          card.appendChild(cta);
        }
        const tm = document.createElement('p');
        tm.className = 'text-[11px] font-bold text-[#4A657A]';
        tm.textContent = formatChatTimestamp(ann.created_at);
        const okBtn = document.createElement('button');
        okBtn.type = 'button';
        okBtn.className = 'tap-btn w-full rounded-2xl bg-[#0A4D68] px-4 py-3 text-sm font-black text-white shadow-sm';
        okBtn.textContent = (i + 1 < unseen.length) ? (isFr ? 'Suivant' : 'التالي') : (isFr ? 'Compris' : 'حسناً، فهمت');
        okBtn.addEventListener('click', () => {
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


  window.CG_SHARED = Object.assign(window.CG_SHARED || {}, {
    showActiveAnnouncement
  });
})();