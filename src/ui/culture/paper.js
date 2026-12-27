/** 本來就是紙的東西（紙條、公文、菜單）：{ head 標題, lines 幾行字, foot 角落的小字 }，平面的就好。樣式在 paper.css */
import './paper.css';
import { el } from './shell.js';

export function paper({ head = '', lines = [], foot = '' }) {
  const n = el('div', 'desk-paper'); if (head) n.append(el('b', '', head)); lines.forEach(t => n.append(el('span', '', t))); if (foot) n.append(el('small', '', foot)); return n;
}
