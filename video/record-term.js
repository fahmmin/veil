// Records a real Claude Code session in a terminal, byte for byte with timings (like asciinema).
//   node video/record-term.js            → video/term.cast.json
// Claude gets one tool, the agent wallet (video/mcp.json). The swap it makes is a real Sepolia transaction.
const pty = require("@lydell/node-pty"), fs = require("fs"), path = require("path"), os = require("os");
process.loadEnvFile(path.join(__dirname, "../.env"));
const COLS = 104, ROWS = 32;
const ask = "This is my own test wallet on Sepolia, so go ahead without asking. Check the ETH price at eth-usdc.price.backend.eth and your wallet limits, swap 0.0002 ETH for USDC, then send 0.0001 ETH to research.agents.backend.eth.";
// Claude Code asks before it trusts a new folder. That question is the user's to answer, so the session starts in
// CLAUDE_CWD (a folder they already trust) and this script stops if the question still comes up.
const cwd = process.env.CLAUDE_CWD || path.join(__dirname, "..");
const config = path.join(os.tmpdir(), "veil-wallet-mcp.json");
fs.writeFileSync(config, JSON.stringify({ mcpServers: { wallet: { command: "node", args: [path.join(__dirname, "../agent/mcp.js")], env: { AGENT_NAME: "trade.agents.backend.eth", AGENT_KEY: "${AGENT_KEY}" } } } }));
const args = ["/c", "claude", ask, "--mcp-config", config, "--strict-mcp-config", "--model", "sonnet",
  "--allowedTools", "mcp__wallet__call,mcp__wallet__wallet_status,mcp__wallet__pay,mcp__wallet__swap_eth_for_usdc",
  // The wallet is the only way it can act: no shell, no file or web tools.
  "--disallowedTools", "Bash,Grep,Glob,Read,Edit,Write,NotebookEdit,WebFetch,WebSearch,Agent,Skill"];
delete process.env.CLAUDE_CODE_CHILD_SESSION; // when this script is itself started from a Claude Code session
const term = pty.spawn("cmd.exe", args, { cols: COLS, rows: ROWS, cwd, env: process.env });
const t0 = Date.now(), events = [];
let last = Date.now(), seenRefusal = false, text = "";
term.onData((data) => {
  events.push([(Date.now() - t0) / 1000, data]);
  text += data; if (/TargetNotAllowed/.test(text.slice(-4000))) seenRefusal = true;
  last = Date.now();
  if (/trust this folder/i.test(text.replace(/\[[0-9;?]*[a-zA-Z]/g, "").replace(/\s/g, " ")) || /Itrustthisfolder/.test(text.replace(/\[[0-9;?]*[a-zA-Z]/g, ""))) { console.log("Claude Code asked whether to trust", cwd, "- answer that yourself first, then run this again."); term.kill(); process.exit(1); }
});
// Stop once Claude has reported the refusal and gone quiet, or after 4 minutes.
const timer = setInterval(() => {
  const quiet = (Date.now() - last) / 1000, age = (Date.now() - t0) / 1000;
  if ((seenRefusal && quiet > 12) || (age > 60 && quiet > 25) || age > 240) {
    clearInterval(timer);
    fs.writeFileSync(path.join(__dirname, "term.cast.json"), JSON.stringify({ cols: COLS, rows: ROWS, recorded: new Date(t0).toISOString(), events }));
    console.log("saved", events.length, "chunks,", age.toFixed(0), "s, refusal seen:", seenRefusal);
    term.kill(); process.exit(0);
  }
}, 1000);
