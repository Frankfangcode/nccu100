# 政大百年（NCCU 100）遊戲主角 3D 人偶原始檔

由 `src/actors/player.js` 透過 Three.js `GLTFExporter` / `OBJExporter` / `STLExporter` 直接匯出之標準 3D 模型檔（已移除遊戲內反面黑色描邊外殼，保留關節階層、PBR 色票材質與 `256×256` 臉部貼圖）：

- **`nccu100-player-chibi.glb`**（214 KB）：預設書包 Q 版小男生（推薦，支援 Blender / Unity / Three.js / 系統 3D 檢視器）
- **`nccu100-player-chibi.obj`**（1.23 MB）：Wavefront 通用多邊形網格檔
- **`nccu100-player-chibi.stl`**（364 KB）：3D 列印切片專用二進位實體檔（已排除零厚度臉部貼紙層）
- **`nccu100-player-swim.glb`**（175 KB）：游泳館紅泳帽蛙鏡造型
- **`nccu100-player-eagle.glb`**（169 KB）：校長任務獎勵「政大雄鷹吉祥物」造型
