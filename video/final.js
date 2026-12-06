// Joins the clips from build.js with Fahmin's own recordings into the submission video.
//   node video/final.js      → video/out/final.mp4 (1080p, with burned-in subtitles)
// Needs in video/me/ (kept out of the repo):  voice-raw.aac = the narration, one take;  cam-b.mp4 = the camera take with the three on-camera shots.
// Nothing is played faster or slower. Clips are cut and their last frame is held where the narration runs longer.
const { execFileSync } = require("child_process");
const fs = require("fs"), path = require("path"), assert = require("assert");
const OUT = path.join(__dirname, "out"), ME = path.join(__dirname, "me");
const ff = (args) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...args], { cwd: OUT, stdio: ["ignore", "inherit", "inherit"] });
const seconds = (file) => +execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { cwd: OUT });

// Same clean-up on both microphones so the camera shots and the narration sit at one level.
const CLEAN = "highpass=f=80,afftdn=nf=-25,acompressor=threshold=-20dB:ratio=3:attack=5:release=150:makeup=2,loudnorm=I=-16:TP=-1.5:LRA=9";
ff(["-i", path.join(ME, "voice-raw.aac"), "-af", CLEAN, "-ar", "48000", "-ac", "2", "voice-clean.wav"]);
ff(["-i", path.join(ME, "cam-b.mp4"), "-vn", "-af", CLEAN, "-ar", "48000", "-ac", "2", "cam-clean.wav"]);

// The video, in order. cam: [from, to] in the camera take. voice: [from, to, when it starts inside this section] in the narration.
// cuts: the parts of a clip to keep. Times in seconds.
const sections = [
  { cam: [6.3, 15.5] },
  { clip: "01-title", voice: [[10.5, 17.75, 0.15]] },
  { clip: "02-site-lookup", voice: [[17.8, 41.1, 0.2]] },
  { clip: "03-architecture", voice: [[41.35, 61.15, 0.2]] },
  { cam: [17.9, 25.95] },
  // The real Claude Code session: the idle seconds before its first call and the wait for the swap's block are cut.
  { clip: "04-agent-run", cuts: [[0.3, 9.3], [11.2, 21.5], [40.6, 54.7]], voice: [[71.95, 81.15, 0.1], [81.3, 84.0, 9.6], [84.15, 89.6, 12.5], [90.35, 92.25, 18.0], [93.6, 96.85, 20.9], [97.15, 106.05, 24.3]] },
  { clip: "05-site-wallet", voice: [[106.75, 116.35, 0.2]] },
  { clip: "06-why", voice: [[116.85, 131.05, 0.2], [132.45, 151.95, 14.4]] },
  { clip: "06-burner-page", voice: [[152.8, 168.85, 0.3]] },
  { clip: "06-site-burners", voice: [[169.5, 176.6, 0.2]] },
  { clip: "07-receipts", voice: [[176.65, 185.8, 0.2]] },
  { cam: [28.8, 31.1] },
  { clip: "08-end", len: 3 },
];

