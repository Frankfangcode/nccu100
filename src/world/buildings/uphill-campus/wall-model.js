/**
 * 擋土牆的網格（純幾何，可在 Node 測試）。
 *
 * 照實拍（環山二道靠山側）：一整道連續的深灰褐水泥牆，牆頂順著路坡斜上去，牆腳與牆頂長青苔。
 * 頭尾相接的牆段接成同一條帶子，轉角用斜接，不再一段一個方塊、接縫錯開。
 */
import * as THREE from 'three';
import { BANK, bankHeight } from './slopes.js';
import { pointOn, roadById } from './roads.js';
import { anjiuStairWalls, footInfill } from './hillside-model.js';

export const WALL_COLORS = { face: '#857b6c', foot: '#5f6a4c', cap: '#a39a87' };
const THICK = 0.5;

/** 牆帶：nodes 是 [{ x, z, low, high }]，回傳 { pos, col }；outline 是描邊外擴。 */
function ribbon(nodes, outline = 0, colors = null, thick = THICK) {
  const pos = [], col = [], dir = nodes.slice(1).map((b, i) => { const a = nodes[i], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [-(b.z - a.z) / l, (b.x - a.x) / l]; });
  const cross = nodes.map((p, i) => {
    const a = dir[Math.max(0, i - 1)], b = dir[Math.min(i, dir.length - 1)], k = Math.max(0.35, 1 + a[0] * b[0] + a[1] * b[1]), w = thick / 2 + outline;
    const nx = (a[0] + b[0]) / k * w, nz = (a[1] + b[1]) / k * w, lo = p.low - outline - 0.25, hi = p.high + outline;
    return { L: [p.x + nx, lo, p.z + nz], R: [p.x - nx, lo, p.z - nz], l: [p.x + nx, hi, p.z + nz], r: [p.x - nx, hi, p.z - nz] };
  });
  const face = (a, b, c, d, ca, cb, cc, cd) => {
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    if (colors) for (const k of [ca, cb, cc, ca, cc, cd]) col.push(...k);
  };
  const { face: f, foot: g, cap: t } = colors ?? {};
  for (let i = 1; i < cross.length; i++) {
    const a = cross[i - 1], b = cross[i];
    face(a.L, b.L, b.l, a.l, g, g, f, f);
    face(b.R, a.R, a.r, b.r, g, g, f, f);
    face(a.l, b.l, b.r, a.r, t, t, t, t);
  }
  const A = cross[0], Z = cross.at(-1);
  face(A.R, A.L, A.l, A.r, g, g, f, f);
  face(Z.L, Z.R, Z.r, Z.l, g, g, f, f);
  return { pos, col };
}

