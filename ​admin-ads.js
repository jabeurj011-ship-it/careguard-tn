/* SoinsDar — Admin Commercial Ads & Announcements Manager */
(function () {
  'use strict';
  function renderAnnouncementsTab(ctx) {
    const { S, $, box, user, dataState, showMsg, fmtDate, loadAll, renderTab } = ctx;
      const form = document.createElement('div');
      form.className = 'cg-card p-4 space-y-2.5 border-2 border-[#B6D8F2]';
      const fh = document.createElement('h3');
      fh.className = 'text-sm font-black text-[#0A4D68]';
      fh.textContent = '📢 نشر إعلان عام (يظهر كنافذة عائمة عند فتح التطبيق)';
      const tInp = document.createElement('input');
      tInp.type = 'text';
      tInp.placeholder = 'عنوان الإعلان (مثلاً: تحديث جديد للتطبيق) *';
      tInp.className = 'w-full rounded-xl border border-[#C2DBF0] bg-white px-3 py-2 text-xs font-bold';
      const roleSel = document.createElement('select');
      roleSel.className = 'w-full rounded-xl border border-[#C2DBF0] bg-white px-3 py-2 text-xs font-bold';
      [['all', 'الجميع (المسنّون + العائلات + الممرضون)'], ['senior', 'المسنّون فقط'], ['family', 'العائلات فقط'], ['nurse', 'الممرضون فقط']].forEach(([v, l]) => {
        const o = document.createElement('option'); o.value = v; o.textContent = l; roleSel.appendChild(o);
      });
      const regSel = document.createElement('select');
      regSel.setAttribute('aria-label', 'استهداف الولاية');
      regSel.className = 'w-full rounded-xl border border-[#C2DBF0] bg-white px-3 py-2 text-xs font-bold';
      [['all', '📍 كل الولايات (تونس كاملة)'], ['Gabès', '📍 ولاية قابس فقط (إعلان محلي)']].forEach(([v, l]) => {
        const o = document.createElement('option'); o.value = v; o.textContent = l; regSel.appendChild(o);
      });
      const bInp = document.createElement('textarea');
      bInp.rows = 3;
      bInp.setAttribute('aria-label', 'نص الإعلان');
      bInp.placeholder = 'نص الإعلان الذي سيظهر للمستخدمين... *';
      bInp.className = 'w-full rounded-xl border border-[#C2DBF0] bg-white px-3 py-2 text-xs font-bold';
      const imgInp = document.createElement('input');
      imgInp.type = 'url';
      imgInp.dir = 'ltr';
      imgInp.setAttribute('aria-label', 'رابط صورة الإعلان');
      imgInp.placeholder = '🖼️ رابط صورة البانر (اختياري) أو ارفع صورة بالأسفل...';
      imgInp.className = 'w-full rounded-xl border border-[#C2DBF0] bg-white px-3 py-2 text-xs font-bold';
      let uploadedAdImg = '';
      const imgFile = document.createElement('input');
      imgFile.type = 'file';
      imgFile.accept = 'image/*';
      imgFile.setAttribute('aria-label', 'رفع صورة البانر');
      imgFile.className = 'w-full text-[11px] font-bold text-[#4A657A]';
      imgFile.addEventListener('change', (ev) => {
        const f = ev.target.files && ev.target.files[0];
        if (!f) return;
        const rd = new FileReader();
        rd.onload = () => {
          const im = new Image();
          im.onload = () => {
            const cv = document.createElement('canvas');
            const maxW = 720;
            const sc = im.width > maxW ? (maxW / im.width) : 1;
            cv.width = Math.round(im.width * sc);
            cv.height = Math.round(im.height * sc);
            cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
            uploadedAdImg = cv.toDataURL('image/jpeg', 0.72);
            showMsg('✓ تم تجهيز صورة البانر');
          };
          im.src = rd.result;
        };
        rd.readAsDataURL(f);
      });
      const linkInp = document.createElement('input');
      linkInp.type = 'url';
      linkInp.dir = 'ltr';
      linkInp.setAttribute('aria-label', 'رابط الإعلان أو واتساب');
      linkInp.placeholder = '🔗 رابط عند الضغط (موقع أو https://wa.me/216...) اختياري';
      linkInp.className = 'w-full rounded-xl border border-[#C2DBF0] bg-white px-3 py-2 text-xs font-bold';
      const expInp = document.createElement('input');
      expInp.type = 'datetime-local';
      expInp.setAttribute('aria-label', 'تاريخ انتهاء الإعلان');
      expInp.className = 'w-full rounded-xl border border-[#C2DBF0] bg-white px-3 py-2 text-xs font-bold';
      const permLbl = document.createElement('label');
      permLbl.className = 'flex items-center gap-2 text-xs font-black text-[#0A4D68]';
      const permChk = document.createElement('input');
      permChk.type = 'checkbox';
      permChk.setAttribute('aria-label', 'إعلان دائم');
      permLbl.append(permChk, document.createTextNode('📌 إعلان دائم (يظهر في كل فتح للتطبيق حتى يتم إيقافه أو انتهاء مدته)'));
      let editingAnnId = null;
      const openAnnPreview = (annObj) => {
        const old = $('admAnnPreviewModal');
        if (old) old.remove();
        const wrap = document.createElement('div');
        wrap.id = 'admAnnPreviewModal';
        wrap.className = 'fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-sm p-4';
        const card = document.createElement('div');
        card.className = 'w-full max-w-md max-h-[90vh] overflow-y-auto rounded-[28px] border-2 border-[#0EA5E9]/40 bg-white p-5 shadow-2xl space-y-3 text-center';
        const badge = document.createElement('p');
        badge.className = 'inline-block rounded-full bg-[#E8F4FD] px-3 py-1 text-[11px] font-black text-[#0A4D68]';
        badge.textContent = '👁️ معاينة الإعلان (كما سيظهر للمستخدم)';
        const ttl = document.createElement('h3');
        ttl.className = 'text-lg font-black text-[#0B2538]';
        ttl.textContent = annObj.title || '(بدون عنوان)';
        card.append(badge, ttl);
        if (annObj.image_url) {
          const img = document.createElement('img');
          img.src = annObj.image_url;
          img.alt = annObj.title || 'Preview';
          img.className = 'w-full max-h-48 rounded-2xl object-cover border border-[#CFE3F5]';
          card.appendChild(img);
        }
        const bdy = document.createElement('p');
        bdy.dir = 'auto';
        bdy.className = 'rounded-2xl bg-[#F2F8FF] p-3.5 text-sm font-bold text-[#0B2538] leading-relaxed whitespace-pre-line text-start';
        bdy.textContent = annObj.message || '(بدون نص)';
        card.appendChild(bdy);
        if (annObj.link_url) {
          const cta = document.createElement('a');
          cta.href = annObj.link_url;
          cta.target = '_blank';
          cta.rel = 'noopener noreferrer';
          cta.className = 'tap-btn inline-flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-emerald-500 bg-emerald-50 px-4 py-2.5 text-sm font-black text-emerald-900';
          cta.textContent = '🔗 فتح الرابط / التواصل الآن';
          card.appendChild(cta);
        }
        const clsBtn = document.createElement('button');
        clsBtn.type = 'button';
        clsBtn.className = 'tap-btn w-full rounded-2xl bg-[#0A4D68] px-4 py-3 text-sm font-black text-white';
        clsBtn.textContent = '✓ إغلاق المعاينة';
        clsBtn.addEventListener('click', () => wrap.remove());
        card.appendChild(clsBtn);
        wrap.appendChild(card);
        document.body.appendChild(wrap);
      };

      const btnRow = document.createElement('div');
      btnRow.className = 'flex flex-wrap gap-2';
      const prevBtn = document.createElement('button');
      prevBtn.type = 'button';
      prevBtn.className = 'tap-btn rounded-xl border border-[#0A4D68] bg-white px-3.5 py-2.5 text-xs font-black text-[#0A4D68]';
      prevBtn.textContent = '👁️ معاينة';
      prevBtn.addEventListener('click', () => {
        openAnnPreview({
          title: tInp.value.trim(),
          message: bInp.value.trim(),
          image_url: uploadedAdImg || imgInp.value.trim() || null,
          link_url: linkInp.value.trim() || null
        });
      });

      const pubBtn = document.createElement('button');
      pubBtn.type = 'button';
      pubBtn.className = 'tap-btn flex-1 rounded-xl bg-[#0A4D68] px-4 py-2.5 text-xs font-black text-white';
      pubBtn.textContent = '📢 نشر الإعلان العائم الآن';

      const cancelEditBtn = document.createElement('button');
      cancelEditBtn.type = 'button';
      cancelEditBtn.className = 'hidden tap-btn rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-black text-slate-700';
      cancelEditBtn.textContent = '✕ إلغاء';
      cancelEditBtn.addEventListener('click', () => {
        editingAnnId = null;
        tInp.value = ''; bInp.value = ''; imgInp.value = ''; linkInp.value = ''; expInp.value = '';
        uploadedAdImg = ''; permChk.checked = false;
        pubBtn.textContent = '📢 نشر الإعلان العائم الآن';
        cancelEditBtn.classList.add('hidden');
      });

      const pubSt = document.createElement('p');
      pubSt.className = 'hidden rounded-xl px-3 py-2 text-center text-xs font-black';
      const showPubSt = (txt, isErr) => {
        pubSt.textContent = txt;
        pubSt.className = 'rounded-xl px-3 py-2 text-center text-xs font-black ' + (isErr ? 'bg-rose-50 text-rose-900 border border-rose-200' : 'bg-emerald-50 text-emerald-900 border border-emerald-200');
        showMsg(txt);
      };
      pubBtn.addEventListener('click', async () => {
        const title = tInp.value.trim(), message = bInp.value.trim();
        if (!title || !message) { showPubSt('⚠️ أدخل عنوان الإعلان ونصّ الإعلان معاً', true); return; }
        pubBtn.disabled = true;
        pubBtn.textContent = editingAnnId ? '⏳ جاري حفظ التعديل...' : '⏳ جاري النشر...';
        try {
          let expIso = null;
          if (expInp.value) {
            const d = new Date(expInp.value);
            if (!isNaN(d.getTime())) expIso = d.toISOString();
          }
          const payload = {
            title,
            message,
            target_role: roleSel.value,
            target_region: regSel.value,
            image_url: uploadedAdImg || imgInp.value.trim() || null,
            link_url: linkInp.value.trim() || null,
            expires_at: expIso,
            is_permanent: !!permChk.checked,
            is_active: true
          };
          let error = null;
          if (editingAnnId) {
            ({ error } = await S.client.from('app_announcements').update(payload).eq('id', editingAnnId));
          } else {
            payload.created_by = user ? user.id : null;
            ({ error } = await S.client.from('app_announcements').insert(payload));
            if (error && /target_region|image_url|link_url|expires_at|is_permanent/i.test(error.message || '')) {
              ({ error } = await S.client.from('app_announcements').insert({
                title, message, target_role: roleSel.value, is_active: true, created_by: user ? user.id : null
              }));
            }
          }
          if (error) { showPubSt('⚠️ ' + error.message, true); return; }
          showPubSt(editingAnnId ? '✓ تم تحديث الإعلان بنجاح' : '✓ تم نشر الإعلان وسيظهر للمستخدمين عند فتح التطبيق', false);
          editingAnnId = null;
          await loadAll();
        } catch (err) {
          showPubSt('⚠️ ' + ((err && err.message) || 'تعذر نشر الإعلان'), true);
        } finally {
          pubBtn.disabled = false;
          pubBtn.textContent = editingAnnId ? '💾 حفظ تعديل الإعلان' : '📢 نشر الإعلان العائم الآن';
        }
      });
      btnRow.append(prevBtn, pubBtn, cancelEditBtn);
      form.append(fh, tInp, roleSel, regSel, bInp, imgInp, imgFile, linkInp, expInp, permLbl, btnRow, pubSt);
      box.appendChild(form);

      if (!dataState.announcements.length) {
        const emp = document.createElement('p');
        emp.className = 'text-center text-xs font-bold text-[#4A657A] py-3';
        emp.textContent = 'لا توجد إعلانات منشورة بعد.';
        box.appendChild(emp);
        return;
      }
      const roleLbl = { all: 'الجميع', senior: 'المسنّون', family: 'العائلات', nurse: 'الممرضون' };
      dataState.announcements.forEach((ann) => {
        const c = document.createElement('div');
        c.className = 'cg-card p-3.5 space-y-2 ' + (ann.is_active ? 'border-emerald-300' : 'opacity-70');
        const h = document.createElement('div');
        h.className = 'flex items-center justify-between gap-2';
        const tt = document.createElement('p'); tt.className = 'text-xs font-black text-[#0B2538]'; tt.textContent = ann.title;
        const bg = document.createElement('span');
        bg.className = 'rounded-full px-2 py-0.5 text-[10px] font-black ' + (ann.is_active ? 'bg-emerald-100 text-emerald-900' : 'bg-slate-200 text-slate-700');
        bg.textContent = `${roleLbl[ann.target_role] || 'الجميع'} • ${ann.is_active ? 'نشط' : 'متوقف'}`;
        h.append(tt, bg);
        const msg = document.createElement('p'); msg.dir = 'auto'; msg.className = 'text-xs font-bold text-[#0A4D68] whitespace-pre-line text-start'; msg.textContent = ann.message;
        const dt = document.createElement('p'); dt.className = 'text-[10px] font-bold text-[#4A657A]';
        const statsParts = [
          fmtDate(ann.created_at),
          ann.target_region && ann.target_region !== 'all' ? ('📍 ' + ann.target_region) : '📍 كل تونس',
          `👁️ ${ann.views_count || 0} مشاهدة`,
          `🖱️ ${ann.clicks_count || 0} نقرة`
        ];
        if (ann.is_permanent) statsParts.push('📌 دائم');
        if (ann.expires_at) statsParts.push('⏳ ينتهي: ' + fmtDate(ann.expires_at));
        dt.textContent = statsParts.join(' • ');
        const row = document.createElement('div'); row.className = 'flex flex-wrap gap-2';
        const viewBtn = document.createElement('button'); viewBtn.type = 'button';
        viewBtn.className = 'rounded-xl border border-emerald-400 bg-emerald-50 px-3 py-1 text-[11px] font-black text-[#0A4D68]';
        viewBtn.textContent = '👁️ مشاهدة';
        viewBtn.addEventListener('click', () => openAnnPreview(ann));
        const editBtn = document.createElement('button'); editBtn.type = 'button';
        editBtn.className = 'rounded-xl border border-amber-400 bg-amber-50 px-3 py-1 text-[11px] font-black text-amber-950';
        editBtn.textContent = '✏️ تعديل';
        editBtn.addEventListener('click', () => {
          editingAnnId = ann.id;
          tInp.value = ann.title || '';
          bInp.value = ann.message || '';
          roleSel.value = ann.target_role || 'all';
          regSel.value = ann.target_region || 'all';
          uploadedAdImg = (ann.image_url && ann.image_url.startsWith('data:')) ? ann.image_url : '';
          imgInp.value = (ann.image_url && !ann.image_url.startsWith('data:')) ? ann.image_url : '';
          linkInp.value = ann.link_url || '';
          permChk.checked = !!ann.is_permanent;
          if (ann.expires_at) {
            const d = new Date(ann.expires_at);
            if (!isNaN(d.getTime())) {
              const pad = (n) => String(n).padStart(2, '0');
              expInp.value = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
            }
          } else {
            expInp.value = '';
          }
          pubBtn.textContent = '💾 حفظ تعديل الإعلان';
          cancelEditBtn.classList.remove('hidden');
          form.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
        const tog = document.createElement('button'); tog.type = 'button';
        tog.className = 'rounded-xl border border-[#C2DBF0] bg-white px-3 py-1 text-[11px] font-black text-[#0A4D68]';
        tog.textContent = ann.is_active ? '⏸️ إيقاف' : '▶️ تفعيل';
        tog.addEventListener('click', async () => {
          await S.client.from('app_announcements').update({ is_active: !ann.is_active }).eq('id', ann.id);
          ann.is_active = !ann.is_active; renderTab(); showMsg('✓ تم التحديث');
        });
        const del = document.createElement('button'); del.type = 'button';
        del.className = 'rounded-xl bg-rose-700 px-3 py-1 text-[11px] font-black text-white';
        del.textContent = '🗑️ حذف';
        del.addEventListener('click', async () => {
          await S.client.from('app_announcements').delete().eq('id', ann.id);
          dataState.announcements = dataState.announcements.filter((x) => x.id !== ann.id);
          renderTab(); showMsg('✓ تم حذف الإعلان');
        });
        row.append(viewBtn, editBtn, tog, del);
        c.append(h, msg, dt, row);
        box.appendChild(c);
      });
        }
  window.CG_ADMIN_ADS = { renderAnnouncementsTab };
})();