// Subtitles: [from, to, text] in the source recording's own time. " | " splits a sentence into separate captions.
const voiceSubs = [
  [10.64, 17.5, "This is Veil. It lives at backend.eth. | Every endpoint is an ENS name, | and one contract answers all of them."],
  [17.92, 23.84, "Ask ENS for eth-usdc.price.backend.eth | and you get the price of ETH."],
  [24.59, 29.16, "Nobody stored that number. | The contract read a Uniswap pool the moment you asked."],
  [30.26, 32.92, "The whole client is three lines of any ENS library."],
  [33.62, 35.74, "No base URL, no API key, no server."],
  [36.92, 40.84, "Prices, agents, reputation, burners: | each one is just a name you resolve."],
  [41.48, 42.06, "Here is how."],
  [42.76, 48.28, "Your app resolves a name. | ENS finds our resolver, which answers for every subname."],
  [49.02, 59.32, "Price reads Uniswap. | Agents reads the agent wallets. | Reputation adds up what they did. | Burners handles private wallets. | The answer is worked out right then."],
  [59.68, 60.9, "Nothing lives off the chain."],
  [72.9, 75.94, "This is Claude Code, live, | with one tool: its wallet."],
  [75.94, 80.98, "I ask it to check the price, check its limits, make a swap, | and then send money to someone else."],
  [81.42, 83.84, "It reads the price by resolving a name."],
  [84.26, 89.38, "It reads its own limits the same way: | a thousandth of an ETH per call, Uniswap only."],
  [90.5, 92.04, "Now it swaps on Uniswap."],
  [93.74, 96.66, "That's a real transaction on Sepolia, and here is the hash."],
  [97.3, 103.0, "Then it tries to pay another wallet. | Refused. Target not allowed. | The contract checked, not the agent."],
  [103.0, 105.8, "It never held a key that could do more."],
  [106.92, 111.88, "Every limit and every refusal is public, | and the off switch is the name itself."],
  [112.36, 116.1, "Remove the name, the wallet stops, | and its track record stays."],
  [117.0, 118.34, "Last part, for traders."],
  [118.84, 121.9, "You want a fresh wallet for each trade, | but then you lose your history."],
  [121.96, 126.26, "Or say you use different applications | for different trading purposes."],
  [126.4, 130.84, "Which app should I use for perps? | Which for futures?"],
  [132.48, 136.7, "You want to test them out, | but you don't want to connect your main wallet."],
  [136.78, 147.8, "But you also want the reputation, | the transaction history, | which actually helps your long-term gains, | to stay matched with you."],
  [147.9, 151.68, "And you're also scared about security. | We've got you."],
  [152.96, 156.94, "Here I connect, sign once to make a secret identity, | and join a group."],
  [157.5, 159.02, "The page makes a brand new key."],
  [159.32, 163.96, "The key makes a zero-knowledge proof: | someone in this group created me, without saying who."],
  [164.94, 168.6, "It gets a wallet that only trades on Uniswap, | and it trades."],
  [169.68, 173.14, "Every wallet I open adds up under one pseudonym."],
  [173.76, 176.44, "One track record, many wallets, no link between them."],
  [176.78, 182.2, "Everything is on Sepolia, with verified contracts | and real transactions listed in the README."],
  [182.84, 185.75, "It's testnet only, | and what's still missing is written there too."],
];
const camSubs = [
  [6.68, 9.7, "Every API you use lives on a server someone can switch off,"],
  [10.06, 11.74, "behind a key someone can take away."],
  [12.22, 15.2, "What if the API was just a name, | and the backend was a contract?"],
  [18.28, 21.12, "Now give that API to an AI agent, and give the agent money."],
  [21.56, 22.3, "That's the scary part."],
  [22.84, 25.62, "So the agent's wallet is also a name, | and the name carries its limits."],
  [29.08, 30.54, "Veil. The name is the API."],
];
// One caption per " | " part, sharing the sentence's time by length.
const captions = (subs) => subs.flatMap(([from, to, text]) => {
  const parts = text.split(" | "), total = parts.join("").length; let at = from;
  return parts.map((p) => { const end = at + ((to - from) * p.length) / total; const c = [at, end, p]; at = end; return c; });
});

