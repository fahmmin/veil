#!/usr/bin/env node
// MCP server: gives an AI agent its named wallet. Env: AGENT_NAME (e.g. trade.agents.backend.eth), AGENT_KEY.
const { McpServer } = require("@modelcontextprotocol/sdk/server/mcp.js");
const { StdioServerTransport } = require("@modelcontextprotocol/sdk/server/stdio.js");
const { z } = require("zod");
const { agentWallet } = require("./wallet");

const { AGENT_NAME, AGENT_KEY, SEPOLIA_RPC_URL } = process.env;
if (!AGENT_NAME || !AGENT_KEY) throw new Error("Set AGENT_NAME and AGENT_KEY");
const wallet = agentWallet({ agentName: AGENT_NAME, key: AGENT_KEY, rpcUrl: SEPOLIA_RPC_URL });
const parent = AGENT_NAME.split(".").slice(2).join(".");
const reply = async (work) => {
  try {
    return { content: [{ type: "text", text: JSON.stringify(await work(), null, 2) }] };
  } catch (e) {
    return { isError: true, content: [{ type: "text", text: e.shortMessage || e.message }] };
  }
};

const server = new McpServer({ name: "ens-backend-agent", version: "0.1.0" });
server.tool(
  "call",
  `Call the API by resolving an ENS name. Start with name "${parent}" key "endpoints". Examples: "eth-usdc.price.${parent}" key "price"; "agents.${parent}" key "list"; "rep.${parent}" key "calls". Use key "addr" for an address.`,
  { name: z.string(), key: z.string() },
  ({ name, key }) => reply(async () => ({ name, key, value: await wallet.call(name, key) }))
);
server.tool("wallet_status", "This agent's wallet: account, balance, limits and what it spent today (wei).", {}, () => reply(wallet.status));
server.tool(
  "pay",
  "Pay ETH from this agent's wallet to an ENS name or address. Refused onchain if over the limits or outside the wallet's purpose.",
  { to: z.string(), eth: z.string().regex(/^\d+(\.\d+)?$/) },
  ({ to, eth }) => reply(() => wallet.pay(to, eth))
);
server.tool(
  "swap_eth_for_usdc",
  "Swap ETH for USDC on Uniswap at the price served by the API. The USDC goes to the main wallet.",
  { eth: z.string().regex(/^\d+(\.\d+)?$/) },
  ({ eth }) => reply(() => wallet.swap(eth))
);
server.connect(new StdioServerTransport());
