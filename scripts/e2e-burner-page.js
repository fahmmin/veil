// End-to-end check of docs/burner.html on Sepolia, in a real browser, with real transactions.
// A small wallet provider signs with E2E_KEY (or AGENT_KEY) in place of a wallet extension, so no popups are involved.
//   node scripts/e2e-burner-page.js        (needs about 0.004 Sepolia ETH on that key; set CHROME_PATH if Chrome is not installed)
// A recording of the page is saved to video/out/.
const { chromium } = require("playwright-core");
const http = require("http"), fs = require("fs"), path = require("path"), assert = require("assert");
process.loadEnvFile();
const { createWalletClient, createPublicClient, http: rpc, hexToBigInt } = require("viem");
const { privateKeyToAccount } = require("viem/accounts");
const { sepolia } = require("viem/chains");

const transport = rpc(process.env.SEPOLIA_RPC_URL || "https://ethereum-sepolia-rpc.publicnode.com");
const account = privateKeyToAccount(process.env.E2E_KEY || process.env.AGENT_KEY);
const wallet = createWalletClient({ account, chain: sepolia, transport }), pub = createPublicClient({ chain: sepolia, transport });
const docs = path.join(__dirname, "../docs");
const types = { ".html": "text/html", ".css": "text/css", ".svg": "image/svg+xml", ".js": "text/javascript" };
const server = http.createServer((req, res) => {
  const file = path.join(docs, path.basename(req.url.split("?")[0])); // flat folder: the page, its stylesheet
  fs.readFile(file, (err, data) => (err ? res.writeHead(404).end() : res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" }).end(data)));
});

(async () => {
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, channel: process.env.CHROME_PATH ? undefined : "chrome" });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: path.join(__dirname, "../video/out/e2e"), size: { width: 1280, height: 720 } } });
  const page = await context.newPage();
  const sent = [];
  await page.exposeFunction("__walletRequest", async ({ method, params = [] }) => {
    if (method === "eth_requestAccounts" || method === "eth_accounts") return [account.address];
    if (method === "eth_chainId") return "0xaa36a7";
    if (method === "wallet_switchEthereumChain") return null;
    if (method === "personal_sign") return account.signMessage({ message: { raw: params[0] } });
    if (method === "eth_sendTransaction") {
      const { to, data, value } = params[0];
      const hash = await wallet.sendTransaction({ to, data, value: value ? hexToBigInt(value) : 0n });
      sent.push(hash); return hash;
    }
    return pub.request({ method, params });
  });
  await page.addInitScript(() => { window.ethereum = { request: (r) => window.__walletRequest(r) }; });
  page.on("pageerror", (e) => console.log("page error:", e.message));
  await page.goto(`http://localhost:${server.address().port}/burner.html`);

  for (let step = 1; step <= 6; step++) {
    await page.waitForFunction((n) => document.getElementById("act-title").textContent === `Step ${n} of 6` && !document.getElementById("go").disabled, step, { timeout: 240000 });
    console.log("step", step, await page.textContent("#act-head"));
    await page.click("#go");
  }
  await page.waitForFunction(() => document.getElementById("act-title").textContent === "Done", null, { timeout: 240000 });
  const log = await page.$$eval("#log li", (items) => items.map((li) => li.textContent).reverse());
  console.log(log.join("\n"));
  const result = { name: await page.textContent("#r-name"), pseudonym: await page.textContent("#r-pseudonym"), calls: (await page.textContent("#r-calls")).replace(/\D+$/, ""), wallets: await page.textContent("#r-wallets") };
  console.log(result, "wallet transactions:", sent);
  assert.match(result.name, /^b\d+\.burners\.backend\.eth$/);
  assert.match(result.pseudonym, /^0x[0-9a-f]{40}\.anon\.backend\.eth$/);
  assert.ok(Number(result.calls) >= 1, "the swap is on the record");
  assert.ok(!log.some((l) => /revert|refused|error/i.test(l)), "no step failed");
  await context.close(); await browser.close(); server.close();
  console.log("burner page: all six steps passed on Sepolia");
})().catch((e) => { console.error(e); process.exit(1); });
