/** 首次登入前編譯材質。非必要的貼圖上傳拆成小批，避免搶走選單的操作時間。 */
import { camera, renderer, scene } from '../core/engine.js';

const KEYS = ['map', 'alphaMap', 'emissiveMap', 'normalMap', 'gradientMap'];
let done = false;
export const warmupDone = () => done;

function inBatches(textures, redraw = false) {
  let i = 0;
  function step() {
    const end = Math.min(textures.length, i + 12);
    const deadline = performance.now() + 2;
    while (i < end) {
      const texture = textures[i++];
      try {
        if (redraw) texture.redraw();
        renderer.initTexture(texture);
      } catch { /* 單張失敗不影響其他貼圖 */ }
      if (performance.now() >= deadline) break;
    }
    if (i < textures.length) requestAnimationFrame(step);
    else if (!redraw) done = true;
  }
  requestAnimationFrame(step);
}

export async function prepareTitle() {
  // 字型真的載入後才補畫。多棟建築可能共用貼圖，每張只畫一次。
  document.fonts?.addEventListener('loadingdone', event => {
    if (!event.fontfaces.length) return;
    const maps = new Set();
    scene.traverse(o => {
      const map = o.material?.map;
      if (map?.redraw) maps.add(map);
    });
    inBatches([...maps], true);
  }, { once: true });

  await new Promise(requestAnimationFrame);
  try { renderer.compile(scene, camera); } catch { /* 需要時由繪圖器再編譯 */ }
  const textures = new Set();
  scene.traverseVisible(o => {
    if (!o.material) return;
    const materials = Array.isArray(o.material) ? o.material : [o.material];
    for (const material of materials) for (const key of KEYS) {
      const t = material[key];
      if (t?.isTexture && !t.isRenderTargetTexture) textures.add(t);
    }
  });
  inBatches([...textures]);
}
