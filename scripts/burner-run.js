// A real run on Sepolia of the throwaway trading wallets:
//   1. the main identity joins the Semaphore group (next to three other identities made for this run)
//   2. two fresh keys each open a wallet with a zero-knowledge proof and swap on Uniswap
//   3. both wallets' records show up under one pseudonym, resolved by name
// Run: node scripts/burner-run.js
const fs = require("fs");
process.loadEnvFile();
const { createPublicClient, createWalletClient, http, parseEther, parseEventLogs } = require("viem");
const { generatePrivateKey, privateKeyToAccount } = require("viem/accounts");
const { sepolia } = require("viem/chains");
const { Identity } = require("@semaphore-protocol/identity");
const { Group } = require("@semaphore-protocol/group");
const { generateProof } = require("@semaphore-protocol/proof");
const { setTimeout: sleep } = require("node:timers/promises");
const { agentWallet } = require("../agent/wallet");

const d = require("../deployments/sepolia.json");
const { abi } = require("../artifacts/contracts/BurnerRegistry.sol/BurnerRegistry.json");
const transport = http(process.env.SEPOLIA_RPC_URL || "https://ethereum-sepolia-rpc.publicnode.com");
const pub = createPublicClient({ chain: sepolia, transport });
const client = (key) => createWalletClient({ account: privateKeyToAccount(key), chain: sepolia, transport });
const registry = { address: d.burners, abi };
const mined = async (hash) => {
  const receipt = await pub.waitForTransactionReceipt({ hash, confirmations: 2 });
  if (receipt.status !== "success") throw new Error(`reverted: ${hash}`);
  return receipt;
};

(async () => {
  const me = new Identity(process.env.IDENTITY_SECRET);
  const funder = client(process.env.AGENT_KEY); // shortcut: a real user funds a burner key from an exchange or a relayer, never from a wallet tied to them
  const log = { registry: d.burners, joins: [], burners: [] };

  // 1. Join. The proof needs the group exactly as the chain has it, so read it back from the events.
  const joined = async () => {
    for (;;) { // public RPCs can serve logs a few blocks behind: wait until the list matches the onchain count
      const list = (await pub.getContractEvents({ ...registry, eventName: "Joined", fromBlock: 12276400n })).map((e) => e.args.identityCommitment);
      if (BigInt(list.length) === (await pub.readContract({ ...registry, functionName: "members" }))) return list;
      await sleep(4000);
    }
  };
  if (!(await joined()).includes(me.commitment)) {
    for (const commitment of [new Identity().commitment, new Identity().commitment, me.commitment, new Identity().commitment]) {
      const { transactionHash } = await mined(await funder.writeContract({ ...registry, functionName: "join", args: [commitment] }));
      log.joins.push(transactionHash);
    }
  }
  const group = new Group(await joined());
  const scope = await pub.readContract({ ...registry, functionName: "SCOPE" });
  console.log("group members", group.size);

  // 2. Two fresh keys, one proof each.
  const saved = fs.existsSync(".burner-keys.json") ? JSON.parse(fs.readFileSync(".burner-keys.json")) : [];
  const keys = [saved[0] || generatePrivateKey(), saved[1] || generatePrivateKey()];
  fs.writeFileSync(".burner-keys.json", JSON.stringify(keys)); // ignored by git; they own what is left in the wallets
  for (const key of keys) {
    const burner = client(key);
    if ((await pub.getBalance({ address: burner.account.address })) < parseEther("0.002")) await mined(await funder.sendTransaction({ to: burner.account.address, value: parseEther("0.0025") }));
    const p = await generateProof(me, group, BigInt(burner.account.address), scope);
    const proof = { merkleTreeDepth: BigInt(p.merkleTreeDepth), merkleTreeRoot: BigInt(p.merkleTreeRoot), nullifier: BigInt(p.nullifier), message: BigInt(p.message), scope: BigInt(p.scope), points: p.points.map(BigInt) };
    const receipt = await mined(await burner.writeContract({ ...registry, functionName: "openBurner", args: [proof, parseEther("0.001"), parseEther("0.003")], value: parseEther("0.001") }));
    const { label, account } = parseEventLogs({ abi, logs: receipt.logs, eventName: "BurnerOpened" })[0].args;
    const name = `${label}.burners.${d.parent}`;
    const swap = await agentWallet({ agentName: name, key, rpcUrl: process.env.SEPOLIA_RPC_URL }).swap("0.0005");
    console.log(name, account, "opened", receipt.transactionHash, "swap", swap.ok ? "ok" : swap.refused, swap.tx);
    log.burners.push({ name, account, key: burner.account.address, openTx: receipt.transactionHash, swapTx: swap.tx });
  }

  // 3. The record, by name.
  const text = (name, key) => pub.getEnsText({ name, key });
  const pseudonym = await text(log.burners[0].name, "pseudonym");
  log.pseudonym = `${pseudonym}.anon.${d.parent}`;
  for (const key of ["wallets", "calls", "volume"]) console.log(log.pseudonym, key, "=", (log[key] = await text(log.pseudonym, key)));
  fs.writeFileSync("deployments/sepolia-burners.json", JSON.stringify(log, null, 2) + "\n");
  process.exit(0); // the proof library keeps worker threads open
})().catch((e) => { console.error(e.shortMessage || e); process.exit(1); });
