// 訪客不需要載入 Google。登入介面開啟時先載入，下一次點擊才能直接開授權視窗。
const SDK = 'https://accounts.google.com/gsi/client';
const SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const ready = () => typeof globalThis.google?.accounts?.oauth2?.initTokenClient === 'function';
const failure = code => Object.assign(new Error(code), { code });
let loading;

export function loadGoogle() {
  if (loading) return loading;
  if (ready()) return Promise.resolve();
  if (!globalThis.document?.head) return Promise.reject(failure('network'));
  loading = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const timeout = setTimeout(() => finish(false), 15000);
    function finish(ok) {
      clearTimeout(timeout);
      script.onload = script.onerror = null;
      if (ok) resolve();
      else {
        script.remove();
        reject(failure('network'));
      }
    }
    script.async = true;
    script.onload = () => finish(ready());
    script.onerror = () => finish(false);
    try {
      script.src = SDK;
      document.head.append(script);
    } catch { finish(false); }
  }).finally(() => { loading = undefined; });
  return loading;
}

// 每次授權各自擁有回呼。只回傳當次權杖與到期日，不留存回應或轉發 Google 錯誤內容。
export function authorize(clientId) {
  return new Promise((resolve, reject) => {
    if (typeof clientId !== 'string' || !/^[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(clientId)) {
      return reject(failure('config'));
    }
    if (!ready()) return reject(failure('network'));
    let settled = false;
    const timeout = setTimeout(() => finish('auth'), 120000);
    function finish(code, result) {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      if (code) reject(failure(code));
      else resolve(result);
    }
    function callback(response) {
      if (settled) return;
      if (response?.error === 'access_denied') return finish('denied');
      if (['invalid_client', 'unauthorized_client', 'invalid_scope'].includes(response?.error)) return finish('config');
      const token = response?.access_token;
      if (response?.error || typeof token !== 'string' || !token || /\s/.test(token)) return finish('auth');
      if (typeof response.scope !== 'string' || !response.scope.split(/\s+/).includes(SCOPE)) return finish('denied');
      const seconds = Number(response.expires_in);
      const expiresAt = Date.now() + seconds * 1000;
      if (!Number.isSafeInteger(seconds) || seconds <= 0 || !Number.isSafeInteger(expiresAt)) return finish('auth');
      finish(null, { token, expiresAt });
    }
    try {
      const client = globalThis.google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: SCOPE,
        include_granted_scopes: false,
        prompt: 'select_account',
        callback,
        error_callback: error => finish(['popup_failed_to_open', 'popup_closed'].includes(error?.type) ? 'popup' : 'auth'),
      });
      client.requestAccessToken();
    } catch { finish('auth'); }
  });
}
