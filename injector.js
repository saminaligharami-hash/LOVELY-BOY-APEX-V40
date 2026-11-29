// LOVELY BOY • APEX V40 — Constant Top-Volume 121 Fight Engine + Zero Auto-Echo + Media Mixer | Creator: Lovely Boy
(() => {
  if (window.__lbApexInjectorReady) return;
  window.__lbApexInjectorReady = true;

  const DEFAULTS = {
    enabled: true,
    chapter: 'fight',
    voicePreset: 'default',
    gainDb: 18,
    loudness: 3.8,
    lowShelfDb: 6,
    presenceDb: 5,
    highShelfDb: 6,
    noiseGateDb: -54,
    limiterDb: -0.5,
    drive: 0.6,
    reverbEnabled: false,
    reverbDelay: 0.07,
    reverbFeedback: 0.34,
    reverbWet: 0.22,
    sustain: true,
    sustainTargetDb: -4,
    sustainMaxGain: 14
  };

  const VOICE_EQ = {
    default:  { hp: 70,  vLow: 0,   vMidF: 1000, vMidG: 0,  vHigh: 0 },
    studio:   { hp: 80,  vLow: 4,   vMidF: 260,  vMidG: 3,  vHigh: 6 },
    girl:     { hp: 185, vLow: -20, vMidF: 1750, vMidG: 13, vHigh: 15 },
    anime:    { hp: 230, vLow: -24, vMidF: 2150, vMidG: 15, vHigh: 18 },
    chipmunk: { hp: 280, vLow: -28, vMidF: 2550, vMidG: 17, vHigh: 20 },
    monster:  { hp: 40,  vLow: 20,  vMidF: 340,  vMidG: 14, vHigh: -16 },
    villain:  { hp: 45,  vLow: 15,  vMidF: 440,  vMidG: 11, vHigh: -11 },
    demon:    { hp: 35,  vLow: 24,  vMidF: 270,  vMidG: 16, vHigh: -20 },
    robot:    { hp: 130, vLow: -6,  vMidF: 1150, vMidG: 17, vHigh: 9 },
    angel:    { hp: 150, vLow: -12, vMidF: 1450, vMidG: 9,  vHigh: 14 }
  };

  let currentCfg = { ...DEFAULTS };
  const activePipelines = new Set();
  const trackMap = new WeakMap();
  const processedTracks = new WeakSet();
  let mediaEl = null;
  let mediaGainVal = 0.85;

  const dbToLin = (db) => Math.pow(10, db / 20);

  function makeCurve(amount) {
    const k = Math.max(0.0001, amount * 85);
    const n = 2048;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = ((Math.PI + k) * x) / (Math.PI + k * Math.abs(x));
    }
    return curve;
  }

  function applySettings(p, raw) {
    if (!p || !p.ctx || p.ctx.state === 'closed') return;
    const t = p.ctx.currentTime;
    const isStudio = raw.enabled && raw.chapter === 'studio';
    const c = !raw.enabled
      ? { ...raw, gainDb: 0, loudness: 1, lowShelfDb: 0, presenceDb: 0, highShelfDb: 0, drive: 0, reverbEnabled: false, sustain: false }
      : isStudio
      ? { ...raw, gainDb: 3, loudness: 1.2, drive: 0.08, sustain: false }
      : raw;

    const vp = VOICE_EQ[raw.voicePreset] || VOICE_EQ.default;
    p.nodes.hp.frequency.setValueAtTime(raw.enabled ? vp.hp : 70, t);
    p.nodes.vLow.gain.setValueAtTime(raw.enabled ? vp.vLow : 0, t);
    p.nodes.vMid.frequency.setValueAtTime(vp.vMidF, t);
    p.nodes.vMid.gain.setValueAtTime(raw.enabled ? vp.vMidG : 0, t);
    p.nodes.vHigh.gain.setValueAtTime(raw.enabled ? vp.vHigh : 0, t);

    p.nodes.low.gain.setValueAtTime(c.lowShelfDb, t);
    p.nodes.pres.gain.setValueAtTime(c.presenceDb, t);
    p.nodes.high.gain.setValueAtTime(c.highShelfDb, t);
    p.nodes.loudness.gain.setValueAtTime(c.loudness, t);
    p.nodes.gain.gain.setValueAtTime(dbToLin(c.gainDb), t);
    p.nodes.saturator.curve = makeCurve(c.drive);
    p.nodes.limiter.threshold.setValueAtTime(c.limiterDb, t);

    if (!c.sustain) p.nodes.sustain.gain.setValueAtTime(1, t);

    // Strictly isolated Echo (Zero auto-echo when OFF!)
    p.nodes.echoDelay.delayTime.setValueAtTime(c.reverbDelay, t);
    p.nodes.echoFb.gain.setValueAtTime(c.reverbEnabled ? c.reverbFeedback : 0, t);
    p.nodes.echoSend.gain.setValueAtTime(c.reverbEnabled ? 1 : 0, t);
    p.nodes.echoWet.gain.setValueAtTime(c.reverbEnabled ? c.reverbWet : 0, t);
  }

  function rmsDb(analyser, buf) {
    analyser.getByteTimeDomainData(buf);
    let sum = 0;
    for (let i = 0; i < buf.length; i++) {
      const s = (buf[i] - 128) / 128;
      sum += s * s;
    }
    return 20 * Math.log10(Math.max(Math.sqrt(sum / buf.length), 0.00001));
  }

  // Fresh Per-Session Audio Pipeline with Constant Top-Volume Lock (Anti-Duck Sustain)
  function buildFreshPipeline(rawStream) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC || !rawStream || !rawStream.getAudioTracks().length) return rawStream;

    const ctx = new AC({ latencyHint: 'interactive' });
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});

    const source = ctx.createMediaStreamSource(rawStream);

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';

    const vLow = ctx.createBiquadFilter();
    vLow.type = 'lowshelf';
    vLow.frequency.value = 220;

    const vMid = ctx.createBiquadFilter();
    vMid.type = 'peaking';
    vMid.Q.value = 1.5;

    const vHigh = ctx.createBiquadFilter();
    vHigh.type = 'highshelf';
    vHigh.frequency.value = 3200;

    const low = ctx.createBiquadFilter();
    low.type = 'lowshelf';
    low.frequency.value = 180;

    const pres = ctx.createBiquadFilter();
    pres.type = 'peaking';
    pres.frequency.value = 3000;
    pres.Q.value = 1.4;

    const high = ctx.createBiquadFilter();
    high.type = 'highshelf';
    high.frequency.value = 5500;

    // Dual Stage Heavy Punch Compressor (Prevents voice drop/ducking)
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -24;
    comp.knee.value = 25;
    comp.ratio.value = 8;
    comp.attack.value = 0.001;
    comp.release.value = 0.04;

    const loudness = ctx.createGain();
    const gain = ctx.createGain();
    const saturator = ctx.createWaveShaper();
    saturator.oversample = '2x';

    const sustain = ctx.createGain();
    sustain.gain.value = 1;

    // Gated Echo Loop
    const echoSend = ctx.createGain();
    const echoDelay = ctx.createDelay(0.6);
    const echoFb = ctx.createGain();
    const echoWet = ctx.createGain();
    echoSend.connect(echoDelay);
    echoDelay.connect(echoFb);
    echoFb.connect(echoDelay);
    echoDelay.connect(echoWet);

    // Brickwall Top Limiter
    const limiter = ctx.createDynamicsCompressor();
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.0005;
    limiter.release.value = 0.02;

    const meter = ctx.createAnalyser();
    meter.fftSize = 512;

    const dst = ctx.createMediaStreamDestination();

    source.connect(hp);
    hp.connect(vLow);
    vLow.connect(vMid);
    vMid.connect(vHigh);
    vHigh.connect(low);
    low.connect(pres);
    pres.connect(high);
    high.connect(comp);
    comp.connect(loudness);
    loudness.connect(gain);
    gain.connect(saturator);
    saturator.connect(sustain);

    sustain.connect(limiter);
    sustain.connect(echoSend);
    echoWet.connect(limiter);
    limiter.connect(meter);
    meter.connect(dst);

    // Mix active Gallery Audio/Video sound directly into the call stream
    let mediaSrc = null;
    let mediaGain = null;
    if (mediaEl && !mediaEl.paused && typeof mediaEl.captureStream === 'function') {
      try {
        const mStream = mediaEl.captureStream();
        if (mStream.getAudioTracks().length) {
          mediaSrc = ctx.createMediaStreamSource(mStream);
          mediaGain = ctx.createGain();
          mediaGain.gain.value = mediaGainVal;
          mediaSrc.connect(mediaGain);
          mediaGain.connect(limiter);
        }
      } catch (_) {}
    }

    // Constant Top-Volume Anti-Duck Loop
    const meterBuf = new Uint8Array(meter.fftSize);
    let curSustain = 1;
    const sustainTimer = setInterval(() => {
      if (ctx.state === 'closed') return;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      if (!currentCfg.enabled || !currentCfg.sustain || currentCfg.chapter === 'studio') return;
      const db = rmsDb(meter, meterBuf);
      // Only boost when speaking (above -48 dB noise floor) so silence stays silent!
      if (db > -48 && db < currentCfg.sustainTargetDb) {
        const step = 1 + Math.min(0.8, Math.max(0.03, (currentCfg.sustainTargetDb - db) * 0.04));
        curSustain = Math.min(currentCfg.sustainMaxGain, curSustain * step);
      } else if (db >= currentCfg.sustainTargetDb) {
        curSustain = Math.max(1, curSustain * 0.88);
      } else {
        curSustain = 1;
      }
      try { sustain.gain.setTargetAtTime(curSustain, ctx.currentTime, 0.01); } catch (_) {}
    }, 55);

    const pipeline = {
      ctx,
      nodes: { hp, vLow, vMid, vHigh, low, pres, high, loudness, gain, saturator, sustain, echoSend, echoDelay, echoFb, echoWet, limiter, mediaGain }
    };
    applySettings(pipeline, currentCfg);
    activePipelines.add(pipeline);

    const outTrack = dst.stream.getAudioTracks()[0];
    const cleanup = () => {
      clearInterval(sustainTimer);
      activePipelines.delete(pipeline);
      rawStream.getAudioTracks().forEach((t) => { try { t.stop(); } catch (_) {} });
      try { ctx.close(); } catch (_) {}
    };

    if (outTrack) {
      processedTracks.add(outTrack);
      outTrack.addEventListener('ended', cleanup, { once: true });
    }
    rawStream.getAudioTracks().forEach((t) => t.addEventListener('ended', cleanup, { once: true }));

    return new MediaStream([
      ...(outTrack ? [outTrack] : []),
      ...rawStream.getVideoTracks()
    ]);
  }

  // 1. Hook getUserMedia (Disable browser AGC/ducking so volume never drops!)
  if (navigator.mediaDevices?.getUserMedia) {
    const origGUM = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async function (constraints) {
      let nextConstraints = constraints;
      if (currentCfg.enabled && constraints && typeof constraints === 'object' && constraints.audio) {
        const baseAudio = typeof constraints.audio === 'object' ? constraints.audio : {};
        nextConstraints = {
          ...constraints,
          audio: {
            ...baseAudio,
            autoGainControl: false,
            googAutoGainControl: false,
            googAutoGainControl2: false
          }
        };
      }
      let raw;
      try { raw = await origGUM(nextConstraints); }
      catch (_) { raw = await origGUM(constraints); }

      if (!currentCfg.enabled || !raw || !raw.getAudioTracks().length) return raw;
      return buildFreshPipeline(raw);
    };
  }

  // 2. Hook RTCPeerConnection + 512kbps Opus Bitrate Lock for WhatsApp Calls
  function boostSdp(sdp) {
    if (typeof sdp !== 'string' || !sdp.includes('m=audio')) return sdp;
    return sdp
      .replace(/a=fmtp:111 ([^\r\n]*)/g, '$&;maxaveragebitrate=512000;usedtx=0;useinbandfec=1')
      .replace(/b=AS:\d+/g, 'b=AS:512');
  }

  const PC = window.RTCPeerConnection || window.webkitRTCPeerConnection;
  if (PC?.prototype && !PC.prototype.__lbApexPatched) {
    const origAddTrack = PC.prototype.addTrack;
    PC.prototype.addTrack = function (track, ...streams) {
      if (currentCfg.enabled && track?.kind === 'audio' && !processedTracks.has(track)) {
        let mod = trackMap.get(track);
        if (!mod || mod.readyState === 'ended') {
          const s = buildFreshPipeline(new MediaStream([track]));
          mod = s.getAudioTracks()[0] || track;
          trackMap.set(track, mod);
        }
        const sender = origAddTrack.call(this, mod, new MediaStream([mod]));
        try {
          const p = sender.getParameters();
          if (p?.encodings?.length) {
            p.encodings[0].maxBitrate = 512000;
            p.encodings[0].dtx = false;
            sender.setParameters(p).catch(() => {});
          }
        } catch (_) {}
        return sender;
      }
      return origAddTrack.apply(this, [track, ...streams]);
    };

    const origOffer = PC.prototype.createOffer;
    PC.prototype.createOffer = function (...args) {
      return origOffer.apply(this, args).then((o) => o ? new RTCSessionDescription({ type: o.type, sdp: boostSdp(o.sdp) }) : o);
    };
    const origAnswer = PC.prototype.createAnswer;
    PC.prototype.createAnswer = function (...args) {
      return origAnswer.apply(this, args).then((a) => a ? new RTCSessionDescription({ type: a.type, sdp: boostSdp(a.sdp) }) : a);
    };
    PC.prototype.__lbApexPatched = true;
  }

  // 3. Receive Live Settings & Gallery Media Commands from Popup
  window.addEventListener('message', (e) => {
    if (e.source !== window || !e.data) return;
    if (e.data.type === 'LB_APEX_CFG') {
      currentCfg = { ...DEFAULTS, ...e.data.payload };
      for (const p of activePipelines) applySettings(p, currentCfg);
    } else if (e.data.type === 'LB_MEDIA_CMD') {
      const cmd = e.data.cmd;
      if (cmd === 'LOAD') {
        if (!mediaEl) { mediaEl = document.createElement('video'); mediaEl.loop = true; mediaEl.playsInline = true; }
        mediaEl.src = e.data.url;
        mediaEl.play().catch(() => {});
      } else if (cmd === 'TOGGLE' && mediaEl) {
        if (mediaEl.paused) mediaEl.play().catch(() => {});
        else mediaEl.pause();
      } else if (cmd === 'STOP' && mediaEl) {
        mediaEl.pause();
        mediaEl.removeAttribute('src');
      } else if (cmd === 'VOL') {
        mediaGainVal = Number(e.data.vol) || 0.85;
        if (mediaEl) mediaEl.volume = Math.min(1, mediaGainVal);
      }
    }
  });

  window.postMessage({ type: 'LB_APEX_READY' }, '*');
})();
                                             
