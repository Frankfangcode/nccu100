/** 校園地圖的入口：用到才下載（items.js 的 openMap、手帳的「校園地圖」頁）。元件在 view.js。 */
import './map.css';
export { closeMap, focusStage, mapKey, mapState, openMap, refreshMap, root } from './view.js';
import { mapState } from './view.js';
if (import.meta.env.DEV || new URLSearchParams(location.search).has('debug')) window.__map = mapState;   // 測試與除錯用