// Build each section as its own file with the same video and audio format.
let clock = 0; const lines = [];
sections.forEach((s, i) => {
  const file = `seg-${String(i).padStart(2, "0")}.mp4`, enc = ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "16", "-r", "30", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", file];
  let len;
  if (s.cam) {
    const [a, b] = s.cam; len = b - a;
    ff(["-i", path.join(ME, "cam-b.mp4"), "-i", "cam-clean.wav", "-filter_complex",
      `[0:v]trim=${a}:${b},setpts=PTS-STARTPTS,scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,fps=30[v];[1:a]atrim=${a}:${b},asetpts=PTS-STARTPTS,afade=t=in:d=0.05,afade=t=out:st=${len - 0.08}:d=0.08[a]`,
      "-map", "[v]", "-map", "[a]", ...enc]);
    for (const [from, to, text] of captions(camSubs)) if (from >= a && from < b) lines.push([clock + from - a, clock + Math.min(to, b) - a, text]);
  } else {
    const voice = s.voice || [];
    len = s.len || Math.max(...voice.map(([a, b, at]) => at + b - a)) + 0.35;
    const cuts = s.cuts || [[0, seconds(s.clip + ".mp4")]];
    const video = cuts.map(([a, b], k) => `[0:v]trim=${a}:${b},setpts=PTS-STARTPTS[c${k}]`).join(";") + ";" + cuts.map((_, k) => `[c${k}]`).join("") +
      `concat=n=${cuts.length}:v=1,fps=30,tpad=stop_mode=clone:stop_duration=30,trim=0:${len},setpts=PTS-STARTPTS[v]`;
    const audio = voice.length
      ? voice.map(([a, b, at], k) => `[1:a]atrim=${a}:${b},asetpts=PTS-STARTPTS,afade=t=in:d=0.04,afade=t=out:st=${b - a - 0.07}:d=0.07,adelay=${Math.round(at * 1000)}:all=1[a${k}]`).join(";") + ";" +
        // Mixed onto a silent track of exactly the section's length, so sound and picture never drift apart.
        `anullsrc=r=48000:cl=stereo,atrim=0:${len}[z];[z]` + voice.map((_, k) => `[a${k}]`).join("") + `amix=inputs=${voice.length + 1}:duration=first:normalize=0[a]`
      : `anullsrc=r=48000:cl=stereo,atrim=0:${len}[a]`;
    ff(["-i", s.clip + ".mp4", "-i", "voice-clean.wav", "-filter_complex", video + ";" + audio, "-map", "[v]", "-map", "[a]", ...enc]);
    for (const [from, to, text] of captions(voiceSubs)) for (const [a, b, at] of voice) if (from >= a && from < b) lines.push([clock + at + from - a, clock + at + Math.min(to, b) - a, text]);
  }
  console.log(file, s.clip || "camera", "starts", clock.toFixed(1), "length", len.toFixed(1));
  clock += len;
});

// Subtitles, then one pass that joins everything and burns them in.
const stamp = (t) => { const c = Math.round(t * 100); return `${Math.floor(c / 360000)}:${String(Math.floor(c / 6000) % 60).padStart(2, "0")}:${String(Math.floor(c / 100) % 60).padStart(2, "0")}.${String(c % 100).padStart(2, "0")}`; };
lines.sort((x, y) => x[0] - y[0]);
lines.forEach((l, i) => { if (lines[i + 1] && l[1] > lines[i + 1][0]) l[1] = lines[i + 1][0]; }); // never two captions at once
fs.writeFileSync(path.join(OUT, "final.ass"), `[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, OutlineColour, BackColour, Bold, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV
Style: S,Arial,44,&H00FFFFFF,&H00111313,&H00111313,1,3,10,0,2,200,200,54

[Events]
Format: Layer, Start, End, Style, Text
${lines.map(([a, b, text]) => `Dialogue: 0,${stamp(a)},${stamp(b)},S,${text}`).join("\n")}
`);
fs.writeFileSync(path.join(OUT, "final.txt"), sections.map((_, i) => `file 'seg-${String(i).padStart(2, "0")}.mp4'`).join("\n"));
ff(["-f", "concat", "-i", "final.txt", "-vf", "ass=final.ass", "-af", "aresample=async=1", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-preset", "medium", "-r", "30", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "final.mp4"]);
const total = seconds("final.mp4");
console.log("final.mp4:", total.toFixed(1), "s,", lines.length, "captions");
assert.ok(total >= 120 && total <= 240, "ETHGlobal only accepts 2 to 4 minutes");
assert.ok(Math.abs(total - clock) < 1, "sections and the joined video disagree on length");
