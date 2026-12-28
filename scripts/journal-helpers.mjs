/** 測試共用：用玩家真的會按的按鈕打開手帳，再切到某一頁。tab：quest、map、collection、wardrobe、settings */
export async function openJournalTab(page, tab) {
  if (!await page.locator('#journal').isVisible()) await page.locator('#hudMenu').click();
  await page.locator('#journal').waitFor({ state: 'visible' });
  await page.locator(`#journal-tab-${tab}`).click();
  await page.locator(`#journal-page-${tab}`).waitFor({ state: 'visible' });
}
/** 只是要走到某一頁、本身不驗收手帳時用：直接觸發同一組按鈕，不必每次等軟體繪圖的好幾幀 */
export async function jumpToJournalTab(page, tab) {
  await page.evaluate(id => { if (!document.getElementById('journal').open) { const m = document.getElementById('hudMenu'); m.focus(); m.click(); } document.getElementById(`journal-tab-${id}`).click(); }, tab);
  await page.locator(`#journal-page-${tab}`).waitFor({ state: 'visible' });
}
export async function closeJournal(page) {
  if (await page.locator('#journal').isVisible()) await page.keyboard.press('Escape');
  await page.locator('#journal').waitFor({ state: 'hidden' });
  // 按 Esc 時瀏覽器要到下一格畫面才送出 close，遊戲那時才解鎖；軟體繪圖一格可能超過半秒。一直沒解鎖就會逾時失敗
  await page.waitForFunction(() => !window.__game?.state.bzBoothBrowsing, null, { timeout: 15000 });
}
