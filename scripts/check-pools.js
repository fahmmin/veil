// Reads the real Uniswap v3 WETH/USDC pools on Sepolia and prints the price ApiResolver would serve.
// Read-only. Run: node scripts/check-pools.js
const { createPublicClient, http, parseAbi } = require("viem");
const { sepolia } = require("viem/chains");

const FACTORY = "0x0227628f3F023bb0B980b67D528571c95c6DaC1c"; // Uniswap v3 factory on Sepolia (Uniswap docs)
const WETH = "0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14";
const USDC = "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238";
const pub = createPublicClient({ chain: sepolia, transport: http(process.env.SEPOLIA_RPC_URL || "https://ethereum-sepolia-rpc.publicnode.com") });
const erc20 = parseAbi(["function symbol() view returns (string)", "function decimals() view returns (uint8)"]);
const factory = parseAbi(["function getPool(address,address,uint24) view returns (address)"]);
const poolAbi = parseAbi([
  "function token0() view returns (address)",
  "function liquidity() view returns (uint128)",
  "function slot0() view returns (uint160 sqrtPriceX96, int24, uint16, uint16, uint16, uint8, bool)",
]);
const read = (address, abi, functionName, args) => pub.readContract({ address, abi, functionName, args });

(async () => {
  for (const t of [WETH, USDC]) console.log(t, await read(t, erc20, "symbol"), await read(t, erc20, "decimals"));
  for (const fee of [500, 3000, 10000]) {
    const pool = await read(FACTORY, factory, "getPool", [WETH, USDC, fee]);
    const wethIsToken0 = (await read(pool, poolAbi, "token0")).toLowerCase() === WETH.toLowerCase();
    const [sqrtP] = await read(pool, poolAbi, "slot0");
    // Same integer math as ApiResolver._price, base = WETH (18 decimals), quote = USDC (6 decimals).
    const Q96 = 2n ** 96n, ratio = (sqrtP * sqrtP) / Q96;
    // token0 = USDC (6), token1 = WETH (18) when wethIsToken0 is false
    const [d0, d1] = wethIsToken0 ? [18n, 6n] : [6n, 18n];
    const scaled = wethIsToken0 ? (ratio * 10n ** 6n * 10n ** d0) / Q96 / 10n ** d1 : (10n ** 6n * 10n ** d1 * Q96) / ratio / 10n ** d0;
    console.log(`fee ${fee}: pool ${pool} wethIsToken0=${wethIsToken0} liquidity=${await read(pool, poolAbi, "liquidity")} price=${Number(scaled) / 1e6} USDC per ETH`);
  }
})().catch((e) => { console.error(e.shortMessage || e); process.exit(1); });
