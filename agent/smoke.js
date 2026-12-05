// Starts the MCP server and uses it like an AI client would. Run: node agent/smoke.js
const assert = require("node:assert");
const { Client } = require("@modelcontextprotocol/sdk/client/index.js");
const { StdioClientTransport } = require("@modelcontextprotocol/sdk/client/stdio.js");
process.loadEnvFile();

(async () => {
  const env = { ...process.env, AGENT_NAME: `trade.agents.${process.env.PARENT}` };
  const client = new Client({ name: "smoke", version: "0.1.0" });
  await client.connect(new StdioClientTransport({ command: "node", args: [`${__dirname}/mcp.js`], env }));
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((t) => t.name).sort(), ["call", "pay", "swap_eth_for_usdc", "wallet_status"]);
  const price = JSON.parse((await client.callTool({ name: "call", arguments: { name: `eth-usdc.price.${process.env.PARENT}`, key: "price" } })).content[0].text);
  assert.ok(Number(price.value) > 0);
  const refused = JSON.parse((await client.callTool({ name: "pay", arguments: { to: `research.agents.${process.env.PARENT}`, eth: "0.0001" } })).content[0].text);
  assert.equal(refused.refused, "TargetNotAllowed"); // checked before sending, so no gas is spent
  console.log("ok: price", price.value, "| pay outside purpose:", refused.refused);
  await client.close();
})().catch((e) => { console.error(e); process.exit(1); });
