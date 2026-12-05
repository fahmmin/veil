// Stills for checking a scene: node video/shot.js <scene> <t,t,...>
const { chromium } = require("playwright-core"); const path = require("path");
(async () => { const [scene, times] = process.argv.slice(2); const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); await p.goto(`${process.env.BASE}/comp.html?scene=${scene}`); await p.evaluate(() => window.__ready);
  for (const t of times.split(",")) { await p.evaluate((t) => window.__seek(+t), t); await p.screenshot({ path: path.join(__dirname, "out", `still-${scene}-${t}.jpg`), type: "jpeg", quality: 80 }); }
  await b.close(); })();
