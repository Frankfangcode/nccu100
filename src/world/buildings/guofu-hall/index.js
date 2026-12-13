/** 果夫樓，參照校史館 2025 年正門照。四維道西側，入口朝向噴水池。 */
import { basic, vText } from '../../../render/kit.js';
import { courtyard } from '../../siwei-court.js';
import { defineBuilding } from '../../registry.js';

const SIDE = 1;
const entrance = {
  name: '果夫樓', stone: '#a8a399', cap: '#787671',
  bays: [1.36, 2.62, 1.36], piers: .28, divisions: [2, 4, 2],
  sill: 3.68, head: 5.95, top: 7.48,
  lobby({ solid, sheet, metal, dark, stone, glass }) {
    // 兩道門框之間留一段可由側面看見的暗廊，最裡面是布告欄。
    solid(0, 1.46, 1.71, 2.62, 2.74, .12, '#1f2630');
    solid(0, 1.57, 1.63, 1.48, .92, .07, dark);
    for (let i = -1; i <= 1; i++) solid(i * .4, 1.62, 1.588, .31, .5, .028, '#827d70');
    solid(0, .105, .87, 1.58, .022, 1.51, dark);
    solid(0, 2.5, .7, 2.45, .34, .08, dark);
    for (const sign of [-1, 1]) {
      solid(sign * 1.3, 1.44, .88, .33, 2.81, 1.18, stone, .014);
      solid(sign * 2.06, .61, 1.18, 1.26, 1.15, 1.24, stone);
      sheet(sign * 2.06, 1.97, .58, 1.24, 1.67, glass);
      solid(sign * 2.06, 2.28, .53, 1.28, .052, .1, metal);
      solid(sign * 2.06, 1.98, .54, .05, 1.61, .1, metal);
      solid(sign * 2.06, 1.17, .54, 1.25, .08, .15, metal);
      solid(sign * .92, 1.31, .72, .46, 2.41, .18, dark);
      for (const u of [.68, 1.11]) solid(sign * u, 1.45, .52, .065, 2.71, .17, metal);
      for (let i = 0; i < 7; i++) solid(sign * .9, .16 + .43 * i, .55, .47, .042, .15, metal);
      solid(sign * .92, 1.28, .608, .3, .33, .034, '#c7c2ad');
      solid(sign * .61, 1.15, .48, .034, .88, .065, metal);
      solid(sign * 1.3, 1.92, .255, .29, 1.01, .058, '#b48e55');
      const label = sign < 0 ? '心理學系' : '應用數學系';
      const map = vText(label, '#3b3127', 'bold 65px serif', 88, 80);
      sheet(sign * 1.3, 1.92, .218, .255, .95, basic({ map, transparent: true }));
    }
    for (const y of [2.35, 2.74]) solid(0, y, .52, 2.28, .065, .17, metal);
  },
};

export default defineBuilding({
  id: 'guofu-hall',
  name: '果夫樓',
  build: () => courtyard(SIDE, entrance),
  zones: [{ priority: 65, test: p => (Math.abs(p.x - SIDE * 25) < 5 && p.z < -12 && p.z > -53) ? '果夫樓' : null }],
  map: [{ x: 28, z: -32, w: 6, d: 35, color: '#b9cfae', label: '果夫樓' }],
});
