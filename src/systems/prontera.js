/**
 * 普隆德拉微縮城鎮風全面升級系統（LOOK_RO）：
 * 保留全部既有建築與角色模型、碰撞與任務機制不變，提供：
 * 1. 場景低多邊形折面化（flatShading）與角色專屬深色輪廓邊分離
 * 2. 依現實世界時間（new Date）自動平滑轉換晨曦／白晝／黃昏／星空夜景與校舍暖黃窗光
 * 3. 手機雙指縮放、單指點擊地面自動繞障導航、右上雷達小地圖點擊導航
 * 4. 戶外高樓遮擋自動半透明退讓（維持斜俯視盆景距離不急縮鏡頭）
 * 5. RO 經典頭頂表情泡泡、原地坐下休息姿勢、一鍵紀念明信片拍照與校園奇遇圖鑑
 * 6. 噴水池／溪畔潮濕腳印蒸發與飄落櫻花瓣粒子
 */
import './prontera.css';
import * as THREE from 'three';
import { LOOK_RO, RO_CFG } from '../render/look.js';
import { state } from '../core/state.js';
import { late } from '../core/late.js';
import { $ } from '../core/dom.js';
import { camera, renderer, scene } from '../core/engine.js';
import { OUT, basic, canvasTex } from '../render/kit.js';
import { resolve } from '../core/collision.js';
import { SUN, cloudBot, cloudTop, hemi, skyU, sun } from '../world/environment/sky.js';
import { waterU } from '../render/water.js';
import { MAX_LAMPS, sceneFx } from '../render/scene-fx.js';
import { FZ } from '../world/terrain/fountain.js';
import { BR, RIV, riverDist } from '../world/terrain/river.js';
import { FOLIAGE, SAKURA_TREES } from '../world/vegetation.js';
import { winMat } from '../world/building-kit.js';
import { DETAILS } from '../world/facade-kit.js';
import { CREEK_ROAD, MAP_BOUNDS, SIWEI, bdZ, swZ } from '../world/layout.js';
import { world } from '../world/registry.js';
import * as ROOMS from '../core/rooms.js';
import { H, player, rig } from '../actors/player.js';
import { pang } from '../actors/pangolin.js';
import { NPCS } from '../actors/npc.js';
import { driveCar } from '../actors/campus-bus.js';
import { police } from '../actors/police-car.js';
import { crystals } from './stories.js';
import { dlg, toast } from '../ui/dialog.js';
import { groundH, indoor, pos, spots, vel } from '../core/gameplay.js';
import { resetHeldInput } from '../core/input.js';
import ACHIEVEMENTS from '../content/achievements.json';

