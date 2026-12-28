import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { createTitleOrbit, orbitSeconds, setTitleCamera } from '../src/core/title-orbit.js';

test('校園環視走完整圈後高度與朝向相同，跨屋頂時平順升降', () => {
  const camera = new PerspectiveCamera();
  setTitleCamera(camera, 0);
  const initial = camera.position.clone(), facing = camera.quaternion.clone();
  const last = initial.clone();
  const step = orbitSeconds / 3600;
  for (let i = 1; i <= 3600; i++) {
    setTitleCamera(camera, i * step);
    const { x, y, z } = camera.position;
    assert.ok(Math.abs(Math.hypot(x, z + 38) - 58) < 1e-6);
    assert.ok(Math.abs(y - last.y) < 3 * step, '鏡頭垂直移動過快');
    last.copy(camera.position);
  }
  assert.ok(initial.distanceTo(last) < 1e-6);
  assert.ok(facing.angleTo(camera.quaternion) < 1e-6);
});

test('開場背景按時間環視，手機和桌機移動速度相同，僅限制繪製次數', () => {
  for (const mobile of [true, false]) {
    for (const refresh of [60, 90, 120, 144]) {
      const orbit = createTitleOrbit(mobile);
      let draws = 0;
      for (let i = 0; i < refresh * 5; i++) if (orbit.tick(1 / refresh, false)) draws++;
      assert.ok(Math.abs(orbit.time - 5) < 1e-6);
      assert.ok(Math.abs(draws - (mobile ? 15 : 24) * 5) <= 1);
    }
  }
});

test('暫停時不累積鏡頭位移，回到標題時不追趕背景時間', () => {
  const orbit = createTitleOrbit(false);
  for (let i = 0; i < 30; i++) orbit.tick(1 / 60, false);
  const before = orbit.time;
  for (let i = 0; i < 60; i++) assert.equal(orbit.tick(1 / 60, true), false);
  assert.equal(orbit.tick(null, false), false);
  assert.equal(orbit.time, before);
  assert.ok([1, 2, 3].some(() => orbit.tick(1 / 60, false)));
  assert.ok(orbit.time - before <= 0.051);
});

test('長幀之後預留點擊時間，仍會繼續繪製', () => {
  const orbit = createTitleOrbit(true);
  while (!orbit.tick(1 / 60, false)) assert.ok(orbit.time < 0.1);
  const before = orbit.time;
  assert.equal(orbit.tick(2, false), false);
  assert.ok(orbit.time - before <= 0.101);
  for (let i = 0; i < 6; i++) assert.equal(orbit.tick(1 / 60, false), false);
  assert.ok(Array.from({ length: 30 }, () => orbit.tick(1 / 60, false)).includes(true));
});
