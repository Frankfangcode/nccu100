/**
 * 玩家在玩法裡做的選擇（展覽的三張卡、封面、結語，留給下一屆的寄語）存成劇情旗標：
 *   culture_ex_<卡片 id>、culture_cover_<n>、culture_note_<n>、culture_msg_<n>
 *   culture_pick_<玩法 id>_<選項 id>：「選一個」的玩法（choose）選了什麼。選項 id 不含底線，所以最後一個底線後面就是選項
 * 重選時要先把同一類舊的拿掉，所以這裡同時算出「要刪的」和「要加的」。純函式，可以在 Node 測試。
 */
const CARD = 'culture_ex_', PICK = 'culture_pick_', SINGLE = { cover: 'culture_cover_', note: 'culture_note_', msg: 'culture_msg_' };
const valid = v => (Number.isInteger(v) && v >= 0) || (typeof v === 'string' && /^[\w-]{1,40}$/.test(v));

/** 從旗標讀回選擇：{ cards: ['BLD-001', …], cover, note, msg, pick: { 玩法 id: 選項 id } }，沒選過的是 null（pick 是沒有這一欄） */
export function readChoices(flags) {
  const all = [...(flags || [])], one = prefix => { const hit = all.find(f => f.startsWith(prefix)); if (!hit) return null; const v = hit.slice(prefix.length); return /^\d+$/.test(v) ? Number(v) : v; };
  const pick = Object.fromEntries(all.filter(f => f.startsWith(PICK)).map(f => { const v = f.slice(PICK.length), at = v.lastIndexOf('_'); return [v.slice(0, at), v.slice(at + 1)]; }));
  return { cards: all.filter(f => f.startsWith(CARD)).map(f => f.slice(CARD.length)), ...(Object.keys(pick).length && { pick }), cover: one(SINGLE.cover), note: one(SINGLE.note), msg: one(SINGLE.msg) };
}

/** 玩法回傳的 data → 要刪與要加的旗標；這次沒有提到的類別維持原樣 */
export function choiceFlags(data, flags) {
  const all = [...(flags || [])], clear = [], set = [];
  const replace = (prefix, values) => { const next = [...new Set(values)].map(v => prefix + v); clear.push(...all.filter(f => f.startsWith(prefix) && !next.includes(f))); set.push(...next); };
  if (Array.isArray(data?.cards)) replace(CARD, data.cards.filter(valid));
  for (const [key, prefix] of Object.entries(SINGLE)) if (valid(data?.[key])) replace(prefix, [data[key]]);
  const { id, option } = data?.pick || {}; if (valid(id) && valid(option)) replace(`${PICK}${id}_`, [option]);
  return { clear, set };
}
