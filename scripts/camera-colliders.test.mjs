import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CameraColliderLayer } from '../src/systems/camera-colliders.js';

function makeMat(color = '#cccccc', opts = {}) {
  return new THREE.MeshBasicMaterial({ color, ...opts });
}

test('合併建築（noOcc + baked）與 InstancedMesh 都會擋住鏡頭，細桿與樹冠不擋', () => {
  const root = new THREE.Group();
  const outline = makeMat('#111111', { side: THREE.BackSide });
  const sky = new THREE.Mesh(new THREE.BoxGeometry(100, 100, 100), makeMat('#88ccee'));
  root.add(sky);

  // 1. 合併後的 BufferGeometry（模擬自強宿舍：標了 noOcc + baked，原點在世界原點）
  const mergedGeo = new THREE.BoxGeometry(6, 8, 1).toNonIndexed();
  mergedGeo.translate(0, 4, 4);
  const merged = new THREE.Mesh(mergedGeo, makeMat('#d8cbb8'));
  merged.name = '十舍合併';
  merged.userData.noOcc = true;
  merged.userData.baked = true;
  root.add(merged);

  // 2. InstancedMesh（兩個實例，第二個放在 z = -5）
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(3, 5, 1), makeMat('#b8a898'), 2);
  const m0 = new THREE.Matrix4().makeTranslation(20, 2.5, 0);
  const m1 = new THREE.Matrix4().makeTranslation(0, 2.5, -5);
  inst.setMatrixAt(0, m0);
  inst.setMatrixAt(1, m1);
  inst.instanceMatrix.needsUpdate = true;
  root.add(inst);

  // 3. 隱形 cameraOccluder（cameraWall）放在 x = 4
  const occWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6, 4), makeMat('#ffffff'));
  occWall.position.set(4, 3, 0);
  occWall.visible = false;
  occWall.userData.cameraOccluder = true;
  root.add(occWall);

  // 4. 藏起來的一般屋頂（visible=false 且沒有 cameraOccluder）不應擋鏡頭
  const hiddenRoof = new THREE.Mesh(new THREE.BoxGeometry(4, 0.5, 4), makeMat('#996655'));
  hiddenRoof.name = '九舍大廳屋頂';
  hiddenRoof.position.set(-4, 2, 0);
  hiddenRoof.visible = false;
  root.add(hiddenRoof);

  // 5. 排除項：遠景、描邊、cameraSkipSubtree、會動的角色、樹冠（二十面體綠葉）、細桿（THIN）
  const farMesh = new THREE.Mesh(new THREE.BoxGeometry(6, 6, 1), makeMat('#888888'));
  farMesh.name = '遠看版大樓';
  farMesh.position.set(-3, 3, 0);
  root.add(farMesh);

  const outMesh = new THREE.Mesh(new THREE.BoxGeometry(6, 6, 1), outline);
  outMesh.position.set(-2.5, 3, 0);
  root.add(outMesh);

  const skipGroup = new THREE.Group();
  skipGroup.userData.cameraCollider = false;
  const skipMesh = new THREE.Mesh(new THREE.BoxGeometry(6, 6, 1), makeMat('#999999'));
  skipMesh.position.set(-2, 3, 0);
  skipGroup.add(skipMesh);
  root.add(skipGroup);

  const actor = new THREE.Group();
  actor.userData.noOcc = true;
  actor.position.set(-1.5, 1, 0);
  actor.add(new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1), makeMat('#ffccaa')));
  root.add(actor);

  const canopy = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 0), makeMat('#2e8b3c'));
  canopy.position.set(-4.5, 2, 0);
  root.add(canopy);

  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.05, 4, 0.05), makeMat('#555555'));
  pole.position.set(-3.5, 2, 0);
  root.add(pole);

  root.updateMatrixWorld(true);
  const layer = new CameraColliderLayer(root, { bounds: { x0: -30, x1: 30, z0: -30, z1: 30 }, outline, sky });
  layer.flush(0, 0);

  // 往 +Z 看：打到合併建築（z = 3.5）
  const dMerged = layer.ray(0, 2, 0, 0, 0, 1, 10);
  assert.ok(dMerged > 3.4 && dMerged < 3.6, `expected ~3.5, got ${dMerged}`);

  // 往 -Z 看：打到 InstancedMesh 第二實例（z = -4.5）
  const dInst = layer.ray(0, 2, 0, 0, 0, -1, 10);
  assert.ok(dInst > 4.4 && dInst < 4.6, `expected ~4.5, got ${dInst}`);

  // 往 +X 看：打到隱形 cameraOccluder（x = 3.8）
  const dOcc = layer.ray(0, 2, 0, 1, 0, 0, 10);
  assert.ok(dOcc > 3.7 && dOcc < 3.9, `expected ~3.8, got ${dOcc}`);

  // 往 -X 看：一路上只有藏起來的屋頂、遠景、描邊、cameraSkipSubtree、角色、樹冠、細桿，全部應被排除
  const dClear = layer.ray(0, 2, 0, -1, 0, 0, 10);
  assert.equal(dClear, 10, `expected clear ray 10, got ${dClear}`);
});

