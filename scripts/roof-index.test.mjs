/** 屋頂查詢表、收模型的規則、找出口：純計算，不開瀏覽器。真的在遊戲裡飛的檢查在 roof-smoke.mjs。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { RoofIndex } from '../src/core/roof-index.js';
import { RoofScan } from '../src/core/roof-scan.js';
import { findWayOut } from '../src/core/roof-escape.js';

const B = { x0: -20, x1: 20, z0: -20, z1: 20 }, BODY = { r: 0.4, step: 0.4, tall: 1.45 };
const wayOut = (...a) => { const g = findWayOut(...a); let r; do r = g.next(); while (!r.done); return r.value; };   // 遊戲裡是分幀算，這裡一次做完
const near = (a, b, d = 0.02) => assert.ok(Math.abs(a - b) <= d, `${a} 應該是 ${b}`);
const mat = (o = {}) => new THREE.MeshToonMaterial(o);
/** 建一個場景、整個收完 */
function table(fill, opts) { const scene = new THREE.Scene(), index = new RoofIndex(B); fill(scene); const scan = new RoofScan(scene, index, opts); while (!scan.idle) scan.work(50, 0, 0); return { scene, index, scan }; }
const box = (x, y, z, w, h, d, m = mat(), name = '') => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.name = name; return o; };
const again = (scan, n = 1) => { for (let i = 0; i < n; i++) { scan.restart(); while (!scan.idle) scan.work(50, 0, 0); } };

test('平屋頂、斜屋頂、斜放的樓、圓塔：高度照真正的面', () => {
  const { index } = table(s => {
    s.add(box(-10, 3, -10, 8, 6, 8)); const turned = box(8, 4, 8, 6, 8, 3); turned.rotation.y = 0.6; s.add(turned);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(4, 4, 32), mat()); cone.position.set(-8, 5, 8); s.add(cone); s.add(new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 5, 24).translate(9, 2.5, -9), mat()));
  });
  near(index.floor(-10, -10, 99), 6); near(index.floor(-13.9, -6.1, 99), 6); assert.equal(index.floor(-14.2, -10, 99), -Infinity);
  near(index.floor(8, 8, 99), 8); near(index.floor(8 + Math.cos(0.6) * 2.9, 8 - Math.sin(0.6) * 2.9, 99), 8); assert.equal(index.floor(8 + 2.6, 8 + 1.6, 99), -Infinity, '斜放的樓：軸對齊外框的角落不是屋頂');
  near(index.floor(-8, 8, 99), 7); near(index.floor(-6, 8, 99), 5, 0.03); near(index.floor(9, -9, 99), 5); near(index.floor(9 + 2.9, -9, 99), 5);
});

test('雨遮底下查不到雨遮，上面才站得住；頭上查得到頂', () => {
  const { index } = table(s => s.add(box(0, 3, 0, 6, 0.2, 6)));
  assert.equal(index.floor(0, 0, 0.4), -Infinity); near(index.floor(0, 0, 3.3), 3.1); near(index.ceiling(0, 0, 1, 5), 2.9); assert.equal(index.ceiling(0, 0, 3.2, 9), Infinity);
});

test('旗桿、欄杆、小零件不算；矮牆和水塔要算', () => {
  const { index } = table(s => { s.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 9, 8).translate(0, 4.5, 0), mat()), box(5, 1, 0, 0.05, 0.05, 8), box(-5, 5, 0, 0.12, 0.12, 0.12), box(0, 1, 8, 8, 2, 0.25), box(8, 6, 8, 1.6, 1.2, 1.6)); });
  assert.equal(index.floor(0, 0, 99), -Infinity); assert.equal(index.touch(0, 0, 0.4, 1, 2), false); assert.equal(index.touch(5, 1, 0.4, 0.5, 2), false); assert.equal(index.floor(-5, 0, 99), -Infinity);
  near(index.floor(0, 8, 99), 2); assert.equal(index.touch(0, 7.6, 0.4, 0.5, 1.9), true); near(index.floor(8, 8, 99), 6.6);
});

test('牆：推回來的距離剛好貼著牆，斜牆也是；圓心穿牆查得出來', () => {
  const { index } = table(s => { s.add(box(0, 5, 0, 6, 10, 6)); const w = box(-12, 3, 0, 8, 6, 0.3); w.rotation.y = Math.PI / 4; s.add(w); });
  assert.equal(index.touch(3.2, 0, 0.4, 4, 5), true); near(index.hit.x, 1); near(index.hit.d, 0.2); assert.equal(index.touch(3.41, 0, 0.4, 4, 5), false); assert.equal(index.touch(3.2, 0, 0.4, 10.1, 11), false, '高過屋頂就不擋');
  assert.equal(index.touch(-12.3, 0.3, 0.4, 1, 2), true); near(Math.abs(index.hit.x), Math.SQRT1_2); near(Math.abs(index.hit.z), Math.SQRT1_2);
  assert.equal(index.crosses(4, 0, 2, 0, 4, 5), true); assert.equal(index.crosses(4, 0, 3.2, 0, 4, 5), false); near(index.ray(8, 5, 0.3, -1, 0, 0, 20), 5); assert.equal(index.ray(8, 12, 0.3, -1, 0, 0, 20), 20);
});

