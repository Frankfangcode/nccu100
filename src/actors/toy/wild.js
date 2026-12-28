/**
 * 校園動物（公仔風）：黑冠麻鷺、食蟹獴、台北樹蛙、大冠鷲、山羌、臺灣藍鵲。
 *
 *   const a = wildActor('muntjac', { scale: 1 });   // a.g 先是空的群組，零件下載好才長出來
 *   a.show('muntjac');  a.bone('head').rotation.y = .4;  a.near(true);
 *
 * 造型原始檔在 tools/toy-actors/src/wildlife.js，烘焙成 wild-far.bin、wild-near.bin，走近才下載。
 * 正面朝 +z，腳底在 y = 0。同一隻的不同姿勢（飛、鳴叫）是不同的零件，用 show() 換。
 */
import * as THREE from 'three';
import { addToyParts, loadToyParts, toyLib } from './parts.js';
import { buildToyGeometry } from './build.js';
import { ToySkeleton } from './bones.js';
import { addToyLine, toyDepthMaterial, toyMaterial } from './material.js';

const FAR = new URL('./wild-far.bin', import.meta.url).href, NEAR = new URL('./wild-near.bin', import.meta.url).href, BODY = new URL('./toy-far.bin', import.meta.url).href;
/** 會動的關節在哪裡；眼睛和嘴巴跟著頭 */
const PIVOT = {
  heron: { head: [0, 0.465, 0.05] }, mongoose: { head: [0, 0.3, 0.28], tail1: [0, 0.26, -0.33] }, frog: {}, frogsing: {},
  eagle: { head: [0, 0.66, 0.01] }, eaglefly: { armL: [-0.09, 0.6, 0], armR: [0.09, 0.6, 0], tail1: [0, 0.55, -0.26] },
  muntjac: { head: [0, 0.68, 0.22], tail1: [0, 0.56, -0.32] },
  magpie: { head: [0, 0.39, 0.1], tail1: [0, 0.23, -0.2] }, magpiefly: { armL: [-0.08, 0.57, 0], armR: [0.08, 0.57, 0], tail1: [0, 0.49, -0.2] },
};
const FACE = new Set(['eyes', 'eyes2', 'mouth', 'mouth2', 'brows', 'hair']);
const shapes = new Map(), ZERO = new THREE.Euler();   // 形狀一種只做一份，三隻藍鵲共用
const shape = (k, lod) => { const key = `${k}/${lod}`; if (!shapes.has(key)) shapes.set(key, buildToyGeometry({ parts: ['wild.' + k], palette: {} }, lod)); return shapes.get(key); };

let far = null, near = null;
/** 遠看版：看得到牠就要有。近看版：拍照、走近才要 */
export const loadWild = () => (far ||= loadToyParts(BODY).then(() => addToyParts(FAR, 1)).catch(error => { far = null; throw error; }));
export const loadWildNear = () => (near ||= loadWild().then(() => addToyParts(NEAR, 0)).catch(error => { near = null; throw error; }));

function skin(k) {
  const piv = PIVOT[k], root = new THREE.Bone(), B = {}, names = toyLib().bones; for (const n of Object.keys(piv)) { const b = B[n] = new THREE.Bone(); b.position.set(...piv[n]); root.add(b); }
  const of = n => (B[n] ? n : FACE.has(n) && B.head ? 'head' : null);
  const sk = new ToySkeleton(names.map(n => B[of(n)] || root), names.map(n => new THREE.Matrix4().makeTranslation(...(of(n) ? piv[of(n)].map(v => -v) : [0, 0, 0]))));
  const g = new THREE.Group(), lods = [null, null]; g.add(root); g.name = `wild-${k}`;
  const want = lod => {
    if (!lods[lod]) {
      const m = lods[lod] = new THREE.SkinnedMesh(shape(k, lod), toyMaterial()); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = toyDepthMaterial(); m.frustumCulled = false; g.add(m); m.updateMatrixWorld(true);
      m.bind(sk, new THREE.Matrix4()); m.bindMode = 'attached'; const line = addToyLine(m, sk); line.frustumCulled = false; m.userData.line = line; m.userData.noOcc = line.userData.noOcc = true;
    }
    lods.forEach((m, i) => { if (m) { m.visible = i === lod; m.userData.line.visible = i === lod; } });
  };
  want(1); return { g, B, want };
}

export function wildActor(kind, { scale = 1 } = {}) {
  const g = new THREE.Group(), made = {}; g.scale.setScalar(scale); let shown = kind, close = false, fine = false, ready = false;   // close 想要近看版，fine 近看版真的下載好了
  const get = k => (made[k] ||= (() => { const s = skin(k); g.add(s.g); if (fine) s.want(0); return s; })());
  const put = () => { if (!ready) return; get(shown); for (const [k, s] of Object.entries(made)) s.g.visible = k === shown; };
  const a = {
    kind, g, get ready() { return ready; }, get shown() { return shown; },
    /** 換姿勢：'eagle' 站著、'eaglefly' 飛 */
    show(k) { if (k !== shown) { shown = k; put(); } },
    /** 關節。還沒下載好、這個姿勢沒有這個關節時，給一個沒有作用的 */
    bone: n => made[shown]?.B[n] || { rotation: ZERO.set(0, 0, 0) },
    /** 換近看版；沒下載好就先用遠看版 */
    async near(on) {
      if (on === close) return; close = on; fine = false; if (!on) { Object.values(made).forEach(s => s.want(1)); return; }
      try { await loadWildNear(); await a.loaded; if (close) { fine = true; Object.values(made).forEach(s => s.want(0)); } } catch (error) { console.warn('[wild] 近看版沒有載入，沿用遠看版', error); }
    },
  };
  a.loaded = loadWild().then(() => { ready = true; put(); }).catch(error => console.warn('[wild] 動物沒有載入', error));
  return a;
}
