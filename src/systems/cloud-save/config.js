// OAuth 網頁用戶端 ID 是公開識別碼。前端不使用 client secret。
export const validClientId = id => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,180}\.apps\.googleusercontent\.com$/.test(id);
const origin = typeof location === 'undefined' ? null : location;
const query = new URLSearchParams(origin?.search);
const localhost = ['localhost', '127.0.0.1', '[::1]'].includes(origin?.hostname);
// 正式站的公開 OAuth Web ID。預覽、分站與本機不使用正式專案。
const productionId = '623885882585-2h2d1c7rk47jehoap64h3sot39fhnk6h.apps.googleusercontent.com';
const production = origin?.origin === 'https://play.gaiacraft.tw' && ['/', '/index.html'].includes(origin.pathname);
export const previewEnabled = localhost && query.get('savePreview') === '1';
const setup = localhost && query.get('googleSave') === '1';
const setting = 'nccu100.google.web-client';
let id = production ? productionId : localhost ? import.meta.env?.VITE_GOOGLE_CLIENT_ID?.trim() : '';
if (setup && !validClientId(id)) {
  try { id = sessionStorage.getItem(setting); } catch { /* 訪客仍可遊玩 */ }
}
export const clientId = validClientId(id) && (production || id !== productionId) ? id : '';
export const googleEnabled = !previewEnabled && (setup || !!clientId);
export const savesEnabled = !query.has('actorTools') && (googleEnabled || previewEnabled);
export function configureLocalClient(value) {
  if (!setup || !validClientId(value) || value === productionId) throw new Error('請使用獨立的測試用戶端');
  sessionStorage.setItem(setting, value);
}
