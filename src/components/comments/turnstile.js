// Loads Cloudflare Turnstile once and renders invisible-unless-needed widgets.
const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
// Cloudflare's "always passes" test key, for local dev only. A production build without
// PUBLIC_TURNSTILE_SITE_KEY gets no key, so the form shows a load error instead of failing every post.
export const SITE_KEY = import.meta.env.PUBLIC_TURNSTILE_SITE_KEY
  || (import.meta.env.DEV ? '1x00000000000000000000AA' : undefined);

let loading;

function loadScript() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = SCRIPT_URL;
      script.async = true;
      script.onload = () => resolve(window.turnstile);
      script.onerror = () => { loading = null; reject(new Error('Turnstile failed to load')); };
      document.head.appendChild(script);
    });
  }
  return loading;
}

// Renders a widget into `el`. Returns { reset, remove }.
export async function renderTurnstile(el, { onToken, onExpire }) {
  if (!SITE_KEY) throw new Error('PUBLIC_TURNSTILE_SITE_KEY is not set');
  const turnstile = await loadScript();
  const id = turnstile.render(el, {
    sitekey: SITE_KEY,
    appearance: 'interaction-only',
    callback: onToken,
    'expired-callback': onExpire,
    'error-callback': onExpire,
    'refresh-expired': 'auto',
  });
  return {
    reset: () => turnstile.reset(id),
    remove: () => turnstile.remove(id),
  };
}
