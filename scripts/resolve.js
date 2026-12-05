// Calls the API the way any ENS client would: by resolving names. No contract address needed.
// Run: node scripts/resolve.js [parent.eth]
const { createPublicClient, http } = require("viem");
const { sepolia } = require("viem/chains");

const parent = process.argv[2] || "backend.eth";
const ens = createPublicClient({ chain: sepolia, transport: http(process.env.SEPOLIA_RPC_URL || "https://ethereum-sepolia-rpc.publicnode.com") });
const get = async (name, key) => console.log(`${name}  ${key} =`, await ens.getEnsText({ name, key }));

(async () => {
  await get(parent, "endpoints");
  await get(`price.${parent}`, "list");
  await get(`eth-usdc.price.${parent}`, "price");
  await get(`usdc-eth.price.${parent}`, "price");
  await get(`eth-usdc.price.${parent}`, "block");
  await get(`agents.${parent}`, "list");
  for (const agent of ["research", "trade"]) {
    const name = `${agent}.agents.${parent}`;
    console.log(`${name}  addr =`, await ens.getEnsAddress({ name }));
    for (const key of ["agent-context", "limit-per-call", "limit-per-day", "spent-today", "restricted", "balance"]) await get(name, key);
  }
  for (const key of ["agents", "calls", "volume"]) await get(`rep.${parent}`, key);
  await get(`nobody.agents.${parent}`, "agent-context");
})().catch((e) => { console.error(e.shortMessage || e); process.exit(1); });
