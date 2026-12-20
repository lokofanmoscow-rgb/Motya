const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader'],
  });
  try {
    require('node:fs').mkdirSync('dist', { recursive: true });
    const page = await browser.newPage({
      viewport: { width: 393, height: 852 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
      reducedMotion: 'reduce',
    });
    const errors = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('pageerror', (m) => errors.push(String(m)));
    await page.goto(process.argv[2] || 'http://127.0.0.1:3000');
    await page.waitForSelector('#loading', { state: 'hidden' });
    await page.waitForTimeout(600);
    const press = async (id) => {
      await page.tap('#' + id);
      await page.waitForTimeout(280);
    };
    const shot = async (n) => page.screenshot({ path: 'dist/' + n + '.png', scale: 'css' });
    const home = await shot('start');
    assert.ok(home.length > 40000, 'Missing canvas output');
    await press('portrait');
    assert.equal(await page.getAttribute('#portrait', 'aria-pressed'), 'true');
    assert.ok(!(await shot('portrait')).equals(home));
    await press('pet');
    await shot('pet');
    await press('audio');
    assert.equal(await page.getAttribute('#audio', 'aria-pressed'), 'false');
    await press('reset');
    const client = await page.context().newCDPSession(page);
    const touch = (type, ...points) =>
      client.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: points.map(([x, y], id) => ({ x, y, id })),
      });
    await touch('touchStart', [189, 410]);
    await touch('touchMove', [81, 430]);
    await touch('touchEnd');
    await page.waitForTimeout(550);
    const side = await shot('side');
    assert.ok(!side.equals(home));
    await touch('touchStart', [163, 410], [227, 410]);
    await touch('touchMove', [126, 410], [264, 410]);
    await touch('touchEnd');
    await page.waitForTimeout(600);
    assert.ok(!(await shot('pinch')).equals(side));
    await press('reset');
    await press('more');
    await press('less');
    await press('rotate');
    assert.equal(await page.getAttribute('#rotate', 'aria-pressed'), 'true');
    await press('rotate');
    await press('reset');
    await press('light');
    await shot('amber');
    await press('light');
    await shot('night');
    await press('light');
    assert.equal(await page.getAttribute('body', 'data-light'), '0');
    const dl = page.waitForEvent('download');
    await press('photo');
    await (await dl).saveAs('dist/Motya.jpg');
    assert.ok(require('node:fs').statSync('dist/Motya.jpg').size > 20000);
    await press('full');
    assert.equal(await page.getAttribute('#full', 'aria-pressed'), 'true');
    await press('full');
    assert.deepEqual(errors, []);
    console.log('Passed portrait, pet, mute, drag, pinch, zoom, auto orbit, lights, photo, full screen');
  } finally {
    await browser.close();
  }
})();
