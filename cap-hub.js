const puppeteer = require('puppeteer-core');
(async () => {
  const browser = await puppeteer.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: 'new', args: ['--no-sandbox','--force-device-scale-factor=2']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 2 });
  await page.goto('https://www.wonderfulcrew.com/hub', { waitUntil: 'networkidle2', timeout: 60000 });
  await new Promise(r => setTimeout(r, 2500));
  await page.screenshot({ path: 'images/blog-hub-overview.png', fullPage: true });
  await browser.close();
  console.log('captured images/blog-hub-overview.png');
})();
