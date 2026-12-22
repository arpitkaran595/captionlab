const puppeteer = require('../server/node_modules/puppeteer-core');
const path = require('path');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function test() {
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new'
  });
  const page = await browser.newPage();
  
  // Test with local file urls
  const landscapePath = 'file:///' + path.resolve(__dirname, '../tests/test_speech.mp4').replace(/\\/g, '/');
  const phonePortraitPath = 'file:///' + path.resolve(__dirname, '../tests/test_phone_portrait.mp4').replace(/\\/g, '/');
  const transposedPath = 'file:///' + path.resolve(__dirname, '../tests/test_portrait_transposed.mp4').replace(/\\/g, '/');

  for (const [name, url] of [['Landscape', landscapePath], ['Phone Portrait (rot=90)', phonePortraitPath], ['Transposed', transposedPath]]) {
    await page.goto('about:blank');
    await page.setContent(`<video id="testvid" src="${url}" controls></video>`);
    const dims = await page.evaluate(async () => {
      const v = document.getElementById('testvid');
      await new Promise((resolve) => {
        if (v.readyState >= 1) return resolve();
        v.onloadedmetadata = resolve;
      });
      return { videoWidth: v.videoWidth, videoHeight: v.videoHeight };
    });
    console.log(`${name}: videoWidth=${dims.videoWidth}, videoHeight=${dims.videoHeight}`);
  }

  await browser.close();
}

test().catch(console.error);
