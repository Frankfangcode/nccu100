/** 遠看版是照哪一版的模型做的：每張地圖記來源檔案的雜湊。模型改了卻沒重跑，npm run check 會提醒（只提醒，不擋）。 */
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto';

const FILE = 'src/world/far/stamp.json', B = 'src/world/buildings';
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const usable = f => /\.(js|json)$/.test(f) && !/\.test\.|[\\/]tests?[\\/]|[\\/]photos[\\/]|interior/.test(f);
/** 每張地圖的模型在哪些檔案裡 */
export function sources(root) {
  const at = d => walk(path.join(root, d)).filter(usable).map(f => path.relative(root, f).split(path.sep).join('/')), builds = fs.readdirSync(path.join(root, B)).filter(n => fs.statSync(path.join(root, B, n)).isDirectory());
  return { downhill: [...builds.filter(n => !/^(uphill-|dah-hsian)/.test(n)).flatMap(n => at(`${B}/${n}`)), ...at('src/world/terrain'), 'src/world/vegetation.js', 'src/world/layout.js', 'src/world/props.js', 'src/world/lots.js', 'src/world/parked-cars.js'], teaching: at(`${B}/uphill-teaching`), dorm: at(`${B}/uphill-campus`).filter(f => !/taipei-view|fireworks|day-night|zone-names/.test(f)) };
}
const digest = (root, files) => { const h = createHash('sha256'); for (const f of [...files].sort()) { h.update(f + '\0'); h.update(fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n')); } return h.digest('hex').slice(0, 16); };
export const digests = root => Object.fromEntries(Object.entries(sources(root)).map(([k, f]) => [k, digest(root, f)]));
/** 檔案內容的雜湊，接在下載網址後面：內容一變網址就變，瀏覽器不會拿到舊的 */
export const contents = root => Object.fromEntries(Object.keys(sources(root)).map(k => [k, createHash('sha256').update(fs.readFileSync(path.join(root, 'public/far', k + '.bin'))).digest('hex').slice(0, 12)]));
export function stamp(root, size) { fs.writeFileSync(path.join(root, FILE), JSON.stringify({ note: '由 scripts/far-bake.mjs 產生，請勿手改', from: digests(root), file: contents(root), size }, null, 2) + '\n'); }
/** 沒重跑的地圖名稱。檔案不在就回傳 null */
export function stale(root) { try { const { from } = JSON.parse(fs.readFileSync(path.join(root, FILE), 'utf8')), now = digests(root); return Object.keys(now).filter(k => now[k] !== from[k]); } catch { return null; } }