function toGeometry(parts, tint) {
  const g = new THREE.BufferGeometry(), pos = [], col = [];
  for (const p of parts) { for (const v of p.pos) pos.push(v); for (const v of p.col) col.push(v); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (tint) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** 把頭尾相接、來源與牆頂規則相同的牆串接成長帶。 */
function joinChains(chains) {
  const runs = [];
  for (const c of chains) {
    const last = runs.at(-1), prev = last?.at(-1);
    if (prev && prev.source === c.source && Math.hypot(prev.b[0] - c.a[0], prev.b[1] - c.a[1]) < 1e-6 && (prev.ramp ?? null) === (c.ramp ?? null) && (prev.side ?? null) === (c.side ?? null)) last.push(c);
    else runs.push([c]);
  }
  return runs;
}

/** 一條長帶的節點：每段兩端取自己的高度，相鄰兩段差不到 0.6 公尺就取平均（斜頂連續），差太多才留落差。 */
function nodesOf(run) {
  const nodes = [];
  for (const chain of run) for (const s of chain.segments) {
    const cap = s.cap ?? 1.1;
    // 斜坡牆有兩端的高度；其他牆段量在中點，兩端先用中點的值。
    const a = { x: s.a[0], z: s.a[1], low: s.lowA ?? s.low, high: (s.highA ?? s.high) + cap }, b = { x: s.b[0], z: s.b[1], low: s.lowB ?? s.low, high: (s.highB ?? s.high) + cap };
    const last = nodes.at(-1);
    if (!last) { nodes.push(a, b); continue; }
    if (Math.abs(last.high - a.high) < 0.6) {
      if (s.lowA === undefined) last.high = (last.high + a.high) / 2; else last.high = Math.max(last.high, a.high);
      last.low = Math.min(last.low, a.low); nodes.push(b);
    } else {
      // 落差：在同一個位置前後各放一點，牆頂直上直下。
      const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
      nodes.push({ ...a, x: a.x + dx / l * 0.02, z: a.z + dz / l * 0.02 }, b);
    }
  }
  // 共線又等坡的節點去掉，長直牆只留兩端。
  return nodes.filter((p, i) => {
    const a = nodes[i - 1], b = nodes[i + 1];
    if (!a || !b) return true;
    const la = Math.hypot(p.x - a.x, p.z - a.z), lb = Math.hypot(b.x - p.x, b.z - p.z), t = la / (la + lb || 1);
    const off = Math.abs((p.x - a.x) * (b.z - a.z) - (p.z - a.z) * (b.x - a.x)) / (la + lb || 1);
    return off > 1e-4 || Math.abs(p.high - a.high - (b.high - a.high) * t) > 0.004 || Math.abs(p.low - a.low - (b.low - a.low) * t) > 0.06;
  });
}

/** 分區與通路兩側的擋土牆：回傳牆體與描邊兩份網格。 */
export function wallGeometry(chains) {
  const list = joinChains(chains).map(nodesOf).filter(n => n.length > 1), tint = colorsOf(WALL_COLORS);
  return { walls: toGeometry(list.map(n => ribbon(n, 0, tint)), true), edges: toGeometry(list.map(n => ribbon(n, 0.03)), false) };
}
const colorsOf = c => Object.fromEntries(Object.entries(c).map(([k, v]) => { const t = new THREE.Color(v); return [k, [t.r, t.g, t.b]]; }));

/** 環山二道西段靠山側的牆：里程每 4 公尺一個節點，牆頂順著路坡，兩端收到路面。 */
export function bankNodes() {
  const ring = roadById('ring'), nodes = [], n = Math.ceil((BANK.to - BANK.from) / 4);
  for (let i = 0; i <= n; i++) {
    const s = BANK.from + (BANK.to - BANK.from) * i / n, p = pointOn(ring, s), o = -(BANK.face + THICK / 2), rise = bankHeight(s);
    if (rise < 0.25 && i > 0 && i < n) { if (i > n / 2) { nodes.push({ x: p.x - p.uz * o, z: p.z + p.ux * o, low: p.h, high: p.h + 0.12 }); break; } continue; }
    nodes.push({ x: p.x - p.uz * o, z: p.z + p.ux * o, low: p.h, high: p.h + Math.max(0.12, rise) + 0.14 });
  }
  return nodes;
}
/** 環山二道的牆，加上安九往十舍樓梯兩側的矮牆、好漢坡開口旁補的牆面。 */
export function bankWallGeometry() {
  const list = [bankNodes(), ...anjiuStairWalls(), ...footInfill().map(([a, b, h]) => [{ x: a[0], z: a[1], low: 0, high: h + 0.15 }, { x: b[0], z: b[1], low: 0, high: h + 0.15 }])];
  return { walls: toGeometry(list.map(n => ribbon(n, 0, colorsOf(WALL_COLORS), n === list[0] ? THICK : 0.36)), true),
    edges: toGeometry(list.map(n => ribbon(n, 0.03, null, n === list[0] ? THICK : 0.36)), false) };
}
export function bankColliders() {
  const nodes = bankNodes();
  return nodes.slice(1).map((b, i) => {
    const a = nodes[i], th = -Math.atan2(b.z - a.z, b.x - a.x);
    return { kind: 'bank-wall', obb: true, cx: (a.x + b.x) / 2, cz: (a.z + b.z) / 2, hx: Math.hypot(b.x - a.x, b.z - a.z) / 2, hz: THICK / 2, th, cs: Math.cos(th), sn: Math.sin(th) };
  });
}