if (LOOK_RO) {
  document.body.classList.add('look-ro');

  /* ---------- 1. 場景低多邊形折面光影、角色深色輪廓邊與夜間暖窗材質收集 ---------- */
  const CHAR_OUT = new THREE.MeshBasicMaterial({ color: '#1d2238', side: THREE.BackSide });
  const flatCache = new Map();
  const lampMats = [];
  const lampSeen = new Set();
  const winMats = new Set();
  let styledNpcCount = 0;

  function markActorTree(root, set) {
    if (!root) return;
    root.traverse(o => {
      if (set) set.add(o);
      if (o.isMesh && o.material === OUT) o.material = CHAR_OUT;
    });
  }

  function collectMat(m) {
    if (!m) return;
    if (m.userData?.roWin || m.emissiveMap) {
      winMats.add(m);
      return;
    }
    if (!lampSeen.has(m) && m.emissive && m.emissiveIntensity > 0 && m !== cloudTop && m !== cloudBot) {
      lampSeen.add(m);
      lampMats.push({ mat: m, base: m.emissiveIntensity });
    }
  }

  const roOccluders = [];

  function hasNoOccAncestor(o) {
    for (let p = o; p; p = p.parent) if (p.userData?.noOcc) return true;
    return false;
  }

  function styleSceneMeshes() {
    const actorSet = new Set();
    const initBox = new THREE.Box3(), initSize = new THREE.Vector3();
    markActorTree(player, actorSet);
    markActorTree(pang, actorSet);
    markActorTree(driveCar, actorSet);
    markActorTree(police, actorSet);
    NPCS.forEach(n => markActorTree(n.g, actorSet));
    styledNpcCount = NPCS.length;
    scene.updateMatrixWorld(true);

    scene.traverse(o => {
      if (!o.isMesh || actorSet.has(o)) return;
      const gType = o.geometry && o.geometry.type;
      const isFlatPlane = gType === 'PlaneGeometry' || gType === 'CircleGeometry' || gType === 'RingGeometry';

      if (o.visible && o.material !== OUT && !o.isInstancedMesh && !isFlatPlane &&
          !o.userData?.baked && !o.userData?.prefab && !hasNoOccAncestor(o)) {
        initBox.setFromObject(o);
        initBox.getSize(initSize);
        const span = Math.max(initSize.x, initSize.z);
        // 高處的薄屋頂板（0.2～0.6 公尺厚）也算：不然牆變透明了，屋頂板還是整片擋住主角
        if (span > 2.4 && span < 95 && initBox.max.y > 2.6 && (initSize.y > 0.6 || (initSize.y > 0.2 && initBox.min.y > 2.6))) {
          if (gType === 'BoxGeometry') o.userData.roBox = initBox.clone();
          roOccluders.push(o);
        }
      }

      if (Array.isArray(o.material)) {
        o.material = o.material.map(m => {
          if (!m || !m.isMeshToonMaterial || m.transparent || m.opacity < 1) { collectMat(m); return m; }
          if (m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) { collectMat(m); return m; }
          let fm = flatCache.get(m);
          if (!fm) {
            fm = m.clone();
            fm.flatShading = true;
            fm.needsUpdate = true;
            flatCache.set(m, fm);
          }
          collectMat(fm);
          return fm;
        });
        return;
      }
      const m = o.material;
      if (isFlatPlane || !m || !m.isMeshToonMaterial || m.transparent || m.opacity < 1) {
        collectMat(m);
        return;
      }
      if (o.userData?.baked || o.userData?.prefab) {
        if (!m.flatShading) { m.flatShading = true; m.needsUpdate = true; }
        collectMat(m);
        return;
      }
      if (m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) {
        collectMat(m);
        return;
      }
      let fm = flatCache.get(m);
      if (!fm) {
        fm = m.clone();
        fm.flatShading = true;
        fm.needsUpdate = true;
        flatCache.set(m, fm);
      }
      o.material = fm;
      collectMat(fm);
    });
  }
  styleSceneMeshes();

  /* 夜晚路燈照明（render/scene-fx.js）：從場景裡找出會發光的燈泡位置，每 0.3 秒挑最近的十幾盞 */
  const LAMPS = [];
  {
    const m4 = new THREE.Matrix4(), v = new THREE.Vector3();
    const add = () => { if (v.y > 2.2 && v.y < 9 && !LAMPS.some(l => Math.hypot(l.x - v.x, l.z - v.z) < 1.2)) LAMPS.push({ x: v.x, y: v.y, z: v.z, w: 0 }); };
    scene.traverse(o => {
      const m = o.material;
      if (!o.isMesh || !m || Array.isArray(m) || !m.isMeshToonMaterial || !(m.emissiveIntensity > 0) || !m.emissive || m.emissive.getHex() === 0 || m.emissiveMap || m === cloudTop || m === cloudBot) return;
      if (o.isInstancedMesh) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); v.setFromMatrixPosition(m4).applyMatrix4(o.matrixWorld); add(); } }
      else { v.setFromMatrixPosition(o.matrixWorld); add(); }
    });
  }
  let lampTimer = 0;
  function updateLamps(dt) {
    lampTimer -= dt;
    if (lampTimer > 0) return;
    lampTimer = 0.3;
    // 離主角 26 到 38 公尺之間慢慢變暗，換一盞燈時不會突然亮起或熄滅
    const near = [];
    for (const l of LAMPS) { const d = Math.hypot(l.x - pos.x, l.z - pos.z); if (d < 38) near.push({ l, d }); }
    near.sort((a, b) => a.d - b.d);
    sceneFx.lamps.forEach((q, i) => { const n = i < MAX_LAMPS && near[i]; if (n) q.set(n.l.x, n.l.y, n.l.z, Math.min(1, (38 - n.d) / 12)); else q.w = 0; });
  }

  /* ---------- 2. 櫻花樹飄落花瓣粒子 ---------- */
  const PETAL_N = SAKURA_TREES.length ? 84 : 0;
  const petalData = [];
  let petalPoints = null;
  if (PETAL_N > 0) {
    const pTex = canvasTex(32, 32, g => {
      g.fillStyle = '#ffd4e6';
      g.beginPath();
      g.ellipse(16, 16, 12, 7, 0.45, 0, Math.PI * 2);
      g.fill();
    });
    const arr = new Float32Array(PETAL_N * 3);
    for (let i = 0; i < PETAL_N; i++) {
      const tr = SAKURA_TREES[i % SAKURA_TREES.length];
      const a = Math.random() * Math.PI * 2, r = Math.random() * 2.8 * tr.s;
      arr[i * 3] = tr.x + Math.cos(a) * r;
      arr[i * 3 + 1] = 1.2 + Math.random() * 4.2 * tr.s;
      arr[i * 3 + 2] = tr.z + Math.sin(a) * r;
      petalData.push({ tr, ph: Math.random() * 6.28, sp: 0.45 + Math.random() * 0.35 });
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    petalPoints = new THREE.Points(pg, new THREE.PointsMaterial({
      map: pTex, size: 0.24, transparent: true, opacity: 0.88, depthWrite: false, color: '#ffc2dc',
    }));
    petalPoints.userData.noOcc = true;
    petalPoints.frustumCulled = false;
    scene.add(petalPoints);
  }

  /* ---------- 3. 點擊地面自動繞障導航（支援電腦左鍵與手機觸控輕點） ---------- */
  state.roTarget = null;
  const ringTex = canvasTex(128, 128, g => {
    g.strokeStyle = 'rgba(96, 212, 255, 0.95)';
    g.lineWidth = 7;
    g.beginPath(); g.arc(64, 64, 52, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    g.lineWidth = 3;
    g.beginPath(); g.arc(64, 64, 34, 0, Math.PI * 2); g.stroke();
  });
  const targetRing = new THREE.Mesh(
    new THREE.PlaneGeometry(1.35, 1.35),
    basic({ map: ringTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
  );
  targetRing.rotation.x = -Math.PI / 2;
  targetRing.visible = false;
  targetRing.userData.noOcc = true;
  scene.add(targetRing);

  const clickRay = new THREE.Raycaster();
  const clickNdc = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hitPt = new THREE.Vector3();
  const probePt = { x: 0, z: 0 };
  const STEER_ANGLES = [0, 0.48, -0.48, 0.92, -0.92, 1.34, -1.34];
  let stallTimer = 0;
  let lastDistCheck = 0;

  function setMoveTarget(tx, tz) {
    const cx = Math.max(MAP_BOUNDS.x0 + 4, Math.min(MAP_BOUNDS.x1 - 4, tx));
    const cz = Math.max(MAP_BOUNDS.z1 + 4, Math.min(MAP_BOUNDS.z0 - 4, tz));
    state.roTarget = { x: cx, z: cz };
    state.roSitting = false;
    stallTimer = 0;
    lastDistCheck = Math.hypot(cx - pos.x, cz - pos.z);
  }

  late.roGroundClick = (clientX, clientY) => {
    if (!state.started || !dlg.hidden || state.busy || state.driving || indoor() || !$('mapw').hidden) return;
    clickNdc.set((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1);
    clickRay.setFromCamera(clickNdc, camera);
    groundPlane.constant = -groundH(pos.x, pos.z);
    if (clickRay.ray.intersectPlane(groundPlane, hitPt)) {
      if (Math.hypot(hitPt.x - pos.x, hitPt.z - pos.z) < 90) setMoveTarget(hitPt.x, hitPt.z);
    }
  };

  late.roSteer = (dt, spd) => {
    const t = state.roTarget;
    if (!t || indoor()) { state.roTarget = null; return { vx: 0, vz: 0 }; }
    const dx = t.x - pos.x, dz = t.z - pos.z, d = Math.hypot(dx, dz);
    if (d < 0.38) { state.roTarget = null; return { vx: 0, vz: 0 }; }
    stallTimer += dt;
    if (stallTimer > 0.75) {
      if (lastDistCheck - d < 0.08) { state.roTarget = null; return { vx: 0, vz: 0 }; }
      lastDistCheck = d;
      stallTimer = 0;
    }
    const baseAng = Math.atan2(dx, dz);
    const step = Math.min(0.72, d);
    let chosenAng = baseAng;
    for (let i = 0; i < STEER_ANGLES.length; i++) {
      const a = baseAng + STEER_ANGLES[i];
      const wx = pos.x + Math.sin(a) * step, wz = pos.z + Math.cos(a) * step;
      probePt.x = wx; probePt.z = wz;
      resolve(probePt);
      if (Math.hypot(probePt.x - wx, probePt.z - wz) < 0.045) {
        chosenAng = a;
        break;
      }
    }
    const s = spd * Math.min(1, d / 0.9);
    return { vx: Math.sin(chosenAng) * s, vz: Math.cos(chosenAng) * s };
  };

  /* ---------- 4. 戶外高樓與斜屋頂遮擋自動半透明退讓（不急縮微縮鏡頭） ---------- */
  const occRay = new THREE.Raycaster();
  const occOrigin = new THREE.Vector3();
  const occInward = new THREE.Vector3();
  const fadedBuildings = new Map();

  function makeFadeClone(m) {
    const c = m.clone();
    c.transparent = true;
    c.depthWrite = false;
    c.opacity = 1;
    return c;
  }

  /* 建築半透明時，貼在它身上的細節零件（world/facade-kit.js）一起淡掉，才不會留下飄在空中的窗框 */
  const detailOf = new WeakMap(), detBox = new THREE.Box3();
  function fadeDetails(o, a) {
    let list = detailOf.get(o);
    if (!list) { detBox.setFromObject(o).expandByScalar(0.9); list = DETAILS.filter(d => { d.box.getCenter(hitPt); if (d.on !== null) hitPt.y = d.on; return detBox.containsPoint(hitPt); }); detailOf.set(o, list); }
    const k = Math.max(0, (a - 0.22) / 0.78);   // 牆面最淡是 0.22；細節直接淡到完全消失，才不會疊成一團網點
    for (const d of list) d.setFade(k > 0.98 ? 1 : k < 0.08 ? 0 : k);
  }

  late.roFadeOccluder = (dt, camT, camDir, dWant) => {
    const span = Math.max(1, dWant - 0.9);
    occOrigin.copy(camT).addScaledVector(camDir, dWant);
    occInward.copy(camDir).negate();
    occRay.set(occOrigin, occInward);
    occRay.far = span;
    const targets = roOccluders.length ? roOccluders : state.OCC;
    const hits = occRay.intersectObjects(targets, false);
    const hitSet = new Set();
    const fadeOut = o => {
      hitSet.add(o);
      if (fadedBuildings.has(o)) return;
      const orig = o.material, clone = Array.isArray(orig) ? orig.map(makeFadeClone) : makeFadeClone(orig);
      o.material = clone;
      fadedBuildings.set(o, { orig, clone, alpha: 1 });
    };
    // 鏡頭在大樓裡面時射線打不到它（從裡面看不到牆），但貼在外牆上的細節還是會擋住，也要淡掉
    for (const o of targets) if (o.userData.roBox && o.userData.roBox.containsPoint(occOrigin)) fadeOut(o);
    for (let i = 0; i < hits.length; i++) if (hits[i].object.isMesh && hits[i].distance <= span) fadeOut(hits[i].object);
    const k = 1 - Math.exp(-dt * 9), lo = hitSet.size > 2 ? 0.12 : 0.22;   // 疊了很多層時每層再淡一點，主角才看得清楚
    for (const [o, rec] of fadedBuildings) {
      const want = hitSet.has(o) ? lo : 1;
      rec.alpha += (want - rec.alpha) * k;
      if (want === 1 && rec.alpha > 0.98) {
        o.material = rec.orig; fadeDetails(o, 1);
        if (Array.isArray(rec.clone)) rec.clone.forEach(m => m.dispose());
        else rec.clone.dispose();
        fadedBuildings.delete(o);
        continue;
      }
      fadeDetails(o, rec.alpha);
      if (Array.isArray(rec.clone)) {
        rec.clone.forEach(m => {
          m.opacity = rec.alpha;
          if (m.emissiveMap) m.emissiveIntensity = cur.winGlow;
        });
      } else {
        rec.clone.opacity = rec.alpha;
        if (rec.clone.emissiveMap) rec.clone.emissiveIntensity = cur.winGlow;
      }
    }
  };

  /* ---------- 5. 潮濕腳印貼花（自然環境互動，不顯示雜訊進度條） ---------- */
  state.shoeWet = 0;
  const footTex = canvasTex(64, 64, g => {
    g.fillStyle = 'rgba(22, 42, 74, 0.82)';
    g.beginPath(); g.ellipse(32, 23, 12, 17, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(32, 49, 10, 9, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(130, 198, 240, 0.45)';
    g.lineWidth = 2;
    g.beginPath(); g.ellipse(32, 23, 13, 18, 0, 0, Math.PI * 2); g.stroke();
  });
  const FOOT_GEO = new THREE.PlaneGeometry(0.30, 0.44);
  const PRINTS = [];
  for (let i = 0; i < 36; i++) {
    const m = new THREE.Mesh(FOOT_GEO, basic({
      map: footTex, transparent: true, depthWrite: false, opacity: 0,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }));
    m.rotation.x = -Math.PI / 2;
    m.rotation.order = 'YXZ';
    m.visible = false;
    m.userData = { noOcc: true, life: 0 };
    scene.add(m);
    ROOMS.carry(m);
    PRINTS.push(m);
  }
  let printIdx = 0, stepAccum = 0, footSide = 1;

  function nearWaterSource() {
    if (state.swimming) return true;
    if (indoor()) return false;
    if ((skyU.gloom?.value || 0) > 0.25 && !state.holdUmbrella) return true;
    if (Math.hypot(pos.x, pos.z - FZ) < 6.55) return true;
    if (riverDist(pos.x, pos.z) < 4.75 && pos.y < 0.36) return true;
    return false;
  }

  function spawnFootprint() {
    const m = PRINTS[printIdx++ % PRINTS.length];
    const yaw = player.rotation.y;
    const ox = Math.cos(yaw) * 0.13 * footSide, oz = -Math.sin(yaw) * 0.13 * footSide;
    footSide = -footSide;
    const gh = groundH(pos.x + ox, pos.z + oz);
    m.position.set(pos.x + ox, gh + 0.034, pos.z + oz);
    m.rotation.set(-Math.PI / 2, yaw, 0, 'YXZ');
    m.userData.life = 1;
    m.material.opacity = 0.68 * Math.min(1, state.shoeWet * 1.4);
    m.visible = true;
  }

  /* ---------- 6. RO 經典頭頂表情泡泡與坐下休息姿勢 ---------- */
  const EMOTES = ['❤️', '🎵', '❗', '💧', '✨', '💤'];
  const emoteTextures = EMOTES.map(sym => canvasTex(128, 128, g => {
    g.fillStyle = 'rgba(255, 255, 255, 0.96)';
    g.strokeStyle = '#2d4b82';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(64, 56, 44, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(52, 95); g.lineTo(64, 114); g.lineTo(76, 95);
    g.closePath();
    g.fill();
    g.strokeStyle = '#2d4b82';
    g.lineWidth = 4;
    g.beginPath(); g.moveTo(52, 96); g.lineTo(64, 114); g.lineTo(76, 96); g.stroke();
    g.font = '62px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(sym, 64, 58);
  }));
  const emoteMat = new THREE.SpriteMaterial({ map: emoteTextures[0], transparent: true, depthWrite: false });
  const emoteSprite = new THREE.Sprite(emoteMat);
  emoteSprite.position.set(0, 2.38, 0);
  emoteSprite.scale.setScalar(0);
  emoteSprite.visible = false;
  emoteSprite.userData.noOcc = true;
  player.add(emoteSprite);
  let emoteTimer = 0, emoteAge = 0;

  late.roEmote = idx => {
    const tex = emoteTextures[idx % emoteTextures.length];
    if (!tex) return;
    emoteMat.map = tex;
    emoteMat.needsUpdate = true;
    emoteTimer = 3.6;
    emoteAge = 0;
    emoteSprite.visible = true;
  };

  state.roSitting = false;
  late.roToggleSit = () => {
    if (state.driving || state.swimming || state.isEagle || !state.grounded) return;
    state.roTarget = null;
    state.roSitting = !state.roSitting;
    if (state.roSitting) late.roEmote(1);
  };

  late.roPose = () => {
    rig.position.y = -0.24;
    rig.rotation.x = -0.06;
    H.hipL.rotation.x = -1.32;
    H.hipR.rotation.x = -1.32;
    H.shL.rotation.set(-0.35, 0, 0.14);
    H.shR.rotation.set(-0.35, 0, -0.14);
  };

  /* ---------- 7. 依現實世界時間（24 小時制）自動平滑切換天色與建築暖黃窗光 ---------- */
  const fixedHourParam = (() => {
    const q = new URLSearchParams(location.search).get('roHour');
    const n = q !== null ? Number(q) : NaN;
    return Number.isFinite(n) ? ((n % 24) + 24) % 24 : null;
  })();

  const KEYFRAMES = [
    { h: 0.0, sun: [-0.48, 0.68, 0.55], sCol: '#6c9eff', sInt: 0.50, hSky: '#3a5fa6', hGnd: '#26304f', hInt: 0.50, top: '#081129', hor: '#182d57', warm: '#6d9ae6', fog: '#122042', cT: '#4a5f8a', cB: '#2b3a5c', stars: 1.0, dusk: 0.0, night: 1.0, lamp: 3.4, win: 0.88 },
    { h: 5.0, sun: [-0.62, 0.42, 0.48], sCol: '#7ca6ff', sInt: 0.55, hSky: '#4268ac', hGnd: '#2b3554', hInt: 0.48, top: '#0d1938', hor: '#273f6e', warm: '#8aa8e6', fog: '#1b2d52', cT: '#5b6f99', cB: '#364669', stars: 0.82, dusk: 0.15, night: 0.85, lamp: 2.8, win: 0.78 },
    { h: 6.2, sun: [-0.76, 0.38, 0.42], sCol: '#ffcb9c', sInt: 1.12, hSky: '#d3b4cc', hGnd: '#74657e', hInt: 0.46, top: '#2c4c8c', hor: '#ffb38a', warm: '#ffd89c', fog: '#e6b89c', cT: '#ffe0c8', cB: '#b896ad', stars: 0.05, dusk: 0.75, night: 0.10, lamp: 1.25, win: 0.22 },
    { h: 8.5, sun: [-0.52, 0.66, 0.42], sCol: '#fff3db', sInt: 1.26, hSky: '#9ac8ff', hGnd: '#9aa884', hInt: 0.44, top: '#266ee6', hor: '#bfe4ff', warm: '#ffe8bd', fog: '#c8e4fa', cT: '#ffffff', cB: '#dbe4f2', stars: 0.0, dusk: 0.0, night: 0.0, lamp: 0.60, win: 0.0 },
    { h: 13.5, sun: [0.68, 0.64, 0.36], sCol: '#fff2d6', sInt: 1.28, hSky: '#9ac8ff', hGnd: '#9aa884', hInt: 0.44, top: '#266ee6', hor: '#bfe4ff', warm: '#ffe8bd', fog: '#c8e4fa', cT: '#ffffff', cB: '#dbe4f2', stars: 0.0, dusk: 0.0, night: 0.0, lamp: 0.60, win: 0.0 },
    { h: 16.6, sun: [0.74, 0.50, 0.42], sCol: '#ffe2b8', sInt: 1.22, hSky: '#b5ccf5', hGnd: '#8c8c78', hInt: 0.43, top: '#2b63cf', hor: '#d8e3f8', warm: '#ffd89e', fog: '#d4dfef', cT: '#fff6eb', cB: '#cfd6e6', stars: 0.0, dusk: 0.22, night: 0.0, lamp: 0.85, win: 0.12 },
    { h: 17.8, sun: [0.80, 0.34, 0.48], sCol: '#ffbd8a', sInt: 1.20, hSky: '#c4a4d6', hGnd: '#6a5480', hInt: 0.50, top: '#34326e', hor: '#ff9866', warm: '#ffc980', fog: '#e8a382', cT: '#ffd0b2', cB: '#b486a2', stars: 0.25, dusk: 1.0, night: 0.08, lamp: 2.2, win: 0.72 },
    { h: 19.0, sun: [-0.46, 0.66, 0.54], sCol: '#6c9eff', sInt: 0.52, hSky: '#3a5fa6', hGnd: '#26304f', hInt: 0.50, top: '#09122b', hor: '#192e59', warm: '#6d9ae6', fog: '#122042', cT: '#4a5f8a', cB: '#2b3a5c', stars: 1.0, dusk: 0.0, night: 1.0, lamp: 3.4, win: 0.88 },
    { h: 24.0, sun: [-0.48, 0.68, 0.55], sCol: '#6c9eff', sInt: 0.50, hSky: '#3a5fa6', hGnd: '#26304f', hInt: 0.50, top: '#081129', hor: '#182d57', warm: '#6d9ae6', fog: '#122042', cT: '#4a5f8a', cB: '#2b3a5c', stars: 1.0, dusk: 0.0, night: 1.0, lamp: 3.4, win: 0.88 },
  ].map(k => ({
    ...k,
    sunV: new THREE.Vector3(...k.sun).normalize(),
    sColC: new THREE.Color(k.sCol), hSkyC: new THREE.Color(k.hSky), hGndC: new THREE.Color(k.hGnd),
    topC: new THREE.Color(k.top), horC: new THREE.Color(k.hor), warmC: new THREE.Color(k.warm),
    fogC: new THREE.Color(k.fog), cTC: new THREE.Color(k.cT), cBC: new THREE.Color(k.cB),
  }));

  const WIN_DAY = new THREE.Color('#5c7686');
  const WIN_LIT = new THREE.Color('#ffd07c');
  const GLOOM_FOG = new THREE.Color('#8f9aa5'), GLOOM_CLOUD = new THREE.Color('#7d8792');

  const TIME_MODES = [
    { id: 'day', icon: '☀', label: '明亮白晝', h: 10.5 },
    { id: 'dusk', icon: '🌇', label: '金橘夕照', h: 17.8 },
    { id: 'night', icon: '🌙', label: '星夜暖窗', h: 21.0 },
    { id: 'auto', icon: '🕐', label: '依現實時間', h: null },
  ];
  let timeModeIdx = 0;

  function getRealHour() {
    if (fixedHourParam !== null) return fixedHourParam;
    const m = TIME_MODES[timeModeIdx];
    if (m && m.h !== null) return m.h;
    const now = new Date();
    return now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
  }

  function evalTimeState(h, out) {
    let a = KEYFRAMES[0], b = KEYFRAMES[KEYFRAMES.length - 1];
    for (let i = 0; i < KEYFRAMES.length - 1; i++) {
      if (h >= KEYFRAMES[i].h && h <= KEYFRAMES[i + 1].h) { a = KEYFRAMES[i]; b = KEYFRAMES[i + 1]; break; }
    }
    const span = Math.max(0.001, b.h - a.h);
    let u = (h - a.h) / span;
    u = u * u * (3 - 2 * u);
    out.sunDir.copy(a.sunV).lerp(b.sunV, u).normalize();
    out.sunCol.copy(a.sColC).lerp(b.sColC, u);
    out.sunInt = a.sInt + (b.sInt - a.sInt) * u;
    out.hemiSky.copy(a.hSkyC).lerp(b.hSkyC, u);
    out.hemiGnd.copy(a.hGndC).lerp(b.hGndC, u);
    out.hemiInt = a.hInt + (b.hInt - a.hInt) * u;
    out.top.copy(a.topC).lerp(b.topC, u);
    out.hor.copy(a.horC).lerp(b.horC, u);
    out.warm.copy(a.warmC).lerp(b.warmC, u);
    out.fog.copy(a.fogC).lerp(b.fogC, u);
    out.cTop.copy(a.cTC).lerp(b.cTC, u);
    out.cBot.copy(a.cBC).lerp(b.cBC, u);
    out.stars = a.stars + (b.stars - a.stars) * u;
    out.dusk = a.dusk + (b.dusk - a.dusk) * u;
    out.night = a.night + (b.night - a.night) * u;
    out.lampMul = a.lamp + (b.lamp - a.lamp) * u;
    out.winGlow = a.win + (b.win - a.win) * u;
  }

  const cur = {
    sunDir: new THREE.Vector3(), sunCol: new THREE.Color(), sunInt: 1.28,
    hemiSky: new THREE.Color(), hemiGnd: new THREE.Color(), hemiInt: 0.44,
    top: new THREE.Color(), hor: new THREE.Color(), warm: new THREE.Color(),
    fog: new THREE.Color(), cTop: new THREE.Color(), cBot: new THREE.Color(),
    stars: 0, dusk: 0, night: 0, lampMul: 0.6, winGlow: 0,
  };
  evalTimeState(getRealHour(), cur);

  /* ---------- 8. 極簡介面：移除左上大資訊卡，保留輕巧地點膠囊、日夕夜切換、表情、明信片拍照與奇遇圖鑑 ---------- */
  const hud = $('hud');
  const leftCol = hud.querySelector('.col');
  const rightCol = hud.querySelector('.col.r');
  const locEl = $('locname');
  const locChip = locEl.closest('.chip');
  const miniEl = $('mini');

  if (locChip) {
    locChip.id = 'ro-loc-pill';
    const ico = locChip.querySelector('.ico');
    if (ico) ico.textContent = '✦';
  }

  // 左上極簡工具鈕（跟在音樂鈕後面，且不拆動 #snd 位置，相容山上與達賢時間鈕）
  const timeBtn = document.createElement('button');
  timeBtn.type = 'button';
  timeBtn.id = 'ro-time-btn';
  timeBtn.className = 'chip ro-icon-chip';
  timeBtn.setAttribute('aria-label', '切換日夜天色');
  timeBtn.title = `天色：${TIME_MODES[0].label}（點擊切換日／夕／夜）`;
  timeBtn.textContent = TIME_MODES[0].icon;

  const emoteBtn = document.createElement('button');
  emoteBtn.type = 'button';
  emoteBtn.id = 'ro-emote-btn';
  emoteBtn.className = 'chip ro-icon-chip';
  emoteBtn.setAttribute('aria-label', '角色表情與坐下');
  emoteBtn.textContent = '😊';

  const photoBtn = document.createElement('button');
  photoBtn.type = 'button';
  photoBtn.id = 'ro-photo-btn';
  photoBtn.className = 'chip ro-icon-chip';
  photoBtn.setAttribute('aria-label', '拍攝紀念明信片');
  photoBtn.textContent = '📷';

  const emoteBar = document.createElement('div');
  emoteBar.id = 'ro-emote-bar';
  emoteBar.hidden = true;
  EMOTES.forEach((sym, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = sym;
    b.title = `表情 ${i + 1}`;
    b.addEventListener('click', () => { late.roEmote(i); emoteBar.hidden = true; });
    emoteBar.appendChild(b);
  });
  const sitBtn = document.createElement('button');
  sitBtn.type = 'button';
  sitBtn.className = 'ro-sit-pill';
  sitBtn.textContent = '🪑 坐下';
  sitBtn.addEventListener('click', () => { late.roToggleSit(); emoteBar.hidden = true; });
  emoteBar.appendChild(sitBtn);

  leftCol.append(timeBtn, emoteBtn, photoBtn, emoteBar);

  timeBtn.addEventListener('click', () => {
    timeModeIdx = (timeModeIdx + 1) % TIME_MODES.length;
    const m = TIME_MODES[timeModeIdx];
    timeBtn.textContent = m.icon;
    timeBtn.title = `天色：${m.label}（點擊切換日／夕／夜）`;
    clockSampleTimer = 0;
    toast(`${m.icon} 天色切換：${m.label}`);
  });

  emoteBtn.addEventListener('click', () => {
    emoteBar.hidden = !emoteBar.hidden;
    if (!emoteBar.hidden && document.body.classList.contains('ro-menu-open')) {
      document.body.classList.remove('ro-menu-open');
      menuBtn.setAttribute('aria-expanded', 'false');
      menuBtn.textContent = '☰ 選單';
    }
  });

  // 右上方形雷達小地圖 ＋ 手機選單鈕 ＋ 奇遇圖鑑鈕
  const mapCard = document.createElement('div');
  mapCard.id = 'ro-map-card';
  mapCard.innerHTML = `<div class="ro-map-head"><span>nccu100</span><span class="ro-map-sub">可點擊導航</span></div>`;
  mapCard.appendChild(miniEl);

  const menuBtn = document.createElement('button');
  menuBtn.type = 'button';
  menuBtn.id = 'ro-menu-btn';
  menuBtn.className = 'chip ro-menu-btn';
  menuBtn.setAttribute('aria-expanded', 'false');
  menuBtn.textContent = '☰ 選單';

  const codexBtn = document.createElement('button');
  codexBtn.type = 'button';
  codexBtn.id = 'ro-codex-open';
  codexBtn.className = 'chip';
  codexBtn.textContent = '🏆 奇遇圖鑑';

  rightCol.prepend(mapCard, menuBtn);
  rightCol.appendChild(codexBtn);

  menuBtn.addEventListener('click', () => {
    const next = !document.body.classList.contains('ro-menu-open');
    document.body.classList.toggle('ro-menu-open', next);
    menuBtn.setAttribute('aria-expanded', String(next));
    menuBtn.textContent = next ? '✕ 收合' : '☰ 選單';
    if (next) emoteBar.hidden = true;
  });

  rightCol.addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (btn && btn !== menuBtn && document.body.classList.contains('ro-menu-open')) {
      document.body.classList.remove('ro-menu-open');
      menuBtn.setAttribute('aria-expanded', 'false');
      menuBtn.textContent = '☰ 選單';
    }
  });

  renderer.domElement.addEventListener('pointerdown', () => {
    emoteBar.hidden = true;
    if (document.body.classList.contains('ro-menu-open')) {
      document.body.classList.remove('ro-menu-open');
      menuBtn.setAttribute('aria-expanded', 'false');
      menuBtn.textContent = '☰ 選單';
    }
  });

  /* ---------- 9. 一鍵紀念明信片拍照對話框與校園奇遇圖鑑對話框 ---------- */
  const roModal = document.createElement('dialog');
  roModal.id = 'ro-modal';
  document.body.appendChild(roModal);

  function closeRoModal() {
    if (roModal.open) roModal.close();
    state.bzBoothBrowsing = false;
  }
  roModal.addEventListener('close', () => { state.bzBoothBrowsing = false; });
  roModal.addEventListener('click', e => { if (e.target === roModal) closeRoModal(); });

  let pendingPhotoCapture = false;

  photoBtn.addEventListener('click', () => {
    if (!state.started || state.busy || state.bzBoothBrowsing) return;
    emoteBar.hidden = true;
    resetHeldInput();
    vel.set(0, 0, 0);
    pendingPhotoCapture = true;
  });

  late.roAfterRender = () => {
    if (!pendingPhotoCapture) return;
    pendingPhotoCapture = false;
    const src = renderer.domElement;
    const cw = Math.min(1280, src.width), ch = Math.round(cw * (src.height / Math.max(1, src.width)));
    const out = document.createElement('canvas');
    out.width = cw + 48;
    out.height = ch + 104;
    const g = out.getContext('2d');
    g.fillStyle = '#f8fbff';
    g.fillRect(0, 0, out.width, out.height);
    g.drawImage(src, 24, 24, cw, ch);
    g.strokeStyle = '#d4e2f7';
    g.lineWidth = 2;
    g.strokeRect(24, 24, cw, ch);
    g.fillStyle = '#1e3152';
    g.font = `900 ${Math.max(18, Math.round(cw * 0.024))}px "Noto Sans TC",sans-serif`;
    g.fillText(`✦ 政大校園 · ${state.zone || '漫步中'}`, 28, ch + 68);
    const d = new Date();
    const stamp = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    g.fillStyle = '#6880a8';
    g.font = `700 ${Math.max(14, Math.round(cw * 0.018))}px ui-monospace,monospace`;
    g.textAlign = 'right';
    g.fillText(`NCCU 100 · ${stamp}`, out.width - 28, ch + 68);
    const dataUrl = out.toDataURL('image/png');
    state.bzBoothBrowsing = true;
    roModal.innerHTML = `
      <div class="ro-modal-head">
        <h2>📷 校園紀念明信片</h2>
        <button type="button" class="ro-modal-close">關閉</button>
      </div>
      <img class="ro-photo-img" src="${dataUrl}" alt="政大校園紀念明信片" />
      <p class="ro-modal-tip">電腦可點下方按鈕下載；手機（含 LINE 瀏覽器）可直接長按圖片儲存到相簿！</p>
      <div class="ro-modal-actions">
        <a class="ro-primary-btn" href="${dataUrl}" download="nccu100-postcard.png">下載明信片 PNG</a>
      </div>
    `;
    roModal.querySelector('.ro-modal-close').addEventListener('click', closeRoModal);
    roModal.showModal();
    toast('📸 已拍下校園明信片！');
  };

  const CLUES = [
    { icon: '💎', title: '三顆百年故事水晶', check: () => `${crystals.filter(c => c.got).length} / ${crystals.length} 已收集`, hint: '散落在山下校園廣場、步道與河畔，靠近右上小地圖的金色星點即可發現。' },
    { icon: '🦅', title: '政大雄鷹翱翔天際', check: () => (state.isEagle ? '已變身 ✓' : '待解鎖'), hint: '集齊三顆故事水晶後找校長聊聊，或前往體育館挑戰投籃支線。' },
    { icon: '🐎', title: '老校長騎馬與精神堡壘', check: () => (state.flags?.has('letterDone') || state.letterDone ? '已完成 ✓' : '待探索'), hint: '在校園裡尋找騎著駿馬的老校長，挑戰校史問答拿任務信函。' },
    { icon: '☔', title: '石獅子祈雨與借傘奇遇', check: () => ((skyU.gloom?.value || 0) > 0.2 ? '降雨中 🌧️' : '晴朗'), hint: '去摸摸校門或四維堂附近的石獅子，說不定會發生天氣異變！' },
    { icon: '🚓', title: '駐警隊巡邏車兜風', check: () => (state.driving ? '駕駛中' : '可試駕'), hint: '在校園車道旁找到駐警隊巡邏車，即可上車暢遊全校。' },
    { icon: '🍵', title: '包種茶節市集集章', check: () => (state.flags?.has('bz26_active') ? '活動進行中 ✓' : '找四維堂前邀請人'), hint: '與四維堂前邀請人對話即可開啟 37 系帳篷市集、小遊戲與學院護照。' },
  ];

  codexBtn.addEventListener('click', () => {
    if (!state.started || state.busy || state.bzBoothBrowsing) return;
    resetHeldInput();
    vel.set(0, 0, 0);
    state.bzBoothBrowsing = true;
    const achvHtml = Object.entries(ACHIEVEMENTS).map(([id, a]) => {
      const unlocked = Boolean(state['achv_' + id] || state.flags?.has('achv_' + id));
      return `<div class="ro-codex-card ${unlocked ? 'is-done' : ''}">
        <div class="ro-codex-ico">${unlocked ? a.icon : '🔒'}</div>
        <div class="ro-codex-info">
          <div class="ro-codex-title">${a.title} <span>${unlocked ? '已解鎖 ✓' : '隱藏成就'}</span></div>
          <div class="ro-codex-desc">${unlocked ? a.desc : '在校園中觸發特定奇遇即可解鎖這枚傳說徽章！'}</div>
        </div>
      </div>`;
    }).join('');
    const clueHtml = CLUES.map(c => `<div class="ro-codex-card">
      <div class="ro-codex-ico">${c.icon}</div>
      <div class="ro-codex-info">
        <div class="ro-codex-title">${c.title} <span>${c.check()}</span></div>
        <div class="ro-codex-desc">${c.hint}</div>
      </div>
    </div>`).join('');
    roModal.innerHTML = `
      <div class="ro-modal-head">
        <h2>🏆 政大奇遇與成就圖鑑</h2>
        <button type="button" class="ro-modal-close">關閉</button>
      </div>
      <h3 class="ro-codex-sec">傳說徽章</h3>
      <div class="ro-codex-list">${achvHtml}</div>
      <h3 class="ro-codex-sec">校園探索線索</h3>
      <div class="ro-codex-list">${clueHtml}</div>
    `;
    roModal.querySelector('.ro-modal-close').addEventListener('click', closeRoModal);
    roModal.showModal();
  });

  // 底部操作列說明（僅桌面顯示）
  const keysEl = $('keys');
  if (keysEl) {
    keysEl.innerHTML = `
      <span><kbd>左鍵</kbd>點地導航</span>
      <span><kbd>右鍵拖曳</kbd>轉視角</span>
      <span><kbd>滾輪</kbd>縮放</span>
      <span><kbd>WASD</kbd>／<kbd>E</kbd>互動</span>
      <span><kbd>1-6</kbd>表情</span>
      <span><kbd>X</kbd>坐下</span>
    `;
  }

  /* ---------- 10. 右上方形雷達小地圖（含點擊導航、水晶星點與附近互動點） ---------- */
  const MINI_SPAN = 48;
  miniEl.addEventListener('click', e => {
    if (!state.started || !dlg.hidden || state.busy || state.driving || indoor()) return;
    const rect = miniEl.getBoundingClientRect();
    const u = (e.clientX - rect.left) / Math.max(1, rect.width);
    const v = (e.clientY - rect.top) / Math.max(1, rect.height);
    setMoveTarget(pos.x - (u * 2 - 1) * MINI_SPAN, pos.z - (v * 2 - 1) * MINI_SPAN);
  });

  late.drawRoMini = (mg, W) => {
    const px = x => W / 2 + ((pos.x - x) / MINI_SPAN) * (W / 2);
    const py = z => W / 2 + ((pos.z - z) / MINI_SPAN) * (W / 2);
    const sc = (W / 2) / MINI_SPAN;

    mg.fillStyle = '#85cf62';
    mg.fillRect(0, 0, W, W);

    mg.fillStyle = 'rgba(112, 188, 78, 0.35)';
    const stepG = 12 * sc;
    const ox = ((pos.x % 12) + 12) % 12 * sc, oz = ((pos.z % 12) + 12) % 12 * sc;
    for (let x = -stepG + ox; x < W + stepG; x += stepG) {
      for (let y = -stepG + oz; y < W + stepG; y += stepG) {
        if ((Math.round((x - ox) / stepG) + Math.round((y - oz) / stepG)) & 1) mg.fillRect(x, y, stepG, stepG);
      }
    }

    const road = (pts, w, col) => {
      mg.strokeStyle = col; mg.lineWidth = w * sc; mg.lineCap = 'round'; mg.lineJoin = 'round';
      mg.beginPath(); pts.forEach(([x, z], i) => (i ? mg.lineTo(px(x), py(z)) : mg.moveTo(px(x), py(z)))); mg.stroke();
    };
    road([[-160, 25], [170, 25]], 13, '#dcd8cf');
    road([[-90, bdZ(-90)], [0, bdZ(0)], [94, bdZ(94)]], 7, '#e8e4db');
    road([[SIWEI.x0, swZ(SIWEI.x0)], [SIWEI.x1, swZ(SIWEI.x1)]], 10, '#e5dfd4');
    road([[0, 16], [0, -78]], 12, '#ece9e1');
    road(CREEK_ROAD, 6, '#e4e0d7');
    road([[-88, 15], [-88, -176]], 7, '#e2ded5');
    road([[23.5, -60], [23.5, -172]], 7, '#e2ded5');

    mg.fillStyle = '#eeece5';
    mg.beginPath(); mg.arc(px(0), py(FZ), 10.8 * sc, 0, Math.PI * 2); mg.fill();
    road(RIV, 7.5, '#3eb5e0');
    road(RIV, 3.4, '#7be0f7');
    [[BR.x, BR.z, '#c78a52'], [-88, -149, '#d6d2c8'], [19.3, -178, '#d6d2c8']].forEach(([bx, bz, bc]) => {
      const x = px(bx), y = py(bz);
      if (x < -10 || x > W + 10 || y < -10 || y > W + 10) return;
      mg.fillStyle = bc; mg.strokeStyle = '#6e5239'; mg.lineWidth = 1.2;
      mg.fillRect(x - 3.2 * sc, y - 4.6 * sc, 6.4 * sc, 9.2 * sc);
      mg.strokeRect(x - 3.2 * sc, y - 4.6 * sc, 6.4 * sc, 9.2 * sc);
    });
    mg.fillStyle = '#42bce6';
    mg.strokeStyle = '#d8dde6';
    mg.lineWidth = 2;
    mg.beginPath(); mg.arc(px(0), py(FZ), 5.4 * sc, 0, Math.PI * 2); mg.fill(); mg.stroke();
    mg.fillStyle = '#f2c957';
    mg.beginPath(); mg.arc(px(0), py(FZ), 1.6 * sc, 0, Math.PI * 2); mg.fill();

    const roofPalette = ['#5b7ec9', '#c96252', '#6c8fd4', '#cf745c', '#d8d2c5'];
    world.mapShapes.forEach((m, i) => {
      if (!m.w || !m.d) return;
      const rx = px(m.x + m.w / 2), ry = py(m.z + m.d / 2), rw = m.w * sc, rh = m.d * sc;
      if (rx + rw < -4 || rx > W + 4 || ry + rh < -4 || ry > W + 4) return;
      mg.fillStyle = roofPalette[i % roofPalette.length];
      mg.strokeStyle = 'rgba(36, 52, 84, 0.55)';
      mg.lineWidth = 1.5;
      mg.fillRect(rx, ry, rw, rh);
      mg.strokeRect(rx, ry, rw, rh);
    });

    const sakuraKey = new Set(SAKURA_TREES.map(t => `${t.x.toFixed(1)},${t.z.toFixed(1)}`));
    for (let i = 0; i < FOLIAGE.length; i++) {
      const f = FOLIAGE[i];
      const tx = px(f.x), tz = py(f.z);
      if (tx < -4 || tx > W + 4 || tz < -4 || tz > W + 4) continue;
      const isPink = sakuraKey.has(`${f.x.toFixed(1)},${f.z.toFixed(1)}`);
      mg.fillStyle = isPink ? '#e68bb1' : '#459e48';
      mg.beginPath(); mg.arc(tx, tz, (isPink ? 2.5 : 2.1) * sc, 0, Math.PI * 2); mg.fill();
    }

    // 探索雷達：附近可互動奇遇點（淡藍圓點）與未收集故事水晶（閃爍金星）
    for (let i = 0; i < spots.length; i++) {
      const s = spots[i];
      if (s.room || s.x === undefined || !s.ok?.()) continue;
      const sx = px(s.x), sz = py(s.z);
      if (sx < 4 || sx > W - 4 || sz < 4 || sz > W - 4) continue;
      mg.fillStyle = 'rgba(37, 99, 235, 0.72)';
      mg.beginPath(); mg.arc(sx, sz, 2.6, 0, Math.PI * 2); mg.fill();
    }
    for (let i = 0; i < crystals.length; i++) {
      const c = crystals[i];
      if (c.got) continue;
      const cx = px(c.g.position.x), cz = py(c.g.position.z);
      if (cx < 6 || cx > W - 6 || cz < 6 || cz > W - 6) continue;
      mg.fillStyle = '#fbbf24';
      mg.strokeStyle = '#78350f';
      mg.lineWidth = 1.5;
      mg.beginPath(); mg.arc(cx, cz, 4.6 + Math.sin(state.time * 5 + i) * 1.1, 0, Math.PI * 2); mg.fill(); mg.stroke();
    }

    if (state.roTarget) {
      const tx = px(state.roTarget.x), tz = py(state.roTarget.z);
      mg.strokeStyle = '#2684ff'; mg.lineWidth = 3;
      mg.beginPath(); mg.arc(tx, tz, 7 + Math.sin(state.time * 6) * 2, 0, Math.PI * 2); mg.stroke();
      mg.fillStyle = '#ffffff';
      mg.beginPath(); mg.arc(tx, tz, 3.5, 0, Math.PI * 2); mg.fill();
    }

    mg.save();
    mg.translate(W / 2, W / 2);
    mg.save();
    mg.rotate(-(state.yaw + Math.PI));
    const cg = mg.createRadialGradient(0, 0, 0, 0, 0, W * 0.38);
    cg.addColorStop(0, 'rgba(62, 134, 245, 0.34)');
    cg.addColorStop(1, 'rgba(62, 134, 245, 0)');
    mg.fillStyle = cg;
    mg.beginPath(); mg.moveTo(0, 0); mg.arc(0, 0, W * 0.38, -Math.PI / 2 - 0.42, -Math.PI / 2 + 0.42); mg.closePath(); mg.fill();
    mg.restore();

    mg.rotate(-(state.driving ? state.carYaw : player.rotation.y));
    mg.fillStyle = '#ef4444';
    mg.strokeStyle = '#ffffff';
    mg.lineWidth = 4;
    mg.beginPath();
    mg.moveTo(0, -13); mg.lineTo(9, 9); mg.lineTo(0, 4); mg.lineTo(-9, 9); mg.closePath();
    mg.stroke(); mg.fill();
    mg.restore();
  };

  /* ---------- 11. 每幀更新（現實時間光影、建築窗光、遠距剔除、潮濕腳印、表情泡泡） ---------- */
  const targetTimeState = {
    sunDir: new THREE.Vector3(), sunCol: new THREE.Color(), sunInt: 1.28,
    hemiSky: new THREE.Color(), hemiGnd: new THREE.Color(), hemiInt: 0.44,
    top: new THREE.Color(), hor: new THREE.Color(), warm: new THREE.Color(),
    fog: new THREE.Color(), cTop: new THREE.Color(), cBot: new THREE.Color(),
    stars: 0, dusk: 0, night: 0, lampMul: 0.6, winGlow: 0,
  };
  let wasBrowsing = false;
  let clockSampleTimer = 0;
  let cullTimer = 0;
  let nearSakura = true;
  evalTimeState(getRealHour(), targetTimeState);

  late.roTick = dt => {
    const browsing = !!state.bzBoothBrowsing;
    if (NPCS.length !== styledNpcCount || (wasBrowsing && !browsing)) {
      markActorTree(player, null);
      NPCS.forEach(n => markActorTree(n.g, null));
      styledNpcCount = NPCS.length;
    }
    wasBrowsing = browsing;

    // 每 2 秒依現實世界時鐘重新取樣目標光影，每幀平滑過渡
    clockSampleTimer -= dt;
    if (clockSampleTimer <= 0) {
      clockSampleTimer = 2.0;
      evalTimeState(getRealHour(), targetTimeState);
    }

    const lk = 1 - Math.exp(-dt * 3.5);
    const gl = skyU.gloom ? skyU.gloom.value : 0;
    cur.sunDir.lerp(targetTimeState.sunDir, lk).normalize();
    cur.sunCol.lerp(targetTimeState.sunCol, lk);
    cur.sunInt += (targetTimeState.sunInt - cur.sunInt) * lk;
    cur.hemiSky.lerp(targetTimeState.hemiSky, lk);
    cur.hemiGnd.lerp(targetTimeState.hemiGnd, lk);
    cur.hemiInt += (targetTimeState.hemiInt - cur.hemiInt) * lk;
    cur.top.lerp(targetTimeState.top, lk);
    cur.hor.lerp(targetTimeState.hor, lk);
    cur.warm.lerp(targetTimeState.warm, lk);
    cur.stars += (targetTimeState.stars - cur.stars) * lk;
    cur.fog.lerp(targetTimeState.fog, lk);
    cur.cTop.lerp(targetTimeState.cTop, lk);
    cur.cBot.lerp(targetTimeState.cBot, lk);
    cur.dusk += (targetTimeState.dusk - cur.dusk) * lk;
    cur.night += (targetTimeState.night - cur.night) * lk;
    cur.lampMul += (targetTimeState.lampMul - cur.lampMul) * lk;
    cur.winGlow += (targetTimeState.winGlow - cur.winGlow) * lk;

    SUN.copy(cur.sunDir);
    // 場景質感（render/scene-fx.js）：雲影只在白天晴天，路燈照明只在傍晚之後
    sceneFx.sun.copy(cur.sunDir);
    sceneFx.cloud = Math.max(0, 1 - cur.night * 1.6) * (1 - gl) * 0.85;
    sceneFx.night = Math.min(1, cur.night + cur.dusk * 0.28);
    if (sceneFx.night > 0.01 && !indoor()) updateLamps(dt);
    if (!indoor()) {
      sun.color.copy(cur.sunCol);
      sun.intensity = cur.sunInt * (1 - 0.7 * gl);
      hemi.color.copy(cur.hemiSky);
      hemi.groundColor.copy(cur.hemiGnd);
      hemi.intensity = cur.hemiInt * (1 - 0.35 * gl);
      if (scene.fog) scene.fog.color.copy(cur.fog).lerp(GLOOM_FOG, gl);
    } else if (fadedBuildings.size) {
      for (const [o, rec] of fadedBuildings) {
        o.material = rec.orig; fadeDetails(o, 1);
        if (Array.isArray(rec.clone)) rec.clone.forEach(m => m.dispose());
        else rec.clone.dispose();
      }
      fadedBuildings.clear();
    }

    skyU.uTop.value.copy(cur.top);
    skyU.uHor.value.copy(cur.hor);
    skyU.uWarm.value.copy(cur.warm);
    skyU.uStars.value = cur.stars * (1 - gl);
    cloudTop.color.copy(cur.cTop).lerp(GLOOM_CLOUD, gl);
    cloudBot.color.copy(cur.cBot).lerp(GLOOM_CLOUD, gl);
    waterU.dusk.value = cur.dusk;
    waterU.night.value = cur.night;
    for (const it of lampMats) it.mat.emissiveIntensity = it.base * cur.lampMul;
    for (const wm of winMats) wm.emissiveIntensity = cur.winGlow;
    winMat.color.copy(WIN_DAY).lerp(WIN_LIT, Math.min(1, cur.winGlow * 1.1));

    // 遠距粒子省電判斷（距離所有櫻花樹超過 75m 時暫停花瓣頂點更新）
    cullTimer -= dt;
    if (cullTimer <= 0 && SAKURA_TREES.length) {
      cullTimer = 0.5;
      nearSakura = SAKURA_TREES.some(t => Math.hypot(t.x - pos.x, t.z - pos.z) < 75);
    }

    // 頭頂表情泡泡彈跳動畫
    if (emoteTimer > 0) {
      emoteTimer -= dt;
      emoteAge += dt;
      if (emoteTimer <= 0) {
        emoteSprite.visible = false;
      } else {
        const pop = emoteAge < 0.22 ? Math.sin((emoteAge / 0.22) * (Math.PI * 0.65)) * 1.12 : 1 + Math.sin(emoteAge * 5) * 0.04;
        const fadeOut = Math.min(1, emoteTimer * 3.5);
        emoteSprite.scale.setScalar(0.86 * pop * fadeOut);
        emoteSprite.position.y = (state.roSitting ? 2.12 : 2.38) + Math.sin(emoteAge * 4) * 0.04;
      }
    }

    // 飄落櫻花瓣更新
    if (petalPoints) {
      petalPoints.visible = !indoor() && nearSakura;
      if (petalPoints.visible) {
        const pa = petalPoints.geometry.attributes.position;
        for (let i = 0; i < PETAL_N; i++) {
          const d = petalData[i];
          let y = pa.getY(i) - dt * d.sp;
          let x = pa.getX(i) + Math.sin(state.time * 1.4 + d.ph) * dt * 0.42;
          let z = pa.getZ(i) + Math.cos(state.time * 1.1 + d.ph) * dt * 0.32;
          if (y < 0.15) {
            const a = Math.random() * Math.PI * 2, r = Math.random() * 2.5 * d.tr.s;
            x = d.tr.x + Math.cos(a) * r;
            y = 3.2 * d.tr.s + Math.random() * 1.8;
            z = d.tr.z + Math.sin(a) * r;
          }
          pa.setXYZ(i, x, y, z);
        }
        pa.needsUpdate = true;
      }
    }

    // 地面點擊目標光圈動畫
    if (state.roTarget && !indoor()) {
      const gh = groundH(state.roTarget.x, state.roTarget.z);
      targetRing.position.set(state.roTarget.x, gh + 0.045, state.roTarget.z);
      const pulse = 0.88 + Math.sin(state.time * 5.5) * 0.14;
      targetRing.scale.setScalar(pulse);
      targetRing.rotation.z = state.time * 1.1;
      targetRing.visible = true;
    } else {
      targetRing.visible = false;
    }

    // 鞋底潮濕度與潮濕腳印
    const inWater = nearWaterSource();
    const sp = Math.hypot(vel.x, vel.z);
    if (inWater) {
      state.shoeWet = Math.min(1, state.shoeWet + dt * 1.6);
    } else if (state.shoeWet > 0) {
      state.shoeWet = Math.max(0, state.shoeWet - dt * (sp > 0.5 ? 0.075 : 0.022));
      if (state.grounded && !state.driving && sp > 0.5) {
        stepAccum += sp * dt;
        if (stepAccum >= 0.48) {
          stepAccum = 0;
          spawnFootprint();
        }
      }
    }
    for (const m of PRINTS) {
      if (!m.visible) continue;
      m.userData.life -= dt * 0.19;
      if (m.userData.life <= 0) { m.visible = false; continue; }
      m.material.opacity = 0.66 * m.userData.life;
    }
  };
}
