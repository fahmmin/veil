// Builds the video clips.  node video/build.js [clip-name ...]   → video/out/<clip>.mp4 and video/out/first-cut.mp4
// Every frame is a screenshot of a page at time t, so nothing is played faster than it happened: waits are cut, holds are held.
// Needs ffmpeg on PATH. Set CHROME_PATH to use a specific Chromium.
const { chromium } = require("playwright-core");
const { spawn, execFileSync } = require("child_process");
const http = require("http"), fs = require("fs"), path = require("path");

const FPS = 30, OUT = path.join(__dirname, "out"), SITE = process.env.SITE || "https://backend-eth.vercel.app/";
const slot = (n, dur, say) => ({ comp: `slot&n=${n}&dur=${dur}&say=${encodeURIComponent(say)}` });
// Site clips: [seconds, selectors to frame, how much of the frame they fill].
const clips = {
  "00-you-01": slot("01", 12, "What if the API was just a name, and the backend was a contract?"),
  "01-title": { comp: "title" },
  "02-site-lookup": { dur: 30, site: [[0, [".hero", ".price-card"], 0.9], [4.5, [".price-card"], 0.7], [12.5, [".bento .t-cobalt"], 0.8], [19, ["#endpoints"], 0.92], [30, ["#endpoints"], 0.98]] },
  "03-architecture": { comp: "arch" },
  "03-you-05": slot("05", 10, "Now give that API to an AI agent, and give the agent money."),
  "04-agent-run": { comp: "term" },
  "05-site-wallet": { dur: 15, site: [[0, ["#wallets", "#wallets + section"], 0.92], [5.5, ["#wallets + section .t-mustard"], 0.8], [9.5, [".stamps"], 0.75], [13.2, ["#wallets + section .t-tomato"], 0.8]] },
  // The burner page doing a real run on Sepolia. The source is the browser recording that scripts/e2e-burner-page.js saves,
  // converted to video/out/burner-page-real-run.mp4. Only the waits for blocks are cut out.
  "06-burner-page": { cut: "burner-page-real-run.mp4", parts: [[1, 8], [23, 27], [55, 66], [93, 98], [117, 121.5]] },
  "06-site-burners": { dur: 9, site: [[0, ["#burners + section .t-ink"], 0.85], [5.5, ["#b-calls", "#b-name"], 0.8]] },
  "07-receipts": { dur: 12, site: [[0, ["#receipts", "#receipts + section .t-teal", "#receipts + section .t-ink"], 0.92], [7.5, [".limits"], 0.9]] },
  "07-you-10": slot("10", 5, "Veil. The name is the API."),
  "08-end": { comp: "end" },
};

const types = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml" };
const server = http.createServer((req, res) => {
  let file = path.join(__dirname, path.basename(req.url.split("?")[0]));
  if (!fs.existsSync(file)) file = path.join(__dirname, "../docs/assets", path.basename(file)); // the site's own graphics
  fs.readFile(file, (err, data) => (err ? res.writeHead(404).end() : res.writeHead(200, { "content-type": types[path.extname(file)] }).end(data)));
});

async function record(browser, name, clip, base) {
  if (clip.cut) {
    if (!fs.existsSync(path.join(OUT, clip.cut))) return console.log("skipped", name, "(no", clip.cut + ")");
    const parts = clip.parts.map(([a, b], i) => `[0:v]trim=${a}:${b},setpts=PTS-STARTPTS[p${i}]`).join(";");
    const graph = `${parts};${clip.parts.map((_, i) => `[p${i}]`).join("")}concat=n=${clip.parts.length}:v=1,scale=1920:1080:flags=lanczos,fps=${FPS}[v]`;
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", clip.cut, "-filter_complex", graph, "-map", "[v]", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "16", name + ".mp4"], { cwd: OUT });
    return console.log("done", name);
  }
  // Site clips use a 1280-wide layout drawn at 1.5×, so the text is big enough to read in a video.
  const page = await browser.newPage(clip.comp ? { viewport: { width: 1920, height: 1080 } } : { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
  let dur = clip.dur;
  if (clip.comp) {
    await page.goto(`${base}/comp.html?scene=${clip.comp}`);
    await page.evaluate(() => window.__ready);
    dur = await page.evaluate(() => window.__dur);
  } else {
    await page.goto(SITE, { waitUntil: "networkidle" });
    // Wait until the live lookups have filled the page in.
    await page.waitForFunction(() => !/…/.test(["p-price", "w-call", "b-calls"].map((id) => document.getElementById(id).textContent).join("")) && document.querySelectorAll("#endpoints tr").length > 3, null, { timeout: 90000 });
    await page.addScriptTag({ path: path.join(__dirname, "cam.js") });
    await page.evaluate((shots) => {
      const keys = shots.map(([t, sels, fill]) => CAM.frame(t, sels.map((s) => document.querySelector(s)), fill, 1.4));
      document.documentElement.style.cssText = "overflow:hidden;height:100vh;background:#131311";
      document.body.style.cssText = "width:100vw;overflow:visible";
      window.__seek = (t) => CAM.apply(document.body, CAM.at(t, keys));
    }, clip.site);
  }
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", FPS, "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "16", "-r", FPS, path.join(OUT, name + ".mp4")], { stdio: ["pipe", "inherit", "inherit"] });
  for (let f = 0; f < Math.round(dur * FPS); f++) {
    await page.evaluate((t) => window.__seek(t), f / FPS);
    const shot = await page.screenshot({ type: "jpeg", quality: 93 });
    if (!ff.stdin.write(shot)) await new Promise((r) => ff.stdin.once("drain", r));
  }
  ff.stdin.end();
  await new Promise((r) => ff.on("close", r));
  await page.close();
  console.log("done", name, dur + " s");
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  await new Promise((r) => server.listen(0, r));
  const base = "http://localhost:" + server.address().port;
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, channel: process.env.CHROME_PATH ? undefined : "chrome" });
  const want = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(clips);
  const queue = [...want];
  await Promise.all([0, 1, 2, 3].map(async () => { for (let n; (n = queue.shift()); ) await record(browser, n, clips[n], base); }));
  await browser.close(); server.close();
  // The first cut: every clip in order, with cards where Fahmin's own shots go.
  const names = Object.keys(clips).filter((n) => fs.existsSync(path.join(OUT, n + ".mp4")));
  fs.writeFileSync(path.join(OUT, "list.txt"), names.map((n) => `file '${n}.mp4'`).join("\n"));
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-i", "list.txt", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "17", "-r", String(FPS), "first-cut.mp4"], { cwd: OUT });
  console.log("first-cut.mp4:", execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", "first-cut.mp4"], { cwd: OUT }).toString().trim(), "s");
})();
