# Google 雲端存檔

## 開發與上線

1. 正式站只在 https://play.gaiacraft.tw/ 和同站 /index.html 啟用。Google Auth Platform 的已授權 JavaScript 來源為 https://play.gaiacraft.tw ，不包含任何路徑或本機來源。公開的 Web 用戶端 ID 設定在 `config.js`，部署不需要密鑰或 Actions 變數。
2. 正式版本沿用同一個 Google Cloud 專案與 Drive API，避免玩家更新後找不到原本的遊戲專用資料夾。OAuth 目標對象為外部，發布狀態需為正式版。僅要求 `https://www.googleapis.com/auth/drive.appdata`。
3. 核對首頁及 [存檔與隱私權政策](https://play.gaiacraft.tw/save-privacy.html) 可以公開讀取，品牌網址與正式站一致。依 [Google 的對外開放要求](https://developers.google.com/identity/protocols/oauth2/production-readiness/policy-compliance) 維護專案。
4. 本機預覽用 `?savePreview=1` 模擬 A、B 帳號。如需連線 Google，請使用[獨立測試專案](https://developers.google.com/identity/protocols/oauth2/policies#separate-projects)，加入測試使用者與指定的本機來源。測試用戶端 ID 只在本機以 `.env.local` 的 `VITE_GOOGLE_CLIENT_ID` 或 `?googleSave=1` 輸入。不要把 client secret、密碼或權杖放進前端。

## 儲存流程

- 訪客沿用既有的瀏覽器存檔。帳號進度與最近三份不同紀錄存在玩家自己的 [Drive 遊戲專用資料夾](https://developers.google.com/workspace/drive/api/guides/appdata) 的 `nccu100-save-v1.json`。不使用遊戲後端或資料庫。
- 選擇登入後才載入 [Google Identity Services](https://developers.google.com/identity/oauth2/web/guides/use-token-model)。授權權杖只留在本頁記憶體。瀏覽器依 OAuth 用戶端和 Drive permissionId 分開帳號進度。登出會保留本機帳號進度，使用共用電腦時請注意。
- 本機每三秒取樣。連線後的重要進度、每五分鐘的變更及「立即存檔」會上傳。換裝置前請先手動存檔並確認成功。離頁只嘗試儲存本機，重新載入或授權到期後需重新連線。
- 換裝置時先比對雲端與本機進度。更換正在使用的遊戲場景可能要重載，避免把舊旗標或造型寫回。寫入前比對檔案 ID 及版本，無跨裝置交易鎖，避免同時在兩台裝置儲存。
- 刪除單份紀錄保留目前進度。永久刪除帳號存檔時會移除 Drive 檔案及本瀏覽器的帳號進度。其他裝置的本機資料仍在，無法遠端清除。網路中斷時重新連線確認結果。

## 驗證

- `node --test scripts/cloud-*.test.mjs` 檢查授權、傳輸、隔離、同步與刪除。
- `npm run build` 後以 `node scripts/cloud-google-smoke.mjs` 模擬 Google 回應，測試兩個獨立瀏覽器環境。以 `node scripts/cloud-save-smoke.mjs` 測試純本機預覽與手機觸控。
- `node scripts/cloud-google-smoke.mjs --production` 以正式來源載入本機產物，確認不帶參數也能使用正確的登入設定、讀取隱私政策和模擬存檔。
- 實際授權測試使用已加入的測試帳號。請先在一個瀏覽器完成一段新進度並手動存檔，再用另一個全新的瀏覽器登入相同帳號，核對故事、成就、位置和造型。避免刪除真實玩家存檔。

[Google Drive API 免費方案及用量限制](https://developers.google.com/workspace/drive/api/guides/quotas)
