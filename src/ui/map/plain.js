/**
 * 空拍圖還沒下載好、或載不到的時候畫這張：草地、河、路、房子的方塊。位置和大小跟空拍圖一樣，所以上面的地名、
 * 路線和圖釘都不用另外處理。只畫一次。
 */
import { CREEK_ROAD, DUXIAN, JINGMEI, RIV, SIDE_ROAD, SIWEI, WEST_LANE, WEST_ROAD, swZ } from '../../world/layout.js';
import { INK } from './draw.js';
import { toX, toY } from './project.js';

const WATER = '#6bb8cf', ROAD = '#9aa1b0', PATH = '#ece3cd', BRICK = '#dd8265';
/** 山下的路：[折線, 幾公尺寬, 顏色] */
const LINES = [
  [RIV, 9, WATER], [JINGMEI, 22, WATER], [[[-150, 25], [235, 25]], 15, ROAD], [[[-150, 25], [-160, 24], [-192, 1], [-244, -42], [-275, -66]], 15, ROAD], [[[-90, -12.8], [94, -12.8]], 5, ROAD],
  [WEST_LANE, 6, ROAD], [WEST_ROAD, 6, ROAD], [CREEK_ROAD, 5, ROAD], [[[SIDE_ROAD.x, SIDE_ROAD.z0], [SIDE_ROAD.x, -176]], 6, ROAD], [[[23.5, -60], [23.5, -172]], 6, ROAD], [[[DUXIAN.x, DUXIAN.z0], [DUXIAN.x, -232]], 6, ROAD],
  [[[0, 12], [0, -76]], 8, PATH], [[[SIWEI.x0, swZ(SIWEI.x0)], [SIWEI.x1, swZ(SIWEI.x1)]], 9, BRICK],
];
/** g 的座標要先縮放成空拍圖的像素 */
export function drawPlain(g, shot, places) {
  g.fillStyle = '#93b957'; g.fillRect(0, 0, shot.W, shot.H); g.lineCap = g.lineJoin = 'round';
  if (!shot.room) for (const [pts, w, color] of LINES) { g.strokeStyle = color; g.lineWidth = w * Math.abs(shot.x[0]); g.beginPath(); pts.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](toX(shot, x), toY(shot, z))); g.stroke(); }
  g.lineWidth = 4; g.strokeStyle = INK;
  for (const { box: [a, b, c, d] } of places) { g.fillStyle = '#f1e8d2'; g.beginPath(); g.rect(a, b, c - a, d - b); g.fill(); g.stroke(); }
}
