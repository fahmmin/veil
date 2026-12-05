// Stills of a scene: node video/shot.js <scene> <t,t,...> [width height]   (needs BASE, the address build.js or any static server serves video/ on)
const { chromium } = require("playwright-core"); const path = require("path");
(async () => { const [scene, times, w = 1920, h = 1080] = process.argv.slice(2); const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  const p = await b.newPage({ viewport: { width: +w, height: +h } }); await p.goto(`${process.env.BASE}/comp.html?scene=${scene}`); await p.evaluate(() => window.__ready);
  for (const t of times.split(",")) { await p.evaluate((t) => window.__seek(+t), t); await p.screenshot({ path: path.join(__dirname, "out", `still-${scene}-${t}.png`) }); }
  await b.close(); })();
