'use strict';
  function renderFamilyCards() {
    const isFr = S.getLang() === 'fr';
    const box = $('seniorsList');
    const alBox = $('alertsList');
    const lhBox = $('leftHomeBanner');
    const lhList = $('leftHomeList');
    const fmtAlertTs = (ts) => {
      if (!ts) return '';
      try {
        const d = new Date(ts);
        return d.toLocaleString(isFr ? 'fr-TN' : 'ar-TN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
      } catch (_) { return ''; }
    };
    box.replaceChildren();
    alBox.replaceChildren();
    const resList = $('resolvedAlertsList');
    const resDet = $('resolvedAlertsDet');
    if (resList) resList.replaceChildren();
    let totalResolved = 0;
    if (lhList) lhList.replaceChildren();
    let leftHomeCount = 0;
    const leftHomeIds = [];

    let totalAlerts = 0;
    if (!linkedCards.length) {
      const emp = document.createElement('div');
      emp.className = 'cg-card p-6 text-center text-xs font-bold text-[#4A657A]';
      emp.textContent = isFr ? 'Aucun proche lié — entrez le code CG-... ci-dessus.' : 'لا يوجد قريب مرتبط بعد — أدخل رمز المسنّ (CG-...) أعلاه.';
      box.appendChild(emp);
    }

    linkedCards.forEach((item) => {
      if (item.kind !== 'approved') {
        const pend = document.createElement('div');
        pend.className = 'rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs font-black text-amber-950';
        pend.textContent = isFr ? '⏳ Demande de liaison en attente d\'approbation.' : '⏳ طلب الربط بانتظار موافقة المسنّ.';
        box.appendChild(pend);
        return;
      }
      const { sp, canEditMeds, medDelegatedAt, lastChk, batPct, meds, takenSet, takenTimeMap, water, alerts, resolvedAlerts, appts, medAudit, lastDm } = item;
      totalAlerts += alerts.length;

      // Alerts tab items + Persistent Home-Departure Banner
      alerts.forEach((al) => {
        const isDaily = al.alert_type === 'daily_report';
        const isLeftHome = al.alert_type === 'left_home';
        const row = document.createElement('div');
        row.className = isDaily
          ? 'flex flex-col gap-2 rounded-2xl border-2 border-emerald-300 bg-emerald-50/90 p-3.5 text-xs font-bold text-[#0B2538]'
          : 'flex items-center justify-between gap-2 rounded-2xl border border-rose-300 bg-rose-50 p-3 text-xs font-black text-rose-950';
        const txt = document.createElement('div');
        txt.className = 'min-w-0 flex-1 whitespace-pre-line leading-relaxed';
        const fmt = formatAlertDisplay(al, sp.display_name, isFr);
        const tsStr = fmtAlertTs(al.created_at);
        const tsTag = tsStr ? `🕒 ${tsStr}\n` : '';
        txt.textContent = isDaily
          ? `${tsTag}📊 ${sp.display_name || ''} — ${fmt.text}`
          : `${tsTag}${isLeftHome ? '📍🚨' : '🚨'} ${fmt.text}`;
        const okBtn = document.createElement('button');
        okBtn.type = 'button';
        okBtn.className = isDaily
          ? 'self-end rounded-xl bg-[#0A4D68] px-3 py-1.5 text-[11px] font-black text-white'
          : 'shrink-0 rounded-xl bg-rose-700 px-3 py-1.5 text-[11px] font-black text-white';
        okBtn.textContent = isLeftHome
          ? (isFr ? 'Vu / Nous sommes informés ✓' : 'تمت الرؤية / علمنا بذلك ✓')
          : (isFr ? 'Vu ✓' : 'تمت الرؤية ✓');
        okBtn.addEventListener('click', async () => {
          await S.client.from('alerts').update({ status: 'resolved' }).eq('id', al.id);
          loadFamilyData();
        });
        row.append(txt, okBtn);
        alBox.appendChild(row);

        if (isLeftHome && lhList) {
          leftHomeCount++;
          leftHomeIds.push(al.id);
          const banner = document.createElement('div');
          banner.className = 'rounded-2xl border border-rose-300 bg-white p-3 shadow-sm space-y-2';
          const bTop = document.createElement('div');
          bTop.className = 'flex items-center justify-between gap-2';
          const bTime = document.createElement('span');
          bTime.className = 'rounded-lg bg-rose-100 px-2 py-0.5 text-[11px] font-black text-rose-900';
          bTime.textContent = tsStr ? `🕒 ${tsStr}` : (isFr ? 'Maintenant' : 'الآن');
          const bName = document.createElement('span');
          bName.className = 'rounded-lg bg-[#0A4D68] px-2.5 py-0.5 text-[11px] font-black text-white';
          bName.textContent = `👴 ${sp.display_name || (isFr ? 'Senior' : 'المسنّ')}`;
          bTop.append(bName, bTime);
          const bTxt = document.createElement('p');
          bTxt.className = 'text-xs font-black text-rose-950 leading-relaxed';
          bTxt.textContent = `📍🚨 ${formatAlertDisplay(al, sp.display_name, isFr).text}`;
          const bActions = document.createElement('div');
          bActions.className = 'flex flex-wrap items-center justify-between gap-2';
          const mapMatch = String(al.message || '').match(/https:\/\/maps\.google\.com\/\?q=[^\s]+/);
          if (mapMatch) {
            const mLink = document.createElement('a');
            mLink.href = mapMatch[0]; mLink.target = '_blank'; mLink.rel = 'noopener noreferrer';
            mLink.className = 'rounded-xl border border-rose-300 bg-rose-50 px-3 py-1.5 text-[11px] font-black text-rose-900';
            mLink.textContent = isFr ? '🗺️ Voir position' : '🗺️ فتح الموقع على الخريطة';
            bActions.appendChild(mLink);
          }
          const ackBtn = document.createElement('button');
          ackBtn.type = 'button';
          ackBtn.className = 'tap-btn rounded-xl bg-rose-700 px-3.5 py-1.5 text-[11px] font-black text-white shadow';
          ackBtn.textContent = isFr ? '✓ Vu / Nous sommes informés' : '✓ علمنا بذلك (إخفاء التنبيه)';
          ackBtn.addEventListener('click', async () => {
            await S.client.from('alerts').update({ status: 'resolved' }).eq('id', al.id);
            loadFamilyData();
          });
          bActions.appendChild(ackBtn);
          banner.append(bTop, bTxt, bActions);
          lhList.appendChild(banner);
        }
      });

if (resList && resolvedAlerts && resolvedAlerts.length) {
        resolvedAlerts.forEach((ral) => {
          totalResolved++;
          const fmtR = formatAlertDisplay(ral, sp.display_name, isFr);
          const rRow = document.createElement('div');
          rRow.className = ral.alert_type === 'daily_report'
            ? 'rounded-xl border border-emerald-200 bg-emerald-50/60 p-2.5 text-[11px] font-bold text-[#0B2538] whitespace-pre-line'
            : 'rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-[11px] font-bold text-slate-700 whitespace-pre-line';
          const dtStr = ral.created_at ? new Date(ral.created_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
          rRow.textContent = (dtStr ? `[${dtStr}] ` : '') + (ral.alert_type === 'daily_report' ? '📊 ' : '✓ ') + fmtR.text;
          resList.appendChild(rRow);
        });
      }

      const card = document.createElement('div');
      card.className = 'cg-card p-4 space-y-3';
      const top = document.createElement('div');
      top.className = 'flex items-center gap-3';
      const av = document.createElement('div');
      av.className = 'h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 border-[#B6D8F2] bg-[#0A4D68] flex items-center justify-center text-xl font-black text-white';
      if (sp.avatar_url) {
        const img = document.createElement('img');
        img.src = sp.avatar_url; img.className = 'h-full w-full object-cover';
        av.appendChild(img);
      } else {
        av.textContent = (sp.display_name || 'S').charAt(0).toUpperCase();
      }
      const info = document.createElement('div');
      info.className = 'min-w-0 flex-1';
      const nm = document.createElement('p');
      nm.className = 'text-lg font-black text-[#0B2538] break-words';
      nm.textContent = sp.display_name || 'المسنّ';
      const sub = document.createElement('p');
      sub.className = 'text-xs font-bold text-[#4A657A]';
      sub.textContent = `🔋 ${batPct} • 💊 ${meds.filter((m) => takenSet.has(m.id)).length}/${meds.length} • 💧 ${water}/8`;
      info.append(nm, sub);
      top.append(av, info);
      card.appendChild(top);
      const okBadge = document.createElement('div');
      okBadge.className = 'flex items-center justify-between gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs font-black text-[#0A4D68]';
      okBadge.textContent = isFr
        ? `💚 ${sp.display_name || 'Votre proche'} va bien — confirmé à ${lastChk}`
        : `💚 ${sp.display_name || 'قريبك'} بخير — آخر تأكيد الساعة ${lastChk}`;
      card.appendChild(okBadge);

      if (canEditMeds) {
        const delBadge = document.createElement('div');
        delBadge.className = 'rounded-2xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-[11px] font-black text-[#0A4D68]';
        const dStr = medDelegatedAt ? fmtAlertTs(medDelegatedAt) : '';
        delBadge.textContent = (isFr ? '💊 Délégué autorisé pour les médicaments' : '💊 أنت المفوَّض الوحيد بتعديل أدوية هذا المسنّ') + (dStr ? (isFr ? ` • Depuis: ${dStr}` : ` • تاريخ التفويض: ${dStr}`) : '');
        card.appendChild(delBadge);
      }

      // Medical Emergency Card for Family
      const emDet = document.createElement('details');
      emDet.className = 'rounded-2xl bg-rose-50/70 border border-rose-200 px-3 py-2.5';
      const emSum = document.createElement('summary');
      emSum.className = 'cursor-pointer list-none flex items-center justify-between gap-2 text-xs font-black text-rose-900';
      const emL = document.createElement('span');
      emL.textContent = isFr ? '🪪 Carte médicale d’urgence' : '🪪 بطاقة الطوارئ الطبية';
      const emR = document.createElement('span');
      emR.className = 'text-[11px] text-rose-700';
      emR.textContent = (sp.blood_type ? ('🩸 ' + sp.blood_type + ' • ') : '') + (isFr ? 'Afficher ▾' : 'اضغط للعرض ▾');
      emSum.append(emL, emR);
      emDet.appendChild(emSum);
      const emBody = document.createElement('div');
      emBody.className = 'mt-2 pt-2 border-t border-rose-200 space-y-1 text-xs font-bold text-[#0B2538]';
      [
        [isFr ? '🩸 Groupe' : '🩸 فصيلة الدم', sp.blood_type || '—'],
        [isFr ? '⚠️ Allergies' : '⚠️ الحساسية', sp.allergies || (isFr ? 'Aucune signalée' : 'لا توجد مسجّلة')],
        [isFr ? '🩺 Maladies' : '🩺 الأمراض المزمنة', sp.conditions || '—'],
        [isFr ? '📍 Adresse' : '📍 العنوان', sp.home_address || '—'],
        [isFr ? '💊 Traitements' : '💊 الأدوية الحالية', meds.length ? meds.map((m) => m.name + (m.dosage ? ' (' + m.dosage + ')' : '')).join(' • ') : '—']
      ].forEach(([k, v]) => {
        const p = document.createElement('p');
        p.className = 'break-words';
        p.textContent = `${k}: ${v}`;
        emBody.appendChild(p);
      });
      emDet.appendChild(emBody);
      card.appendChild(emDet);

      // Collapsible Meds Accordion (always visible for delegate so they can add meds)
      if (meds.length || canEditMeds) {
        const det = document.createElement('details');
        det.className = 'rounded-2xl bg-[#F2F8FF] border border-[#CFE3F5] px-3 py-2.5';
        if (canEditMeds) det.open = true;
        const sum = document.createElement('summary');
        sum.className = 'cursor-pointer list-none flex items-center justify-between gap-2 text-xs font-black text-[#0A4D68]';
        const takenCnt = meds.filter((m) => takenSet.has(m.id)).length;
        const sLeft = document.createElement('span');
        sLeft.textContent = isFr ? `💊 Médicaments (${takenCnt}/${meds.length})` : `💊 أدوية المسنّ (${takenCnt}/${meds.length})`;
        const sRight = document.createElement('span');
        sRight.className = 'text-[11px] text-[#4A657A]';
        sRight.textContent = isFr ? 'Voir la liste ▾' : 'اضغط للعرض ▾';
        sum.append(sLeft, sRight);
        det.appendChild(sum);
        const mWrap = document.createElement('div');
        mWrap.className = 'mt-2.5 pt-2 border-t border-[#CFE3F5] space-y-1.5';
        meds.forEach((m) => {
          const isT = takenSet.has(m.id);
          const row = document.createElement('div');
          row.className = 'space-y-1.5 border-b border-[#DCEBF8] pb-2 last:border-0 last:pb-0 text-xs font-bold';
          const topLine = document.createElement('div');
          topLine.className = 'flex items-center justify-between gap-2';
          const l = document.createElement('span');
          l.className = 'min-w-0 flex-1 break-words leading-snug text-sm font-black text-[#0B2538]';
          l.dir = 'auto';
          l.textContent = `${m.name}${m.dosage ? ' (' + m.dosage + ')' : ''}`;
          const badgesWrap = document.createElement('div');
          badgesWrap.className = 'flex shrink-0 flex-wrap items-center gap-1';
          const r = document.createElement('span');
          r.className = isT ? 'shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] text-[#0A4D68]' : 'shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] text-amber-900';
          const tAt = isT && takenTimeMap.get(m.id) ? (' ' + takenTimeMap.get(m.id)) : '';
          r.textContent = isT ? ((isFr ? '✓ Pris' : '✓ تم التناول') + tAt) : (isFr ? '⏳ En attente' : '⏳ لم يُؤخذ');
          badgesWrap.appendChild(r);
          if (m.stock_count !== null && m.stock_count !== undefined && m.stock_count !== '') {
            const sc = Number(m.stock_count);
            const sb = document.createElement('span');
            sb.className = sc <= 3
              ? 'shrink-0 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-black text-rose-800'
              : 'shrink-0 rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-black text-[#0A4D68]';
            sb.textContent = sc <= 0
              ? (isFr ? '⚠️ Stock: 0' : '⚠️ نفد (0)')
              : (sc <= 3 ? (isFr ? `⚠️ ${sc} restant(s)` : `⚠️ متبقي ${sc}`) : (isFr ? `${sc} comp.` : `${sc} حبة`));
            badgesWrap.appendChild(sb);
          }
          if (m.pill_image_url && sp.show_pill_photos !== false) {
            const pTh = document.createElement('img');
            pTh.src = m.pill_image_url; pTh.alt = m.name || 'Pill';
            pTh.className = 'h-10 w-10 shrink-0 rounded-lg border border-[#B6D8F2] object-cover bg-white';
            topLine.append(pTh, l, badgesWrap);
          } else {
            topLine.append(l, badgesWrap);
          }
          row.appendChild(topLine);
          const _aN = m.added_by_name || '', _uN = m.updated_by_name || '';
          const _aR = m.added_by_role === 'family' ? (isFr ? 'Famille' : 'العائلة') : (m.added_by_role === 'senior' ? (isFr ? 'Senior' : 'المسنّ') : '');
          const _uR = m.updated_by_role === 'family' ? (isFr ? 'Famille' : 'العائلة') : (m.updated_by_role === 'senior' ? (isFr ? 'Senior' : 'المسنّ') : '');
          const _attrParts = [];
          if (_aN) _attrParts.push((isFr ? 'Ajouté par : ' : 'أضافه: ') + _aN + (_aR ? ' (' + _aR + ')' : ''));
          if (_uN && (_uN !== _aN || m.updated_by_role !== m.added_by_role)) _attrParts.push((isFr ? 'Modifié par : ' : 'عدّله: ') + _uN + (_uR ? ' (' + _uR + ')' : ''));
          if (_attrParts.length) {
            const attrP = document.createElement('p');
            attrP.className = 'text-[10px] font-bold text-[#4A657A]';
            attrP.textContent = '✍️ ' + _attrParts.join(' • ');
            row.appendChild(attrP);
          }
          if (canEditMeds) {
            const edB = document.createElement('button');
            edB.type = 'button';
            edB.className = 'tap-btn shrink-0 rounded-xl border border-[#B6D8F2] bg-white px-3.5 py-2 text-base font-black text-[#0A4D68] shadow-sm';
            edB.textContent = '✏️';
            edB.addEventListener('click', async () => {
              const newN = prompt(isFr ? 'Nom du médicament:' : 'اسم الدواء:', m.name || '');
              if (newN === null || !newN.trim()) return;
              const newD = prompt(isFr ? 'Horaire HH:MM (ex: 08:00):' : 'الموعد بصيغة HH:MM (مثلاً 08:00):', m.dosage || '08:00');
              if (newD === null) return;
              const cleanD = newD.trim();
              if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(cleanD)) return alert(isFr ? '⚠️ Veuillez indiquer une heure valide (ex: 08:00).' : '⚠️ يرجى إدخال وقت صحيح (الساعة 00-23 والدقائق 00-59 مثل 08:00).');
              const _fa = getFamActorName();
              let { error } = await S.client.from('medications').update({ name: newN.trim(), dosage: cleanD, updated_by_name: _fa, updated_by_role: 'family', updated_at: new Date().toISOString() }).eq('id', m.id);
              if (error && /updated_by_|updated_at|schema cache/i.test(error.message || '')) { ({ error } = await S.client.from('medications').update({ name: newN.trim(), dosage: cleanD }).eq('id', m.id)); }
              if (error) return alert('⚠️ ' + error.message);
              await logFamMedChange(sp.id, m.id, newN.trim(), 'edited', `${m.name || ''} (${m.dosage || ''}) → ${newN.trim()} (${cleanD})`);
              loadFamilyData();
            });
            const dlB = document.createElement('button');
            dlB.type = 'button';
            dlB.className = 'tap-btn shrink-0 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-base font-black text-rose-800 shadow-sm';
            dlB.textContent = '🗑️';
            dlB.addEventListener('click', async () => {
              if (!confirm((isFr ? 'Supprimer ' : 'حذف الدواء: ') + (m.name || '') + '؟')) return;
              const { error } = await S.client.from('medications').delete().eq('id', m.id);
              if (error) return alert('⚠️ ' + error.message);
              await logFamMedChange(sp.id, m.id, m.name || '', 'deleted', m.dosage || '');
              loadFamilyData();
            });
            const phB = document.createElement('button');
            phB.type = 'button';
            phB.title = isFr ? 'Photo du comprimé' : 'صورة الحبة';
            phB.className = 'tap-btn shrink-0 rounded-xl border border-[#B6D8F2] bg-[#E8F4FD] px-3.5 py-2 text-base font-black text-[#0A4D68] shadow-sm';
            phB.textContent = m.pill_image_url ? '📷✓' : '📷';
            phB.addEventListener('click', () => {
              famEditingPillMedId = m.id;
              try { sessionStorage.setItem('cg_v2_fam_edit_pill_med_id', m.id); } catch (_) {}
              if ($('famEditPillPhotoInp')) $('famEditPillPhotoInp').click();
            });
            const prevB = document.createElement('button');
            prevB.type = 'button';
            prevB.title = isFr ? 'Aperçu du rappel' : 'معاينة التنبيه';
            prevB.className = 'tap-btn shrink-0 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-base font-black text-[#0A4D68] shadow-sm';
            prevB.textContent = '👁️';
            prevB.addEventListener('click', () => openFamMedPreview(m, sp.show_pill_photos !== false));
            const stkB = document.createElement('button');
            stkB.type = 'button';
            stkB.title = isFr ? 'Mettre à jour le stock' : 'تحديث عدد الحبات';
            stkB.className = 'tap-btn shrink-0 rounded-xl border border-[#B6D8F2] bg-white px-3.5 py-2 text-base font-black text-[#0A4D68] shadow-sm';
            stkB.textContent = '🔄';
            stkB.addEventListener('click', async () => {
              const curV = (m.stock_count !== null && m.stock_count !== undefined) ? String(m.stock_count) : '';
              const ans = prompt(isFr ? 'Comprimés disponibles (vide = désactiver) :' : 'عدد الحبات المتوفرة الآن (فارغ لإلغاء العداد):', curV);
              if (ans === null) return;
              const t = ans.trim();
              let val = null;
              if (t !== '') {
                const n = parseInt(t, 10);
                if (!Number.isFinite(n) || n < 0) return alert(isFr ? 'Nombre invalide' : '⚠️ رقم غير صحيح');
                val = n;
              }
              const _fa = getFamActorName();
              let { error } = await S.client.from('medications').update({ stock_count: val, updated_by_name: _fa, updated_by_role: 'family', updated_at: new Date().toISOString() }).eq('id', m.id);
              if (error && /updated_by_|updated_at|schema cache/i.test(error.message || '')) { ({ error } = await S.client.from('medications').update({ stock_count: val }).eq('id', m.id)); }
              if (!error) await logFamMedChange(sp.id, m.id, m.name || '', 'restocked', val === null ? 'إلغاء العداد' : (val + ' حبة'));
              if (error) return alert('⚠️ ' + error.message);
              loadFamilyData();
            });
            const actLine = document.createElement('div');
            actLine.className = 'flex flex-wrap items-center gap-2 pt-1.5';
            actLine.append(prevB, phB, stkB, edB, dlB);
            row.appendChild(actLine);
          }
          mWrap.appendChild(row);
        });
        if (canEditMeds) {
          const addRow = document.createElement('div');
          addRow.className = 'mt-2 pt-2 border-t border-[#CFE3F5] space-y-1.5';
          const addSubRow = document.createElement('div');
          addSubRow.className = 'flex flex-wrap items-center gap-1.5';
          const nInp = document.createElement('input');
          nInp.type = 'text'; nInp.placeholder = isFr ? 'Nom du nouveau médicament...' : 'اكتب اسم الدواء الجديد هنا...';
          nInp.className = 'w-full rounded-xl border border-[#C2DBF0] bg-white px-3 py-2 text-xs font-bold';
          const dInp = document.createElement('input');
          dInp.type = 'time'; dInp.value = '08:00';
          dInp.setAttribute('aria-label', isFr ? 'Heure du médicament' : 'توقيت الدواء');
          dInp.className = 'w-24 rounded-xl border border-[#C2DBF0] bg-white px-2 py-1.5 text-xs font-black';
          const sInp = document.createElement('input');
          sInp.type = 'number'; sInp.min = '0'; sInp.max = '999';
          sInp.placeholder = isFr ? 'Qté (opt.)' : 'الحبات (اختياري)';
          sInp.className = 'w-24 rounded-xl border border-[#C2DBF0] bg-white px-2 py-1.5 text-xs font-black';
          const newPhBtn = document.createElement('button');
          newPhBtn.type = 'button';
          newPhBtn.title = isFr ? 'Photo du comprimé (optionnel)' : 'صورة الحبة (اختياري)';
          newPhBtn.className = 'rounded-xl border border-[#B6D8F2] bg-[#E8F4FD] px-2.5 py-1.5 text-xs font-black text-[#0A4D68]';
          newPhBtn.textContent = '📷 حبة';
          newPhBtn.addEventListener('click', () => {
            famPendingNewPillBtn = newPhBtn;
            if ($('famNewPillPhotoInp')) $('famNewPillPhotoInp').click();
          });
          const addBtn = document.createElement('button');
          addBtn.type = 'button';
          addBtn.className = 'rounded-xl bg-[#0A4D68] px-3 py-1.5 text-xs font-black text-white';
          addBtn.textContent = isFr ? '+ Ajouter' : '+ إضافة';
          addBtn.addEventListener('click', async () => {
            const origAddTxt = addBtn.textContent;
            try {
              const nm = nInp.value.trim();
              const tm = (dInp.value || '').trim();
              if (!nm) return alert(isFr ? '⚠️ Écrivez le nom du médicament d\'abord.' : '⚠️ يرجى كتابة اسم الدواء أولاً.');
              if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(tm)) return alert(isFr ? '⚠️ Veuillez indiquer une heure valide (HH:MM).' : '⚠️ يرجى اختيار توقيت صحيح.');
              const checkedFam = filterDuplicateMedRows([{ name: nm, dosage: tm }], meds, isFr);
              if (!checkedFam || !checkedFam.length) return;
              addBtn.disabled = true;
              addBtn.textContent = '⏳ ...';
              const _fa = getFamActorName(); const payload = { senior_id: sp.id, name: nm, dosage: tm, added_by_name: _fa, added_by_role: 'family', updated_by_name: _fa, updated_by_role: 'family', updated_at: new Date().toISOString() };
              const sv = (sInp.value || '').trim();
              if (sv !== '' && Number.isFinite(parseInt(sv, 10)) && parseInt(sv, 10) >= 0) payload.stock_count = parseInt(sv, 10);
              if (famPendingNewPillUrl) payload.pill_image_url = famPendingNewPillUrl;
              let insR = await S.client.from('medications').insert(payload).select('id');
              let error = insR.error;
              if (error && /stock_count|pill_image_url|added_by_|updated_by_|updated_at|schema cache/i.test(error.message || '')) {
                const p2 = { senior_id: sp.id, name: nm, dosage: tm };
                if (famPendingNewPillUrl && !/pill_image_url/i.test(error.message || '')) p2.pill_image_url = famPendingNewPillUrl;
                else if (famPendingNewPillUrl) alert(isFr ? '⚠️ Colonne photo absente dans Supabase (exécutez careguard_pill_photos.sql).' : '⚠️ تعذر حفظ صورة الحبة في قاعدة البيانات — تأكد من تشغيل careguard_pill_photos.sql.');
                insR = await S.client.from('medications').insert(p2).select('id');
                error = insR.error;
              }
              if (!error && insR && insR.data && insR.data[0]) {
                if (famPendingNewPillUrl) saveFamLocalPillImg(insR.data[0].id, famPendingNewPillUrl);
                try { await logFamMedChange(sp.id, insR.data[0].id, nm, 'added', tm); } catch (_) {}
              }
              if (error) { alert('⚠️ ' + error.message); addBtn.disabled = false; addBtn.textContent = origAddTxt; return; }
              famPendingNewPillUrl = '';
              famPendingNewPillBtn = null;
              await loadFamilyData();
            } catch (err) {
              alert('⚠️ ' + (err && err.message ? err.message : String(err)));
              addBtn.disabled = false;
              addBtn.textContent = origAddTxt;
            }
          });
          const togglePillBtn = document.createElement('button');
          togglePillBtn.type = 'button';
          const pillOn = sp.show_pill_photos !== false;
          togglePillBtn.className = pillOn
            ? 'w-full rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-[11px] font-black text-[#0A4D68]'
            : 'w-full rounded-xl border border-slate-300 bg-slate-100 px-3 py-1.5 text-[11px] font-black text-slate-700';
          togglePillBtn.textContent = pillOn
            ? (isFr ? '📷 Photo du comprimé au rappel: Activé ✓' : '📷 عرض صورة الحبة عند التنبيه: مفعّل ✓')
            : (isFr ? '📷 Photo du comprimé au rappel: Désactivé' : '📷 عرض صورة الحبة عند التنبيه: متوقف');
          togglePillBtn.addEventListener('click', async () => {
            const nxt = !(sp.show_pill_photos !== false);
            togglePillBtn.disabled = true;
            const { error } = await S.client.rpc('set_senior_med_prefs', { p_senior_id: sp.id, p_show_pill_photos: nxt });
            togglePillBtn.disabled = false;
            if (error) return alert('⚠️ ' + error.message);
            await loadFamilyData();
          });
          mWrap.appendChild(togglePillBtn);
          addSubRow.append(dInp, sInp, newPhBtn, addBtn);
          addRow.append(nInp, addSubRow);
          mWrap.appendChild(addRow);

          const rxBox = document.createElement('div');
          rxBox.className = 'mt-2 pt-2 border-t border-dashed border-[#B6D8F2] space-y-2';
          const rxInp = document.createElement('input');
          rxInp.type = 'file'; rxInp.accept = 'image/*'; rxInp.className = 'hidden';
          const rxBtn = document.createElement('button');
          rxBtn.type = 'button';
          rxBtn.className = 'tap-btn w-full rounded-xl border-2 border-dashed border-violet-400 bg-violet-50 px-3 py-2 text-xs font-black text-violet-900';
          rxBtn.textContent = isFr ? '📷 Scanner une ordonnance ou papier (IA)' : '📷 تصوير وصفة أو ورقة دواء لاستخراجها بالذكاء الاصطناعي';
          const rxSt = document.createElement('p');
          rxSt.className = 'hidden text-[11px] font-bold text-[#0A4D68]';
          const rxResBox = document.createElement('div');
          rxResBox.className = 'hidden space-y-1.5 rounded-xl border border-[#CFE3F5] bg-white p-2.5';
          rxBtn.addEventListener('click', () => rxInp.click());
          rxInp.addEventListener('change', (ev) => {
            const file = ev.target.files && ev.target.files[0];
            ev.target.value = '';
            if (!file) return;
            rxSt.classList.remove('hidden');
            rxSt.textContent = isFr ? '⏳ Lecture de la photo avec IA...' : '⏳ جاري قراءة الورقة واستخراج الأدوية...';
            rxResBox.classList.add('hidden');
            const rd = new FileReader();
            rd.onload = () => {
              const im = new Image();
              im.onload = async () => {
                try {
                  const maxD = 560, sc = Math.min(1, maxD / Math.max(im.width || 1, im.height || 1));
                  const cv = document.createElement('canvas');
                  cv.width = Math.max(1, Math.round(im.width * sc));
                  cv.height = Math.max(1, Math.round(im.height * sc));
                  cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
                  const comp = cv.toDataURL('image/jpeg', 0.68);
                  const b64 = comp.split(',')[1] || '';
                  const { data, error } = await S.client.functions.invoke('gemini-proxy', {
                    body: {
                      prompt: 'List each medication and dose on a separate line formatted exactly as: Name Dose | HH:MM (use 08:00 if time is not shown, no bullets or extra text).',
                      imageBase64: b64,
                      mimeType: 'image/jpeg'
                    }
                  });
                  if (error || !(data && data.text)) throw new Error((error && error.message) || (isFr ? 'Aucun médicament détecté.' : 'لم يتم العثور على أدوية واضحة.'));
                  const lines = data.text.trim().split(/\n+/).map((x) => x.replace(/^[-*•\d.)\s]+/, '').trim()).filter(Boolean).slice(0, 15);
                  if (!lines.length) throw new Error(isFr ? 'Aucun médicament détecté.' : 'لم يتم العثور على أدوية واضحة.');
                  rxResBox.replaceChildren();
                  const picks = [];
                  lines.forEach((ln) => {
                    const [nmP, tmP] = ln.split('|').map((z) => (z || '').trim());
                    if (!nmP) return;
                    const lbl = document.createElement('label');
                    lbl.className = 'flex items-center gap-2 text-xs font-bold text-[#0B2538]';
                    const chk = document.createElement('input');
                    chk.type = 'checkbox'; chk.checked = true;
                    const spn = document.createElement('span');
                    spn.textContent = `${nmP} (${tmP || '08:00'})`;
                    lbl.append(chk, spn);
                    rxResBox.appendChild(lbl);
                    picks.push({ chk, name: nmP, dosage: tmP || '08:00' });
                  });
                  const saveAll = document.createElement('button');
                  saveAll.type = 'button';
                  saveAll.className = 'tap-btn mt-1 w-full rounded-xl bg-emerald-700 px-3 py-2 text-xs font-black text-white';
                  saveAll.textContent = isFr ? '✓ Ajouter la sélection aux médicaments' : '✓ حفظ الأدوية المحددة في جدول المسنّ';
                  saveAll.addEventListener('click', async () => {
                    const toAddRaw = picks.filter((p) => p.chk.checked).map((p) => ({ senior_id: sp.id, name: p.name, dosage: p.dosage }));
                    if (!toAddRaw.length) return;
                    const toAdd = filterDuplicateMedRows(toAddRaw, meds, isFr);
                    if (!toAdd || !toAdd.length) return;
                    saveAll.disabled = true;
                    const { error: insErr } = await S.client.from('medications').insert(toAdd);
                    if (insErr) { alert('⚠️ ' + insErr.message); saveAll.disabled = false; return; }
                    loadFamilyData();
                  });
                  rxResBox.appendChild(saveAll);
                  rxSt.classList.add('hidden');
                  rxResBox.classList.remove('hidden');
                } catch (err) {
                  rxSt.textContent = '⚠️ ' + ((err && err.message) || (isFr ? 'Erreur de lecture' : 'تعذرت قراءة الصورة'));
                }
              };
              im.src = String(rd.result || '');
            };
            rd.readAsDataURL(file);
          });
          rxBox.append(rxInp, rxBtn, rxSt, rxResBox);
          mWrap.appendChild(rxBox);
        } else {
          const roNote = document.createElement('p');
          roNote.className = 'pt-1 text-[10px] font-bold text-[#4A657A]';
          roNote.textContent = isFr ? '🔒 Modification réservée au membre délégué par le senior.' : '🔒 التعديل مفعّل فقط لدى القريب المفوَّض من المسنّ.';
          mWrap.appendChild(roNote);
        }
        if (medAudit && medAudit.length) {
          const audDet = document.createElement('details');
          audDet.className = 'mt-2 pt-2 border-t border-[#CFE3F5]';
          const audSum = document.createElement('summary');
          audSum.className = 'cursor-pointer list-none text-[11px] font-black text-[#0A4D68]';
          audSum.textContent = isFr ? `📋 Historique des modifications (${medAudit.length}) ▾` : `📋 سجل تغييرات الأدوية (${medAudit.length}) ▾`;
          audDet.appendChild(audSum);
          const audList = document.createElement('div');
          audList.className = 'mt-1.5 space-y-1 text-[10px] font-bold text-[#334E63]';
          const actMap = isFr
            ? { added: 'Ajout', edited: 'Modification', deleted: 'Suppression', restocked: 'Stock', photo: 'Photo', voice: 'Voix' }
            : { added: 'إضافة', edited: 'تعديل', deleted: 'حذف', restocked: 'تحديث الحبات', photo: 'صورة الحبة', voice: 'صوت التذكير' };
          medAudit.forEach((lg) => {
            const p = document.createElement('p');
            const rL = lg.actor_role === 'family' ? (isFr ? 'Famille' : 'العائلة') : (isFr ? 'Senior' : 'المسنّ');
            const ts = lg.created_at ? new Date(lg.created_at).toLocaleString([], { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
            p.textContent = `✍️ ${lg.actor_name} (${rL}) — ${actMap[lg.action] || lg.action}: ${lg.medication_name}${lg.details ? ' (' + lg.details + ')' : ''}${ts ? ' • ' + ts : ''}`;
            audList.appendChild(p);
          });
          audDet.appendChild(audList);
          mWrap.appendChild(audDet);
        }
        det.appendChild(mWrap);
        card.appendChild(det);
      }

      if (appts && appts.length) {
        const aDet = document.createElement('details');
        aDet.className = 'rounded-2xl bg-[#F4F1FC] border border-[#D4CBEB] px-3 py-2.5';
        const aSum = document.createElement('summary');
        aSum.className = 'cursor-pointer list-none flex items-center justify-between gap-2 text-xs font-black text-indigo-950';
        const aL = document.createElement('span');
        aL.textContent = isFr ? `📅 Rendez-vous médicaux (${appts.length})` : `📅 المواعيد الطبية القادمة (${appts.length})`;
        const aR = document.createElement('span');
        aR.className = 'text-[11px] text-indigo-700';
        aR.textContent = isFr ? 'Voir ▾' : 'عرض ▾';
        aSum.append(aL, aR);
        aDet.appendChild(aSum);
        const aWrap = document.createElement('div');
        aWrap.className = 'mt-2 pt-2 border-t border-[#D4CBEB] space-y-1.5 text-xs font-bold text-[#0B2538]';
        appts.forEach((ap) => {
          const dt = new Date(ap.appt_at);
          const row = document.createElement('div');
          row.className = 'border-b border-[#E4DDF5] pb-1 last:border-0 last:pb-0';
          row.textContent = `📅 ${ap.title} — ${dt.toLocaleDateString([], { day: '2-digit', month: '2-digit' })} ${dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` + (ap.location ? ` (${ap.location})` : '') + (ap.fasting_required ? (isFr ? ' • À jeun' : ' • صائم') : '');
          aWrap.appendChild(row);
        });
        aDet.appendChild(aWrap);
        card.appendChild(aDet);
      }

      const seenTs = Number(localStorage.getItem('cg_v2_fam_seen_' + sp.id) || 0);
      const dmTs = lastDm && lastDm.created_at ? new Date(lastDm.created_at).getTime() : 0;
      const hasUnread = !!(lastDm && !lastDm.read_at && dmTs > seenTs && lastDm.sender_user_id !== user.id);

      const acts = document.createElement('div');
      acts.className = 'flex gap-2';
      if (sp.senior_phone && S.safeTelHref(sp.senior_phone)) {
        const callA = document.createElement('a');
        callA.href = S.safeTelHref(sp.senior_phone);
        callA.className = 'tap-btn flex-1 text-center rounded-xl border border-[#C2DBF0] bg-white px-3 py-2 text-xs font-black text-[#0B2538]';
        callA.textContent = isFr ? '📞 Appeler' : '📞 اتصال';
        acts.appendChild(callA);
      }
      const chatBtn = document.createElement('button');
      chatBtn.type = 'button';
      chatBtn.className = hasUnread
        ? 'tap-btn flex-1 rounded-xl bg-rose-600 px-3 py-2 text-xs font-black text-white animate-pulse'
        : 'tap-btn flex-1 rounded-xl bg-[#0A4D68] px-3 py-2 text-xs font-black text-white';
      chatBtn.textContent = hasUnread ? (isFr ? '🔴 Nouveau message' : '🔴 رسالة جديدة') : (isFr ? '💬 Message' : '💬 رسالة طمأنة');
      chatBtn.addEventListener('click', () => {
        localStorage.setItem('cg_v2_fam_seen_' + sp.id, String(Date.now()));
        openChat(sp.id, sp.display_name);
        renderFamilyCards();
      });
      acts.appendChild(chatBtn);
      card.appendChild(acts);

      const voiceRingBtn = document.createElement('button');
      voiceRingBtn.type = 'button';
      voiceRingBtn.className = 'tap-btn w-full rounded-2xl border-2 border-violet-300 bg-violet-50 px-3 py-2.5 text-sm font-black text-violet-950 shadow-sm';
      const vrDefaultTxt = isFr ? '🎙️ Envoyer un message vocal avec sonnerie directe' : '🎙️ إرسال صوت برنين مباشر للمسنّ (يُحفظ 24 ساعة)';
      voiceRingBtn.textContent = vrDefaultTxt;
      if (S.attachVoiceRecorder) {
        S.attachVoiceRecorder(voiceRingBtn, async (audioData) => {
          voiceRingBtn.className = 'tap-btn w-full rounded-2xl border-2 border-violet-300 bg-violet-50 px-3 py-2.5 text-sm font-black text-violet-950 shadow-sm';
          voiceRingBtn.textContent = vrDefaultTxt;
          if (!audioData) return;
          voiceRingBtn.disabled = true;
          voiceRingBtn.textContent = isFr ? '⏳ Envoi du signal...' : '⏳ جاري إرسال الرنين والصوت...';
          const { error } = await S.client.from('med_remote_rings').insert({
            senior_id: sp.id,
            medication_id: '00000000-0000-0000-0000-000000000000',
            medication_name: '__VOICE_CALL__',
            dosage: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            pill_image_url: null,
            voice_note_url: audioData,
            triggered_by_user_id: user.id,
            triggered_by_name: getFamActorName()
          });
          if (!error) {
            try {
              await S.client.from('care_direct_messages').insert({
                senior_id: sp.id,
                sender_user_id: user.id,
                sender_name: getFamActorName(),
                sender_role: 'family',
                channel: 'family',
                message_text: '🎙️ صوت برنين مباشر',
                audio_data: audioData
              });
            } catch (_) {}
          }
          voiceRingBtn.disabled = false;
          if (error) {
            voiceRingBtn.textContent = vrDefaultTxt;
            return alert('⚠️ ' + error.message);
          }
          voiceRingBtn.textContent = isFr ? '✓ Sonnerie et voix envoyées !' : '✓ تم إطلاق الرنين والصوت على هاتف المسنّ!';
          setTimeout(() => { voiceRingBtn.textContent = vrDefaultTxt; }, 2800);
        });
      }
      card.appendChild(voiceRingBtn);

      // Compact summary tile in main seniorsList (click to open floating modal)
      card.className = 'space-y-3';
      if (top && top.parentNode === card) card.removeChild(top);
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'tap-btn w-full cg-card p-3.5 flex items-center justify-between gap-3 text-start hover:border-[#0A4D68]/50 transition';
      const tLeft = document.createElement('div');
      tLeft.className = 'flex items-center gap-3 min-w-0 flex-1';
      const tAv = av.cloneNode(true);
      const tInfo = document.createElement('div');
      tInfo.className = 'min-w-0 flex-1 space-y-1';
      const tTopRow = document.createElement('div');
      tTopRow.className = 'flex flex-wrap items-center gap-1.5';
      const tName = document.createElement('span');
      tName.className = 'text-base font-black text-[#0B2538] break-words';
      tName.textContent = sp.display_name || (isFr ? 'Senior' : 'المسنّ');
      tTopRow.appendChild(tName);
      if (canEditMeds) {
        const dTag = document.createElement('span');
        dTag.className = 'rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-[#0A4D68]';
        dTag.textContent = isFr ? '💊 Délégué' : '💊 مفوَّض';
        tTopRow.appendChild(dTag);
      }
      if (hasUnread) {
        const uTag = document.createElement('span');
        uTag.className = 'rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-black text-white animate-pulse';
        uTag.textContent = isFr ? '🔴 Message' : '🔴 رسالة';
        tTopRow.appendChild(uTag);
      }
      const tStats = document.createElement('p');
      tStats.className = 'text-xs font-bold text-[#4A657A]';
      const takenNowCnt = meds.filter((m) => takenSet.has(m.id)).length;
      tStats.textContent = `🔋 ${batPct} • 💊 ${takenNowCnt}/${meds.length} • 💧 ${water}/8`;
      const tOk = document.createElement('p');
      tOk.className = 'text-[11px] font-extrabold text-[#0A4D68]';
      tOk.textContent = isFr ? `💚 Confirmé à ${lastChk}` : `💚 آخر تأكيد: ${lastChk}`;
      tInfo.append(tTopRow, tStats, tOk);
      tLeft.append(tAv, tInfo);

      const tOpenPill = document.createElement('span');
      tOpenPill.className = 'shrink-0 rounded-2xl bg-[#E8F4FD] border border-[#B6D8F2] px-3 py-2 text-xs font-black text-[#0A4D68]';
      tOpenPill.textContent = isFr ? 'Ouvrir ←' : 'فتح ←';
      tile.append(tLeft, tOpenPill);

      tile.addEventListener('click', () => openFamSeniorModal(sp, batPct, takenNowCnt, meds.length, water, card));
      if (activeFamSeniorId === sp.id) {
        openFamSeniorModal(sp, batPct, takenNowCnt, meds.length, water, card);
      }
      box.appendChild(tile);
    });

    $('alertsCnt').textContent = String(totalAlerts);
    if (resDet) { resDet.classList.toggle('hidden', totalResolved === 0); if ($('resolvedAlertsSum') && $('resolvedAlertsSum').firstElementChild) $('resolvedAlertsSum').firstElementChild.textContent = (isFr ? '📋 Historique des rapports et alertes (' : '📋 سجل التقارير والتنبيهات السابقة (') + totalResolved + ')'; }
    if (lhBox) {
      lhBox.classList.toggle('hidden', leftHomeCount === 0);
      if ($('leftHomeSumText')) {
        $('leftHomeSumText').textContent = (isFr ? '📍🚨 Alertes sortie du domicile (' : '📍🚨 تنبيهات الخروج من المنزل (') + leftHomeCount + ')';
      }
      if ($('leftHomeSumHint')) {
        $('leftHomeSumHint').textContent = isFr ? 'Afficher ▾' : 'اضغط للعرض ▾';
      }
      if (leftHomeCount > 1 && lhList) {
        const ackAllBtn = document.createElement('button');
        ackAllBtn.type = 'button';
        ackAllBtn.className = 'w-full rounded-xl bg-rose-800 px-3 py-2 text-xs font-black text-white shadow';
        ackAllBtn.textContent = isFr
          ? `✓ Tout marquer comme vu (${leftHomeCount})`
          : `✓ علمنا بجميع التنبيهات وإخفاؤها (${leftHomeCount})`;
        ackAllBtn.addEventListener('click', async () => {
          await S.client.from('alerts').update({ status: 'resolved' }).in('id', leftHomeIds);
          loadFamilyData();
        });
        lhList.prepend(ackAllBtn);
      }
    }
    if (!totalAlerts) {
      const ok = document.createElement('div');
      ok.className = 'cg-card p-6 text-center text-xs font-bold text-[#0A4D68]';
      ok.textContent = isFr ? '🟢 Aucune alerte active.' : '🟢 لا توجد تنبيهات نشطة حالياً — كل شيء بخير.';
      alBox.appendChild(ok);
    }
  }

// === Merged family-ui ===
  async function openChat(sid, name) {
    chatSeniorId = sid;
    $('chatTitle').textContent = (S.getLang() === 'fr' ? '💬 Famille & Senior : ' : '💬 محادثة العائلة والمسنّ: ') + (name || '');
    $('chatModal').classList.remove('hidden');
    await S.client.from('care_direct_messages').update({ read_at: new Date().toISOString() }).eq('senior_id', sid).eq('channel', 'family').neq('sender_user_id', user.id).is('read_at', null);
    await loadChat();
  }

  async function loadChat() {
    if (!chatSeniorId) return;
    await S.purgeExpiredChatMessages(chatSeniorId, 'family');
    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { data } = await S.client.from('care_direct_messages').select('*').eq('senior_id', chatSeniorId).eq('channel', 'family').gte('created_at', since24h).order('created_at', { ascending: true }).limit(50);
    const box = $('chatMessages');
    box.replaceChildren();
    const note = document.createElement('p');
    note.className = 'text-center text-[10px] font-bold text-[#4A657A] pb-1';
    note.textContent = S.getLang() === 'fr' ? '🕒 Messages effacés automatiquement après 24h' : '🕒 تُمسح الرسائل تلقائياً بعد 24 ساعة';
    box.appendChild(note);
    (data || []).forEach((m) => box.appendChild(S.renderChatMessageEl(m, user.id)));
    box.scrollTop = box.scrollHeight;
  }

  async function sendNurseReq(mode, nurseUid, nurseName) {
    const st = $('fnStatus');
    const isFr = S.getLang() === 'fr';
    st.className = 'rounded-2xl border border-emerald-400 bg-emerald-50 px-3 py-2 text-center text-xs font-black text-[#0A4D68]';
    st.textContent = isFr ? '⏳ Envoi de la demande...' : '⏳ جاري إرسال الطلب...';
    st.classList.remove('hidden');
    st.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    try {
    const firstSenior = linkedCards.find((x) => x.kind === 'approved');
    const sp = firstSenior ? firstSenior.sp : null;
    const chkQ = sp
      ? S.client.from('nurse_visit_requests').select('id, status, requester_name, visit_pin, accepted_by_name').or(`senior_id.eq.${sp.id},requester_user_id.eq.${user.id}`).in('status', ['open', 'pending', 'accepted']).limit(1)
      : S.client.from('nurse_visit_requests').select('id, status, requester_name, visit_pin, accepted_by_name').eq('requester_user_id', user.id).in('status', ['open', 'pending', 'accepted']).limit(1);
    const { data: active } = await chkQ;
    if (active && active[0]) {
      st.replaceChildren();
      st.classList.remove('hidden');
      const p = document.createElement('p');
      p.textContent = `⚠️ يوجد طلب نشط حالياً لهذا المريض (من: ${active[0].requester_name || 'المسنّ/العائلة'}).`;
      st.appendChild(p);
      if (active[0].visit_pin) {
        const pinP = document.createElement('p');
        pinP.className = 'mt-1.5 rounded-xl bg-emerald-50 border border-emerald-300 px-3 py-1.5 text-xs font-black text-[#0A4D68]';
        pinP.textContent = active[0].status === 'accepted' ? `🔐 رمز تحقق الزيارة للممرض (${active[0].accepted_by_name || 'الممرض'}): ${active[0].visit_pin}` : `🔐 رمز تحقق الزيارة: ${active[0].visit_pin}`;
        st.appendChild(pinP);
      }
      if (active[0].status !== 'accepted') {
        const cBtn = document.createElement('button');
        cBtn.type = 'button';
        cBtn.className = 'mt-2 tap-btn rounded-xl border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-black text-rose-900';
        cBtn.textContent = '✕ إلغاء الطلب الحالي الآن';
        cBtn.addEventListener('click', async () => {
          await S.client.from('nurse_visit_requests').update({ status: 'declined', senior_outcome: 'cancelled' }).eq('id', active[0].id);
          st.textContent = '✓ تم إلغاء الطلب السابق. يمكنك الآن إرسال طلب جديد.';
        });
        st.appendChild(cBtn);
      }
      return;
    }
    const compQ = sp
      ? S.client.from('nurse_visit_requests').select('id, accepted_by_user_id, nurse_user_id, accepted_by_name, nurse_name, nurse_outcome').or(`senior_id.eq.${sp.id},requester_user_id.eq.${user.id}`).eq('status', 'completed').order('created_at', { ascending: false }).limit(1)
      : S.client.from('nurse_visit_requests').select('id, accepted_by_user_id, nurse_user_id, accepted_by_name, nurse_name, nurse_outcome').eq('requester_user_id', user.id).eq('status', 'completed').order('created_at', { ascending: false }).limit(1);
    const { data: compRows } = await compQ;
    if (compRows && compRows[0] && (compRows[0].accepted_by_user_id || compRows[0].nurse_user_id)) {
      const lr = compRows[0];
      const nUid = lr.accepted_by_user_id || lr.nurse_user_id;
      const { data: exRev } = await S.client.from('nurse_reviews').select('id').eq('visit_request_id', lr.id).maybeSingle();
      if (!exRev) {
        st.replaceChildren();
        st.classList.remove('hidden');
        const box = document.createElement('div');
        box.className = 'rounded-2xl border-2 border-amber-400 bg-amber-50 p-3.5 space-y-2.5 text-right';
        const h = document.createElement('p');
        h.className = 'text-xs font-black text-amber-950';
        h.textContent = `⚠️ يجب تقييم الخدمة السابقة (${lr.accepted_by_name || lr.nurse_name || 'الممرض'}) قبل طلب خدمة جديدة:`;
        let fRating = 5;
        const stars = document.createElement('div'); stars.className = 'flex justify-center gap-2';
        const sBtns = [];
        const syncS = () => sBtns.forEach((b, i) => { b.textContent = i < fRating ? '★' : '☆'; b.className = 'text-2xl ' + (i < fRating ? 'text-amber-500' : 'text-slate-300'); });
        for (let i = 1; i <= 5; i++) {
          const sb = document.createElement('button'); sb.type = 'button';
          sb.addEventListener('click', () => { fRating = i; syncS(); });
          sBtns.push(sb); stars.appendChild(sb);
        }
        syncS();
        const cmt = document.createElement('input');
        cmt.type = 'text'; cmt.placeholder = 'ملاحظة أو تقييم مختصر (اختياري)...';
        cmt.className = 'w-full rounded-xl border border-[#C2DBF0] bg-white px-3 py-2 text-xs font-bold';
        const sub = document.createElement('button');
        sub.type = 'button'; sub.className = 'tap-btn w-full rounded-xl bg-[#0A4D68] py-2 text-xs font-black text-white';
        sub.textContent = '⭐ إرسال التقييم وفتح الطلب الجديد';
        sub.addEventListener('click', async () => {
          sub.disabled = true; sub.textContent = '⏳ جاري الحفظ...';
          try {
            await S.client.from('nurse_visit_requests').update({ senior_outcome: 'completed' }).eq('id', lr.id);
            const { error: revErr } = await S.client.from('nurse_reviews').upsert({
              visit_request_id: lr.id,
              nurse_user_id: nUid,
              reviewer_user_id: user.id,
              reviewer_name: (user.user_metadata && user.user_metadata.full_name) || 'العائلة',
              rating: fRating,
              is_complaint: fRating <= 2,
              comment: cmt.value.trim() || null
            }, { onConflict: 'visit_request_id' });
            if (revErr) throw revErr;
            st.textContent = '✅ تم حفظ التقييم! يمكنك الآن إرسال طلبك الجديد.';
          } catch (err) {
            sub.disabled = false; sub.textContent = '⚠️ ' + (err.message || 'خطأ');
          }
        });
        box.append(h, stars, cmt, sub);
        st.appendChild(box);
        return;
      }
    }
    let initGps = null;
    try { initGps = JSON.parse(localStorage.getItem('cg_v2_init_gps') || 'null'); } catch (_) {}
    const sLat = (sp && sp.home_lat) ? sp.home_lat : (initGps && initGps.lat ? Number(initGps.lat) : null);
    const sLng = (sp && sp.home_lng) ? sp.home_lng : (initGps && initGps.lng ? Number(initGps.lng) : null);
    const reqGov = (sLat && sLng) ? S.detectTnGovernorate(sLat, sLng) : 'Gabès';
    if (reqGov && S.normGov(reqGov) !== S.normGov('Gabès')) {
      st.className = 'rounded-2xl border border-amber-400 bg-amber-50 px-3 py-2 text-center text-xs font-black text-amber-950';
      st.textContent = isFr
        ? '📍 Phase pilote : le service infirmier est réservé au gouvernorat de Gabès pour le moment.'
        : '📍 المرحلة التجريبية الأولى لخدمة التمريض مخصّصة لولاية قابس فقط حالياً.';
      st.classList.remove('hidden');
      return;
    }
    const basePayload = {
      senior_id: sp ? sp.id : null,
      requester_user_id: user.id,
      requester_name: (user.user_metadata && user.user_metadata.full_name) || 'العائلة',
      requester_phone: sp ? (sp.senior_phone || null) : null,
      senior_lat: sLat,
      senior_lng: sLng,
      care_reason: $('careReasonSel').value,
      preferred_gender: $('genderPrefSel').value,
      request_mode: mode,
      nurse_user_id: mode === 'open' ? null : nurseUid,
      nurse_name: mode === 'open' ? null : (nurseName || 'ممرض'),
      status: mode === 'open' ? 'open' : 'pending',
      visit_pin: String(Math.floor(1000 + Math.random() * 9000))
    };
    let { data: insReq, error } = await S.client.from('nurse_visit_requests').insert(reqGov ? Object.assign({ region: reqGov }, basePayload) : basePayload).select('id, visit_pin').maybeSingle();
    if (error && /region|visit_pin/i.test(error.message || '')) {
      const pClean = { ...basePayload };
      if (/visit_pin/i.test(error.message || '')) delete pClean.visit_pin;
      ({ data: insReq, error } = await S.client.from('nurse_visit_requests').insert(pClean).select('id').maybeSingle());
    }
    if (!error && insReq && insReq.id) {
      try { S.client.functions.invoke('notify-nurse-fcm', { body: { request_id: insReq.id } }).catch(() => {}); } catch (_) {}
    }
    st.classList.remove('hidden');
    if (error) {
      st.textContent = '⚠️ ' + error.message;
    } else {
      const shownPin = (insReq && insReq.visit_pin) || basePayload.visit_pin;
      st.replaceChildren();
      const okP = document.createElement('p');
      okP.textContent = isFr ? '✅ Demande envoyée avec succès !' : '✅ تم إرسال طلب الزيارة بنجاح!';
      const pinDiv = document.createElement('div');
      pinDiv.className = 'mt-2 rounded-2xl border-2 border-emerald-400 bg-emerald-50 px-3 py-2 text-center';
      const pinLbl = document.createElement('p');
      pinLbl.className = 'text-[11px] font-black text-[#0A4D68]';
      pinLbl.textContent = isFr ? '🔐 Code PIN de visite (à donner à l\'infirmier à son arrivée) :' : '🔐 رمز تحقق الزيارة (أعطه للممرض عند وصوله فقط):';
      const pinNum = document.createElement('p');
      pinNum.className = 'text-2xl font-black tracking-widest text-[#082E20]';
      pinNum.textContent = shownPin;
      pinDiv.append(pinLbl, pinNum);
      st.append(okP, pinDiv);
    }
    } catch (err) {
      st.className = 'rounded-2xl border border-rose-300 bg-rose-50 px-3 py-2 text-center text-xs font-black text-rose-900';
      st.textContent = '⚠️ ' + ((err && err.message) || (isFr ? 'Erreur lors de l\'envoi' : 'تعذر إرسال الطلب'));
      st.classList.remove('hidden');
    }
  }

  // Wiring
  $('navHome').addEventListener('click', () => switchTab('home'));
  $('navAlerts').addEventListener('click', () => switchTab('alerts'));
  $('navNurse').addEventListener('click', () => switchTab('nurse'));
    let famProfLat = null, famProfLng = null;
  function loadFamPersonalProfile() {
    if (!user) return;
    const meta = user.user_metadata || {};
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem('cg_v2_fam_prof_' + user.id) || '{}') || {}; } catch (_) {}
    const nm = saved.full_name || meta.full_name || '';
    const ph = saved.phone || meta.phone || '';
    const rl = saved.relation || meta.relation || 'ابن';
    const ad = saved.address || meta.address || '';
    famProfLat = saved.lat || meta.lat || null;
    famProfLng = saved.lng || meta.lng || null;
    if ($('famProfNameIn')) $('famProfNameIn').value = nm;
    if ($('famProfPhoneIn')) $('famProfPhoneIn').value = ph;
    if ($('famProfRelSel') && rl) $('famProfRelSel').value = rl;
    if ($('famProfAddrIn')) $('famProfAddrIn').value = ad;
    if (ph && $('famPhoneInput') && !$('famPhoneInput').value) $('famPhoneInput').value = ph;
    if (rl && $('linkRelationSel')) $('linkRelationSel').value = rl;
    if ($('famProfGpsTxt')) {
      $('famProfGpsTxt').textContent = (famProfLat && famProfLng)
        ? `📍 الموقع محدّد (${Number(famProfLat).toFixed(4)}, ${Number(famProfLng).toFixed(4)})`
        : '📍 الموقع: غير محدد بعد';
    }
  }
  if ($('famProfGpsBtn')) {
    $('famProfGpsBtn').addEventListener('click', () => {
      if (!navigator.geolocation) return alert('الموقع الجغرافي غير مدعوم.');
      $('famProfGpsBtn').textContent = '⏳...';
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          famProfLat = pos.coords.latitude; famProfLng = pos.coords.longitude;
          if ($('famProfGpsTxt')) $('famProfGpsTxt').textContent = `📍 الموقع محدّد (${famProfLat.toFixed(4)}, ${famProfLng.toFixed(4)})`;
          $('famProfGpsBtn').textContent = '✓ تم التحديد';
          setTimeout(() => { $('famProfGpsBtn').textContent = '📍 تحديد موقعي'; }, 2000);
        },
        () => {
          $('famProfGpsBtn').textContent = '📍 تحديد موقعي';
          alert('⚠️ تعذر قراءة الموقع — فعّل الـ GPS وأعد المحاولة.');
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    });
  }
  if ($('famProfSaveBtn')) {
    $('famProfSaveBtn').addEventListener('click', async () => {
      if (!user) return;
      const full_name = ($('famProfNameIn').value || '').trim();
      const phone = ($('famProfPhoneIn').value || '').trim();
      const relation = ($('famProfRelSel').value || 'ابن').trim();
      const address = ($('famProfAddrIn').value || '').trim();
      if (!full_name) return alert('⚠️ يرجى كتابة الاسم واللقب أولاً.');
      const profObj = { full_name, phone, relation, address, lat: famProfLat, lng: famProfLng };
      try { localStorage.setItem('cg_v2_fam_prof_' + user.id, JSON.stringify(profObj)); } catch (_) {}
      try { await S.client.auth.updateUser({ data: profObj }); } catch (_) {}
      try { await S.client.from('profiles').update({ full_name }).eq('id', user.id); } catch (_) {}
      if (phone && $('famPhoneInput')) $('famPhoneInput').value = phone;
      if (relation && $('linkRelationSel')) $('linkRelationSel').value = relation;
      const st = $('famProfStatus');
      if (st) {
        st.textContent = '✓ تم حفظ بياناتك بنجاح!';
        st.classList.remove('hidden');
        setTimeout(() => st.classList.add('hidden'), 3000);
      }
    });
  }
  if ($('navSet')) $('navSet').addEventListener('click', () => switchTab('settings'));
  if ($('famSetRingBtn')) $('famSetRingBtn').addEventListener('click', () => { if ($('ringtoneBtn')) $('ringtoneBtn').click(); });
  if ($('famSetTestRingBtn')) $('famSetTestRingBtn').addEventListener('click', () => { S.playStrongRingtone(); });
  function syncFamPushUI(active) {
    const isFr = S.getLang() === 'fr';
    const b = $('famSetPushBtn'), st = $('famSetPushState'), lb = $('famSetPushLbl');
    if (!b || !st) return;
    b.className = active
      ? 'tap-btn flex w-full items-center justify-between rounded-2xl border-2 border-emerald-400 bg-emerald-50 px-4 py-3 text-base font-extrabold text-[#0A4D68]'
      : 'tap-btn flex w-full items-center justify-between rounded-2xl border-2 border-rose-300 bg-rose-50 px-4 py-3 text-base font-extrabold text-rose-900';
    st.className = active
      ? 'rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-black text-white'
      : 'rounded-full bg-rose-200 px-2.5 py-0.5 text-xs font-black text-rose-950';
    st.textContent = active ? (isFr ? 'Activé ✓' : 'مفعّل ✓') : (isFr ? 'Inactif' : 'غير مفعّل');
    if (lb) lb.textContent = isFr ? '📲 Notifications en arrière-plan' : '📲 تفعيل إشعارات الخلفية';
  }
  if ($('famSetPushBtn')) {
    $('famSetPushBtn').addEventListener('click', async () => {
      const r = await S.toggleWebPush(user);
      if (r && r.ok) {
        try { localStorage.setItem('cg_v2_family_alerts_on', r.active ? '1' : '0'); } catch (_) {}
        setFamilyPushBtnUI(!!r.active);
      }
    });
  }

  async function runFamilyRefresh(btn) {
    const isFr = S.getLang() === 'fr';
    const orig = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = isFr ? '⏳ Actualisation...' : '⏳ جاري التحيين...'; }
    try {
      loadFamPersonalProfile();
    await loadFamilyData();
      if (btn) btn.textContent = isFr ? '✓ À jour' : '✓ تم التحيين';
    } catch (_) {
      if (btn) btn.textContent = isFr ? '⚠️ Réessayer' : '⚠️ أعد المحاولة';
    } finally {
      setTimeout(() => {
        if (btn) { btn.disabled = false; btn.textContent = orig || (isFr ? '🔄 Actualiser' : '🔄 تحيين'); }
      }, 1500);
    }
  }
  $('refreshBtn').addEventListener('click', () => runFamilyRefresh($('refreshBtn')));
  if ($('famTopRefreshBtn')) $('famTopRefreshBtn').addEventListener('click', () => runFamilyRefresh($('famTopRefreshBtn')));
  $('broadcastBtn').addEventListener('click', () => sendNurseReq('open', null, null));
  $('closeChatBtn').addEventListener('click', () => $('chatModal').classList.add('hidden'));
  $('langBtn').addEventListener('click', () => { S.setLang(S.getLang() === 'fr' ? 'ar' : 'fr'); applyTexts(); renderFamilyCards(); });
  $('switchRoleBtn').addEventListener('click', () => { window.location.href = './index.html?choose=1'; });
  $('signOutBtn').addEventListener('click', S.signOut);
  if ($('famGuideBtn')) $('famGuideBtn').addEventListener('click', () => S.showOnboardingModal && S.showOnboardingModal('family', user && user.id, true));
  if ($('famFeedbackBtn')) $('famFeedbackBtn').addEventListener('click', () => S.openFeedbackModal(user, 'family', (user && user.user_metadata && user.user_metadata.full_name) || 'العائلة'));

  let famGpsLat = null, famGpsLng = null;
  let famCareCat = 'senior';
  function syncFamCatBtns() {
    const isFr = S.getLang() === 'fr';
    const on = 'rounded-lg bg-[#0A4D68] py-1.5 text-xs font-black text-white shadow-sm';
    const off = 'rounded-lg bg-white py-1.5 text-xs font-black text-[#0B2538] border border-[#C2DBF0]';
    if ($('famCatSeniorBtn')) {
      $('famCatSeniorBtn').className = famCareCat === 'senior' ? on : off;
      $('famCatSeniorBtn').textContent = isFr ? '👴 Famille d\'un Senior' : '👴 عائلة كبير سنّ';
    }
    if ($('famCatPatientBtn')) {
      $('famCatPatientBtn').className = famCareCat === 'patient' ? on : off;
      $('famCatPatientBtn').textContent = isFr ? '🩺 Famille d\'un Patient' : '🩺 عائلة مريض';
    }
  }
  if ($('famCatSeniorBtn')) $('famCatSeniorBtn').addEventListener('click', () => { famCareCat = 'senior'; syncFamCatBtns(); });
  if ($('famCatPatientBtn')) $('famCatPatientBtn').addEventListener('click', () => { famCareCat = 'patient'; syncFamCatBtns(); });
  syncFamCatBtns();
  function initFamContactState() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem('cg_v2_fam_prof_' + (user ? user.id : '')) || '{}'); } catch (_) {}
    const um = (user && user.user_metadata) || {};
    const ph = saved.phone || um.phone || '';
    if (ph && $('famPhoneInput')) $('famPhoneInput').value = ph;
    famGpsLat = saved.lat || um.lat || null;
    famGpsLng = saved.lng || um.lng || null;
    if (famGpsLat && famGpsLng && $('famGpsTxt')) {
      $('famGpsTxt').textContent = `✓ ${Number(famGpsLat).toFixed(3)}, ${Number(famGpsLng).toFixed(3)}`;
    }
  }
  initFamContactState();

  if ($('famGpsBtn')) {
    $('famGpsBtn').addEventListener('click', () => {
      const isFr = S.getLang() === 'fr';
      if (!navigator.geolocation) return;
      $('famGpsTxt').textContent = isFr ? '⏳ GPS...' : '⏳ جاري تحديد الموقع...';
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          famGpsLat = pos.coords.latitude;
          famGpsLng = pos.coords.longitude;
          $('famGpsTxt').textContent = `✓ ${famGpsLat.toFixed(3)}, ${famGpsLng.toFixed(3)}`;
          try {
            localStorage.setItem('cg_v2_fam_prof_' + (user ? user.id : ''), JSON.stringify({
              phone: ($('famPhoneInput').value || '').trim(),
              lat: famGpsLat,
              lng: famGpsLng
            }));
          } catch (_) {}
        },
        () => {
          $('famGpsTxt').textContent = isFr ? '⚠️ Activez le GPS' : '⚠️ فعّل الـ GPS';
        },
        { enableHighAccuracy: true, timeout: 7000, maximumAge: 0 }
      );
    });
  }

  $('linkSubmitBtn').addEventListener('click', async () => {
    const isFr = S.getLang() === 'fr';
    const code = ($('linkCodeInput').value || '').trim().toUpperCase();
    const msg = $('linkMsg');
    const rawFamPh = ($('famPhoneInput').value || '').trim().replace(/[^\d+]/g, '');
    if (!/^\+?\d{6,15}$/.test(rawFamPh)) {
      msg.className = 'text-xs font-extrabold text-rose-800';
      msg.textContent = isFr ? '⚠️ Numéro de téléphone obligatoire (6 à 15 chiffres).' : '⚠️ رقم هاتفك إجباري (6 إلى 15 رقماً) لإتمام الربط.';
      msg.classList.remove('hidden');
      $('famPhoneInput').focus();
      return;
    }
    if (!famGpsLat || !famGpsLng) {
      msg.className = 'text-xs font-extrabold text-rose-800';
      msg.textContent = isFr ? '⚠️ Activation du GPS obligatoire.' : '⚠️ تحديد موقعك (GPS) إجباري لإتمام الربط.';
      msg.classList.remove('hidden');
      if ($('famGpsBtn')) $('famGpsBtn').click();
      return;
    }
    try {
      localStorage.setItem('cg_v2_fam_prof_' + (user ? user.id : ''), JSON.stringify({ phone: rawFamPh, lat: famGpsLat, lng: famGpsLng }));
      S.client.auth.updateUser({ data: { phone: rawFamPh, lat: famGpsLat, lng: famGpsLng } }).catch(() => {});
    } catch (_) {}
    if (!code) return;
    const baseName = (user && user.user_metadata && user.user_metadata.full_name) || (isFr ? 'Famille' : 'العائلة');
    const rel = $('linkRelationSel') ? $('linkRelationSel').value : '';
    const myName = rel ? `${baseName} (${rel})` : baseName;
    const { error } = await S.client.rpc('request_link_by_code', {
      p_code: code,
      p_role: 'family',
      p_name: myName
    });
    if (!error && user) {
      try {
        const up = await S.client.from('senior_care_links').update({ requester_phone: rawFamPh, care_category: famCareCat }).eq('requester_user_id', user.id).eq('role_type', 'family');
        if (up.error && /care_category/i.test(up.error.message || '')) {
          await S.client.from('senior_care_links').update({ requester_phone: rawFamPh }).eq('requester_user_id', user.id).eq('role_type', 'family');
        }
      } catch (_) {}
    }
    msg.className = error ? 'text-xs font-extrabold text-rose-800' : 'text-xs font-extrabold text-emerald-800';
    msg.textContent = error
      ? ('⚠️ ' + (error.message || (isFr ? 'Code introuvable' : 'رمز غير موجود')))
      : (isFr ? '✓ Demande envoyée — en attente de validation du senior.' : '✓ تم إرسال طلب الربط — بانتظار موافقة المسنّ.');
    msg.classList.remove('hidden');
    if (!error) { $('linkCodeInput').value = ''; loadFamilyData(); }
  });

  if (S.attachImagePicker) {
    S.attachImagePicker($('chatImgBtn'), async (imgData) => {
      if (!chatSeniorId || !imgData) return;
      await S.client.from('care_direct_messages').insert({
        senior_id: chatSeniorId,
        sender_user_id: user.id,
        sender_name: (user.user_metadata && user.user_metadata.full_name) || 'العائلة',
        sender_role: 'family',
        channel: 'family',
        message_text: '__IMG__:' + imgData
      });
      loadChat();
    });
  }
  const updateTnClock = () => {
    try {
      const el = $('tnClockVal');
      if (el) el.textContent = new Date().toLocaleTimeString('fr-TN', { timeZone: 'Africa/Tunis', hour: '2-digit', minute: '2-digit' });
    } catch (_) {}
  };
  updateTnClock();
  setInterval(updateTnClock, 30000);
  S.attachVoiceRecorder($('chatMicBtn'), async (audioData) => {
    if (!chatSeniorId || !audioData) return;
    await S.client.from('care_direct_messages').insert({
      senior_id: chatSeniorId,
      sender_user_id: user.id,
      sender_name: (user.user_metadata && user.user_metadata.full_name) || 'العائلة',
      sender_role: 'family',
      channel: 'family',
      audio_data: audioData
    });
    loadChat();
  });
  $('chatSendBtn').addEventListener('click', async () => {
    const txt = ($('chatInput').value || '').trim();
    if (!txt || !chatSeniorId) return;
    $('chatInput').value = '';
    await S.client.from('care_direct_messages').insert({
      senior_id: chatSeniorId,
      sender_user_id: user.id,
      sender_name: (user.user_metadata && user.user_metadata.full_name) || 'العائلة',
      sender_role: 'family',
      channel: 'family',
      message_text: txt
    });
    loadChat();
  });

  function setFamilyPushBtnUI(isActive) {
    const pb = $('pushBtn');
    if (!pb) return;
    pb.className = isActive
      ? 'tap-btn rounded-full bg-emerald-700 px-2.5 py-1.5 text-xs font-black text-white'
      : 'tap-btn rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-black text-rose-900';
    pb.textContent = isActive ? '🔔 ✓' : '🔔';
    if (typeof syncFamPushUI === 'function') syncFamPushUI(!!isActive);
  }
  (async () => {
    try {
      let active = localStorage.getItem('cg_push_muted') !== '1' && localStorage.getItem('cg_v2_family_alerts_on') === '1';
      if (localStorage.getItem('cg_push_muted') !== '1') {
        const Cap = window.Capacitor;
        if (Cap && Cap.isNativePlatform && Cap.isNativePlatform() && Cap.Plugins && Cap.Plugins.PushNotifications) {
          const perm = await Cap.Plugins.PushNotifications.checkPermissions();
          if (perm && perm.receive === 'granted') active = true;
        } else if ('Notification' in window && Notification.permission === 'granted') {
          active = true;
        }
        if (active) localStorage.setItem('cg_v2_family_alerts_on', '1');
      }
      setFamilyPushBtnUI(active);
    } catch (_) {}
  })();

  $('pushBtn').addEventListener('click', async () => {
    const r = await S.toggleWebPush(user);
    if (r.ok) {
      try { localStorage.setItem('cg_v2_family_alerts_on', r.active ? '1' : '0'); } catch (_) {}
      setFamilyPushBtnUI(!!r.active);
    }
  });

  $('ringtoneBtn').addEventListener('click', () => {
    $('ringPresetSel').value = localStorage.getItem(S.CONFIG.RINGTONE_KEY) || 'loud_phone';
    if (S.renderRingtoneStudio) S.renderRingtoneStudio($('ringStudioList')); $('ringtoneModal').classList.remove('hidden');
  });
  $('closeRingModalBtn').addEventListener('click', () => { S.stopRingtone(); $('ringtoneModal').classList.add('hidden'); });
  $('ringPresetSel').addEventListener('change', (e) => { localStorage.setItem(S.CONFIG.RINGTONE_KEY, e.target.value); if (e.target.value !== 'custom_file') S.playStrongRingtone(e.target.value); });
  $('testRingBtn').addEventListener('click', () => S.playStrongRingtone());
  $('stopRingBtn').addEventListener('click', S.stopRingtone);
  $('customRingFile').addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        localStorage.setItem('cg_v2_custom_ringtone_url', String(r.result || ''));
        localStorage.setItem(S.CONFIG.RINGTONE_KEY, 'custom_file');
        $('ringPresetSel').value = 'custom_file';
        $('customRingStatus').textContent = '✓ ' + f.name;
      } catch (_) { $('customRingStatus').textContent = '⚠️ الملف كبير جداً (أقل من 2MB)'; }
    };
    r.readAsDataURL(f);
  });

  (async function init() {
    applyTexts();
    user = await S.requireAuth(['family']);
    if (!user) return;
    if (S.showOnboardingModal) S.showOnboardingModal('family', user.id);
    await loadFamilyData();
    const seenFamVoiceIds = new Set();
    try {
      const sv = JSON.parse(localStorage.getItem('cg_v2_fam_seen_rings') || '[]');
      if (Array.isArray(sv)) sv.slice(-30).forEach((id) => seenFamVoiceIds.add(id));
    } catch (_) {}

    function handleSeniorVoiceRow(row) {
      if (!row || !row.id || row.medication_name !== '__SENIOR_VOICE_CALL__') return;
      famVoiceCallSilenceUntil = Date.now() + 25000;
      window.__cgSuppressNextFcmRingUntil = Date.now() + 25000;
      stopFamPrevAudio();
      const linkedIds = new Set((linkedCards || []).filter((x) => x.kind === 'approved' && x.sp).map((x) => x.sp.id));
      if (linkedIds.size && !linkedIds.has(row.senior_id)) return;
      if (seenFamVoiceIds.has(row.id)) return;
      seenFamVoiceIds.add(row.id);
      try { localStorage.setItem('cg_v2_fam_seen_rings', JSON.stringify(Array.from(seenFamVoiceIds).slice(-30))); } catch (_) {}
      const spObj = (linkedCards || []).find((x) => x.sp && x.sp.id === row.senior_id);
      const sName = (spObj && spObj.sp && spObj.sp.display_name) || row.triggered_by_name || 'المسنّ';
      openFamMedPreview({
        name: (S.getLang() === 'fr' ? 'De : ' : 'من: ') + sName,
        dosage: row.dosage || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        voice_note_url: row.voice_note_url || ''
      }, false, true);
    }

    async function checkSeniorVoiceRings() {
      const ids = (linkedCards || []).filter((x) => x.kind === 'approved' && x.sp).map((x) => x.sp.id);
      if (!ids.length) return;
      try {
        const sinceIso = new Date(Date.now() - 3 * 60 * 1000).toISOString();
        const { data } = await S.client.from('med_remote_rings')
          .select('*')
          .in('senior_id', ids)
          .eq('medication_name', '__SENIOR_VOICE_CALL__')
          .gte('created_at', sinceIso)
          .order('created_at', { ascending: false })
          .limit(3);
        if (data && data[0]) handleSeniorVoiceRow(data[0]);
      } catch (_) {}
    }

    let famRt = null;
    function connectFamRt() {
      if (famRt || document.hidden) return;
      famRt = S.client.channel('cg-v2-fam-' + user.id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'alerts' }, () => { if (Date.now() >= famVoiceCallSilenceUntil) S.playStrongRingtone(); loadFamilyData(); })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'device_status' }, () => { loadFamilyData(); })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'safety_checkins' }, () => {
        const t = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const toast = $('liveCheckInToast');
        if (toast) {
          toast.textContent = S.getLang() === 'fr' ? `💚 Votre proche vient de confirmer qu'il va bien (${t})` : `💚 أكّد قريبك الآن أنه بخير (الساعة ${t})`;
          toast.classList.remove('hidden');
          setTimeout(() => toast.classList.add('hidden'), 8000);
        }
        loadFamilyData();
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'care_direct_messages' }, (p) => {
        if (!p.new || p.new.channel !== 'family') return;
        if (p.new.sender_user_id !== user.id && p.new.message_text !== '🎙️ صوت برنين مباشر' && Date.now() >= famVoiceCallSilenceUntil) S.playStrongRingtone();
        loadFamilyData();
        if (!$('chatModal').classList.contains('hidden')) loadChat();
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'med_remote_rings' }, (p) => {
        if (p && p.new && p.new.medication_name === '__SENIOR_VOICE_CALL__') handleSeniorVoiceRow(p.new);
      })
      .subscribe();
    }
    window.CG_ON_FCM_PUSH = () => { checkSeniorVoiceRings(); };
    window.CG_ON_FCM_OPEN = () => { checkSeniorVoiceRings(); };
    S.initNativeFcm(user.id, 'family');
    S.showActiveAnnouncement('family', user.id);
    connectFamRt();
    checkSeniorVoiceRings();
    setInterval(checkSeniorVoiceRings, 7000);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && famRt) { S.client.removeChannel(famRt); famRt = null; }
      else if (!document.hidden) { connectFamRt(); checkSeniorVoiceRings(); loadFamilyData(); }
    });
  })();