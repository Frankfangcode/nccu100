/**
 * 主角衣服上的字：帽 T 和棒球帽的 NCCU、學士服領巾上的梅花。
 * 公仔的身體是一個沒有貼圖的網格，字要另外貼一小片彎曲的面（prints.json，由 tools/toy-actors/patch.mjs 沿著衣服表面算出來）。
 * 梅花沿用奶蛙立牌的簡化圖，不是正式校徽。
 */
import * as THREE from 'three';
import { GRAD, canvasTex } from '../../render/kit.js';
import PATCH from './prints.json';

const FONT = '"Alfa Slab One"', textures = [];
const lum = h => { const n = parseInt(h.slice(1), 16); return (0.3 * (n >> 16) + 0.59 * (n >> 8 & 255) + 0.11 * (n & 255)) / 255; };
const keep = t => { textures.push(t); return t; };
const word = ink => keep(canvasTex(512, 186, (g, w, h) => { g.clearRect(0, 0, w, h); g.save(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 165px ${FONT},"Rockwell","Roboto Slab",Georgia,serif`; g.translate(w / 2, h / 2 + 7); g.scale((w - 36) / g.measureText('NCCU').width, 1); g.fillStyle = ink; g.fillText('NCCU', 0, 0); g.restore(); }));
const plum = () => keep(canvasTex(256, 256, (g, w) => {
  const c = w / 2, ring = (R, r, f) => { g.fillStyle = f; for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 - Math.PI / 2; g.beginPath(); g.arc(c + Math.cos(a) * R, c + Math.sin(a) * R, r, 0, 7); g.fill(); } g.beginPath(); g.arc(c, c, R, 0, 7); g.fill(); };
  g.clearRect(0, 0, w, w); ring(61, 61, '#ffffff'); ring(60, 51, '#2d4f9e'); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(c, c, 56, 0, 7); g.fill(); g.fillStyle = '#c0392b'; g.font = '900 75px "Noto Serif TC","Songti TC",serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('政', c, c + 3);
}));
const made = {}, once = (key, make) => (made[key] ||= make());
const shape = name => once('g' + name, () => { const q = PATCH[name], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(q.uv, 2)); g.setIndex(q.idx); return g; });
const paint = (key, make) => once('m' + key, () => new THREE.MeshToonMaterial({ map: make(), transparent: true, gradientMap: GRAD, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
const ink = back => (lum(back) > 0.62 ? paint('dark', () => word('#25386e')) : paint('light', () => word('#fffdf6')));

/** 回傳 (造型, 有沒有穿背心) => 更新，造型換了才動 */
export function createHeroPrints(rig, head) {
  const put = (parent, y = 0) => { const m = new THREE.Mesh(shape('hood'), paint('light', () => word('#fffdf6'))); m.name = 'toy-print'; m.userData.toySkip = m.userData.noOcc = true; m.renderOrder = 2; m.position.y = y; m.visible = false; parent.add(m); return m; };
  let chest = null, cap = null;
  return (look, covered) => {
    const print = covered && look.print !== 'emblem' ? '' : look.print;
    if (print) { chest ||= put(rig); chest.geometry = shape(print); chest.material = print === 'emblem' ? paint('plum', plum) : ink(look.palette.TOP); }
    if (chest) chest.visible = !!print;
    if (look.capPrint) { cap ||= put(head, -0.99); cap.geometry = shape('cap'); cap.material = ink(look.palette.CAP); }
    if (cap) cap.visible = !!look.capPrint;
  };
}
// 字型比較晚到：到了再重畫一次
if (typeof document !== 'undefined' && document.fonts?.load) {
  const draw = () => Promise.allSettled([document.fonts.load(`40px ${FONT}`), document.fonts.load('900 40px "Noto Serif TC"', '政')]).then(() => textures.forEach(t => t.redraw()));
  const link = document.getElementById?.('gameFonts'); draw();
  if (link && link.media !== 'all') link.addEventListener('load', () => setTimeout(draw), { once: true });   // 字型在開場之後才啟用（boot.js），啟用後再畫一次
}
