/** 山上灰盒的純建模與碰撞資料，供場景接線與 Node 幾何驗收共用。 */
import * as THREE from 'three';
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { R, LEVELS, STAIRS, RAMPS, LAYOUT, FLOOR_H, REGIONS, FILL_REGIONS, BRIDGES, BUILDING_FLOORS, LOBBY, PLAZA, SHANJU, ZQ10, footprintOf } from './layout.js';
import { heightAt, platformLevel, wallSegments, landscapeAt } from './terrain.js';
import { addRampDetails, rampDetailColliders } from './ramp-details.js';
import { addLobbyExterior } from './lobby-exterior.js';
import { addCourtyard, courtyardColliders, dTowerGeometries } from './courtyard.js';
import {createLobby,lobbyColliders} from './lobby.js';
import { zq10Colliders, deckGeometry } from './zq10-model.js';
import { HILL_ZONE, HILL_SIDE } from './hillside.js';
import { GRASS, hillsideGeometry, hillColliders, stairBoxes } from './hillside-model.js';
import { ASPHALT, roadMarks, roadSurfaces, slowWords, walkGeometry } from './road-model.js';
import { LAWN_ZONE, NORTH_ZONE } from './slopes.js';
import { bankColliders, bankWallGeometry, wallGeometry } from './wall-model.js';
import { plantColliders } from './trees.js';

const CELL = 0.25;
/** 每兩根木樁之間兩條橫木，跨懸崖時留空。 */
export function fenceRails() {
  const rails = [];
  const corners = [[R.x0, R.z0], [R.x1, R.z0], [R.x1, R.z1], [R.x0, R.z1]];
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % 4], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const at = d => a.map((v, k) => v + (b[k] - v) * d / length);
    for (let d = 0; d < length; d += 2.5) {
      const start = at(d), end = at(Math.min(length, d + 2.5));
      const ha = heightAt(...start), hb = heightAt(...end);
      if (Math.abs(ha - hb) > 0.5) continue;
      for (const offset of [0.45, 0.9]) rails.push({ a: start, b: end, y: Math.max(ha, hb) + offset });
    }
  });
  return rails;
}
const TOP = new THREE.BufferGeometry();
TOP.setAttribute('position', new THREE.Float32BufferAttribute([
  -0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, 0.5,
  -0.5, 0, -0.5, 0.5, 0, 0.5, 0.5, 0, -0.5,
], 3));
TOP.computeVertexNormals();
const BOX = new THREE.BoxGeometry(1, 1, 1);
/** 踏階方塊：底面埋在地裡，不畫。 */
const STEP = bottomless(BOX);
function bottomless(box) {
  const g = box.toNonIndexed(), n = g.attributes.normal, keep = [];
  for (let i = 0; i < n.count; i += 3) if (n.getY(i) > -0.5) keep.push(i, i + 1, i + 2);
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) out.setAttribute(name, new THREE.Float32BufferAttribute(keep.flatMap(i => Array.from({ length: a.itemSize }, (_, k) => a.array[i * a.itemSize + k])), a.itemSize));
  return out;
}
const grass = new THREE.MeshToonMaterial({ color: GRASS });
const groundMaterial = new THREE.MeshToonMaterial({ vertexColors: true });
// 照實拍好漢坡：深灰水泥踏階，不是米黃色。
const concrete = new THREE.MeshToonMaterial({ color: '#a29d90' });
const buildingMaterial = new THREE.MeshToonMaterial({ color: '#d8d4cc' });
const wallMaterial = new THREE.MeshToonMaterial({ color: '#a9a49a' });
const retaining = new THREE.MeshToonMaterial({ vertexColors: true });
const edgeMaterial = new THREE.MeshBasicMaterial({ color: '#2a2c4a', side: THREE.BackSide });
const roadMaterial = new THREE.MeshToonMaterial({ color: ASPHALT });
const paintMaterial = new THREE.MeshToonMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });

/**
 * 路面、路緣、標線與人行道（road-model.js）。2026-12-28：原本用 0.25 公尺小方格拼，邊緣是鋸齒；改成沿圓弧中線的整條路面。
 * userData.layer 是合批後的網格名稱：地圖與遠景工具用名字找得到，屋頂掃描與鏡頭遮擋略過（noOcc）。
 */