test('收哪些模型：合併過的牆、預製物件、帳篷要收；人車、遠景、樹、描邊、藏起來的不收', () => {
  const { scene, index, scan } = table(s => {
    const put = (o, u) => { Object.assign(o.userData, u); s.add(o); return o; };
    put(new THREE.Mesh(new THREE.BoxGeometry(2, 4, 2).translate(-16, 2, -16), mat()), { noOcc: true, baked: true });                 // 靜態烘焙
    const batch = new THREE.Group(); batch.name = '某某樓'; batch.add(new THREE.Mesh(new THREE.BoxGeometry(2, 5, 2).translate(-10, 2.5, -16), mat())); put(batch, { noOcc: true });   // world/batch.js
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(2, 3, 2), mat(), 2); inst.setMatrixAt(0, new THREE.Matrix4().setPosition(-4, 1.5, -16)); inst.setMatrixAt(1, new THREE.Matrix4().makeScale(0, 0, 0)); put(inst, { noOcc: true, prefab: true });
    const person = new THREE.Group(); person.position.set(4, 0, -16); person.add(box(0, 1, 0, 2, 2, 2)); put(person, { noOcc: true });
    put(box(10, 2, -16, 2, 4, 2, mat(), '雲'), { noOcc: true });
    const far = new THREE.Group(); far.name = '遠看版：山下'; far.add(box(16, 2, -16, 2, 4, 2)); s.add(far); const far2 = new THREE.Group(); far2.add(box(16, 2, -10, 2, 4, 2)); put(far2, { far: true });
    const tent = new THREE.Group(), one = new THREE.Group(); tent.name = 'bz26-tents'; one.position.set(-16, 0, 0); one.add(box(0, 2.5, 0, 3, 0.3, 3)); tent.add(one); put(tent, { noOcc: true });
    s.add(new THREE.Mesh(new THREE.BoxGeometry(2, 4, 2).translate(-10, 2, 0), new THREE.MeshBasicMaterial({ side: THREE.BackSide })));
    const hidden = box(-4, 2, 0, 2, 4, 2); hidden.visible = false; s.add(hidden); const lid = box(4, 4, 0, 3, 0.3, 3, mat(), '大廳屋頂'); lid.visible = false; put(lid, { noOcc: true });
    s.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1.8, 0).translate(10, 4, 0), mat({ color: '#669350' })), new THREE.Mesh(new THREE.PlaneGeometry(4, 2).rotateX(-1.2).translate(16, 3, 0), mat({ color: '#3f8a66', side: THREE.DoubleSide })));
    put(box(-16, 2, 12, 2, 4, 2, mat(), '特別的'), { noOcc: true, roof: true }); put(box(-10, 2, 12, 2, 4, 2), { roof: false });
  });
  const h = (x, z) => index.floor(x, z, 99);
  near(h(-16, -16), 4); near(h(-10, -16), 5); near(h(-4, -16), 3); near(h(-16, 0), 2.65); near(h(4, 0), 4.15); near(h(16, 0), 3, 0.05); near(h(-16, 12), 4);
  for (const [x, z, why] of [[4, -16, '人'], [10, -16, '雲'], [16, -16, '遠看版'], [16, -10, 'userData.far'], [-10, 0, '描邊'], [-4, 0, '藏起來的'], [10, 0, '樹冠'], [-10, 12, 'userData.roof = false']]) assert.equal(h(x, z), -Infinity, why);
  assert.deepEqual(scan.hides.map(o => o.name), ['大廳屋頂']);
  // 帳篷收起來、又搭起來、換位置
  const tent = scene.getObjectByName('bz26-tents'); tent.visible = false; again(scan); assert.equal(h(-16, 0), -Infinity); tent.visible = true; again(scan); near(h(-16, 0), 2.65);
  tent.children[0].position.x = -13; tent.updateMatrixWorld(true); again(scan); assert.equal(h(-17, 0), -Infinity); near(h(-12, 0), 2.65);
});

test('分幀：時間用完就停，下次接著做，結果跟一次做完一樣；近的先做', () => {
  const s = new THREE.Scene(); for (let i = 0; i < 30; i++) s.add(new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12).translate(-15 + i, 2, 0), mat())); const whole = table(t => t.add(...s.clone().children)).index;
  const index = new RoofIndex(B), scan = new RoofScan(s, index); let frames = 0; while (!scan.idle) { scan.work(0, 14, 0); frames++; if (frames === 36) { assert.ok(index.floor(14, 0, 99) > 2.9 && index.floor(-15, 0, 99) === -Infinity, '離玩家近的先收'); } assert.ok(frames < 5000); }
  assert.ok(frames > 80); assert.equal(index.count, whole.count); index.trim(); near(index.floor(-3.3, 0.2, 99), whole.floor(-3.3, 0.2, 99), 1e-9); assert.ok(index.bytes < 4 * 1024 * 1024);
});

test('頂棚底下找得到出口；四面有垂邊時先降低再出去；密閉的盒子找不到', () => {
  const roof = box(0, 4, 0, 10, 0.3, 10), wall = box(0, 2, -4.9, 10, 4, 0.3);
  const open = table(s => s.add(roof.clone(), wall.clone())).index, a = wayOut(open, 0, 2.4, 0, 0, BODY); assert.ok(a && a.y === 2.4); const end = a.points.slice(-2); assert.ok(Math.max(Math.abs(end[0]), Math.abs(end[1])) > 5.3); assert.equal(open.ceiling(...end, 2, 99), Infinity);
  const skirt = table(s => { s.add(roof.clone()); for (const [x, z, w, d] of [[0, -5, 10, 0.2], [0, 5, 10, 0.2], [-5, 0, 0.2, 10], [5, 0, 0.2, 10]]) s.add(box(x, 3.2, z, w, 1.6, d)); }).index, b = wayOut(skirt, 0, 2.4, 0, 0, BODY); assert.ok(b && b.y < 1.1, '垂邊到 2.4 公尺，要降到底下才出得去');
  assert.equal(wayOut(table(s => s.add(box(0, 3, 0, 8, 6, 8))).index, 0, 1, 0, 0, BODY), null);
});
