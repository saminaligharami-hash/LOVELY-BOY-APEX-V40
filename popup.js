// LOVELY BOY • APEX V40 — Auto-Sync Presets, Media Player & Passkey Generator | Creator: Lovely Boy
(() => {
  const EXT = globalThis.browser ?? globalThis.chrome;
  const MASTER_PASS = 'SAMIN@2026';
  const KEY_STORE = 'lb_apex_v40_key';

  const state = {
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

  function makeKey(pwd) {
    if ((pwd || '').trim() !== MASTER_PASS) return null;
    const a = Math.random().toString(36).substring(2, 6).toUpperCase();
    const b = Date.now().toString(36).slice(-4).toUpperCase() + Math.random().toString(36).substring(2, 6).toUpperCase();
    return `LB-${a}-${b}`;
  }

  function saveAndPush(patch) {
    Object.assign(state, patch);
    try { EXT.storage.local.set({ lbApexConfig: state }); } catch (_) {}
  }

  function sendToWhatsAppTab(msg) {
    try {
      EXT.tabs.query({ url: 'https://web.whatsapp.com/*' }, (tabs) => {
        (tabs || []).forEach((t) => {
          if (EXT.scripting?.executeScript) {
            EXT.scripting.executeScript({
              target: { tabId: t.id },
              func: (m) => window.postMessage(m, '*'),
              args: [msg]
            }).catch(() => {});
          }
        });
      });
    } catch (_) {}
  }

  function syncSlidersUI() {
    ['gainDb', 'loudness', 'lowShelfDb', 'highShelfDb', 'sustainTargetDb', 'sustainMaxGain', 'reverbWet', 'reverbFeedback'].forEach((k) => {
      const el = document.getElementById(`s-${k}`);
      const lbl = document.getElementById(`v-${k}`);
      if (el) el.value = state[k];
      if (lbl) lbl.textContent = state[k];
    });
    document.getElementById('s-reverbEnabled').checked = Boolean(state.reverbEnabled);
    document.getElementById('s-sustain').checked = Boolean(state.sustain);
    document.getElementById('enabled').checked = Boolean(state.enabled);
  }

  // Unlock Check
  const savedKey = localStorage.getItem(KEY_STORE);
  if (savedKey && /^LB-[A-Z0-9]{4}-[A-Z0-9]{8}$/.test(savedKey)) {
    document.getElementById('lockBox').hidden = true;
    document.getElementById('appBox').hidden = false;
  }

  document.getElementById('outGenBtn').addEventListener('click', () => {
    const k = makeKey(document.getElementById('outPwd').value);
    document.getElementById('outRes').textContent = k || '❌ Wrong Master Password!';
    if (k) document.getElementById('keyInput').value = k;
  });

  document.getElementById('unlockBtn').addEventListener('click', () => {
    const k = (document.getElementById('keyInput').value || '').trim().toUpperCase();
    if (/^LB-[A-Z0-9]{4}-[A-Z0-9]{8}$/.test(k)) {
      localStorage.setItem(KEY_STORE, k);
      document.getElementById('lockBox').hidden = true;
      document.getElementById('appBox').hidden = false;
      saveAndPush({});
    } else {
      document.getElementById('outRes').textContent = '❌ Invalid Serial Key!';
    }
  });

  document.getElementById('inGenBtn').addEventListener('click', () => {
    const k = makeKey(document.getElementById('inPwd').value);
    document.getElementById('inRes').textContent = k || '❌ Wrong Master Password!';
  });

  try {
    EXT.storage.local.get('lbApexConfig', (res) => {
      if (res?.lbApexConfig) {
        Object.assign(state, res.lbApexConfig);
        syncSlidersUI();
      }
    });
  } catch (_) {}

  document.getElementById('enabled').addEventListener('change', (e) => saveAndPush({ enabled: e.target.checked }));

  const ch1Btn = document.getElementById('ch1Btn'), ch2Btn = document.getElementById('ch2Btn');
  const ch1Box = document.getElementById('ch1Box'), ch2Box = document.getElementById('ch2Box');

  ch2Btn.addEventListener('click', () => {
    ch2Btn.classList.add('active'); ch1Btn.classList.remove('active');
    ch2Box.hidden = false; ch1Box.hidden = true;
    saveAndPush({ chapter: 'fight' });
  });

  ch1Btn.addEventListener('click', () => {
    ch1Btn.classList.add('active'); ch2Btn.classList.remove('active');
    ch1Box.hidden = false; ch2Box.hidden = true;
    saveAndPush({ chapter: 'studio' });
  });

  document.querySelectorAll('.vp').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('.vp').forEach((x) => x.classList.remove('active'));
    b.classList.add('active');
    saveAndPush({ voicePreset: b.getAttribute('data-vp') });
  }));

  const PRESETS = {
    monster: { gainDb: 26, loudness: 6.5, lowShelfDb: 14, highShelfDb: 8, sustain: true, sustainTargetDb: -3, sustainMaxGain: 16, reverbEnabled: false, voicePreset: 'monster' },
    studio:  { gainDb: 12, loudness: 2.5, lowShelfDb: 4,  highShelfDb: 7, sustain: true, sustainTargetDb: -6, sustainMaxGain: 8,  reverbEnabled: false, voicePreset: 'studio' },
    echo:    { gainDb: 18, loudness: 3.8, reverbEnabled: true, reverbWet: 0.35, reverbFeedback: 0.42 },
    bass:    { gainDb: 22, loudness: 5.2, lowShelfDb: 18, highShelfDb: 3, sustain: true, sustainTargetDb: -4, sustainMaxGain: 14, reverbEnabled: false }
  };

  document.querySelectorAll('.fp').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('.fp').forEach((x) => x.classList.remove('active'));
    b.classList.add('active');
    const p = PRESETS[b.getAttribute('data-fp')];
    if (p) {
      saveAndPush({ chapter: 'fight', ...p });
      syncSlidersUI();
    }
  }));

  ['gainDb', 'loudness', 'lowShelfDb', 'highShelfDb', 'sustainTargetDb', 'sustainMaxGain', 'reverbWet', 'reverbFeedback'].forEach((k) => {
    const el = document.getElementById(`s-${k}`);
    if (!el) return;
    el.addEventListener('input', () => {
      const val = parseFloat(el.value);
      document.getElementById(`v-${k}`).textContent = val;
      saveAndPush({ [k]: val });
    });
  });

  document.getElementById('s-reverbEnabled').addEventListener('change', (e) => saveAndPush({ reverbEnabled: e.target.checked }));
  document.getElementById('s-sustain').addEventListener('change', (e) => saveAndPush({ sustain: e.target.checked }));

  // Gallery Audio & Video Player
  const mediaFile = document.getElementById('mediaFile');
  const vidPreview = document.getElementById('vidPreview');

  document.getElementById('pickMediaBtn').addEventListener('click', () => mediaFile.click());
  mediaFile.addEventListener('change', (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const url = URL.createObjectURL(f);
    if (f.type.startsWith('video/')) {
      vidPreview.src = url;
      vidPreview.style.display = 'block';
      vidPreview.play().catch(() => {});
    } else {
      vidPreview.style.display = 'none';
    }
    sendToWhatsAppTab({ type: 'LB_MEDIA_CMD', cmd: 'LOAD', url });
  });

  document.getElementById('playMediaBtn').addEventListener('click', () => {
    if (vidPreview.src) { if (vidPreview.paused) vidPreview.play(); else vidPreview.pause(); }
    sendToWhatsAppTab({ type: 'LB_MEDIA_CMD', cmd: 'TOGGLE' });
  });

  document.getElementById('stopMediaBtn').addEventListener('click', () => {
    vidPreview.pause();
    vidPreview.removeAttribute('src');
    vidPreview.style.display = 'none';
    sendToWhatsAppTab({ type: 'LB_MEDIA_CMD', cmd: 'STOP' });
  });

  document.getElementById('s-mvol').addEventListener('input', (e) => {
    const v = parseInt(e.target.value, 10);
    document.getElementById('v-mvol').textContent = v;
    vidPreview.volume = v / 100;
    sendToWhatsAppTab({ type: 'LB_MEDIA_CMD', cmd: 'VOL', vol: v / 100 });
  });
})();
     