function addRoads(group, surfaces) {
  Object.assign(addMerged(group, '道路', [surfaces.flat], roadMaterial).userData, { layer: '環山道路', surface: true, surfaceOffset: 0.03 });
  const { marks, gutters } = roadMarks();
  Object.assign(addMerged(group, '路緣與人行道', [gutters, walkGeometry()], groundMaterial).userData, { layer: '環山道路', surface: true, surfaceOffset: 0.04 });
  const lines = addMerged(group, '道路標線', [marks], paintMaterial);
  // 「慢」字的貼圖由 map.js 進場時畫上，Node 測試只看幾何。
  const words = new THREE.Mesh(slowWords(), new THREE.MeshBasicMaterial({ color: '#f4f4ee', transparent: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
  words.name = '路面慢字'; group.add(words);
  for (const m of [lines, words]) m.userData.noOcc = true;
}

function addMerged(group, name, geometries, material) {
  if (!geometries.length) return;
  const geometry = mergeBufferGeometries(geometries.map(g => g.index ? g.toNonIndexed() : g));
  geometries.forEach(g => g.dispose());
  const mesh = new THREE.Mesh(geometry, material); mesh.name = name; group.add(mesh);
  return mesh;
}

function buildings() {
  return LAYOUT.buildings.filter(b => b.pts.every(([x, z]) =>
    x >= R.x0 && x <= R.x1 && z >= R.z0 && z <= R.z1)).map(b => ({ ...b, pts: footprintOf(b),
    base: b.osm === LOBBY.osm ? LOBBY.base : Math.min(...b.pts.map(([x, z]) => LEVELS[platformLevel(x, z)])),
    height: (BUILDING_FLOORS[b.osm] ?? (/十舍/.test(b.name) ? 8 : /九舍/.test(b.name) ? 6 : /五舍|六舍|七八舍/.test(b.name) ? 5 : 2)) * FLOOR_H,
  }));
}

/** 依 x 切線保留輪廓的一側，east 為真時留 x 大於切線的部分。 */
export function clipBuildingX(pts, cutX, east) {
  // 交換兩軸後沿用 clipBuilding：第二軸小於切線的一側是西側。
  return clipBuilding(pts.map(([x, z]) => [z, x]), cutX, !east).map(([z, x]) => [x, z]);
}

/** 十舍架空：整棟或切線東側的牆底抬到架空層頂（照片 8988、8998）。 */
function liftedParts(b) {
  const lift = ZQ10.lifted.find(l => l.building === b.osm);
  if (!lift) return [b];
  const top = b.base + b.height;
  if (lift.fromX === undefined) return [{ ...b, base: lift.bottom, height: top - lift.bottom }];
  const east = { ...b, pts: clipBuildingX(b.pts, lift.fromX, true), base: lift.bottom, height: top - lift.bottom };
  const west = clipBuildingX(b.pts, lift.fromX, false), ground = ZQ10.groundFloor;
  if (ground?.building !== b.osm) return [{ ...b, pts: west }, east];
  // 一樓挖出門廊與走廊：一樓只擠出實心塊，樓上恢復完整輪廓。
  return [{ ...b, pts: west, base: ground.top, height: top - ground.top },
    ...ground.parts.map(pts => ({ ...b, pts, height: ground.top - b.base })), east];
}

/** 山居塔樓由 shanju.js 另外建模，ABC 區只擠出切掉塔樓後的輪廓。 */
function withoutShanju(b) {
  return b.osm === SHANJU.osm ? { ...b, pts: SHANJU.rest } : b;
}

/** 塔樓一樓是騎樓：後段實心量體加前排柱子，柱間可以走進騎樓。 */
export function shanjuColliders() {
  const S = SHANJU, box = (x0, x1, z0, z1, kind) => ({ kind, building: 'shanju', obb: true,
    cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, th: 0, cs: 1, sn: 0 });
  const p = S.pillar / 2, zc = S.z1 - p;
  return [box(S.x0, S.x1, S.z0, S.arcade, 'building'),
    ...S.pillars.map(x => box(x - p, x + p, zc - p, zc + p, 'pillar'))];
}

/** 沿核可切線保留原輪廓，不以包圍盒取代建築外形。 */
function clipBuilding(pts, cutZ, north) {
  const result = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const inside = p => north ? p[1] <= cutZ : p[1] >= cutZ;
    if (inside(a)) result.push(a);
    if (inside(a) !== inside(b)) {
      const t = (cutZ - a[1]) / (b[1] - a[1]);
      result.push([a[0] + t * (b[0] - a[0]), cutZ]);
    }
  }
  return result;
}

/** 各棟擠出後才合併，描邊也以每棟中心膨脹，避免整座校區一起放大。 */
function addBuildingsAndWalls(group) {
  const shapes = [], edges = [];
  group.userData.buildings = buildings().map(b => ({ osm: b.osm, base: b.base, height: b.height }));
  for (const b of buildings().map(withoutShanju)) {
    if(b.osm===LOBBY.osm)continue;
    const bridge = BRIDGES.find(v => v.building === b.osm);
    const parts = bridge ? [
      { pts: clipBuilding(b.pts, bridge.cutZ, true), base: b.base, height: b.height },
      { pts: clipBuilding(b.pts, bridge.cutZ, false), base: bridge.bottom, height: b.base + b.height - bridge.bottom, bridge: true },
    ] : liftedParts(b);
    for (const part of parts) {
      const shape = new THREE.Shape(part.pts.map(([x, z]) => new THREE.Vector2(x, -z)));
      const g = new THREE.ExtrudeGeometry(shape, { depth: part.height, bevelEnabled: false, steps: 1 });
      g.rotateX(-Math.PI / 2).translate(0, part.base, 0);
      if (part.bridge) {
        const mesh = new THREE.Mesh(g, new THREE.MeshToonMaterial({ color: '#d8d4cc', side: THREE.DoubleSide }));
        mesh.name = '高架連通段'; group.add(mesh);
      } else shapes.push(g);
      g.computeBoundingBox();
      const center = g.boundingBox.getCenter(new THREE.Vector3()), size = g.boundingBox.getSize(new THREE.Vector3());
      edges.push(g.clone().translate(-center.x, -center.y, -center.z)
        .scale(1 + 0.08 / size.x, part.bridge ? 1 : 1 + 0.08 / size.y, 1 + 0.08 / size.z)
        .translate(center.x, center.y, center.z));
    }
    if (bridge) for (const [x, z] of bridge.posts) {
      const base = heightAt(x, z);
      shapes.push(BOX.clone().scale(bridge.postWidth, bridge.bottom - base, bridge.postWidth)
        .translate(x, (bridge.bottom + base) / 2, z));
    }
  }
  // 大廳以南的建物由十二公尺平台補至大廳地板，避免牆底浮空。
  const lobby = buildings().find(b => b.osm === LOBBY.osm);
  const fillShape = new THREE.Shape(clipBuilding(lobby.pts, LOBBY.bounds.z1, false).map(([x,z]) => new THREE.Vector2(x,-z)));
  const fill = new THREE.ExtrudeGeometry(fillShape, { depth: 3, bevelEnabled: false, steps: 1 });
  fill.rotateX(-Math.PI/2).translate(0,12,0);
  fill.computeBoundingBox();
  const fc=fill.boundingBox.getCenter(new THREE.Vector3()), fs=fill.boundingBox.getSize(new THREE.Vector3());
  edges.push(fill.clone().translate(-fc.x,-fc.y,-fc.z).scale(1+0.08/fs.x,1+0.08/fs.y,1+0.08/fs.z).translate(fc.x,fc.y,fc.z));
  addMerged(group, '九舍大廳下層填充', [fill], buildingMaterial);
  // 照片 9022、9027 的九舍 D 區西端圓弧樓梯間，併進建築網格。
  const tower = dTowerGeometries(); shapes.push(tower.body); edges.push(tower.edge);
  addMerged(group, '建築', shapes, buildingMaterial);
  addMerged(group, '建築描邊', edges, edgeMaterial);
  const chains = wallChains(), { walls, edges: wallEdges } = wallGeometry(chains), bank = bankWallGeometry();
  const wall = addMerged(group, '擋土牆', [walls, bank.walls], retaining);
  wall.userData.chains = chains.length; wall.userData.layer = '擋土牆';
  addMerged(group, '擋土牆描邊', [wallEdges, bank.edges], edgeMaterial).userData.chains = chains.length;
}

/** 同材質的小網格併進大網格，手機少畫一次。 */
function fold(group, from, into) {
  const a = group.getObjectByName(from), b = group.getObjectByName(into);
  // 這些材質都沒有貼圖，有的零件沒帶 UV，一起拿掉才合得起來。
  for (const g of [a.geometry, b.geometry]) g.deleteAttribute('uv');
  const geometry = mergeBufferGeometries([b.geometry, a.geometry]);
  a.geometry.dispose(); b.geometry.dispose(); b.geometry = geometry; group.remove(a);
}

/** 只在通路包圍框附近作精確投影，其餘直接取平台，避免整圖重算階梯。 */
// 好漢坡兩條支線改由 hillside-model.js 的整塊踏板建模（kind 'hill-stairs' 不再用小格實例）。
const passages = [...STAIRS.map(p => ({ ...p, kind: p.id === 'jiu-plaza' ? 'jiu-stairs' : HILL_SIDE[p.id] || p.id === 'anjiu-east' ? 'hill-stairs' : 'stairs' })),
  ...RAMPS.map(p => ({ ...p, kind: 'ramp' }))]
  // 安九往十舍的樓梯斜穿平台：多挖 0.16 公尺，平台小格的角不會凸到踏面上，缺口由兩側矮牆蓋住。
  .map(p => ({ ...p, reach: p.width / 2 + (p.id === 'anjiu-east' ? 0.16 : 0) })).map(p => ({ ...p,
    x0: Math.min(...p.path.map(v => v[0])) - p.reach,
    x1: Math.max(...p.path.map(v => v[0])) + p.reach,
    z0: Math.min(...p.path.map(v => v[1])) - p.reach,
    z1: Math.max(...p.path.map(v => v[1])) + p.reach,
  }));

function surfaceAt(x, z) {
  for (const p of passages) {
    if (x < p.x0 || x > p.x1 || z < p.z0 || z > p.z1) continue;
    for (let i = 1; i < p.path.length; i++) {
      const [ax, az] = p.path[i - 1], [bx, bz] = p.path[i];
      const dx = bx - ax, dz = bz - az;
      const raw = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), t = Math.max(0, Math.min(1, raw));
      // 好漢坡整塊踏板從起點開始、到終點為止，兩端外的半圓由一般地面負責。
      if (p.kind === 'hill-stairs' && ((i === 1 && raw < 0) || (i === p.path.length - 1 && raw > 1))) continue;
      if (Math.hypot(x - ax - dx * t, z - az - dz * t) <= p.reach) {
        // 好漢坡頂落在柏油路面上的部分由山坡路面蓋住，不另外畫台階。
        if (p.id === 'haohanpo' && landscapeAt(x, z)?.road && Math.abs(heightAt(x, z) - landscapeAt(x, z).h) < 1e-9) return { kind: 'hillside', h: 0 };
        return { kind: p.kind, h: heightAt(x, z) };
      }
    }
  }
  const land = landscapeAt(x, z);
  // 山坡另由 1 公尺網格建模；這裡只標記範圍，讓整片併成大長條。
  if (land?.kind === 'hillside') return { kind: 'hillside', h: 0 };
  return land ?? { kind: 'platform', h: LEVELS[platformLevel(x, z)] };
}

/** 等高網格先合併成水平長條，再合併上下相同長條，通路自動挖槽。 */
function surfaceRects() {
  const rects = [];
  let previous = new Map();
  for (let z = R.z0; z < R.z1; z += CELL) {
    const current = new Map();
    let run = null;
    function flush() {
      if (!run) return;
      const key = `${run.x0},${run.x1},${run.kind},${run.h}`;
      const existing = previous.get(key);
      if (existing) { existing.z1 = z + CELL; current.set(key, existing); }
      else { rects.push(run); current.set(key, run); }
    }
    // 分區內不逐格重算多邊形，只在該列跨越邊線或進入通路時切段。
    const cuts = new Set([R.x0, R.x1]), cz = z + CELL / 2;
    const cut = x => cuts.add(Math.max(R.x0, Math.min(R.x1,
      R.x0 + Math.ceil((x - R.x0) / CELL - 0.5) * CELL)));
    for (const region of [...REGIONS, ...FILL_REGIONS, ...[HILL_ZONE, NORTH_ZONE, LAWN_ZONE].map(poly => ({ poly }))]) region.poly.forEach(([ax, az], i) => {
      const [bx, bz] = region.poly[(i + 1) % region.poly.length];
      if ((az > cz) !== (bz > cz)) cut(ax + (bx - ax) * (cz - az) / (bz - az));
    });
    // 紅磚廣場邊界也切段，廣場外的平台不會被整段算成廣場而漏畫。
    if (cz >= PLAZA.z0 && cz <= PLAZA.z1) { cut(PLAZA.x0); cut(PLAZA.x1); }
    const nearby = passages.filter(p => cz >= p.z0 - 8 && cz <= p.z1 + 8);
    nearby.forEach(p => { cut(p.x0 - 8); cut(p.x1 + 8); });
    const xs = [...cuts].sort((a, b) => a - b);
    for (let j = 1; j < xs.length; j++) {
      const detailed = nearby.some(p => xs[j] > p.x0 - 8 && xs[j - 1] < p.x1 + 8);
      for (let x = xs[j - 1]; x < xs[j];) {
        const end = detailed ? Math.min(xs[j], x + CELL) : xs[j];
        // 整段取中點判斷：取第一格的話，邊線剛好擦過時整段會被算到隔壁去，地面少一條。
        const value = surfaceAt(Math.floor((x + end) / 2 / CELL) * CELL + CELL / 2, z + CELL / 2);
        if (run && run.kind === value.kind && Math.abs(run.h - value.h) < 1e-8) run.x1 = end;
        else { flush(); run = { x0: x, x1: end, z0: z, z1: z + CELL, ...value }; }
        x = end;
      }
    }
    flush(); previous = current;
  }
  return rects;
}

/**
 * 平台的直立側面：只畫看得到的，也就是地圖外緣，以及旁邊比較低的地方（樓梯口、坡腳）。
 * 相鄰同高的小格不畫，同一條邊上高度相同的連成一片。
 */
function platformSides(rects) {
  const nx = Math.round((R.x1 - R.x0) / CELL), nz = Math.round((R.z1 - R.z0) / CELL), H = new Float32Array(nx * nz).fill(NaN);
  const col = x => Math.round((x - R.x0) / CELL), row = z => Math.round((z - R.z0) / CELL);
  for (const r of rects) if (r.kind === 'platform') for (let j = row(r.z0); j < row(r.z1); j++) H.fill(r.h, j * nx + col(r.x0), j * nx + col(r.x1));
  const pos = [], quad = (a, b, y0, y1, flip) => {
    const v = flip ? [b, a] : [a, b], [p, q] = v;
    pos.push(p[0], y0, p[1], q[0], y0, q[1], q[0], y1, q[1], p[0], y0, p[1], q[0], y1, q[1], p[0], y1, p[1]);
  };
  // 鄰格的高度：圖外是 0，非平台的地面查實際高度再往下半公尺，斜面底下不露縫。
  const low = (i, j) => {
    if (i < 0 || j < 0 || i >= nx || j >= nz) return 0;
    const h = H[j * nx + i];
    return Number.isNaN(h) ? Math.max(0, heightAt(R.x0 + (i + 0.5) * CELL, R.z0 + (j + 0.5) * CELL) - 0.5) : h;
  };
  const scan = (lines, cells, sample, emit) => {
    for (let a = 0; a < lines; a++) for (const dir of [-1, 1]) {
      let run = null;
      for (let b = 0; b <= cells; b++) {
        // 鄰格只低一點點的（斜面剛開始往下）由交界草帶收邊，不畫直立小片。
        const [h, l] = b < cells ? sample(a, b, dir) : [NaN, 0], show = h - l > 0.85;
        if (run && (!show || run.h !== h || Math.abs(run.l - l) > 0.6)) { emit(a, run.from, b, run.min, run.h, dir); run = null; }
        if (show) { run ??= { from: b, h, l, min: l }; run.min = Math.min(run.min, l); }
      }
    }
  };
  scan(nz, nx, (j, i, d) => [H[j * nx + i], Number.isNaN(H[j * nx + i]) ? 0 : low(i, j + d)], (j, i0, i1, l, h, d) => {
    const z = R.z0 + (j + (d > 0 ? 1 : 0)) * CELL; quad([R.x0 + i0 * CELL, z], [R.x0 + i1 * CELL, z], l, h, d < 0);
  });
  scan(nx, nz, (i, j, d) => [H[j * nx + i], Number.isNaN(H[j * nx + i]) ? 0 : low(i + d, j)], (i, j0, j1, l, h, d) => {
    const x = R.x0 + (i + (d > 0 ? 1 : 0)) * CELL; quad([x, R.z0 + j0 * CELL], [x, R.z0 + j1 * CELL], l, h, d > 0);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return g;
}

/** 不依賴 engine 或 document，離線與瀏覽器取得同一份幾何。 */
export function createGreybox() {
  const group = new THREE.Group(); group.name = '山上校區灰盒';
  const rects = surfaceRects();
  const tops = [];
  for (const r of rects.filter(r => r.kind === 'platform')) {
    let pieces=[r];
    // 大廳範圍的草地挖掉，地板與圓形開口由 lobby.js 接手。
    const L=LOBBY.bounds;
    if(r.h===LOBBY.base&&r.x1>L.x0&&r.x0<L.x1&&r.z1>L.z0&&r.z0<L.z1) {
      const x0=Math.max(r.x0,L.x0),x1=Math.min(r.x1,L.x1),z0=Math.max(r.z0,L.z0),z1=Math.min(r.z1,L.z1);
      pieces=[{...r,x1:x0},{...r,x0:x1},{...r,x0,x1,z1:z0},{...r,x0,x1,z0:z1}].filter(p=>p.x1>p.x0&&p.z1>p.z0);
    }
    // 側面也只留在大廳範圍外，否則地板開口底下會看到一整片平台側壁。
    for(const p of pieces) tops.push(TOP.clone().scale(p.x1-p.x0,1,p.z1-p.z0).translate((p.x0+p.x1)/2,p.h,(p.z0+p.z1)/2));
  }
  addMerged(group, '平台側面', [platformSides(rects)], concrete);
  const hill = hillsideGeometry();
  tops.push(...hill.grass);
  // 平台草地與山坡（含擋土牆上方的灰色噴漿坡面）共用一份有頂點顏色的網格。
  const grassTint = new THREE.Color(grass.color);
  for (const g of tops) if (!g.attributes.color) {
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [grassTint.r, grassTint.g, grassTint.b]).flat(), 3));
  }
  const platformGeometry = mergeBufferGeometries(tops);
  tops.forEach(g => g.dispose());
  const platform = new THREE.Mesh(platformGeometry, groundMaterial);
  platform.name = '平台'; platform.userData.surface = true; platform.userData.layer = '山坡與草地'; group.add(platform);
  {
    const parts = rects.filter(r => r.kind === 'stairs'), steps = [...stairBoxes(), ...stairBoxes(['anjiu-east'])];
    const inst = new THREE.InstancedMesh(STEP, concrete, parts.length + steps.length), o = new THREE.Object3D();
    steps.forEach((b, i) => {
      o.position.set(b.x, b.y, b.z); o.rotation.set(0, b.rot, 0); o.scale.set(b.length, b.height, b.width);
      o.updateMatrix(); inst.setMatrixAt(parts.length + i, o.matrix);
    });
    o.rotation.set(0, 0, 0);
    parts.forEach((r, i) => {
      const depth = 0.3;
      o.position.set((r.x0 + r.x1) / 2, r.h - depth / 2, (r.z0 + r.z1) / 2);
      o.scale.set(r.x1 - r.x0, depth, r.z1 - r.z0); o.updateMatrix(); inst.setMatrixAt(i, o.matrix);
    });
    inst.name = '階梯與休息平台';
    inst.userData.surface = true; group.add(inst);
  }
  const surfaces = roadSurfaces(), sloped = addMerged(group, '坡道斜面', [surfaces.slope], roadMaterial);
  sloped.userData.surface = true; sloped.userData.surfaceOffset = 0.03; sloped.userData.layer = '環山道路';
  addBuildingsAndWalls(group);
  addRoads(group, surfaces);
  addLobbyExterior(group, { addMerged, BOX, buildingMaterial, edgeMaterial });
  group.add(createLobby());
  addCourtyard(group, { addMerged, TOP, BOX, wallMaterial, edgeMaterial });
  addRampDetails(group, rects, { addMerged, TOP, BOX, grass, concrete, edgeMaterial });
  // 十舍磚地中庭，貼圖由 zq10.js 進場時換上。
  const deck = new THREE.Mesh(deckGeometry(), new THREE.MeshToonMaterial({ color: '#a3a8ae' }));
  deck.name = '十舍磚地中庭'; deck.position.y = 0.02; deck.userData.surface = true; deck.userData.surfaceOffset = 0.02; deck.userData.noOcc = true; group.add(deck);
  for (const [from, into] of [['九舍大廳門框', '建築'], ['廣場設施描邊', '建築描邊'], ['欄杆與設施描邊', '擋土牆描邊']]) fold(group, from, into);
  return group;
}

