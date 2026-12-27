/** 「以前的樣子」有哪些 3D 場景：代號 → 下載它的函式。很小，跟主程式一起；場景本身用到才下載 */
export const SCENES = {};
/** 支線把自己的場景加進來 */
export const registerScenes = list => { Object.assign(SCENES, list); };
