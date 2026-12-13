/* SoinsDar — الوحدة 4 (معزولة): مكالمة الفيديو المباشرة بين المسنّ والعائلة (WebRTC + Supabase Realtime) */
(function () {
  'use strict';

  var ICE_SERVERS = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      { urls: 'stun:stun3.l.google.com:19302' }
    ]
  };

  function isFrLang() {
    return String(document.documentElement.lang || '').toLowerCase().startsWith('fr');
  }

  function isFamilyPage() {
    return !!document.getElementById('famThinkBar');
  }

  function isSeniorPage() {
    return !!document.getElementById('secSettings') && !isFamilyPage();
  }

  var state = {
    S: null,
    user: null,
    seniorId: null,
    seniorName: '',
    actorName: '',
    myRole: '',
    channel: null,
    pc: null,
    localStream: null,
    ringCtx: null,
    ringTimer: null,
    offerRetryTimer: null,
    durationTimer: null,
    seconds: 0,
    micMuted: false,
    camOff: false,
    activeCallId: null,
    pendingOffer: null,
    lastOfferPayload: null,
    pendingIce: [],
    modal: null
  };

  function getUnlockedAudioCtx() {
    if (window.__cgAudioCtx && window.__cgAudioCtx.state !== 'closed') {
      if (window.__cgAudioCtx.state === 'suspended') {
        try { window.__cgAudioCtx.resume().catch(function () {}); } catch (_) {}
      }
      return window.__cgAudioCtx;
    }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!window._cgSharedAudioCtx || window._cgSharedAudioCtx.state === 'closed') {
      try { window._cgSharedAudioCtx = new AC(); } catch (_) { return null; }
    }
    if (window._cgSharedAudioCtx.state === 'suspended') {
      try { window._cgSharedAudioCtx.resume().catch(function () {}); } catch (_) {}
    }
    return window._cgSharedAudioCtx;
  }

  function installAudioUnlock() {
    if (window._cgAudioUnlockInstalled) return;
    window._cgAudioUnlockInstalled = true;
    var unlock = function () {
      var ctx = getUnlockedAudioCtx();
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(function () {});
      }
    };
    ['touchstart', 'pointerdown', 'click'].forEach(function (ev) {
      document.addEventListener(ev, unlock, { passive: true });
    });
  }
  installAudioUnlock();

  function stopRingtone() {
    if (state.ringTimer) { clearInterval(state.ringTimer); state.ringTimer = null; }
    try {
      var S = (window.CG_SHARED || window.CareGuard);
      if (S && typeof S.stopRingtone === 'function') S.stopRingtone();
    } catch (_) {}
    try { if (navigator.vibrate) navigator.vibrate(0); } catch (_) {}
  }

  function startRingtone(mode) {
    stopRingtone();
    var isOut = mode === 'outbound';
    if (!isOut) {
      try { if (navigator.vibrate) navigator.vibrate([500, 200, 500]); } catch (_) {}
      try {
        var S = (window.CG_SHARED || window.CareGuard);
        if (S && typeof S.playStrongRingtone === 'function') {
          S.playStrongRingtone('loud_phone');
          state.ringTimer = setInterval(function () {
            try { if (navigator.vibrate) navigator.vibrate([500, 200, 500]); } catch (_) {}
            try { S.playStrongRingtone('loud_phone'); } catch (_) {}
          }, 6500);
          return;
        }
      } catch (_) {}
    }
    try {
      var ctx = getUnlockedAudioCtx();
      state.ringCtx = ctx;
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
            osc.frequency.setValueAtTime(440, now);
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.exponentialRampToValueAtTime(0.22, now + 0.04);
            gain.gain.exponentialRampToValueAtTime(0.22, now + 0.72);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.84);
            osc.connect(gain);
            gain.connect(state.ringCtx.destination);
            osc.start(now);
            osc.stop(now + 0.86);
          } else {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(880, now);
            osc.frequency.setValueAtTime(1175, now + 0.18);
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.exponentialRampToValueAtTime(0.85, now + 0.04);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
            osc.connect(gain);
            gain.connect(state.ringCtx.destination);
            osc.start(now);
            osc.stop(now + 0.68);
          }
        } catch (_) {}
      };
      var ringTick = function () {
        if (!isOut) {
          try { if (navigator.vibrate) navigator.vibrate([450, 200, 450]); } catch (_) {}
        }
        playBeep();
      };
      ringTick();
      state.ringTimer = setInterval(ringTick, isOut ? 2500 : 1600);
    } catch (_) {}
  }

  function ensureModal() {
    if (state.modal) return state.modal;

    var ov = document.createElement('div');
    ov.id = 'cgVideoCallModal';
    ov.className = 'hidden fixed inset-0 z-[95] flex flex-col justify-between bg-[#061A24] text-white';

    // Top bar
    var topBar = document.createElement('div');
    topBar.className = 'relative z-10 flex items-center justify-between bg-gradient-to-b from-black/75 to-transparent px-4 py-3';
    var info = document.createElement('div');
    var title = document.createElement('h3');
    title.className = 'text-base font-black text-white';
    var status = document.createElement('p');
    status.className = 'text-xs font-extrabold text-emerald-300';
    info.append(title, status);

    var timer = document.createElement('span');
    timer.className = 'hidden rounded-full bg-white/15 px-3 py-1 text-xs font-black tracking-widest';
    timer.textContent = '00:00';
    topBar.append(info, timer);

    // Remote video container
    var videoStage = document.createElement('div');
    videoStage.className = 'relative flex-1 flex items-center justify-center overflow-hidden bg-black';

    var remoteVideo = document.createElement('video');
    remoteVideo.autoplay = true;
    remoteVideo.playsInline = true;
    remoteVideo.poster = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
    remoteVideo.className = 'h-full w-full object-cover';

    var localVideo = document.createElement('video');
    localVideo.autoplay = true;
    localVideo.playsInline = true;
    localVideo.muted = true;
    localVideo.poster = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
    localVideo.className = 'absolute bottom-4 left-4 h-36 w-24 rounded-2xl border-2 border-white/70 bg-slate-900 object-cover shadow-xl';

    videoStage.append(remoteVideo, localVideo);

    // Bottom controls
    var ctrlBar = document.createElement('div');
    ctrlBar.className = 'relative z-30 pointer-events-auto bg-gradient-to-t from-black/90 to-transparent px-4 pt-4 pb-8';

    var rowIncoming = document.createElement('div');
    rowIncoming.className = 'hidden grid grid-cols-2 gap-3';
    var acceptBtn = document.createElement('button');
    acceptBtn.type = 'button';
    acceptBtn.className = 'tap-btn rounded-2xl bg-emerald-600 py-4 text-base font-black text-white shadow-lg';
    var rejectBtn = document.createElement('button');
    rejectBtn.type = 'button';
    rejectBtn.className = 'tap-btn rounded-2xl bg-rose-600 py-4 text-base font-black text-white shadow-lg';
    rowIncoming.append(acceptBtn, rejectBtn);

    var rowActive = document.createElement('div');
    rowActive.className = 'hidden grid grid-cols-3 gap-2';
    var muteBtn = document.createElement('button');
    muteBtn.type = 'button';
    muteBtn.className = 'tap-btn rounded-2xl bg-white/15 py-3 text-xs font-black text-white border border-white/25';
    var camBtn = document.createElement('button');
    camBtn.type = 'button';
    camBtn.className = 'tap-btn rounded-2xl bg-white/15 py-3 text-xs font-black text-white border border-white/25';
    var hangupBtn = document.createElement('button');
    hangupBtn.type = 'button';
    hangupBtn.className = 'tap-btn rounded-2xl bg-rose-600 py-3 text-xs font-black text-white shadow-lg';
    rowActive.append(muteBtn, camBtn, hangupBtn);

    ctrlBar.append(rowIncoming, rowActive);
    ov.append(topBar, videoStage, ctrlBar);
    document.body.appendChild(ov);

    acceptBtn.addEventListener('click', function () { answerIncomingVideo(); });
    rejectBtn.addEventListener('click', function () { endVideoCall(true); });
    hangupBtn.addEventListener('click', function () { endVideoCall(true); });

    muteBtn.addEventListener('click', function () {
      state.micMuted = !state.micMuted;
      if (state.localStream) {
        state.localStream.getAudioTracks().forEach(function (t) { t.enabled = !state.micMuted; });
      }
      var fr = isFrLang();
      muteBtn.textContent = state.micMuted
        ? (fr ? '🔇 Micro coupé' : '🔇 المايك مكتوم')
        : (fr ? '🎤 Micro' : '🎤 المايك');
    });

    camBtn.addEventListener('click', function () {
      state.camOff = !state.camOff;
      if (state.localStream) {
        state.localStream.getVideoTracks().forEach(function (t) { t.enabled = !state.camOff; });
      }
      var fr = isFrLang();
      camBtn.textContent = state.camOff
        ? (fr ? '🚫 Caméra off' : '🚫 الكاميرا مغلقة')
        : (fr ? '📷 Caméra' : '📷 الكاميرا');
    });

    state.modal = {
      ov: ov, title: title, status: status, timer: timer,
      remoteVideo: remoteVideo, localVideo: localVideo,
      rowIncoming: rowIncoming, rowActive: rowActive,
      acceptBtn: acceptBtn, rejectBtn: rejectBtn,
      muteBtn: muteBtn, camBtn: camBtn, hangupBtn: hangupBtn
    };
    return state.modal;
  }

  function startTimer() {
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

  function cleanupCall() {
    stopRingtone();
    if (state.offerRetryTimer) { clearInterval(state.offerRetryTimer); state.offerRetryTimer = null; }
    if (state.durationTimer) { clearInterval(state.durationTimer); state.durationTimer = null; }
    if (state.pc) { try { state.pc.close(); } catch (_) {} state.pc = null; }
    if (state.localStream) {
      try { state.localStream.getTracks().forEach(function (t) { t.stop(); }); } catch (_) {}
      state.localStream = null;
    }
    var m = ensureModal();
    m.remoteVideo.srcObject = null;
    m.localVideo.srcObject = null;
    state.pendingOffer = null;
    state.lastOfferPayload = null;
    state.pendingIce = [];
    state.activeCallId = null;
    state.micMuted = false;
    state.camOff = false;
    state.answering = false;
    if (state.discTimer) { clearTimeout(state.discTimer); state.discTimer = null; }
  }

  function endVideoCall(notifyPeer) {
    var callId = state.activeCallId;
    if (notifyPeer && state.channel && callId) {
      try {
        state.channel.send({ type: 'broadcast', event: 'vcall-end', payload: { callId: callId } });
      } catch (_) {}
    }
    cleanupCall();
    ensureModal().ov.classList.add('hidden');
  }

  function createPeer(callId) {
    var pc = new RTCPeerConnection(ICE_SERVERS);
    pc.onicecandidate = function (ev) {
      if (ev.candidate && state.channel) {
        try {
          state.channel.send({
            type: 'broadcast',
            event: 'vcall-ice',
            payload: { callId: callId, candidate: ev.candidate }
          });
        } catch (_) {}
      }
    };
    pc.ontrack = function (ev) {
      var m = ensureModal();
      if (ev.streams && ev.streams[0]) {
        m.remoteVideo.srcObject = ev.streams[0];
        m.remoteVideo.play().catch(function () {});
      }
    };
    pc.onconnectionstatechange = function () {
      var st = pc.connectionState;
      var m = ensureModal();
      var fr = isFrLang();
      if (st === 'connected') {
        if (state.discTimer) { clearTimeout(state.discTimer); state.discTimer = null; }
        stopRingtone();
        m.status.textContent = fr ? '🟢 Appel vidéo en cours' : '🟢 مكالمة فيديو جارية';
        m.rowIncoming.classList.add('hidden');
        m.rowActive.classList.remove('hidden');
        startTimer();
      } else if (st === 'disconnected') {
        if (!state.discTimer) {
          state.discTimer = setTimeout(function () {
            if (state.pc && state.pc.connectionState === 'disconnected') endVideoCall(false);
          }, 6000);
        }
      } else if (st === 'failed' || st === 'closed') {
        endVideoCall(false);
      }
    };
    return pc;
  }

  async function subscribeVideoChannel(seniorId) {
    var ch = state.S.client.channel('cg-video-call-' + seniorId, { config: { broadcast: { self: false } } });

    ch.on('broadcast', { event: 'vcall-offer' }, function (msg) {
      var p = msg && msg.payload;
      if (!p || state.activeCallId) return;
      if (p.fromRole === state.myRole) return;
      state.activeCallId = p.callId;
      state.pendingOffer = p;
      state.pendingIce = [];
      showIncomingVideoModal(p.callerName || 'SoinsDar');
    });

    ch.on('broadcast', { event: 'vcall-answer' }, async function (msg) {
      var p = msg && msg.payload;
      if (!p || p.callId !== state.activeCallId || !state.pc) return;
      if (state.offerRetryTimer) { clearInterval(state.offerRetryTimer); state.offerRetryTimer = null; }
      try {
        await state.pc.setRemoteDescription(new RTCSessionDescription(p.sdp));
        for (var i = 0; i < state.pendingIce.length; i++) {
          await state.pc.addIceCandidate(new RTCIceCandidate(state.pendingIce[i])).catch(function () {});
        }
        state.pendingIce = [];
      } catch (_) {}
    });

    ch.on('broadcast', { event: 'vcall-ice' }, async function (msg) {
      var p = msg && msg.payload;
      if (!p || p.callId !== state.activeCallId || !p.candidate) return;
      if (state.pc && state.pc.remoteDescription) {
        await state.pc.addIceCandidate(new RTCIceCandidate(p.candidate)).catch(function () {});
      } else {
        state.pendingIce.push(p.candidate);
      }
    });

    ch.on('broadcast', { event: 'vcall-end' }, function (msg) {
      var p = msg && msg.payload;
      if (!p || (state.activeCallId && p.callId !== state.activeCallId)) return;
      endVideoCall(false);
    });

    ch.on('broadcast', { event: 'vcall-ping' }, function (msg) {
      var p = msg && msg.payload;
      if (p && p.fromRole === state.myRole) return;
      if (state.activeCallId && state.lastOfferPayload && state.channel) {
        try { state.channel.send({ type: 'broadcast', event: 'vcall-offer', payload: state.lastOfferPayload }); } catch (_) {}
      }
    });

    state.channel = ch;
    await new Promise(function (resolve) {
      var done = false;
      var finish = function () { if (!done) { done = true; resolve(); } };
      var t = setTimeout(finish, 4500);
      ch.subscribe(function (status) {
        if (status === 'SUBSCRIBED') {
          clearTimeout(t);
          try { ch.send({ type: 'broadcast', event: 'vcall-ping', payload: { fromRole: state.myRole } }); } catch (_) {}
          finish();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          clearTimeout(t);
          finish();
        }
      });
    });
    return ch;
  }

  async function ensureSubscribedChannel() {
    if (!state.S || !state.seniorId) return null;
    if (state.channel && state.channel.state === 'joined') return state.channel;
    if (state.channel && state.channel.state === 'joining') {
      for (var i = 0; i < 15; i++) {
        await new Promise(function (r) { setTimeout(r, 200); });
        if (state.channel && state.channel.state === 'joined') return state.channel;
      }
    }
    if (state.channel) {
      try { state.S.client.removeChannel(state.channel); } catch (_) {}
      state.channel = null;
    }
    return await subscribeVideoChannel(state.seniorId);
  }

  function showIncomingVideoModal(callerName) {
    var m = ensureModal();
    var fr = isFrLang();
    m.title.textContent = '📹 ' + callerName;
    m.status.textContent = fr ? 'Appel vidéo entrant...' : 'مكالمة فيديو واردة...';
    m.timer.classList.add('hidden');
    m.acceptBtn.disabled = false;
    m.acceptBtn.textContent = fr ? '📹 Répondre' : '📹 رد بالفيديو';
    m.rejectBtn.textContent = fr ? '✖️ Refuser' : '✖️ رفض';
    m.muteBtn.textContent = fr ? '🎤 Micro' : '🎤 المايك';
    m.camBtn.textContent = fr ? '📷 Caméra' : '📷 الكاميرا';
    m.hangupBtn.textContent = fr ? '✖️ Raccrocher' : '✖️ إنهاء';
    m.rowIncoming.classList.remove('hidden');
    m.rowActive.classList.add('hidden');
    m.ov.classList.remove('hidden');
    startRingtone('inbound');
  }

  async function acquireMediaStream() {
    var attempts = [
      { audio: true, video: { facingMode: 'user' } },
      { audio: true, video: true },
      { audio: true, video: false }
    ];
    var lastErr = null;
    for (var i = 0; i < attempts.length; i++) {
      try {
        return await Promise.race([
          navigator.mediaDevices.getUserMedia(attempts[i]),
          new Promise(function (_, rej) { setTimeout(function () { rej(new Error('PERMISSION_TIMEOUT')); }, 10000); })
        ]);
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr || new Error('MEDIA_FAILED');
  }

  async function answerIncomingVideo() {
    if (state.answering) return;
    if (!state.pendingOffer) return;
    await ensureSubscribedChannel();
    if (!state.channel) return;
    state.answering = true;
    stopRingtone();
    var m = ensureModal();
    var fr = isFrLang();
    m.acceptBtn.disabled = true;
    m.acceptBtn.textContent = fr ? '⏳ Connexion...' : '⏳ جاري الرد...';
    m.status.textContent = fr ? '⏳ Ouverture caméra & audio...' : '⏳ جاري تشغيل الكاميرا والصوت...';
    try {
      state.localStream = await acquireMediaStream();
      m.localVideo.srcObject = state.localStream;
      state.pc = createPeer(state.activeCallId);
      state.localStream.getTracks().forEach(function (t) { state.pc.addTrack(t, state.localStream); });
      await state.pc.setRemoteDescription(new RTCSessionDescription(state.pendingOffer.sdp));
      for (var i = 0; i < state.pendingIce.length; i++) {
        await state.pc.addIceCandidate(new RTCIceCandidate(state.pendingIce[i])).catch(function () {});
      }
      state.pendingIce = [];
      var answer = await state.pc.createAnswer();
      await state.pc.setLocalDescription(answer);
      await state.channel.send({
        type: 'broadcast',
        event: 'vcall-answer',
        payload: { callId: state.activeCallId, sdp: state.pc.localDescription }
      });
      m.rowIncoming.classList.add('hidden');
      m.rowActive.classList.remove('hidden');
    } catch (err) {
      state.answering = false;
      m.acceptBtn.disabled = false;
      m.acceptBtn.textContent = fr ? '📹 Répondre' : '📹 رد بالفيديو';
      var code = (err && (err.name || err.message)) ? (' (' + (err.name || err.message) + ')') : '';
      m.status.textContent = (fr
        ? '⚠️ Autorisez la caméra et le microphone'
        : '⚠️ تعذر تشغيل الكاميرا/الميكروفون؛ تأكد من الأذونات') + code;
      setTimeout(function () { endVideoCall(true); }, 4500);
    }
  }

  async function startOutgoingVideo(targetName) {
    if (!state.seniorId) {
      try { await initVideoCall(); } catch (_) {}
    }
    if (!state.seniorId) {
      alert(isFrLang() ? 'Aucun dossier senior lié pour cet appel vidéo.' : 'لا يوجد ملف مسنّ مرتبط لإجراء مكالمة الفيديو.');
      return;
    }
    if (state.activeCallId) endVideoCall(true);

    var m = ensureModal();
    var fr = isFrLang();
    var callId = 'vc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
    state.activeCallId = callId;
    state.pendingIce = [];

    m.title.textContent = '📹 ' + (targetName || 'SoinsDar');
    m.status.textContent = fr ? '⏳ Connexion et caméra...' : '⏳ جاري تجهيز الاتصال والكاميرا...';
    m.timer.classList.add('hidden');
    m.muteBtn.textContent = fr ? '🎤 Micro' : '🎤 المايك';
    m.camBtn.textContent = fr ? '📷 Caméra' : '📷 الكاميرا';
    m.hangupBtn.textContent = fr ? '✖️ Raccrocher' : '✖️ إنهاء';
    m.rowIncoming.classList.add('hidden');
    m.rowActive.classList.remove('hidden');
    m.ov.classList.remove('hidden');
    startRingtone('outbound');

    try {
      await ensureSubscribedChannel();
      if (!state.channel) throw new Error('CHANNEL_UNAVAILABLE');
      state.localStream = await acquireMediaStream();
      m.localVideo.srcObject = state.localStream;
      state.pc = createPeer(callId);
      state.localStream.getTracks().forEach(function (t) { state.pc.addTrack(t, state.localStream); });
      var offer = await state.pc.createOffer();
      await state.pc.setLocalDescription(offer);
      var offerPayload = {
        callId: callId,
        sdp: state.pc.localDescription,
        callerName: state.actorName || 'SoinsDar',
        fromRole: state.myRole
      };
      state.lastOfferPayload = offerPayload;
      await state.channel.send({ type: 'broadcast', event: 'vcall-offer', payload: offerPayload });
      try {
        state.S.client.functions.invoke('notify-family-fcm', {
          body: {
            kind: 'video_call',
            senior_id: state.seniorId,
            from_role: state.myRole,
            caller_name: state.actorName || state.seniorName || 'SoinsDar',
            call_id: callId
          }
        }).catch(function () {});
      } catch (_) {}
      if (state.myRole === 'senior' && state.seniorId) {
        try {
          state.S.client.from('alerts').insert({
            senior_id: state.seniorId,
            alert_type: 'video_call',
            severity: 'critical',
            status: 'open',
            message: '📹 مكالمة فيديو واردة من ' + (state.actorName || state.seniorName || 'المسنّ') + ' — افتح التطبيق الآن للرد'
          }).then(function () {}, function () {});
        } catch (_) {}
      }
      if (state.offerRetryTimer) clearInterval(state.offerRetryTimer);
      var retries = 0;
      state.offerRetryTimer = setInterval(function () {
        retries += 1;
        if (!state.activeCallId || state.activeCallId !== callId || !state.channel || retries > 24) {
          clearInterval(state.offerRetryTimer); state.offerRetryTimer = null; return;
        }
        try { state.channel.send({ type: 'broadcast', event: 'vcall-offer', payload: offerPayload }); } catch (_) {}
      }, 2500);
      m.status.textContent = fr ? '🔔 Sonnerie vidéo...' : '🔔 جاري رنين الفيديو... (بانتظار الرد)';
    } catch (err) {
      m.status.textContent = fr
        ? '⚠️ Caméra/micro bloqués ou indisponibles.'
        : '⚠️ افتح أذونات الكاميرا والميكروفون من إعدادات التطبيق (أو جرّب عبر متصفح Chrome).';
      setTimeout(function () { endVideoCall(false); }, 2500);
    }
  }

  function injectFamilyVideoBtn() {
    var thinkBar = document.getElementById('famThinkBar');
    if (!thinkBar || document.getElementById('cgFamVideoCallBtn')) return;

    var btn = document.createElement('button');
    btn.id = 'cgFamVideoCallBtn';
    btn.type = 'button';
    btn.className = 'tap-btn w-full rounded-2xl border-2 border-emerald-500 bg-emerald-50 px-4 py-3 text-sm font-black text-emerald-950 shadow-sm mt-2';

    function syncTxt() {
      btn.textContent = isFrLang()
        ? '📹 Appel vidéo avec le senior (En ligne)'
        : '📹 مكالمة فيديو مباشرة مع المسنّ';
    }
    syncTxt();

    btn.addEventListener('click', function () {
      var fr = isFrLang();
      startOutgoingVideo(state.seniorName || (fr ? 'Senior' : 'المسنّ'));
    });

    thinkBar.parentNode.insertBefore(btn, thinkBar.nextSibling);
    try {
      var obs = new MutationObserver(syncTxt);
      obs.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    } catch (_) {}
  }

  function injectSeniorVideoBtn() {
    var secHome = document.getElementById('secHome');
    if (!secHome || document.getElementById('cgSeniorVideoCallBtn')) return;

    var btn = document.createElement('button');
    btn.id = 'cgSeniorVideoCallBtn';
    btn.type = 'button';
    btn.className = 'tap-btn flex w-full items-center justify-between gap-3 rounded-[24px] border-2 border-emerald-400 bg-gradient-to-r from-emerald-50 to-teal-50 px-4 py-3.5 text-start shadow-sm';
    btn.innerHTML =
      '<div class="flex items-center gap-3 min-w-0">' +
        '<span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-2xl">📹</span>' +
        '<div class="min-w-0">' +
          '<h3 id="cgSrVidTitle" class="text-base font-black text-emerald-950">مكالمة فيديو مع العائلة</h3>' +
          '<p id="cgSrVidSub" class="text-xs font-bold text-emerald-900/85 break-words">اتصال مرئي وصوتي مباشر بأبنائك وعائلتك</p>' +
        '</div>' +
      '</div>' +
      '<span id="cgSrVidPill" class="shrink-0 rounded-full bg-emerald-700 px-3 py-1.5 text-xs font-black text-white">اتصل ←</span>';

    function syncTxt() {
      var fr = isFrLang();
      var t = document.getElementById('cgSrVidTitle');
      var s = document.getElementById('cgSrVidSub');
      var p = document.getElementById('cgSrVidPill');
      if (t) t.textContent = fr ? 'Appel vidéo avec la famille' : 'مكالمة فيديو مع العائلة';
      if (s) s.textContent = fr ? 'Appel vidéo direct avec vos proches' : 'اتصال مرئي وصوتي مباشر بأبنائك وعائلتك';
      if (p) p.textContent = fr ? 'Appeler →' : 'اتصل ←';
    }
    syncTxt();

    btn.addEventListener('click', function () {
      var fr = isFrLang();
      startOutgoingVideo(fr ? 'Famille' : 'العائلة');
    });

    var eqBtn = document.getElementById('cgSeniorEqBtn');
    var ambBtn = document.getElementById('cgAmbLaunchBtn');
    var tileNurse = document.getElementById('tileFindNurse');
    var grid = tileNurse ? tileNurse.parentNode : null;
    var refNode = (eqBtn && eqBtn.parentNode === secHome) ? eqBtn
      : (ambBtn && ambBtn.parentNode === secHome) ? ambBtn
      : (grid && grid.parentNode === secHome) ? grid
      : null;
    if (refNode) secHome.insertBefore(btn, refNode.nextSibling);
    else secHome.appendChild(btn);

    try {
      var obs = new MutationObserver(syncTxt);
      obs.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    } catch (_) {}
  }

  async function initVideoCall() {
    var S = (window.CG_SHARED || window.CareGuard);
    if (!S || !S.client || typeof S.getSessionUser !== 'function') return;
    state.S = S;

    var user = null;
    try { user = await S.getSessionUser(); } catch (_) {}
    if (!user) return;
    state.user = user;

    if (isFamilyPage()) {
      state.myRole = 'family';
      var lkRes = await S.client
        .from('senior_care_links')
        .select('senior_id, requester_name, created_at, senior_profiles(display_name, is_archived)')
        .eq('requester_user_id', user.id)
        .eq('role_type', 'family')
        .eq('status', 'approved')
        .order('created_at', { ascending: false })
        .limit(10);
      if (lkRes.error && /is_archived/i.test(lkRes.error.message || '')) {
        lkRes = await S.client
          .from('senior_care_links')
          .select('senior_id, requester_name, created_at, senior_profiles(display_name)')
          .eq('requester_user_id', user.id)
          .eq('role_type', 'family')
          .eq('status', 'approved')
          .order('created_at', { ascending: false })
          .limit(10);
      }
      var rows = (lkRes.data || []).filter(function (r) { return !(r.senior_profiles && r.senior_profiles.is_archived); });
      var picked = rows[0] || (lkRes.data && lkRes.data[0]);
      if (picked && picked.senior_id) {
        state.seniorId = picked.senior_id;
        state.seniorName = (picked.senior_profiles && picked.senior_profiles.display_name) || '';
        state.actorName = picked.requester_name || (isFrLang() ? 'Famille' : 'العائلة');
        await subscribeVideoChannel(state.seniorId);
        injectFamilyVideoBtn();
      }
    } else if (isSeniorPage()) {
      state.myRole = 'senior';
      var spRes = await S.client
        .from('senior_profiles')
        .select('id, display_name, is_archived, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(5);
      if (spRes.error && /is_archived/i.test(spRes.error.message || '')) {
        spRes = await S.client
          .from('senior_profiles')
          .select('id, display_name, created_at')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(5);
      }
      var spRows = (spRes.data || []).filter(function (r) { return !r.is_archived; });
      var spPicked = spRows[0] || (spRes.data && spRes.data[0]);
      if (spPicked && spPicked.id) {
        state.seniorId = spPicked.id;
        state.seniorName = spPicked.display_name || '';
        state.actorName = spPicked.display_name || (isFrLang() ? 'Senior' : 'المسنّ');
        await subscribeVideoChannel(state.seniorId);
        injectSeniorVideoBtn();
      }
    }
  }


  function isNativeApk() {
    try {
      var Cap = window.Capacitor;
      return !!(Cap && typeof Cap.isNativePlatform === 'function' && Cap.isNativePlatform());
    } catch (_) { return false; }
  }

  var _idleTimer = null;
  document.addEventListener('visibilitychange', function () {
    if (!state.S || !state.seniorId) return;
    if (document.visibilityState === 'hidden') {
      if (isNativeApk()) return;
      if (state.activeCallId) return;
      if (_idleTimer) clearTimeout(_idleTimer);
      _idleTimer = setTimeout(function () {
        if (document.visibilityState === 'hidden' && !state.activeCallId && state.channel) {
          try { state.S.client.removeChannel(state.channel); } catch (_) {}
          state.channel = null;
        }
      }, 30000);
    } else {
      if (_idleTimer) { clearTimeout(_idleTimer); _idleTimer = null; }
      ensureSubscribedChannel().then(function (ch) {
        if (ch) {
          try { ch.send({ type: 'broadcast', event: 'vcall-ping', payload: { fromRole: state.myRole } }); } catch (_) {}
        }
      }).catch(function () {});
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { try { initVideoCall(); } catch (_) {} });
  } else {
    try { initVideoCall(); } catch (_) {}
  }
})();