/** 本地長軸沿牆，角度配合 collision.js 的旋轉座標慣例。 */
export function greyboxColliders() {
  const runs = wallChains().flatMap(chain => {
    if (!chain.ramp) return [chain];
    const result = [];
    for (const s of chain.segments) {
      const last = result.at(-1);
      if (last && Math.abs((last.b[0]-last.a[0])*(s.b[1]-s.a[1])
        -(last.b[1]-last.a[1])*(s.b[0]-s.a[0])) < 1e-6) last.b = s.b;
      else result.push({ ...s });
    }
    return result;
  });
  const walls = runs.map(({ a, b, ramp, side }) => {
    const th = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    return { kind: 'wall', ...(ramp ? { ramp, side } : {}), obb: true, cx: (a[0] + b[0]) / 2, cz: (a[1] + b[1]) / 2,
      hx: Math.hypot(b[0] - a[0], b[1] - a[1]) / 2, hz: 0.25,
      th, cs: Math.cos(th), sn: Math.sin(th) };
  });
  return [...walls, ...bankColliders(), ...hillColliders(), ...plantColliders(), ...rampDetailColliders(), ...courtyardColliders(), ...lobbyColliders(), ...zq10Colliders(), ...shanjuColliders(), ...buildings().map(withoutShanju).flatMap(b => {
    // 架空層可以走，改由 zq10Colliders 的柱子與邊沿擋人；部分架空只留切線西側實心段。
    const lift = ZQ10.lifted.find(l => l.building === b.osm);
    if (lift && lift.fromX === undefined) return [];
    // 一樓挖出門廊與走廊的棟別，只用一樓實心塊擋人。
    if (lift && ZQ10.groundFloor?.building === b.osm) return ZQ10.groundFloor.parts.flatMap(pts => buildingBoxes({ ...b, pts }));
    if (lift) return buildingBoxes({ ...b, pts: clipBuildingX(b.pts, lift.fromX, false) });
    if(b.osm===LOBBY.osm)return buildingBoxes({...b,pts:clipBuilding(b.pts,LOBBY.bounds.z1,false)});
    const bridge = BRIDGES.find(v => v.building === b.osm);
    if (!bridge) return buildingBoxes(b);
    return [...buildingBoxes({ ...b, pts: clipBuilding(b.pts, bridge.cutZ, true) }),
      ...bridge.posts.map(([cx, cz]) => ({ kind: 'post', bridge: b.osm, obb: true,
        cx, cz, hx: bridge.postWidth / 2, hz: bridge.postWidth / 2, th: 0, cs: 1, sn: 0 }))];
  })];
}

