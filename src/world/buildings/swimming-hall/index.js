/** 游泳館。照片造型的明亮卡通版，入口朝向法學院。 */
import { scene } from '../../../core/engine.js';
import { toon } from '../../../render/kit.js';
import { boxC } from '../../../core/collision.js';
import { FK, acUnit, awning, detail, downpipe, roof, wall } from '../../facade-kit.js';
import { defineBuilding } from '../../registry.js';
import { createSwimmingHall } from './model.js';
import { SWIM, localHeightAt, localCollisionBoxes } from './layout.js';
import { R, buildInterior, interiorClamp, interiorHeight, interiorLight, interiorZone, updateInterior } from './interior.js';

// 外面的門：入口平台上（世界座標）
const DOOR_X = SWIM.x + SWIM.entranceX, DOOR_Z = SWIM.z + SWIM.entranceBack;

/** 外觀細節：兩片屋頂的設備、背面與左側的窗、落水管、正面牆邊小物。模型本身（model.js）不動。 */
function addDetails() {
  const T = { x: SWIM.x, z: SWIM.z, th: 0 }, CREAM = '#efeadb', TRIM = '#d2d8d1', DARK = '#4b555b';
  /* 屋頂：高館（頂面 10.63）放天窗、太陽能板；前棟（頂面 8.94）放空調與管線 */
  roof({ x0: -13.3, x1: 13.3, z0: -7.27, z1: 3.27, y: 10.63, T, parapet: 0.3, color: TRIM, cap: CREAM, coat: FK.coatGray,
    items: ['skylight', 'skylight', 'skylight', 'solar', 'solar', 'solar', 'tank', 'vent', 'vent', 'vent', 'vent', 'pipes'] });
  roof({ x0: -13.3, x1: 13.3, z0: 3.3, z1: 7.27, y: 8.94, T, parapet: 0.35, color: TRIM, cap: CREAM, coat: FK.coat, items: ['acs', 'acs', 'acs', 'pipes', 'vent', 'vent', 'garden'] });
  /* 正面長窗帶的直向分隔板 */
  detail(() => { const F = wall(0, 7.03, 25.2, 5.15, 7.35, '+z', T); for (let i = 1; i < 8; i++) F.box(-12.6 + 25.2 * i / 8, 6.25, 0.11, 0.14, 2.2, 0.22, CREAM, true); });
  /* 背面與左側下層：窗、雨遮、後門、冷氣、落水管 */
  const back = wall(0, -7, 26, 0, 10.2, '-z', T), left = wall(-13, -2, 10, 0, 10.2, '-x', T);
  detail(() => {
    const win = (W, u) => { W.box(u, 3, 0.04, 2.2, 1.4, 0.06, DARK); W.box(u, 3, 0.08, 2, 1.2, 0.04, '#a9c9d4'); W.box(u, 3, 0.11, 0.08, 1.2, 0.03, CREAM); W.box(u, 3.82, 0.22, 2.5, 0.1, 0.44, CREAM, true); W.box(u, 2.24, 0.12, 2.3, 0.09, 0.24, TRIM); };
    [-9, -5, 3, 7, 11].forEach(u => win(back, u));
    [-2.8, 2.8].forEach(u => win(left, u));
    back.box(-1, 2.06, 0.05, 1.6, 2.2, 0.08, FK.door); back.box(-0.6, 2, 0.11, 0.08, 0.3, 0.05, FK.steel);
  });
  awning(back, -1, 3.45, 2.4, 1, CREAM);
  [-7, 5, 9].forEach(u => acUnit(back, u, 1.55));
  [-12.6, 12.6].forEach(u => downpipe(back, u, 0.9, 10.2));
  downpipe(left, -4.6, 0.9, 10.2); downpipe(left, 4.6, 0.9, 10.2);
  /* 正面右側牆邊：公佈欄、長椅、花台（不加碰撞，只貼著牆） */
  detail(() => {
    const F = wall(0, 7.1, 26, 0, 3, '+z', T);
    F.box(5.9, 2.0, 0.06, 1.9, 1.3, 0.08, FK.door, true, 0.02); F.box(5.9, 2.0, 0.11, 1.7, 1.1, 0.03, FK.frame);
    [[5.4, '#65ace0'], [5.9, '#e8c547'], [6.4, '#ef9255']].forEach(([u, c]) => F.box(u, 2.05, 0.135, 0.4, 0.6, 0.02, c));
    F.box(8.2, 0.45, 0.42, 2, 0.1, 0.45, '#a57a4f', true, 0.015); [-0.8, 0.8].forEach(d => F.box(8.2 + d, 0.2, 0.42, 0.1, 0.4, 0.4, DARK)); F.box(8.2, 0.85, 0.16, 2, 0.3, 0.08, '#a57a4f', true);
    F.box(11.1, 0.3, 0.45, 2.2, 0.6, 0.7, FK.concrete, true, 0.02); [-0.65, 0, 0.65].forEach(d => F.box(11.1 + d, 0.75, 0.45, 0.55, 0.4, 0.5, FK.plant, true));
  });
}

function build() {
  const model = createSwimmingHall({ materialFactory: toon });
  model.position.set(SWIM.x, 0, SWIM.z);
  scene.add(model);
  for (const [x0, x1, z0, z1] of localCollisionBoxes()) boxC(SWIM.x + x0, SWIM.x + x1, SWIM.z + z0, SWIM.z + z1);
  addDetails();
}

export default defineBuilding({
  id: 'swimming-hall',
  name: '游泳館',
  build,
  heightAt(x, z) { return localHeightAt(x - SWIM.x, z - SWIM.z); },
  zones: [{ priority: 75, test: p => Math.abs(p.x - SWIM.x) < 14 && p.z > SWIM.z - 8 && p.z < SWIM.z + 11.8 ? '游泳館' : null }],
  map: [{ x: SWIM.x, z: SWIM.z, w: SWIM.width, d: SWIM.depth, color: '#d9cbb0', label: '游泳館' }],
  // 室內：大廳和櫃檯 → 左右更衣室 → 泳池大廳（interior.js）。能不能下水由 systems/swimming 決定
  interior: {
    build: buildInterior,
    update: updateInterior,
    light: interiorLight,
    background: '#cfe6ef',
    entrance: { x: DOOR_X, z: DOOR_Z + 0.9, r: 2.4, label: '進入游泳館' },
    spawn: { x: 0, z: R.z1 - 5, yaw: 0, pitch: 0.25, face: Math.PI },
    exit: { x: 0, z: R.z1 - 0.6, r: 2.2, label: '離開游泳館' },
    returnTo: { x: DOOR_X, z: DOOR_Z + 1.9, yaw: 0, pitch: 0.3, face: 0 },
    bounds: { x0: R.x0 + 0.5, x1: R.x1 - 0.5, z0: R.z0 + 0.5, z1: R.z1 - 0.5 },
    camera: { x0: R.x0 + 0.4, x1: R.x1 - 0.4, z0: R.z0 + 0.4, z1: R.z1 - 0.2, ceil: 8, maxDist: 6.5 },
    heightAt: interiorHeight,
    zone: interiorZone,
    clamp: interiorClamp,
  },
});
