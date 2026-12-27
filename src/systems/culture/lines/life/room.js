/** 示意寢室：九舍大廳裡小滿帶你進去的那一間，沒有人住。模型在 parts.js 的 dorm()，跟照片裡的是同一份。格式看 docs/interiors.md */
import * as THREE from 'three';
import { scene } from '../../../../core/engine.js';
import { boxC } from '../../../../core/collision.js';
import { makeKit } from '../../../../world/past/kit.js';
import { ROOM, dorm } from './parts.js';

function build() {
  const g = new THREE.Group(); scene.add(g); dorm(makeKit(g), true); g.traverse(o => { o.userData.noOcc = true; });
  for (const s of [-1, 1]) for (const z of [-2.58, 1.62]) boxC(s > 0 ? 2.55 : -ROOM.x, s > 0 ? ROOM.x : -2.55, z - 1.35, z + 1.35);   // 四張床，連書桌一起
}
const { x: X, z: Z } = ROOM;
export const rooms = [{
  id: 'life-room', name: '示意寢室', build, background: '#cfe8f7', miniSub: '沒有人住',
  entrance: { x: 35, z: -33.9, r: 1.6, room: 'uphill-campus', label: '進示意寢室', when: ask => ask.has('culture_life_dorm') },
  spawn: { x: 0, z: 1, face: Math.PI, yaw: 0, pitch: 0.17 }, exit: { x: 0, z: Z - 0.4, r: 1.1, label: '離開寢室' },
  returnRoom: 'uphill-campus', returnTo: { x: 34.8, y: 15, z: -33, face: 0, yaw: Math.PI, pitch: 0.25 },
  bounds: { x0: -X + 0.35, x1: X - 0.35, z0: -Z + 0.45, z1: Z - 0.3 }, camera: { x0: -X + 0.2, x1: X - 0.2, z0: -Z + 0.2, z1: Z - 0.15, ceil: ROOM.h - 0.15, maxDist: 4.6 },
}];
