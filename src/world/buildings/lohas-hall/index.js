/** 樂活館。彩窗長立面朝八德道，玻璃低翼與開放柱廊位於正門一端。 */
import { scene } from '../../../core/engine.js';
import { toon } from '../../../render/kit.js';
import { boxC } from '../../../core/collision.js';
import { defineBuilding } from '../../registry.js';
import { createLohasHall } from './model.js';
import { LOHAS, localHeightAt, localCollisionBoxes, localExcludesGrass } from './layout.js';
import { FK, acUnit, downpipe, roof, wall } from '../../facade-kit.js';

function build() {
  const model = createLohasHall({ materialFactory: toon });
  model.position.set(LOHAS.x, 0, LOHAS.z);
  scene.add(model);
  for (const [x0, x1, z0, z1] of localCollisionBoxes()) boxC(LOHAS.x + x0, LOHAS.x + x1, LOHAS.z + z0, LOHAS.z + z1);
  buildDetails();
}

/** 屋頂與背面沒有照片依據，只放一般校舍常見的設備；照片有的立面維持模型原樣。 */
function buildDetails() {
  const { x, z } = LOHAS, T = { x, z, th: 0 }, O = { T, color: '#edeee7', cap: '#d8dfd8' };
  roof({ ...O, x0: -13, x1: 8.5, z0: -5, z1: 5, y: 12.54, parapet: 0.55, coat: FK.coat, items: ['hut', 'tank', 'tank', 'acs', 'acs', 'pipes', 'vent', 'vent', 'vent'] });
  roof({ ...O, x0: 8.5, x1: 13, z0: -5.55, z1: 5, y: 15.64, parapet: 0.45, coat: FK.coatGray, items: ['tank', 'antenna', 'vent'] });
  roof({ ...O, x0: -20.5, x1: -13, z0: -4.8, z1: 4.8, y: 9.4, parapet: 0, coat: FK.coatGray, items: ['acs', 'vent', 'pipes'] });
  const B = wall(x - 2.25, z + 5, 21.5, 0, 12.4, '+z'), R = wall(x + 10.75, z + 5, 4.5, 0, 15.5, '+z');
  [-10.4, -3.4, 3.6, 10.4].forEach(u => downpipe(B, u)); downpipe(R, 1.9);
  [-8.5, -5.5, -0.5, 4.5, 7.5].forEach((u, i) => acUnit(B, u, i % 2 ? 6 : 3.4));
}

export default defineBuilding({
  id: 'lohas-hall',
  name: '樂活館',
  build,
  heightAt(x, z) { return localHeightAt(x - LOHAS.x, z - LOHAS.z); },
  excludeGrassAt(x, z) { return localExcludesGrass(x - LOHAS.x, z - LOHAS.z); },
  zones: [{ priority: 75, test: p => p.x > LOHAS.x + LOHAS.wingLeft - 1 && p.x < LOHAS.x + 14 && p.z > LOHAS.z - 7.2 && p.z < LOHAS.z + 5.8 ? '樂活館' : null }],
  map: [
    { x: LOHAS.x, z: LOHAS.z, w: LOHAS.width, d: LOHAS.depth, color: '#e6e9e2', label: '樂活館' },
    { x: LOHAS.x + (LOHAS.wingLeft + LOHAS.wingRight) / 2, z: LOHAS.z, w: LOHAS.wingRight - LOHAS.wingLeft, d: LOHAS.wingBack - LOHAS.wingFront, color: '#5f8888' },
  ],
});
