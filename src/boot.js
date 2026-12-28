// 讓瀏覽器先把追逐動畫送上螢幕，再開始同步建立校園。網路字型不擋首畫。
const fonts = document.getElementById('gameFonts');
const enableFonts = () => { fonts.media = 'all'; };
if (fonts.sheet) enableFonts();
else fonts.addEventListener('load', enableFonts, { once: true });

async function start() {
  try {
    const game = await import('./main.js');
    await game.openTitle();
  } catch (error) {
    const status = document.getElementById('introLoading');
    status.classList.add('failed');
    status.querySelector('span').textContent = '校園載入失敗';
    status.querySelector('a').hidden = false;
    console.error('校園載入失敗', error);
  }
}
requestAnimationFrame(() => requestAnimationFrame(start));
