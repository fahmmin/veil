// What an agent can do with its named wallet. Everything is found by resolving ENS names:
// no contract address or ABI of the API is configured here, only the parent name.
const { createPublicClient, createWalletClient, encodeFunctionData, http, isAddress, parseAbi, parseEther } = require("viem");
const { privateKeyToAccount } = require("viem/accounts");
const { sepolia } = require("viem/chains");

const SWAP_ROUTER = "0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E"; // Uniswap SwapRouter02 on Sepolia
const WETH = "0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14";
const USDC = "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238";
const accountAbi = parseAbi([
  "function execute(address target, uint256 value, bytes data) returns (bytes)",
  "function owner() view returns (address)",
  "error NotAgent()",
  "error SwitchedOff()",
  "error TargetNotAllowed(address target)",
  "error OverCallLimit(uint256 value, uint256 limit)",
  "error OverDayLimit(uint256 wouldSpend, uint256 limit)",
]);
const routerAbi = parseAbi([
  "function exactInputSingle((address tokenIn, address tokenOut, uint24 fee, address recipient, uint256 amountIn, uint256 amountOutMinimum, uint160 sqrtPriceLimitX96) params) payable returns (uint256)",
]);

/// @param agentName e.g. trade.agents.backend.eth
/// @param record true: send even when the call will be refused, so the refusal is on the chain
function agentWallet({ agentName, key, rpcUrl, record = false }) {
  const transport = http(rpcUrl || "https://ethereum-sepolia-rpc.publicnode.com");
  const pub = createPublicClient({ chain: sepolia, transport });
  const signer = createWalletClient({ account: privateKeyToAccount(key), chain: sepolia, transport });
  const parent = agentName.split(".").slice(2).join(".");

  /// A GET: resolve a name. key "addr" gives the address record, anything else a text record.
  const call = (name, textKey) => (textKey === "addr" ? pub.getEnsAddress({ name }) : pub.getEnsText({ name, key: textKey }));

  async function account() {
    const address = await call(agentName, "addr");
    if (!address) throw new Error(`${agentName} does not resolve: this agent is switched off`);
    return address;
  }

  async function execute(target, value, data = "0x") {
    const address = await account();
    const request = { account: signer.account, address, abi: accountAbi, functionName: "execute", args: [target, value, data] };
    let refused;
    try {
      await pub.estimateContractGas(request); // dry run: a refusal shows up here
    } catch (e) {
      refused = e.cause?.data?.errorName || e.shortMessage;
      if (!record) return { ok: false, refused };
    }
    const hash = await signer.writeContract({ ...request, ...(refused ? { gas: 200_000n } : {}) });
    const receipt = await pub.waitForTransactionReceipt({ hash });
    return { ok: receipt.status === "success", ...(refused ? { refused } : {}), tx: hash };
  }

  return {
    call,
    async status() {
      const out = { name: agentName, account: await account() };
      for (const k of ["agent-context", "balance", "limit-per-call", "limit-per-day", "spent-today", "restricted", "calls"]) out[k] = await call(agentName, k);
      return out;
    },
    /// Pay an ENS name or an address from the agent wallet.
    async pay(to, eth) {
      const target = isAddress(to) ? to : await call(to, "addr");
      if (!target) throw new Error(`${to} does not resolve to an address`);
      return { to, target, eth, ...(await execute(target, parseEther(eth))) };
    },
    /// Swap ETH for USDC on Uniswap. The price comes from the API name; USDC goes to the main wallet.
    async swap(eth) {
      const price = await call(`eth-usdc.price.${parent}`, "price");
      const amountIn = parseEther(eth);
      const quoted = (amountIn * BigInt(Math.round(Number(price) * 1e6))) / 10n ** 18n; // USDC has 6 decimals
      const recipient = await pub.readContract({ address: await account(), abi: accountAbi, functionName: "owner" });
      const data = encodeFunctionData({
        abi: routerAbi,
        functionName: "exactInputSingle",
        args: [{ tokenIn: WETH, tokenOut: USDC, fee: 500, recipient, amountIn, amountOutMinimum: (quoted * 97n) / 100n, sqrtPriceLimitX96: 0n }],
      });
      return { eth, price, expectedUsdc: Number(quoted) / 1e6, recipient, ...(await execute(SWAP_ROUTER, amountIn, data)) };
    },
  };
}

module.exports = { agentWallet };
