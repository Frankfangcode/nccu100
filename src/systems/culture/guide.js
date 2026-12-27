/**
 * 帶路：算出「現在該往哪裡走」，以及目標卡上那一行方向與距離。
 *
 * 目標和玩家不在同一張地圖時，沿著 routes 一段一段往回找，直到玩家所在的地圖：
 *   目標在達賢 2 樓、玩家在山下 → 先去 routes['dah-hsian-2f'] 說的那個地方。
 * 玩家在不相干的室內時，先請他走出門口。routes 沒寫的房間，用建築自己登記的入口。
 *
 * 純函式，可以在 Node 測試。
 */
const ARROWS = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
const ok = p => !!p && Number.isFinite(p.x) && Number.isFinite(p.z);

/**
 * @param {object} o
 * @param {string} o.placeId     目標地點
 * @param {string|null} o.room   玩家所在的房間（戶外是 null）
 * @param {object} o.places      culture-places.json 的 places
 * @param {object} [o.routes]    culture-places.json 的 routes；leave 是要先離開那裡時說的話，不寫就是「先離開＋名字」
 * @param {object} [o.interiors] world.interiors，補 routes 沒寫的入口與出口
 * @returns {{x:number,z:number,name:string,hint:string,final:boolean,leave?:boolean,say?:string,r?:number}|null}
 */
export function nextStop({ placeId, room, places, routes = {}, interiors = {} }) {
  const target = places?.[placeId], here = room || null;
  if (!ok(target)) return null;
  if ((target.room || null) === here) return { ...target, name: target.name || '', hint: '', final: true };
  const seen = new Set();
  for (let at = target.room || null; at && !seen.has(at);) {
    seen.add(at);
    const entry = interiors[at]?.entrance, via = ok(routes[at]) ? routes[at] : ok(entry) ? { x: entry.x, z: entry.z, room: entry.room, name: interiors[at].name } : null;
    if (!via) break;
    if ((via.room || null) === here) return { x: via.x, z: via.z, r: via.r, name: via.name || interiors[at]?.name || '', hint: via.hint || '', final: false };
    at = via.room || null;
  }
  const exit = interiors[here]?.exit;
  return here && ok(exit) ? { x: exit.x, z: exit.z, name: interiors[here].name || '這裡', hint: '', final: false, leave: true, say: routes[here]?.leave } : null;
}

/** 以鏡頭的方向為準的箭頭：畫面往上就是正前方。was 是上一次的箭頭，還差不到 32 度就不換，剛好在兩個方向中間時才不會來回跳 */
export function arrow(dx, dz, yaw, was = '') {
  const forward = -Math.sin(yaw) * dx - Math.cos(yaw) * dz, right = Math.cos(yaw) * dx - Math.sin(yaw) * dz;
  const turn = Math.atan2(right, forward) / (Math.PI / 4), old = ARROWS.indexOf(was), off = Math.abs(((turn - old) % 8 + 12) % 8 - 4);
  return old >= 0 && off < 0.71 ? was : ARROWS[(Math.round(turn) + 8) % 8];
}

/** 同一個房間有好幾層樓的地點（寫了 minY 或 maxY）：玩家的腳是不是在同一層。其他地點一律算同一層 */
export const hasFloors = place => Number.isFinite(place?.minY) || Number.isFinite(place?.maxY);
export function sameFloor(place, y) {
  return !hasFloors(place) || (y >= (place.minY ?? -Infinity) && y <= (place.maxY ?? Infinity));
}

/**
 * 沒有路線可以跟的時候（還沒算好、好幾層樓的達賢）現在先往哪裡走，沿路還有幾公尺。
 * 直線走不到的地點，在 places 寫 via（依序是路上的轉角）：先去第一個夾在玩家和目標中間的轉角；都沒有，就直接指目標。
 */
function aim(stop, pos) {
  const gap = ([a, b], [c, d]) => Math.hypot(a - c, b - d), me = [pos.x, pos.z], goal = [stop.x, stop.z], d = gap(me, goal), all = [...sameFloor(stop, pos.y) && stop.via || [], goal];
  const left = all.slice(all.findIndex(p => p === goal || (gap(p, goal) < d - 0.2 && gap(p, me) < d)));
  return { dx: left[0][0] - pos.x, dz: left[0][1] - pos.z, meters: left.reduce((sum, p, i) => sum + gap(p, left[i - 1] || me), 0) };
}

/**
 * 目標卡那一行：「↗ 38 公尺」「先去渡賢橋　↑ 120 公尺」「就在這裡」。
 * way 是 nav/index.js 的 navWay()：算好路就用沿路的方向與距離，不然照 aim() 走。
 */
export function guideLine(stop, pos, yaw, way = null) {
  if (!stop) return '';
  const to = way?.ready ? null : aim(stop, pos), go = to ? `${arrow(to.dx, to.dz, yaw)} ${Math.max(1, Math.round(to.meters))} 公尺` : `${way.arrow} ${way.meters} 公尺`;
  if (!stop.final) return `${stop.say || (stop.leave ? '先離開' : '先去') + stop.name}　${go}`;
  if (!sameFloor(stop, pos.y)) return `${pos.y < (stop.minY ?? -Infinity) ? '在樓上' : '在樓下'}　${go}`;
  if (Math.hypot(stop.x - pos.x, stop.z - pos.z) > (stop.r || 2.4)) return go;
  return stop.area ? '就在這附近，找找看' : '就在這裡';
}
