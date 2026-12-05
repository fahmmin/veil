// Deploys BurnerRegistry and ApiResolver for PARENT, adds the price feeds and two agent accounts.
// If PARENT is already registered to the deployer, points it at the new resolver.
// Run: npx hardhat run scripts/deploy.js --network sepolia
// Then set the printed resolver address as the resolver of PARENT (ENS app, or scripts in README).
const fs = require("fs");
const hre = require("hardhat");
const { parseAbi, parseEther, toHex, keccak256 } = require("viem");
const { packetToBytes } = require("viem/ens");

const POOL = "0x3289680dD4d6C10bb19b899729cda5eEF58AEfF1"; // Uniswap v3 WETH/USDC 0.05% on Sepolia, token0 = USDC
const SEMAPHORE = "0xC10E5102A2Cc077BE3B9740Fc0Ad7e27Ff8E0245"; // Semaphore v4 on Sepolia
const ETH_REGISTRY = "0xd4ebcbbdf463c9c45784603db0ddd499bc44a8b4"; // ENS v2 .eth registry on Sepolia
const SWAP_ROUTER = "0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E"; // Uniswap SwapRouter02 on Sepolia

async function main() {
  const { PARENT, AGENT_ADDRESS } = process.env;
  if (!PARENT || !AGENT_ADDRESS) throw new Error("Set PARENT and AGENT_ADDRESS (see .env.example)");
  const [owner] = await hre.viem.getWalletClients();
  const pub = await hre.viem.getPublicClient();
  if (owner.account.address.toLowerCase() === AGENT_ADDRESS.toLowerCase()) throw new Error("The agent key must not be the owner key");
  const wait = (hash) => pub.waitForTransactionReceipt({ hash, confirmations: 2 }); // 2: public RPCs can serve reads one block behind

  const burners = await hre.viem.deployContract("BurnerRegistry", [SEMAPHORE, SWAP_ROUTER]);
  const resolver = await hre.viem.deployContract("ApiResolver", [toHex(packetToBytes(PARENT)), owner.account.address, burners.address]);
  console.log("BurnerRegistry", burners.address, "ApiResolver", resolver.address);

  if (await pub.getCode({ address: POOL })) { // absent on a local chain
    await wait(await resolver.write.setFeed(["eth-usdc", POOL, false]));
    await wait(await resolver.write.setFeed(["usdc-eth", POOL, true]));
  }
  // research: any target, small limits. trade: may only call the Uniswap router.
  const agents = [
    ["research", [], "Buys data and pays other agents, up to 0.001 ETH a call."],
    ["trade", [SWAP_ROUTER], "Swaps on Uniswap only, up to 0.001 ETH a call."],
  ];
  const out = { network: hre.network.name, parent: PARENT, resolver: resolver.address, burners: burners.address, owner: owner.account.address, agentKey: AGENT_ADDRESS, agents: {} };
  for (const [label, targets, context] of agents) {
    await wait(await resolver.write.createAgent(
      [label, AGENT_ADDRESS, parseEther("0.001"), parseEther("0.003"), targets, parseEther("0.002"), "", context],
      { value: parseEther("0.007") }
    ));
    out.agents[label] = await resolver.read.accountOf([keccak256(toHex(label))]);
    console.log(`${label}.agents.${PARENT}`, out.agents[label]);
  }
  if (await pub.getCode({ address: ETH_REGISTRY })) {
    const registryAbi = parseAbi(["function findTokenId(string label) view returns (uint256)", "function findOwner(string label) view returns (address)", "function setResolver(uint256 anyId, address resolver)"]);
    const label = PARENT.replace(/\.eth$/, "");
    const read = (functionName) => pub.readContract({ address: ETH_REGISTRY, abi: registryAbi, functionName, args: [label] });
    if ((await read("findOwner")).toLowerCase() === owner.account.address.toLowerCase()) {
      await wait(await owner.writeContract({ address: ETH_REGISTRY, abi: registryAbi, functionName: "setResolver", args: [await read("findTokenId"), resolver.address] }));
      console.log(`${PARENT} now resolves through ${resolver.address}`);
    } else console.log(`${PARENT} is not registered to the deployer yet: run scripts/register-name.js`);
  }
  fs.mkdirSync("deployments", { recursive: true });
  fs.writeFileSync(`deployments/${hre.network.name}.json`, JSON.stringify(out, null, 2) + "\n");
}

main().catch((e) => { console.error(e); process.exit(1); });