/** 一般牆接合同方向段，斜坡牆連同轉角接成牆帶，保留階梯與路口開口。 */
export function wallChains() {
  const chains = [];
  for (const segment of wallSegments()) {
    const last = chains.at(-1), { a, b, source } = segment;
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const lx = last ? last.b[0] - last.a[0] : 0, lz = last ? last.b[1] - last.a[1] : 0;
    if (last && last.source === source && Math.hypot(last.b[0] - a[0], last.b[1] - a[1]) < 1e-6
      && ((segment.ramp && last.ramp === segment.ramp && last.side === segment.side)
        || (Math.abs(lx * dz - lz * dx) < 1e-6 && lx * dx + lz * dz > 0))) {
      last.b = b; last.segments.push(segment);
    } else chains.push({ a, b, source, ...(segment.ramp ? { ramp: segment.ramp, side: segment.side } : {}), segments: [segment] });
  }
  return chains;
}

/** 沿建築主軸取內部網格，以最多四個大矩形保留凹處的通路。 */
function buildingBoxes(b) {
  let longest = 0, th = 0;
  b.pts.forEach(([x, z], i) => {
    const next = b.pts[(i + 1) % b.pts.length], dx = next[0] - x, dz = next[1] - z;
    if (dx * dx + dz * dz > longest) { longest = dx * dx + dz * dz; th = -Math.atan2(dz, dx); }
  });
  const cs = Math.cos(th), sn = Math.sin(th), step = 0.25;
  const pts = b.pts.map(([x, z]) => [x * cs - z * sn, x * sn + z * cs]);
  const x0 = Math.min(...pts.map(p => p[0])), z0 = Math.min(...pts.map(p => p[1]));
  const nx = Math.ceil((Math.max(...pts.map(p => p[0])) - x0) / step);
  const nz = Math.ceil((Math.max(...pts.map(p => p[1])) - z0) / step);
  function inside(x, z) {
    let yes = false;
    pts.forEach(([ax, az], i) => {
      const [bx, bz] = pts[(i + 1) % pts.length];
      if ((az > z) !== (bz > z) && x < ax + (bx - ax) * (z - az) / (bz - az)) yes = !yes;
    });
    return yes;
  }
  const cells = Array.from({ length: nz }, (_, z) => Array.from({ length: nx }, (_, x) =>
    inside(x0 + (x + 0.5) * step, z0 + (z + 0.5) * step)));
  const result = [];
  const covered = Array.from({ length: nz }, () => Array(nx).fill(false));
  for (let part = 0; part < 4; part++) {
    const sums = Array.from({ length: nz + 1 }, () => Array(nx + 1).fill(0));
    for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++)
      sums[z + 1][x + 1] = sums[z][x + 1] + sums[z + 1][x] - sums[z][x] + (cells[z][x] && !covered[z][x] ? 1 : 0);
    const heights = Array(nx).fill(0);
    let best = null, area = 0;
    for (let z = 0; z < nz; z++) {
      for (let x = 0; x < nx; x++) heights[x] = cells[z][x] ? heights[x] + 1 : 0;
      const stack = [];
      for (let x = 0; x <= nx; x++) {
        let left = x;
        while (stack.length && stack.at(-1).h > (heights[x] ?? 0)) {
          const v = stack.pop(); left = v.x;
          const top = z - v.h + 1;
          const gain = sums[z + 1][x] - sums[top][x] - sums[z + 1][v.x] + sums[top][v.x];
          if (gain > area) {
            area = gain; best = { x: v.x, z: top, w: x - v.x, d: v.h };
          }
        }
        if (x < nx) stack.push({ x: left, h: heights[x] });
      }
    }
    if (!best) break;
    for (let z = best.z; z < best.z + best.d; z++) for (let x = best.x; x < best.x + best.w; x++) covered[z][x] = true;
    const x = x0 + (best.x + best.w / 2) * step, z = z0 + (best.z + best.d / 2) * step;
    result.push({ kind: 'building', building: b.osm, obb: true,
      cx: x * cs + z * sn, cz: -x * sn + z * cs, hx: best.w * step / 2 + 0.05, hz: best.d * step / 2 + 0.05, th, cs, sn });
  }
  return result;
}


