import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname } from 'node:path';

const ALLOWED_RE = /^(index\.html|offline\.html|versions\.js|history\/(?:index\.json|v\d{3,}\.html)|LICENSE|download\.js|style\.css|config\.js|engine\.js|ai\.js|classics\.js|qr\.js|pvp\.js|app\.js|version\.js|locales\.js|site\.js|sitemap\.xml|sw\.js|manifest\.webmanifest|icons\/app-\d+\.png)$/;

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml'
};

async function checkRemoteUrl(baseUrl) {
  const expected = readFileSync(new URL('../version.js', import.meta.url), 'utf8').match(/RELEASE\s*=\s*'([^']+)'/)?.[1] || '';
  const target = baseUrl.endsWith('/') ? baseUrl : baseUrl + '/';
  const [home, ver, offline] = await Promise.all([
    fetch(target),
    fetch(target + 'version.js'),
    fetch(target + 'offline.html')
  ]);
  const issues = [];
  if (!home.ok) issues.push(`index HTTP ${home.status}`);
  if (!ver.ok) issues.push(`version.js HTTP ${ver.status}`);
  if (!offline.ok) issues.push(`offline.html HTTP ${offline.status}`);
  const verText = ver.ok ? await ver.text() : '';
  if (expected && !verText.includes(expected)) issues.push(`version mismatch: expected ${expected}`);
  if (issues.length) {
    console.error('FAIL pages-smoke:', issues.join('; '));
    process.exit(1);
  }
  console.log(`PASS pages-smoke: ${target} (${expected || 'ok'}, index/version/offline 200)`);
}

async function runBrowserSmoke() {
  let playwright;
  try {
    playwright = await import('playwright');
  } catch {
    console.error('FAIL smoke: playwright not installed. Run inside GitHub Actions or install playwright.');
    process.exit(1);
  }

  const server = createServer(async (req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname;
    const file = path === '/' ? 'index.html' : path.slice(1);
    if (ALLOWED_RE.test(file)) {
      try {
        const data = await readFile(new URL('../' + file, import.meta.url));
        res.writeHead(200, { 'Content-Type': types[extname(file)] || 'text/plain; charset=utf-8' });
        res.end(data);
        return;
      } catch { /* fallthrough 404 */ }
    }
    res.writeHead(404).end();
  });

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const url = `http://127.0.0.1:${port}/`;
  const browser = await playwright.chromium.launch();
  const failures = [];
  const viewports = [
    { name: 'desktop', width: 1280, height: 800 },
    { name: 'mobile', width: 390, height: 844 }
  ];

  try {
    for (const vp of viewports) {
      const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
      page.on('console', msg => { if (msg.type() === 'error') failures.push(`[${vp.name}] console.error: ${msg.text()}`); });
      page.on('pageerror', err => failures.push(`[${vp.name}] pageerror: ${err.message}`));
      page.on('response', res => { if (res.status() >= 400) failures.push(`[${vp.name}] HTTP ${res.status()}: ${res.url()}`); });
      await page.goto(url, { waitUntil: 'networkidle' });

      const metrics = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        boardW: document.getElementById('boardSvg')?.getBoundingClientRect().width || 0,
        shareBtnH: document.getElementById('quickShareBtn')?.getBoundingClientRect().height || 0
      }));
      if (metrics.overflow) failures.push(`[${vp.name}] horizontal overflow detected`);
      if (metrics.boardW < 200) failures.push(`[${vp.name}] boardSvg not visible (${metrics.boardW}px)`);
      if (metrics.shareBtnH < 44) failures.push(`[${vp.name}] quickShareBtn below 44px (${metrics.shareBtnH}px)`);

      await page.click('#quickShareBtn');
      const qrOk = await page.evaluate(() => {
        const dlg = document.getElementById('shareDialog');
        const svg = dlg?.querySelector('#shareQrBox svg');
        const nativeBtn = document.getElementById('shareNativeBtn');
        return Boolean(dlg?.open && svg && svg.getBoundingClientRect().width >= 100 && nativeBtn);
      });
      if (!qrOk) failures.push(`[${vp.name}] shareDialog QR or shareNativeBtn check failed`);
      await page.keyboard.press('Escape');

      if (vp.name === 'desktop') {
        await page.click('#menuBtn');
        await page.click('#menuLocal2pBtn');
        const hits = page.locator('#boardSvg rect[fill="transparent"]');
        await hits.nth(56).click(); // 7g pawn
        await hits.nth(47).click(); // 7f
        const savedOk = await page.evaluate(() => {
          const chips = document.querySelectorAll('#moveLog .move-chip').length;
          const raw = localStorage.getItem('taione:shogi:v1') || '';
          return chips >= 2 && raw.includes('"schemaVersion":1');
        });
        if (!savedOk) failures.push('[desktop] move or schemaVersion persistence failed');
        await page.reload({ waitUntil: 'networkidle' });
        const restoredChips = await page.locator('#moveLog .move-chip').count();
        if (restoredChips < 2) failures.push(`[desktop] reload did not restore moves (${restoredChips})`);
      }

      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }

  if (failures.length) {
    console.error(`FAIL smoke (${failures.length} issues):\n` + failures.join('\n'));
    process.exit(1);
  }
  console.log('PASS smoke: desktop(1280x800) + mobile(390x844), 0 errors/overflow, QR, share, move + reload');
}

const urlFlag = process.argv.indexOf('--url');
if (urlFlag !== -1 && process.argv[urlFlag + 1]) {
  await checkRemoteUrl(process.argv[urlFlag + 1]);
} else {
  await runBrowserSmoke();
}
