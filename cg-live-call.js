/* SoinsDar — الوحدة 3 (معزولة): المكالمة الصوتية المباشرة عبر الإنترنت (WebRTC + Supabase Realtime) */
(function () {
  'use strict';

  var ICE_SERVERS = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' }
    ]
  };

  function isFrLang() {
    return String(document.documentElement.lang || '').toLowerCase().startsWith('fr');
  }

  function isAdminPage() {
    return !!document.getElementById('admContentWrap');
  }

  var state = {
    S: null,
    user: null,
    mySeniorId: null,
    mySeniorName: '',
    mySeniorPhone: '',
    listenCh: null,
    callCh: null,
    pc: null,
    localStream: null,
    remoteAudio: null,
    ringCtx: null,
    ringTimer: null,
    durationTimer: null,
    seconds: 0,
    muted: false,
    activeCallId: null,
    pendingOffer: null,
    pendingIce: [],
    modal: null
  };

  function stopRingtone() {
    if (state.ringTimer) { clearInterval(state.ringTimer); state.ringTimer = null; }
    if (state.ringCtx) {
      try { state.ringCtx.close(); } catch (_) {}
      state.ringCtx = null;
    }
  }

  function startRingtone(mode) {
    stopRingtone();
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      state.ringCtx = new AC();
      if (state.ringCtx.state === 'suspended') {
        state.ringCtx.resume().catch(function () {});
      }
      var isOut = mode === 'outbound';
      var playBeep = function () {
        if (!state.ringCtx) return;
        try {
          if (state.ringCtx.state === 'suspended') state.ringCtx.resume().catch(function () {});
          var now = state.ringCtx.currentTime;
          var osc = state.ringCtx.createOscillator();
          var gain = state.ringCtx.createGain();
          osc.type = 'sine';
          if (isOut) {
            osc.frequency.setValueAtTime(425, now);
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.exponentialRampToValueAtTime(0.22, now + 0.04);
            gain.gain.exponentialRampToValueAtTime(0.22, now + 0.75);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
            osc.connect(gain);
            gain.connect(state.ringCtx.destination);
            osc.start(now);
            osc.stop(now + 0.88);
          } else {
            osc.frequency.setValueAtTime(580, now);
            osc.frequency.setValueAtTime(760, now + 0.18);
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.exponentialRampToValueAtTime(0.35, now + 0.04);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
            osc.connect(gain);
            gain.connect(state.ringCtx.destination);
            osc.start(now);
            osc.stop(now + 0.68);
          }
        } catch (_) {}
      };
      playBeep();
      state.ringTimer = setInterval(playBeep, isOut ? 2600 : 1600);
    } catch (_) {}
  }

  function ensureRemoteAudio() {
    if (state.remoteAudio) return state.remoteAudio;
    var a = document.createElement('audio');
    a.id = 'cgLiveCallRemoteAudio';
    a.autoplay = true;
    a.playsInline = true;
    a.className = 'hidden';
    document.body.appendChild(a);
    state.remoteAudio = a;
    return a;
  }

  function ensureModal() {
    if (state.modal) return state.modal;

    var ov = document.createElement('div');
    ov.id = 'cgLiveCallModal';
    ov.className = 'hidden fixed inset-0 z-[90] flex items-center justify-center bg-[#06222E]/90 p-5';

    var card = document.createElement('div');
    card.className = 'w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl border-4 border-[#0A4D68] space-y-4';

    var icon = document.createElement('div');
    icon.id = 'cgLiveCallIcon';
    icon.className = 'mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-[#E8F4FD] text-5xl';
    icon.textContent = '📞';

    var title = document.createElement('h3');
    title.id = 'cgLiveCallTitle';
    title.className = 'text-xl font-black text-[#0B2538]';

    var status = document.createElement('p');
    status.id = 'cgLiveCallStatus';
    status.className = 'text-sm font-extrabold text-[#0A4D68]';

    var timer = document.createElement('p');
    timer.id = 'cgLiveCallTimer';
    timer.className = 'hidden text-2xl font-black tracking-widest text-emerald-700';
    timer.textContent = '00:00';

    var rowIncoming = document.createElement('div');
    rowIncoming.id = 'cgLiveCallIncomingRow';
    rowIncoming.className = 'hidden grid grid-cols-2 gap-3 pt-2';

    var acceptBtn = document.createElement('button');
    acceptBtn.type = 'button';
    acceptBtn.className = 'tap-btn rounded-2xl bg-emerald-600 py-4 text-base font-black text-white shadow-md';

    var rejectBtn = document.createElement('button');
    rejectBtn.type = 'button';
    rejectBtn.className = 'tap-btn rounded-2xl bg-rose-600 py-4 text-base font-black text-white shadow-md';

    rowIncoming.append(acceptBtn, rejectBtn);

    var rowActive = document.createElement('div');
    rowActive.id = 'cgLiveCallActiveRow';
    rowActive.className = 'hidden grid grid-cols-2 gap-3 pt-2';

    var muteBtn = document.createElement('button');
    muteBtn.type = 'button';
    muteBtn.className = 'tap-btn rounded-2xl border-2 border-[#B6D8F2] bg-[#F2F8FF] py-3.5 text-sm font-black text-[#0A4D68]';

    var hangupBtn = document.createElement('button');
    hangupBtn.type = 'button';
    hangupBtn.className = 'tap-btn rounded-2xl bg-rose-600 py-3.5 text-sm font-black text-white shadow-md';

    rowActive.append(muteBtn, hangupBtn);

    card.append(icon, title, status, timer, rowIncoming, rowActive);
    ov.appendChild(card);
    document.body.appendChild(ov);

    acceptBtn.addEventListener('click', function () { answerIncomingCall(); });
    rejectBtn.addEventListener('click', function () { endCall(true); });
    hangupBtn.addEventListener('click', function () { endCall(true); });
    muteBtn.addEventListener('click', function () {
      state.muted = !state.muted;
      if (state.localStream) {
        state.localStream.getAudioTracks().forEach(function (t) { t.enabled = !state.muted; });
      }
      var fr = isFrLang();
      muteBtn.textContent = state.muted
        ? (fr ? '🔇 Micro coupé' : '🔇 المايك مكتوم')
        : (fr ? '🎤 Micro actif' : '🎤 كتم المايك');
    });

    state.modal = {
      ov: ov, icon: icon, title: title, status: status, timer: timer,
      rowIncoming: rowIncoming, rowActive: rowActive,
      acceptBtn: acceptBtn, rejectBtn: rejectBtn, muteBtn: muteBtn, hangupBtn: hangupBtn
    };
    return state.modal;
  }

  function startCallTimer() {
    if (state.durationTimer) clearInterval(state.durationTimer);
    state.seconds = 0;
    var m = ensureModal();
    m.timer.classList.remove('hidden');
    m.timer.textContent = '00:00';
    state.durationTimer = setInterval(function () {
      state.seconds += 1;
      var mm = String(Math.floor(state.seconds / 60)).padStart(2, '0');
      var ss = String(state.seconds % 60).padStart(2, '0');
      m.timer.textContent = mm + ':' + ss;
    }, 1000);
  }

  function cleanupMediaAndPeer() {
    stopRingtone();
    if (state.durationTimer) { clearInterval(state.durationTimer); state.durationTimer = null; }
    if (state.pc) {
      try { state.pc.close(); } catch (_) {}
      state.pc = null;
    }
    if (state.localStream) {
      try { state.localStream.getTracks().forEach(function (t) { t.stop(); }); } catch (_) {}
      state.localStream = null;
    }
    if (state.callCh && state.callCh !== state.listenCh && state.S && state.S.client) {
      try { state.S.client.removeChannel(state.callCh); } catch (_) {}
    }
    state.callCh = null;
    state.pendingOffer = null;
    state.pendingIce = [];
    state.activeCallId = null;
    state.muted = false;
  }

  function endCall(notifyPeer) {
    var ch = state.callCh || state.listenCh;
    var callId = state.activeCallId;
    if (notifyPeer && ch && callId) {
      try {
        ch.send({ type: 'broadcast', event: 'call-end', payload: { callId: callId } });
      } catch (_) {}
    }
    cleanupMediaAndPeer();
    var m = ensureModal();
    m.ov.classList.add('hidden');
  }

  function createPeerConnection(targetChannel, callId) {
    var pc = new RTCPeerConnection(ICE_SERVERS);
    pc.onicecandidate = function (ev) {
      if (ev.candidate && targetChannel) {
        try {
          targetChannel.send({
            type: 'broadcast',
            event: 'call-ice',
            payload: { callId: callId, candidate: ev.candidate }
          });
        } catch (_) {}
      }
    };
    pc.ontrack = function (ev) {
      var audio = ensureRemoteAudio();
      if (ev.streams && ev.streams[0]) {
        audio.srcObject = ev.streams[0];
        audio.play().catch(function () {});
      }
    };
    pc.onconnectionstatechange = function () {
      var st = pc.connectionState;
      var m = ensureModal();
      var fr = isFrLang();
      if (st === 'connected') {
        stopRingtone();
        m.status.textContent = fr ? '🟢 En communication' : '🟢 المكالمة جارية الآن';
        m.rowIncoming.classList.add('hidden');
        m.rowActive.classList.remove('hidden');
        startCallTimer();
      } else if (st === 'failed' || st === 'disconnected' || st === 'closed') {
        endCall(false);
      }
    };
    return pc;
  }

  async function subscribeChannel(channelName, onReady) {
    var ch = state.S.client.channel(channelName, { config: { broadcast: { self: false } } });
    ch.on('broadcast', { event: 'call-offer' }, function (msg) {
      var p = msg && msg.payload;
      if (!p || state.activeCallId) return;
      state.activeCallId = p.callId;
      state.pendingOffer = p;
      state.pendingIce = [];
      state.callCh = ch;
      showIncomingCallModal(p.callerName || 'SoinsDar');
    });
    ch.on('broadcast', { event: 'call-answer' }, async function (msg) {
      var p = msg && msg.payload;
      if (!p || p.callId !== state.activeCallId || !state.pc) return;
      try {
        await state.pc.setRemoteDescription(new RTCSessionDescription(p.sdp));
        for (var i = 0; i < state.pendingIce.length; i++) {
          await state.pc.addIceCandidate(new RTCIceCandidate(state.pendingIce[i])).catch(function () {});
        }
        state.pendingIce = [];
      } catch (_) {}
    });
    ch.on('broadcast', { event: 'call-ice' }, async function (msg) {
      var p = msg && msg.payload;
      if (!p || p.callId !== state.activeCallId || !p.candidate) return;
      if (state.pc && state.pc.remoteDescription) {
        await state.pc.addIceCandidate(new RTCIceCandidate(p.candidate)).catch(function () {});
      } else {
        state.pendingIce.push(p.candidate);
      }
    });
    ch.on('broadcast', { event: 'call-end' }, function (msg) {
      var p = msg && msg.payload;
      if (!p || (state.activeCallId && p.callId !== state.activeCallId)) return;
      endCall(false);
    });
    ch.subscribe(function (status) {
      if (status === 'SUBSCRIBED' && typeof onReady === 'function') onReady(ch);
    });
    return ch;
  }

  function showIncomingCallModal(callerName) {
    var m = ensureModal();
    var fr = isFrLang();
    m.icon.textContent = '📲';
    m.title.textContent = callerName;
    m.status.textContent = fr ? 'Appel vocal entrant (SoinsDar)...' : 'مكالمة صوتية واردة (عبر الإنترنت)...';
    m.timer.classList.add('hidden');
    m.acceptBtn.textContent = fr ? '📞 Répondre' : '📞 رد';
    m.rejectBtn.textContent = fr ? '✖️ Refuser' : '✖️ رفض';
    m.muteBtn.textContent = fr ? '🎤 Micro actif' : '🎤 كتم المايك';
    m.hangupBtn.textContent = fr ? '✖️ Raccrocher' : '✖️ إنهاء';
    m.rowIncoming.classList.remove('hidden');
    m.rowActive.classList.add('hidden');
    m.ov.classList.remove('hidden');
    startRingtone();
  }

  async function answerIncomingCall() {
    if (!state.pendingOffer || !state.callCh) return;
    stopRingtone();
    var m = ensureModal();
    var fr = isFrLang();
    m.status.textContent = fr ? '⏳ Connexion audio...' : '⏳ جاري فتح الصوت...';
    try {
      state.localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      state.pc = createPeerConnection(state.callCh, state.activeCallId);
      state.localStream.getTracks().forEach(function (t) { state.pc.addTrack(t, state.localStream); });
      await state.pc.setRemoteDescription(new RTCSessionDescription(state.pendingOffer.sdp));
      for (var i = 0; i < state.pendingIce.length; i++) {
        await state.pc.addIceCandidate(new RTCIceCandidate(state.pendingIce[i])).catch(function () {});
      }
      state.pendingIce = [];
      var answer = await state.pc.createAnswer();
      await state.pc.setLocalDescription(answer);
      await state.callCh.send({
        type: 'broadcast',
        event: 'call-answer',
        payload: { callId: state.activeCallId, sdp: state.pc.localDescription }
      });
      m.rowIncoming.classList.add('hidden');
      m.rowActive.classList.remove('hidden');
      if (isAdminPage() && state.activeCallId && state.S && state.S.client) {
        try {
          state.S.client.from('admin_missed_calls').update({ status: 'answered' }).eq('call_id', state.activeCallId).then(function () {}, function () {});
        } catch (_) {}
      }
    } catch (err) {
      m.status.textContent = fr
        ? '⚠️ Autorisez le microphone pour répondre.'
        : '⚠️ يرجى السماح بصلاحية الميكروفون للرد على المكالمة.';
      setTimeout(function () { endCall(true); }, 2500);
    }
  }

  async function startOutgoingCall(channelName, targetName, callerName) {
    if (!state.S || !state.S.client) return;
    if (state.activeCallId) endCall(true);

    var m = ensureModal();
    var fr = isFrLang();
    var callId = 'c_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
    state.activeCallId = callId;
    state.pendingIce = [];

    m.icon.textContent = '📞';
    m.title.textContent = targetName || 'SoinsDar';
    m.status.textContent = fr ? '⏳ Appel en cours...' : '⏳ جاري الاتصال عبر الإنترنت...';
    m.timer.classList.add('hidden');
    m.muteBtn.textContent = fr ? '🎤 Micro actif' : '🎤 كتم المايك';
    m.hangupBtn.textContent = fr ? '✖️ Raccrocher' : '✖️ إنهاء';
    m.rowIncoming.classList.add('hidden');
    m.rowActive.classList.remove('hidden');
    m.ov.classList.remove('hidden');
    startRingtone('outbound');

    try {
      state.localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      var ch = await subscribeChannel(channelName, async function (subscribedCh) {
        try {
          state.callCh = subscribedCh;
          state.pc = createPeerConnection(subscribedCh, callId);
          state.localStream.getTracks().forEach(function (t) { state.pc.addTrack(t, state.localStream); });
          var offer = await state.pc.createOffer();
          await state.pc.setLocalDescription(offer);
          await subscribedCh.send({
            type: 'broadcast',
            event: 'call-offer',
            payload: { callId: callId, sdp: state.pc.localDescription, callerName: callerName }
          });
          if (channelName === 'cg-live-call-admin' && state.user) {
            try {
              state.S.client.from('admin_missed_calls').insert({
                call_id: callId,
                senior_id: state.mySeniorId || null,
                user_id: state.user.id,
                senior_name: state.mySeniorName || callerName || 'مريض SoinsDar',
                senior_phone: state.mySeniorPhone || '',
                status: 'missed'
              }).then(function () {}, function () {});
            } catch (_) {}
          }
          m.status.textContent = fr ? '🔔 Sonnerie...' : '🔔 جاري الرنين... (بانتظار الرد)';
        } catch (e) {
          endCall(true);
        }
      });
      state.callCh = ch;
    } catch (err) {
      m.status.textContent = fr
        ? '⚠️ Microphone bloqué ou non disponible.'
        : '⚠️ تعذر الوصول إلى الميكروفون.';
      setTimeout(function () { endCall(false); }, 2500);
    }
  }

  function injectSeniorCallButton() {
    var secSettings = document.getElementById('secSettings');
    if (!secSettings || document.getElementById('cgSeniorLiveCallBtn')) return;
    var container = secSettings.querySelector('.cg-card') || secSettings;
    var anchor = document.getElementById('medDelegationCard') || document.getElementById('editProfSetBtn');

    var btn = document.createElement('button');
    btn.id = 'cgSeniorLiveCallBtn';
    btn.type = 'button';
    btn.className = 'tap-btn w-full rounded-2xl border-2 border-[#0A4D68] bg-[#E8F4FD] px-4 py-3 text-sm font-black text-[#0A4D68]';

    function syncTxt() {
      btn.textContent = isFrLang()
        ? '🎙️ Appel vocal direct avec l\'administration (Internet)'
        : '🎙️ مكالمة صوتية مباشرة مع الإدارة (عبر الإنترنت)';
    }
    syncTxt();

    btn.addEventListener('click', function () {
      var fr = isFrLang();
      var cname = state.mySeniorName || (fr ? 'Patient SoinsDar' : 'مريض SoinsDar');
      startOutgoingCall('cg-live-call-admin', fr ? 'Administration SoinsDar' : 'إدارة SoinsDar', cname);
    });

    if (anchor && anchor.parentNode === container) {
      container.insertBefore(btn, anchor);
    } else {
      container.appendChild(btn);
    }

    try {
      var obs = new MutationObserver(syncTxt);
      obs.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    } catch (_) {}
  }

  async function initLiveCall() {
    var S = (window.CG_SHARED || window.CareGuard);
    if (!S || !S.client || typeof S.getSessionUser !== 'function') return;
    state.S = S;

    var user = null;
    try { user = await S.getSessionUser(); } catch (_) {}
    if (!user) return;
    state.user = user;

    window.CgLiveCall = {
      startCall: function (seniorId, seniorName) {
        if (!seniorId) return;
        startOutgoingCall('cg-live-call-' + seniorId, seniorName || 'المريض', 'إدارة SoinsDar');
      }
    };

    if (isAdminPage()) {
      state.listenCh = await subscribeChannel('cg-live-call-admin');
    } else {
      try {
        var res = await S.client
          .from('senior_profiles')
          .select('id, display_name, senior_phone, emergency_phone')
          .eq('user_id', user.id)
          .limit(1)
          .maybeSingle();
        if (res.data && res.data.id) {
          state.mySeniorId = res.data.id;
          state.mySeniorName = res.data.display_name || '';
          state.mySeniorPhone = res.data.senior_phone || res.data.emergency_phone || '';
          state.listenCh = await subscribeChannel('cg-live-call-' + res.data.id);
        }
      } catch (_) {}
      injectSeniorCallButton();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      try { initLiveCall(); } catch (_) {}
    });
  } else {
    try { initLiveCall(); } catch (_) {}
  }
})();