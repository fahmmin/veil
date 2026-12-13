// A one-minute silent cut for social posts: the same clips as the demo video, with captions on screen, music and no narration.
//   node video/x.js      → video/out/veil-x.mp4   (run node video/build.js first)
const { execFileSync } = require("child_process");
const fs = require("fs"), path = require("path"), assert = require("assert");
const OUT = path.join(__dirname, "out");
const ff = (args) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...args], { cwd: OUT, stdio: ["ignore", "inherit", "inherit"] });

// [clip, from, to, caption]. A caption stays up for its whole shot. hold: seconds to freeze the last frame.
const shots = [
  ["01-title", 0, 7.6, ""],
  ["02-site-lookup", 3.2, 9.6, "Resolve an ENS name. Get a live price. No server, no API key."],
  ["03-architecture", 14.6, 20.4, "One resolver contract is the whole backend."],
  ["04-agent-run", 0.3, 3.9, "Now give an AI agent a wallet. This is Claude Code, for real."],
  ["04-agent-run", 12.2, 18.4, "It reads its own spending limits from its ENS name."],
  ["04-agent-run", 41.6, 49.4, "A real swap on Uniswap. Then a payment it may not make: refused onchain."],
  ["05-site-wallet", 3.6, 8.4, "Remove the name and the wallet stops. Its record stays."],
  ["06-why", 24.6, 31.4, "For traders: throwaway wallets, one track record."],
  ["06-burner-page", 7.6, 13.4, "A zero-knowledge proof opens each one. It never says who you are."],
  ["06-site-burners", 3.4, 7.6, "Two wallets. One pseudonym. No link between them."],
  ["08-end", 0, 3, "", 1.6],
];

let clock = 0; const lines = [];
const stamp = (t) => { const c = Math.round(t * 100); return `0:${String(Math.floor(c / 6000)).padStart(2, "0")}:${String(Math.floor(c / 100) % 60).padStart(2, "0")}.${String(c % 100).padStart(2, "0")}`; };
const graph = shots.map(([, from, to, text, hold = 0], i) => {
  const len = to - from + hold;
  if (text) lines.push(`Dialogue: 0,${stamp(clock + 0.25)},${stamp(clock + len - 0.1)},S,${text}`);
  clock += len;
  return `[${i}:v]trim=${from}:${to},setpts=PTS-STARTPTS,fps=30${hold ? `,tpad=stop_mode=clone:stop_duration=${hold}` : ""}[v${i}]`;
}).join(";") + ";" + shots.map((_, i) => `[v${i}]`).join("") + `concat=n=${shots.length}:v=1,ass=x.ass[v]`;
fs.writeFileSync(path.join(OUT, "x.ass"), `[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, OutlineColour, BackColour, Bold, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV
Style: S,Arial,58,&H00111313,&H0042F5C8,&H0042F5C8,1,3,16,0,2,160,160,70

[Events]
Format: Layer, Start, End, Style, Text
${lines.join("\n")}
`);
// The music is made by music.py to the exact length of the cut.
execFileSync("python", [path.join(__dirname, "music.py"), String(clock)], { stdio: "inherit" });
ff([...shots.flatMap(([clip]) => ["-i", clip + ".mp4"]), "-i", "bed.wav", "-filter_complex", graph + `;[${shots.length}:a]loudnorm=I=-17:TP=-2:LRA=7[a]`, "-map", "[v]", "-map", "[a]", "-t", String(clock),
  "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-r", "30", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart", "veil-x.mp4"]);
console.log("veil-x.mp4:", clock.toFixed(1), "s");
assert.ok(clock <= 140, "X allows 2 minutes 20 seconds on a free account");
