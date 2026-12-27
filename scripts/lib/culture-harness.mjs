/**
 * 任務系統（src/systems/culture）在 Node 裡跑的替身：3D、對話框、玩法介面、存檔。給 culture-flow、culture-lines、culture-entry 三支測試用。
 * stage({ 檔名結尾: 原始碼或 null }) 換掉或拿掉某一個替身，裝好之後才能載入任務系統；一個測試檔只能裝一次。
 */
import { register } from 'node:module';

const STUBS = {
  '/src/core/engine.js': 'export const camera = { zoom: 1, position: { x: 0, y: 3, z: 0 }, updateProjectionMatrix() {} };',
  '/src/core/dom.js': 'export const $ = id => ({ addEventListener: (type, fn) => { if (id === "go") globalThis.G.go = fn; } });',
  '/src/core/input.js': 'export const resetHeldInput = () => {};',
  '/src/core/gameplay.js': 'export const pos = { x: 0, y: 0, z: 0 }, vel = { set() {} }, spots = [], groundH = () => 0;',
  '/src/world/registry.js': 'export const world = { interiors: { "siwei-hall": { name: "四維堂", entrance: { x: 0, z: -74 }, exit: { x: 300, z: 23 } } } };',
  '/src/systems/audio.js': 'export const AU = { sfx() {} };',
  '/src/systems/stories.js': 'export const crystals = ["name-stone", "zuimeng-creek", "siwei-hall"].map(id => ({ id, got: false }));',
  '/src/systems/items.js': 'import { state } from "../core/state.js"; export const giveMap = () => { state.haveMap = true; };',
  '/src/systems/save.js': 'import { state } from "../core/state.js"; export const saveGame = () => { globalThis.G.saved = [...state.flags]; };',
  '/src/actors/player.js': 'export const player = { visible: true };',
  '/src/actors/npc.js': `import { state } from "../core/state.js"; import { spots } from "../core/gameplay.js"; export const NPCS = [];
    export function addNPC(o) { const n = { ...o, g: { position: { x: o.home.x, y: 0, z: o.home.z }, visible: true }, state: "idle", fear: 0 };
      if (o.look?.boom && globalThis.G.boom) throw Error('外觀壞了'); n.spot = { ...o.home, r: 2.4, label: "交談", room: o.room || null, ok: () => !state.driving && !state.holdPang && n.fear <= 0, fn() {} }; spots.push(n.spot); NPCS.push(n); return n; }
    addNPC({ id: "principal", home: { x: 300, z: -12.5 }, room: "siwei-hall" });`,
  '/src/ui/dialog.js': `export const dlg = { hidden: true }; let end = null;
    export function openDialog(name, lines, onEnd) { globalThis.G.said.push([name, ...lines]); dlg.hidden = false; end = onEnd; }
    export function closeDialog() { dlg.hidden = true; const f = end; end = null; f?.(); }
    export const toast = text => { globalThis.G.toasts.push(text); };`,
  '/src/ui/choice.js': `import { state } from "../core/state.js";
    export function openChoice(options, done) { state.busy = true; globalThis.G.choice = { options, pick(i) { globalThis.G.choice = null; state.busy = false; done(i); } }; }`,
  '/src/ui/culture/index.js': `const call = name => (...args) => globalThis.G.ui(name, ...args);
    export const runActivity = call("runActivity"), showCaseFile = call("showCaseFile"), openExhibitView = call("openExhibitView"), warm = (...args) => { globalThis.G.warmed = args; return globalThis.G.warmJob; }, cardPic = async card => { if (card.id === "壞掉") throw Error(card.id); return { photo: card.id }; };`,
  '/src/systems/culture/lines.js': `import * as main from "./lines/main/index.js"; let done = false; export const LINES = [{ id: "main", main: true, order: 0 }], loadLine = async () => {}, isStuck = () => false;
    export const wantLines = (_, install) => { if (!done) { done = true; install("main", main); } };`,
  '/src/systems/culture/stage.js': 'export const stage = async n => { globalThis.G.staged = n; }, gaze = async look => { globalThis.G.staged = look; (globalThis.G.looks ||= []).push(look); }, unstage = () => { globalThis.G.staged = null; };',
  '/src/systems/culture/world-marks.js': 'export const setMark = m => { globalThis.G.mark = m; }, setHints = list => { globalThis.G.hints = list; }, updateMark = () => {}, drawHints = () => {}, markInfo = () => null, hintInfo = () => null;',
  '/src/systems/culture/nav/index.js': 'globalThis.G.navLoaded = true; export const navTo = s => { globalThis.G.nav = s; }, navTick = () => {}, navWay = () => globalThis.G.way;',
};
/** 換掉幾個替身，再裝進 Node 的模組載入器 */
export function stage(more = {}) {
  const use = Object.fromEntries(Object.entries({ ...STUBS, ...more }).filter(([, v]) => v));
  register(`data:text/javascript,${encodeURIComponent(`
  import { readFile } from 'node:fs/promises';
  const STUBS = ${JSON.stringify(use)};
  export async function load(url, context, next) {
    const stub = Object.keys(STUBS).find(tail => url.endsWith(tail));
    if (stub) return { format: 'module', source: STUBS[stub], shortCircuit: true };
    if (url.endsWith('.json')) {   // 跟 Vite 一樣：預設匯出整份，另外每個欄位各有具名匯出
      const text = await readFile(new URL(url), 'utf8'), data = JSON.parse(text), names = Array.isArray(data) ? [] : Object.keys(data).filter(k => /^[a-z]\\w*$/i.test(k));
      return { format: 'module', shortCircuit: true, source: 'const data = ' + text + ';export default data;' + names.map(k => 'export const ' + k + ' = data.' + k + ';').join('') };
    }
    if (url.endsWith('/src/systems/culture/lines.js')) {   // 任務線的清單由測試自己給
      const text = (await readFile(new URL(url), 'utf8')).replace(/import\\.meta\\.glob\\([^)]*index\\.js'\\)/, 'globalThis.G.packs').replace(/import\\.meta\\.glob\\([^)]*\\)/, 'globalThis.G.metas');
      return { format: 'module', shortCircuit: true, source: text };
    }
    if (url.includes('/src/systems/culture/index.js')) return { format: 'module', shortCircuit: true, source: (await readFile(new URL(url.split('?')[0]), 'utf8')).replace("import('./engine.js')", 'globalThis.G.engine()') };   // 任務系統由測試自己給
    if (url.endsWith('/src/systems/culture/engine.js')) return { format: 'module', shortCircuit: true, source: (await readFile(new URL(url), 'utf8')).replaceAll('import.meta.env', '({ DEV: true })') };
    return next(url, context);
  }`)}`);
}

export const every = [], G = globalThis.G = { go: null, saved: null, said: [], toasts: [], choice: null, mark: null, nav: null, way: null, sheet: null, ui: null, clock: 0 };
globalThis.window = globalThis; globalThis.location = { search: '' };
globalThis.requestAnimationFrame = fn => { G.frame = fn; };
globalThis.setInterval = fn => { every.push(fn); };
globalThis.document = { getElementById: id => (id === 'choice' ? G.choice : null), querySelector: () => G.sheet };
Object.defineProperty(performance, 'now', { value: () => G.clock });