test('三射線保護畫面邊緣，窄巷壓近時會平滑抬高鏡頭，低矮室內不抬高', () => {
  const root = new THREE.Group();
  // 在 +Z = 1.2 放一堵矮牆（高度到 y = 2.4），讓抬高鏡頭後可以越過牆頂看遠一點
  const lowWall = new THREE.Mesh(new THREE.BoxGeometry(6, 1.6, 0.4), makeMat('#cccccc'));
  lowWall.position.set(0, 0.8, 1.2);
  root.add(lowWall);

  // 在 x = 0.25, z = 2.5 放一根側邊牆角，測左右 ±0.3m 射線
  const corner = new THREE.Mesh(new THREE.BoxGeometry(1, 5, 1), makeMat('#bbbbbb'));
  corner.position.set(-0.7, 2.5, -3);
  root.add(corner);

  root.updateMatrixWorld(true);
  const layer = new CameraColliderLayer(root, { bounds: { x0: -10, x1: 10, z0: -10, z1: 10 } });
  layer.flush(0, 0);

  const from = new THREE.Vector3(0, 1.0, 0);
  // 側邊牆角在 x = -0.2（從 x = 0 往 -Z 看，中心射線不撞，但左偏 0.3m 會撞到）
  const dSide = layer.sight(from, 0, 0, -1, 6, { pad: 0.4, minDist: 0.6, side: 0.3 });
  assert.ok(dSide < 3, `lateral ray should catch wall edge, got ${dSide}`);

  // 窄巷往 +Z 看：牆在 1.0m 處，會被夾得很近，啟用 lift 後 dir.y 會上升
  const dir = new THREE.Vector3(0, 0.2, 0.98).normalize();
  const yBefore = dir.y;
  const dLift = layer.resolve(from, dir, 6, 0.5, { lift: true });
  assert.ok(dir.y > yBefore + 0.05, `expected pitch lift, yBefore=${yBefore} after=${dir.y}`);
  assert.ok(dLift >= 0.9, `minDist respected, got ${dLift}`);

  // 低矮室內停用 lift：不抬高
  layer.tilt = 0;
  const dirIndoor = new THREE.Vector3(0, 0.2, 0.98).normalize();
  const yIndoor = dirIndoor.y;
  const dIndoor = layer.resolve(from, dirIndoor, 6, 0.5, { lift: false });
  assert.equal(dirIndoor.y, yIndoor);
  assert.ok(dIndoor >= 0.9 && dIndoor <= 1.0);
});

test('舊版隱形擋鏡頭量體（camera-wall、指南路商店街牆、烘焙代理方塊）仍會擋住鏡頭', () => {
  const root = new THREE.Group();
  const wall = (name, x, ud = {}) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(4, 6, 0.4), makeMat('#ffffff'));
    m.name = name; m.visible = false; m.position.set(x, 3, 0); Object.assign(m.userData, ud);
    root.add(m);
  };
  wall('zhinan-street-wall', 0 + 0, {});
  root.children[0].position.set(0, 3, 4);          // +Z
  wall('camera-wall', 0);
  root.children[1].position.set(0, 3, -4);         // -Z
  wall('', 4, { bakedProxy: true });              // +X
  wall('九舍大廳屋頂', -4);                        // -X：一般藏起來的屋頂仍不擋
  root.updateMatrixWorld(true);
  const layer = new CameraColliderLayer(root, { bounds: { x0: -30, x1: 30, z0: -30, z1: 30 } });
  layer.flush(0, 0);
  const dStreet = layer.ray(0, 2, 0, 0, 0, 1, 10);
  assert.ok(dStreet > 3.7 && dStreet < 3.9, `street wall should block, got ${dStreet}`);
  const dCamWall = layer.ray(0, 2, 0, 0, 0, -1, 10);
  assert.ok(dCamWall > 3.7 && dCamWall < 3.9, `camera-wall should block, got ${dCamWall}`);
  const dProxy = layer.ray(0, 2, 0, 1, 0, 0, 10);
  assert.ok(dProxy > 1.9 && dProxy < 2.1, `baked proxy should block, got ${dProxy}`);
  assert.equal(layer.ray(0, 2, 0, -1, 0, 0, 10), 10);
});
