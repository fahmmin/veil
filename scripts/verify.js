// Publishes the source of the deployed contracts on Sourcify (API v2). Run: node scripts/verify.js
const fs = require("fs");
const d = require("../deployments/sepolia.json");

const dir = "artifacts/build-info";
// Newest build first: older builds of the same contract stay in the folder.
const builds = fs.readdirSync(dir).map((f) => `${dir}/${f}`).sort((x, y) => fs.statSync(y).mtimeMs - fs.statSync(x).mtimeMs).map((f) => JSON.parse(fs.readFileSync(f)));
const buildOf = (id) => builds.find((b) => b.output.contracts[id.split(":")[0]]?.[id.split(":")[1]]);
const targets = [
  [d.resolver, "contracts/ApiResolver.sol:ApiResolver"],
  [d.burners, "contracts/BurnerRegistry.sol:BurnerRegistry"],
  ...[...Object.values(d.agents), ...require("../deployments/sepolia-burners.json").burners.map((b) => b.account)].map((a) => [a, "contracts/AgentAccount.sol:AgentAccount"]),
];
const api = "https://sourcify.dev/server/v2";

(async () => {
  for (const [address, contractIdentifier] of targets) {
    const build = buildOf(contractIdentifier);
    const res = await fetch(`${api}/verify/11155111/${address}`, {
      method: "POST",
      headers: { "content-type": "application/json", "user-agent": "ens-backend-verify/0.1" },
      body: JSON.stringify({ stdJsonInput: build.input, compilerVersion: build.solcLongVersion, contractIdentifier }),
    });
    console.log(address, res.status, (await res.text()).slice(0, 200));
  }
})();
