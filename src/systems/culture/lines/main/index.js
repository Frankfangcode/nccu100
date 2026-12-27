/** 百年主線《失落的百年記憶》。內容在 src/content/culture-*.json；玩法的設定跟玩法介面一起下載（ui/culture/index.js） */
// 具名匯入：JSON 裡給人看的說明欄位不會一起打包
import { chapters, extras, rumor } from '../../../../content/culture-quests.json';
import { cards } from '../../../../content/culture-cards.json';
import npcs from '../../../../content/culture-npcs.json';
import { places, routes } from '../../../../content/culture-places.json';
export const content = { chapters, extras, rumor, cards, npcs, places, routes };
