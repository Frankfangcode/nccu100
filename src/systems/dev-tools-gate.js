/**
 * 角色開發工具（全角色設定、其他角色的換裝、JSON 匯入）預設不給一般玩家看到，
 * 網址帶 ?actorTools=1 才出現。只收單一明確值，不以其他字串猜測。
 * 關掉的只是入口：以前保存過的角色造型照常載入。
 */
export function isActorToolsEnabled(search) {
  if (typeof search !== 'string') return false;
  const values = new URLSearchParams(search).getAll('actorTools');
  return values.length === 1 && values[0] === '1';
}
