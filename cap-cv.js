const puppeteer = require('puppeteer-core');
(async () => {
  const browser = await puppeteer.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: 'new', args: ['--no-sandbox','--force-device-scale-factor=2']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 1000, deviceScaleFactor: 2 });
  await page.goto('https://www.wonderfulcrew.com/cv-maker', { waitUntil: 'networkidle2', timeout: 60000 });
  await new Promise(r => setTimeout(r, 2500));

  async function shot(sel, file) {
    try {
      const el = await page.$(sel);
      if (!el) { console.log('MISS', sel); return; }
      await el.scrollIntoView();
      await new Promise(r => setTimeout(r, 400));
      await el.screenshot({ path: file });
      console.log('OK', file);
    } catch (e) { console.log('FAIL', file, e.message); }
  }

  // 1) 템플릿·컬러·폰트 선택 영역
  await shot('.picker-row', 'images/cv-pickers.png');
  // 2) 완성된 CV 미리보기(예쁜 실제 결과물)
  await shot('#paper', 'images/cv-preview.png');
  // 3) 좌측 입력 패널(AI 자동완성 + 단어칩 + 항목)
  await shot('.workspace .panel', 'images/cv-input.png');
  // 4) 워크스페이스 전체(입력+미리보기)
  await shot('.workspace', 'images/cv-workspace.png');

  await browser.close();
  console.log('done');
})();
