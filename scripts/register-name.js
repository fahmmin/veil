// Registers PARENT on Sepolia ENS (v2 registrar) with ApiResolver as its resolver.
// Pays with the registrar's free-mint test USDC. Run after deploy.js:
//   npx hardhat run scripts/register-name.js --network sepolia
const hre = require("hardhat");
const { parseAbi, toHex, zeroAddress, zeroHash } = require("viem");
const { setTimeout: sleep } = require("node:timers/promises");

const REGISTRAR = "0xf633e7fc17e2bbe0d0965d18ec1821dcb754a3d3"; // ENS ETHRegistrar on Sepolia
const USDC = "0x240b0316df57887dbbe58b586508b19e633a14aa"; // ENS test USDC, anyone can mint
const YEAR = 31536000n;
const registrarAbi = parseAbi([
  "function isAvailable(string label) view returns (bool)",
  "function getRegisterPrice(string label, uint64 duration, address paymentToken) view returns (uint256, uint256)",
  "function makeCommitment(string label, address owner, bytes32 secret, address subregistry, address resolver, uint64 duration, bytes32 referrer) pure returns (bytes32)",
  "function commit(bytes32 commitment)",
  "function register(string label, address owner, bytes32 secret, address subregistry, address resolver, uint64 duration, address paymentToken, bytes32 referrer) returns (uint256)",
]);
const usdcAbi = parseAbi(["function mint(address to, uint256 amount)", "function approve(address spender, uint256 amount) returns (bool)"]);

(async () => {
  const d = require(`../deployments/${hre.network.name}.json`);
  const label = d.parent.replace(/\.eth$/, "");
  const [owner] = await hre.viem.getWalletClients();
  const pub = await hre.viem.getPublicClient();
  const me = owner.account.address;
  const send = async (address, abi, functionName, args) => {
    const request = { account: owner.account, address, abi, functionName, args };
    await pub.estimateContractGas(request); // a call that would revert fails here, before gas is spent
    const receipt = await pub.waitForTransactionReceipt({ hash: await owner.writeContract(request), confirmations: 2 });
    if (receipt.status !== "success") throw new Error(`${functionName} reverted`);
    console.log(functionName, receipt.transactionHash);
  };
  const read = (functionName, args) => pub.readContract({ address: REGISTRAR, abi: registrarAbi, functionName, args });

  if (!(await read("isAvailable", [label]))) throw new Error(`${d.parent} is taken`);
  const [base, premium] = await read("getRegisterPrice", [label, YEAR, USDC]);
  const secret = toHex(crypto.getRandomValues(new Uint8Array(32)));
  const terms = [label, me, secret, zeroAddress, d.resolver, YEAR];

  await send(USDC, usdcAbi, "mint", [me, (base + premium) * 2n]);
  await send(USDC, usdcAbi, "approve", [REGISTRAR, (base + premium) * 2n]);
  await send(REGISTRAR, registrarAbi, "commit", [await read("makeCommitment", [...terms, zeroHash])]);
  console.log("waiting 75s for the commitment to mature");
  await sleep(75_000); // registrar's MIN_COMMITMENT_AGE is 60s
  await send(REGISTRAR, registrarAbi, "register", [...terms, USDC, zeroHash]);
  console.log(`${d.parent} registered with resolver ${d.resolver}`);
})().catch((e) => { console.error(e.shortMessage || e); process.exit(1); });
