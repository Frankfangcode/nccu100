/** 志希樓，依校史館藏正面照。五組等寬窗、退縮三組紅門。 */
import { courtyard } from '../../siwei-court.js';
import { defineBuilding } from '../../registry.js';

const SIDE = -1;
const entrance = {
  name: '志希樓', stone: '#d2c8b7', cap: '#b5ac9b',
  bays: Array(5).fill(5.34 / 5), piers: .14, divisions: Array(5).fill(3),
  sill: 3.64, head: 5.86, top: 7.24,
  lobby({ solid, metal, dark, stone }) {
    const red = '#994835';
    // 透過門廊側牆看見短邊通風窗。三對木門各有獨立氣窗和兩道弧形拉手。
    solid(0, 1.41, 1.64, 3.66, 2.7, .22, dark);
    for (const sign of [-1, 1]) {
      solid(sign * 2.24, 1.43, 1.15, .88, 2.78, 1.23, stone, .013);
      solid(sign * 2.24, .33, .42, .91, .66, .28, '#ada999');
      solid(sign * 2.24, 2.47, .51, .82, .55, .09, dark);
      for (const y of [2.19, 2.39, 2.57]) solid(sign * 2.24, y, .45, .86, .039, .16, metal);
      solid(sign * 1.78, 1.5, .92, .13, 2.67, 1.03, stone);
      solid(sign * 1.78, 2.02, .388, .105, .64, .046, '#947b51');
    }
    for (let i = -1; i <= 1; i++) {
      const u = i * 1.18;
      for (const s of [-1, 1]) {
        solid(u + s * .545, 1.42, 1.37, .085, 2.69, .26, stone);
        solid(u + s * .48, 1.41, 1.33, .068, 2.61, .16, red);
        solid(u + s * .033, 1.41, 1.34, .055, 2.61, .16, red);
        solid(u + s * .238, .33, 1.34, .47, .44, .13, red);
        for (const y of [1.04, 1.19]) {
          solid(u + s * .09, y, 1.165, .19, .028, .045, metal);
          solid(u + s * .267, y + .034, 1.165, .19, .028, .045, metal).rotation.x = s * .38;
          solid(u + s * .393, y + .066, 1.2, .088, .028, .12, metal);
        }
      }
      for (const y of [2.19, 2.66]) solid(u, y, 1.34, .98, .097, .17, red);
    }
    solid(0, .107, .86, 3.38, .022, .76, '#746454');
  },
};

export default defineBuilding({
  id: 'zhixi-hall',
  name: '志希樓',
  build: () => courtyard(SIDE, entrance),
  zones: [{ priority: 65, test: p => (Math.abs(p.x - SIDE * 25) < 5 && p.z < -12 && p.z > -53) ? '志希樓' : null }],
  map: [{ x: -28, z: -32, w: 6, d: 35, color: '#b9cfae', label: '志希樓' }],
});
