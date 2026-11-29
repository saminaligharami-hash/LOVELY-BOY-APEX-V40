// LOVELY BOY • APEX V40 — Live Storage & Engine Bridge | Creator: Lovely Boy
(() => {
  if (window.__lbApexBridgeReady) return;
  window.__lbApexBridgeReady = true;

  const EXT = globalThis.browser ?? globalThis.chrome;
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

  function inject() {
    try {
      const s = document.createElement('script');
      s.src = EXT.runtime.getURL('injector.js');
      s.onload = () => s.remove();
      (document.head || document.documentElement).appendChild(s);
    } catch (_) {}
  }

  function pushConfig(cfg) {
    window.postMessage({ type: 'LB_APEX_CFG', payload: { ...DEFAULTS, ...(cfg || {}) } }, '*');
  }

  function syncFromStorage() {
    try {
      EXT.storage.local.get('lbApexConfig', (res) => {
        pushConfig(res?.lbApexConfig || DEFAULTS);
      });
    } catch (_) {
      pushConfig(DEFAULTS);
    }
  }

  window.addEventListener('message', (e) => {
    if (e.source === window && e.data?.type === 'LB_APEX_READY') syncFromStorage();
  });

  if (EXT?.storage?.onChanged) {
    EXT.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes.lbApexConfig) {
        pushConfig(changes.lbApexConfig.newValue);
      }
    });
  }

  if (document.documentElement) inject();
  else document.addEventListener('DOMContentLoaded', inject, { once: true });
})();
