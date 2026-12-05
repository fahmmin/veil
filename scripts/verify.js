// Publishes the source of the deployed contracts on Sourcify (API v2). Run: node scripts/verify.js
const fs = require("fs");
const d = require("../deployments/sepolia.json");

const dir = "artifacts/build-info";
const build = fs.readdirSync(dir).map((f) => JSON.parse(fs.readFileSync(`${dir}/${f}`))).find((b) => b.output.contracts["contracts/ApiResolver.sol"]);
const targets = [
  [d.resolver, "contracts/ApiResolver.sol:ApiResolver"],
  ...Object.values(d.agents).map((a) => [a, "contracts/AgentAccount.sol:AgentAccount"]),
];
const api = "https://sourcify.dev/server/v2";

(async () => {
  for (const [address, contractIdentifier] of targets) {
    const res = await fetch(`${api}/verify/11155111/${address}`, {
      method: "POST",
      headers: { "content-type": "application/json", "user-agent": "ens-backend-verify/0.1" },
      body: JSON.stringify({ stdJsonInput: build.input, compilerVersion: build.solcLongVersion, contractIdentifier }),
    });
    console.log(address, res.status, (await res.text()).slice(0, 200));
  }
})();
