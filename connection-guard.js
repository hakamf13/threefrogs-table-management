/* Staging-only bridge guard. No URL query/local-storage overrides or prod fallback. */
(function () {
  'use strict';
  const expectedUrl = 'https://jiqxozpdprqlhwdvicnr.supabase.co';
  const candidate = window.PTC_BUILD_CONFIG;
  const config = candidate && candidate.version === 1 &&
    candidate.environment === 'staging' && candidate.url === expectedUrl &&
    typeof candidate.key === 'string' &&
    /^sb_publishable_[A-Za-z0-9_-]{20,180}$/.test(candidate.key)
    ? Object.freeze({url: expectedUrl, key: candidate.key}) : null;
  Object.defineProperty(window, 'PTCBridge', {
    configurable:false, writable:false,
    value:Object.freeze({
      requireReady() {
        if (config && typeof window.supabase?.createClient === 'function') return config;
        document.body.replaceChildren();
        const box = document.createElement('main');
        box.style.cssText = 'max-width:540px;margin:12vh auto;padding:24px;background:white;border-radius:16px;color:#23382b;font:16px system-ui;line-height:1.6';
        box.setAttribute('role','alert');
        const h = document.createElement('h1');
        h.textContent = 'Koneksi staging diblokir';
        const p = document.createElement('p');
        p.textContent = 'Belum ada konfigurasi build staging yang valid. Tidak ada koneksi database atau login yang dijalankan. Hubungi admin.';
        box.append(h,p);document.body.append(box);
        throw Error('PTC_BRIDGE_BLOCKED');
      }
    })
  });
  // Do not expose the mutable build object after validation.
  delete window.PTC_BUILD_CONFIG;
})();
