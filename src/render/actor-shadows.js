/**
 * 角色的投影與剔除（只影響畫幾次，不影響劇情、碰撞與互動）。
 *
 * 1. 小零件不投影
 *    一個角色是三、四十個小網格拼的（眼睛、手、鞋子、髮束、配件……），包種茶節的系服角色更到九十個，
 *    每一個在「陰影那一輪」都要各畫一次。可是這些小零件的影子本來就疊在頭和身體的影子裡，看不出來。
 *    每隔一小段時間掃一次，把外接球半徑小於門檻的零件設成不投影；頭、頭髮、身體、腿照常投影。
 *      - 路人、攤位角色：半徑小於 0.15 公尺的零件不投影
 *      - 主角：半徑小於 0.09 公尺的零件不投影（主角離鏡頭最近，保留手臂與腿的影子）
 *      - 其他由很多小網格拼成、會動的擺設（石獅子等）：半徑小於 0.12 公尺的零件不投影
 *    換裝之後新出現的零件，下一次掃到時會照同樣的規則處理。想保留影子的零件設 userData.keepShadow = true。
 *
 * 2. 畫面外的角色整個跳過
 *    角色不在鏡頭範圍內、影子也照不進畫面時，把身體（rig）藏起來：主畫面不用逐一檢查它的每個零件，
 *    陰影那一輪不畫它，也不用更新它每個關節的矩陣（render/matrix-skip.js）。一回到畫面範圍就顯示。
 *    只動 rig.visible（跟手機「遠處角色隱藏外觀」同一個開關），頭上的名牌與對話泡泡、位置、互動都不受影響。
 */
import * as THREE from 'three';
import { MOBILE, camera, scene } from '../core/engine.js';
import { state } from '../core/state.js';
import { NPCS } from '../actors/npc.js';
import { player } from '../actors/player.js';
import { SUN } from '../world/environment/sky.js';

const NPC_MIN = 0.15, HERO_MIN = 0.09, PROP_MIN = 0.12, EVERY = 1.2;
let timer = 0.4, trimmed = 0, turn = 0, props = null;

function trim(o, minR) {
  // 藏起來的零件先不看（藏著的時候位置大小不保證是最新的），等它顯示之後下一輪再處理
  if (!o || o.visible === false) return;
  if (o.isMesh && o.castShadow && !o.userData.keepShadow && !o.isSkinnedMesh && o.geometry) {
    const g = o.geometry;
    if (!g.boundingSphere) g.computeBoundingSphere();
    const e = o.matrixWorld.elements;
    const s = Math.sqrt(Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6], e[8] * e[8] + e[9] * e[9] + e[10] * e[10]));
    if (g.boundingSphere.radius * s < minR) { o.castShadow = false; trimmed++; }
  }
  const ch = o.children;
  for (let i = 0, l = ch.length; i < l; i++) trim(ch[i], minR);
}

/** 會動的大型擺設：校園場景最上層、標了 noOcc、由很多小網格拼成，而且不是角色的群組（例如石獅子） */
function findProps() {
  const actors = new Set(NPCS.map(n => n.g)); actors.add(player);
  props = [];
  for (const c of scene.children) {
    if (!c.userData.noOcc || c.isMesh || actors.has(c) || c.userData.shadowProxy) continue;
    let n = 0; c.traverse(o => { if (o.isMesh && o.castShadow) n++; });
    if (n >= 20) props.push(c);
  }
}

/** 每一幀呼叫；實際上每 1.2 秒才把全部角色掃完一輪，一次只掃一部分，不會造成停頓 */
export function updateActorShadows(dt) {
  timer -= dt; if (timer > 0) return;
  timer = EVERY / 4;
  if (turn === 0) { trim(player, HERO_MIN); if (!props) findProps(); for (const p of props) trim(p, PROP_MIN); }
  const n = NPCS.length;
  for (let i = turn; i < n; i += 4) trim(NPCS[i].g, NPC_MIN);
  turn = (turn + 1) % 4;
}

const frustum = new THREE.Frustum(), vp = new THREE.Matrix4(), ball = new THREE.Sphere();
let culledNow = 0;
/**
 * 每一幀在鏡頭位置決定之後呼叫：畫面外（連影子都照不進畫面）的角色把身體藏起來。
 * 影子能伸多遠看太陽高度：太陽越低影子越長，判斷範圍就放越大。
 */
export function cullOffscreenActors() {
  camera.updateMatrixWorld();
  vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(vp);
  const reach = Math.min(9, 2.4 * Math.sqrt(Math.max(0, 1 - SUN.y * SUN.y)) / Math.max(0.12, SUN.y));
  const room = state.room || null;
  let hidden = 0;
  for (let i = 0, l = NPCS.length; i < l; i++) {
    const n = NPCS[i];
    if ((n.room || null) !== room || !n.rig) continue;   // 不在這個場景的角色本來就不畫，不去動它
    const p = n.g.position;
    ball.center.set(p.x, p.y + 1.2, p.z); ball.radius = 3.6 + reach;
    const on = frustum.intersectsSphere(ball);
    // 手機：距離規則（actors/npc.js）每一幀已經先決定過，這裡只會多藏，不會把它藏的再顯示出來
    if (MOBILE) { if (!on) n.rig.visible = false; } else n.rig.visible = on;
    if (!on) hidden++;
  }
  culledNow = hidden;
}

/** 統計（給 ?perf 和測試看） */
export const actorShadowStats = () => ({ trimmed, offscreen: culledNow, props: props ? props.length : 0 });
