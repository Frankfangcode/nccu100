/** 手帳的線條圖示與校園故事圖章：全部是程式裡的向量圖，不載入圖片。 */
const svg = (body, w = 3) => `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${body}</svg>`;

export const ICONS = {
  quest: svg('<path d="M8 9h13q3 0 3 3v28q0-3-3-3H8zM40 9H27q-3 0-3 3v28q0-3 3-3h13z"/><path d="M31 9v11l3-3 3 3V9"/>'),
  map: svg('<path d="M6 12l12-5 12 5 12-5v29l-12 5-12-5-12 5zM18 7v29M30 12v29"/>'),
  collection: svg('<path d="M24 6l5.500 11.500L42 19l-9 9 2.200 12.500L24 34.500 12.800 40.500 15 28l-9-9 12.500-1.500z"/>'),
  wardrobe: svg('<path d="M17 8l-11 7 4 9 5-2v19h18V22l5 2 4-9-11-7q-7 7-14 0z"/>'),
  settings: svg('<circle cx="24" cy="24" r="7"/><path d="M24 5v7M24 36v7M5 24h7M36 24h7M10.500 10.500l5 5M32.500 32.500l5 5M37.500 10.500l-5 5M15.500 32.500l-5 5"/>'),
};

/** 依故事 id 對應；新增故事沒有專屬圖章時用星星 */
export const STORY_ICONS = {
  'name-stone': svg('<path d="M18 42V8q6-5 12 0v34z" fill="#C9705E"/><path d="M12 42h24M24 15v3M24 22v3M24 29v3"/>', 2.4),
  'zuimeng-creek': svg('<path d="M5 20q6-5 12 0t12 0 14 0M5 29q6-5 12 0t12 0 14 0M5 38q6-5 12 0t12 0 14 0" stroke="#2F7FA8"/><path d="M9 13q15-9 30 0" stroke="#D9483B" stroke-width="4"/>', 2.4),
  'siwei-hall': svg('<path d="M5 41V19h38v22zM3 19h42M10 13h28v6H10z" fill="#F3E3B8"/><path d="M12 24v17M19 24v17M29 24v17M36 24v17"/>', 2.4),
};
export const storyIcon = id => STORY_ICONS[id] || ICONS.collection;
