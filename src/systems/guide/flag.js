/**
 * 立在目的地的紅旗。跟「！」一樣，整個遊戲只有一支，換地方就搬過去；旗桿、旗面、描邊是同一個網格，只畫一次，
 * 沒有光源、不投影。離得遠就放大一點，旗面一直側對著鏡頭才看得到。每一幀只改轉角與大小。
 */
import * as THREE from 'three';
import { camera, scene } from '../../core/engine.js';
import { rooms } from '../../core/rooms.js';
import { groundH, pos } from '../../core/gameplay.js';
import { SUN } from '../../world/environment/sky.js';
import { basic } from '../../render/kit.js';

const INK = '#2a2c4a', calm = matchMedia('(prefers-reduced-motion: reduce)');
function build() {
  const at = [], tint = [], [a, b, c, n, u] = Array.from({ length: 5 }, () => new THREE.Vector3());
  /** 加一塊：自己的亮面暗面，外面再包一層面朝裡的深色殼當描邊（撐開 grow 公尺） */
  const add = (geometry, lit, shade, grow) => {
    const p = (geometry.index ? geometry.toNonIndexed() : geometry).attributes.position, colors = [lit, shade, INK].map(v => new THREE.Color(v)), size = new THREE.Vector3(), mid = new THREE.Vector3();
    geometry.computeBoundingBox(); geometry.boundingBox.getSize(size); geometry.boundingBox.getCenter(mid);
    for (const shell of [false, true]) for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); n.subVectors(b, a).cross(u.subVectors(c, a)).normalize();
      const color = shell ? colors[2] : n.y > 0.5 || n.x * SUN.x + n.z * SUN.z > -0.1 ? colors[0] : colors[1];
      for (const v of shell ? [a, c, b] : [a, b, c]) {
        const w = shell ? [v.x + (v.x - mid.x) / size.x * grow * 2, v.y + (v.y - mid.y) / size.y * grow * 2, v.z + (v.z - mid.z) / size.z * grow * 2] : [v.x, v.y, v.z];
        at.push(...w); tint.push(color.r, color.g, color.b);
      }
    }
  };
  const cloth = new THREE.ExtrudeGeometry(new THREE.Shape([[0.04, 2.62], [1.3, 2.2], [0.04, 1.74]].map(q => new THREE.Vector2(...q))), { depth: 0.07, bevelEnabled: false }).translate(0, 0, -0.035);
  add(cloth, '#ee4b3e', '#c93428', 0.06); add(new THREE.CylinderGeometry(0.05, 0.05, 2.7, 8).translate(0, 1.35, 0), '#fffaef', '#cfc8ba', 0.045); add(new THREE.SphereGeometry(0.1, 10, 8).translate(0, 2.74, 0), '#ffc83a', '#d8952a', 0.045);
  add(new THREE.CylinderGeometry(0.3, 0.38, 0.12, 14).translate(0, 0.06, 0), '#ee4b3e', '#c93428', 0.05);
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  const mesh = new THREE.Mesh(geometry, basic({ vertexColors: true })); mesh.name = 'guide-flag'; mesh.userData.noOcc = true; mesh.visible = false; return mesh;
}
let mesh = null, born = 0, near = 1;
/** 插在哪裡：{ x, z, room }；null 收起來。同一個地方再叫一次不會重播 */
export function setFlag(spot) {
  if (!spot) { if (mesh) mesh.visible = false; return; }
  mesh ??= build(); const home = spot.room ? rooms[spot.room]?.scene : scene; if (!home) { mesh.visible = false; return; }
  if (mesh.parent !== home) home.add(mesh);
  if (!mesh.visible || mesh.position.x !== spot.x || mesh.position.z !== spot.z) { born = 0; near = 1; }
  mesh.position.set(spot.x, groundH(spot.x, spot.z, spot.room), spot.z); mesh.visible = true;
}
/** 每一幀；t 是秒 */
export function waveFlag(t) {
  if (!mesh?.visible) return;
  born ||= t; const p = mesh.position, c = camera.position, grow = calm.matches ? 1 : Math.min(1, (t - born) * 3), pop = 1 - (1 - grow) ** 3;
  mesh.rotation.y = Math.atan2(c.x - p.x, c.z - p.z) + 0.25 + (calm.matches ? 0 : Math.sin(t * 2.2) * 0.12);
  // 站到旗子旁邊（橋頭、站牌不會自動收旗）就縮起來，不要擋住人和按鈕
  const d = Math.hypot(pos.x - p.x, pos.z - p.z); near += ((d < 3.2 ? 0 : 1) - near) * 0.18;
  mesh.scale.setScalar(Math.max(0.01, pop * near) * Math.max(1, Math.min(2.4, p.distanceTo(c) / 18)));
}
/** 給測試看 */
export const flagInfo = () => (mesh?.visible ? { x: mesh.position.x, y: mesh.position.y, z: mesh.position.z } : null);
