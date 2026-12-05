// A real run on Sepolia: what the agents may do, and what the chain refuses.
// Refused calls are sent anyway so the refusal is a transaction anyone can look up.
// Run: node scripts/agent-run.js
const fs = require("fs");
process.loadEnvFile();
const { agentWallet } = require("../agent/wallet");

const parent = process.env.PARENT;
const wallet = (label) => agentWallet({ agentName: `${label}.agents.${parent}`, key: process.env.AGENT_KEY, rpcUrl: process.env.SEPOLIA_RPC_URL, record: true });
const trade = wallet("trade");
const research = wallet("research");

(async () => {
  const steps = [
    ["trade swaps 0.0005 ETH on Uniswap (allowed)", () => trade.swap("0.0005")],
    ["trade tries to pay research (refused: not its purpose)", () => trade.pay(`research.agents.${parent}`, "0.0001")],
    ["research pays trade by name (allowed)", () => research.pay(`trade.agents.${parent}`, "0.0002")],
    ["research tries to pay 0.002 ETH (refused: over its per-call limit)", () => research.pay(`trade.agents.${parent}`, "0.002")],
  ];
  const log = [];
  for (const [step, run] of steps) {
    const result = await run();
    console.log(step, "->", result.ok ? "ok" : `refused: ${result.refused}`, result.tx);
    log.push({ step, ...result });
  }
  for (const key of ["agents", "calls", "volume"]) console.log(`rep.${parent} ${key} =`, await trade.call(`rep.${parent}`, key));
  fs.writeFileSync("deployments/sepolia-run.json", JSON.stringify(log, null, 2) + "\n");
})().catch((e) => { console.error(e.shortMessage || e); process.exit(1); });
