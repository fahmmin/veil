# backend.eth

**An API where every endpoint is an ENS name, and the resolver contract is the backend.**

Resolving a name is the API call. One resolver contract answers for every subname of `backend.eth` and computes each answer from chain state at the moment you ask. There is no server, no database, no base URL and no API key. AI agents get a wallet that is also a name: remove the name and the wallet stops working.

Live on Ethereum Sepolia. Try it from any ENS client:

```js
import { createPublicClient, http } from "viem"
import { sepolia } from "viem/chains"

const ens = createPublicClient({ chain: sepolia, transport: http() })
await ens.getEnsText({ name: "eth-usdc.price.backend.eth", key: "price" }) // "46795.802600"
```

## The problem

An AI agent that pays for things needs three services today: an API to read from, a key to authenticate with, and a wallet with limits someone enforces off-chain. Each one is a server somebody runs, a secret somebody stores and a dashboard somebody has to trust.

All three are lookups and rules, and Ethereum already has a global lookup system with programmable answers: ENS. This project puts the whole thing there.

## A worked example

Mina runs a small trading bot. She owns `backend.eth`.

1. She creates a wallet for the bot in one transaction. It is named `trade.agents.backend.eth`, holds 0.005 ETH, may spend 0.001 ETH a call and 0.003 ETH a day, and may only call the Uniswap router.
2. The bot resolves `eth-usdc.price.backend.eth` to get the pool price, then swaps 0.0005 ETH on Uniswap. The USDC goes to Mina's main wallet. [Transaction](https://sepolia.etherscan.io/tx/0x5c2660f6cea433ffff848d24b551ca545577ba4ef8fce4e7771984becdec039f)
3. The bot is told to pay another address. The chain refuses: `TargetNotAllowed`. [Transaction](https://sepolia.etherscan.io/tx/0xea42c3f6a0c28e571dde8b47a85f49d2f28190af8b9347d765cad2ac5cb53bfd)
4. Her research agent pays the trade agent by name, `trade.agents.backend.eth`. [Transaction](https://sepolia.etherscan.io/tx/0x2e7520fbcb81f1531b98192117f20b384f246b3a557169cd339851bb1c27f86d)
5. The research agent tries to pay 0.002 ETH. The chain refuses: `OverCallLimit`. [Transaction](https://sepolia.etherscan.io/tx/0x7f4ca134e4aab257b2c068c0346ae9b219a84fcbad592278a0a57fc6d2b03a99)
6. Anyone resolves `rep.backend.eth` and sees the activity of all her agent wallets added up under her one name.
7. If the bot misbehaves, Mina removes its name. Its next spend fails with `SwitchedOff`, because the wallet checks the name before every call.

Steps 2 to 5 are real Sepolia transactions, recorded in [deployments/sepolia-run.json](deployments/sepolia-run.json) by [scripts/agent-run.js](scripts/agent-run.js). The two refusals were sent on purpose so the refusal itself is onchain.

## The endpoints

| Resolve this name | Key | Answer | Computed from |
|---|---|---|---|
| `backend.eth` | `endpoints` | `price,agents,rep` | the resolver |
| `price.backend.eth` | `list` | `eth-usdc,usdc-eth` | feeds the owner added |
| `eth-usdc.price.backend.eth` | `price`, `pool`, `block` | `46795.802600` | the Uniswap v3 pool's `slot0`, at call time |
| `agents.backend.eth` | `list` | `research,trade` | agents the owner added |
| `trade.agents.backend.eth` | address record | the agent's wallet | the registry in the resolver |
| `trade.agents.backend.eth` | `agent-context`, `agent-endpoint[mcp]` | what the agent does, where to reach it | set by the owner |
| `trade.agents.backend.eth` | `balance`, `limit-per-call`, `limit-per-day`, `spent-today`, `calls`, `restricted` | live numbers, in wei | the agent's wallet contract |
| `rep.backend.eth` | `agents`, `calls`, `volume` | totals over every agent wallet | each wallet contract, added up |

Reads are free lookups. Writes are transactions. Unknown names and keys answer nothing.

## How ENS is used

ENS is not a label on top of this project. It is the only interface.

- **Wildcard resolution (ENSIP-10).** `backend.eth` has one resolver, [ApiResolver](contracts/ApiResolver.sol). The ENS Universal Resolver sends every lookup under the name to its `resolve(name, data)` function. Subnames are never registered one by one: the contract reads the labels out of the DNS-encoded name and routes on them, the way a web server routes on a path.
- **ENSv2 on Sepolia.** The name is registered through the v2 `ETHRegistrar` with the resolver set at registration ([scripts/register-name.js](scripts/register-name.js)).
- **Computed records.** No answer is stored text. The price is integer maths on the pool's `sqrtPriceX96`. Limits and balances are read from the wallet contracts during the lookup.
- **Agent records.** Agent cards use the `agent-context` and `agent-endpoint[mcp]` text keys from the ENSIP-26 draft, so ENS-aware agent tools can read them.
- **The name is the permission.** [AgentAccount](contracts/AgentAccount.sol) asks the resolver "am I still listed under my label?" before every spend. Removing the name is the off switch.
- **Clients need nothing else.** The demo page and the agent tool are configured with one string, the parent name. They hold no contract address for the API.

Remove ENS and nothing here can be found or called.

## How Uniswap is used

- **Reads.** Price endpoints are computed from a Uniswap v3 pool's `slot0` inside the ENS lookup. Any pool can be added as a feed with `setFeed(label, pool, baseIsToken0)`.
- **Writes.** The `trade` agent wallet is limited to one target, Uniswap's `SwapRouter02`. It swaps ETH for USDC with `exactInputSingle`, using the price it resolved by name to set its minimum output.

Notes from building on it are in [FEEDBACK.md](FEEDBACK.md).

## Architecture

```mermaid
flowchart LR
  A[AI agent<br/>MCP tool] -- "getEnsText / getEnsAddress" --> UR[ENS Universal Resolver]
  P[Demo page<br/>static, no server] -- "getEnsText" --> UR
  UR -- "resolve(name, data)" --> R[ApiResolver<br/>resolver of backend.eth]
  R -- "slot0()" --> U[Uniswap v3 pool]
  R -- "limits, spent, calls" --> W[AgentAccount wallets]
  A -- "execute(target, value, data)" --> W
  W -- "accountOf(label)?" --> R
  W -- "swap" --> S[Uniswap SwapRouter02]
  O[Owner<br/>main wallet] -- "createAgent / removeAgent / setFeed" --> R
```

| Part | File | What it does |
|---|---|---|
| Resolver | [contracts/ApiResolver.sol](contracts/ApiResolver.sol) | Routes names to answers, creates and removes agent wallets |
| Agent wallet | [contracts/AgentAccount.sol](contracts/AgentAccount.sol) | Holds ETH; the agent key can only `execute` inside the name, purpose and limit checks |
| Agent tool | [agent/mcp.js](agent/mcp.js), [agent/wallet.js](agent/wallet.js) | MCP server with `call`, `wallet_status`, `pay`, `swap_eth_for_usdc` |
| Demo page | [docs/index.html](docs/index.html) | One static file that only resolves names |

## Deployed on Sepolia

| What | Address |
|---|---|
| ENS name | [`backend.eth`](https://sepolia.app.ens.domains/backend.eth) |
| ApiResolver | [`0xb462642086474956f572bd5d9c5352f9ffe51548`](https://sepolia.etherscan.io/address/0xb462642086474956f572bd5d9c5352f9ffe51548) ([verified source](https://repo.sourcify.dev/11155111/0xb462642086474956f572bd5d9c5352f9ffe51548)) |
| `research.agents.backend.eth` | [`0xeF3419ccE1C49Ede396AFE74a4d67BB521E9426B`](https://sepolia.etherscan.io/address/0xeF3419ccE1C49Ede396AFE74a4d67BB521E9426B) ([verified source](https://repo.sourcify.dev/11155111/0xeF3419ccE1C49Ede396AFE74a4d67BB521E9426B)) |
| `trade.agents.backend.eth` | [`0x6B1245beee83e9Bbffd87e313d75C0539e9ac731`](https://sepolia.etherscan.io/address/0x6B1245beee83e9Bbffd87e313d75C0539e9ac731) ([verified source](https://repo.sourcify.dev/11155111/0x6B1245beee83e9Bbffd87e313d75C0539e9ac731)) |
| Owner (main wallet) | [`0xcdaDd0E1aAE3A62ED588F66C33B4694aB9603cd2`](https://sepolia.etherscan.io/address/0xcdaDd0E1aAE3A62ED588F66C33B4694aB9603cd2) |
| Agent key (a different wallet) | [`0x1e4E86A7fFE557fE23b61E5a406a44D90acD8Fb6`](https://sepolia.etherscan.io/address/0x1e4E86A7fFE557fE23b61E5a406a44D90acD8Fb6) |
| Uniswap v3 pool used as the feed | [`0x3289680dD4d6C10bb19b899729cda5eEF58AEfF1`](https://sepolia.etherscan.io/address/0x3289680dD4d6C10bb19b899729cda5eEF58AEfF1) (WETH/USDC 0.05%) |

## Run it

Read the live API (no keys, no setup beyond install):

```bash
npm install
node scripts/resolve.js
```

Run the tests (18, on a local chain):

```bash
npm test
```

Open the demo page:

```bash
npx http-server docs
```

Give an AI agent the wallet (Claude Code, Claude Desktop or any MCP client):

```json
{
  "mcpServers": {
    "backend-eth": {
      "command": "node",
      "args": ["agent/mcp.js"],
      "env": { "AGENT_NAME": "trade.agents.backend.eth", "AGENT_KEY": "0x..." }
    }
  }
}
```

Deploy your own under another name: copy `.env.example` to `.env`, then run `scripts/deploy.js` and `scripts/register-name.js` with `--network sepolia`.

## Honest limits

- **Testnet only.** Sepolia's WETH/USDC pools are thin and priced far from the market, so the price endpoint shows about 46,800 USDC per ETH. The maths is right; the pool is a test pool.
- **Spot price, not an oracle.** `slot0` can be moved inside one block. Fine for a demo and for display, not for settling money. A TWAP from `observe()` is the upgrade.
- **Limits count ETH only.** The wallet caps ETH sent per call and per day. It does not cap ERC-20 amounts, so token contracts must not be added as allowed targets.
- **Reputation is activity, not quality.** `rep` adds up calls and volume of the wallets currently listed. A removed agent's history leaves the total.
- **One owner key.** The main wallet is a single key with full control over the resolver and can withdraw from every agent wallet. That is the intended trust model, and it is visible in the contracts.
- **Draft standards.** The agent text keys follow ENSIP-26, which is still a draft.
- **Not audited.**

## What existed before this repo

- **The idea** (one main identity with linked, limited agent wallets) was explored before the event in a private prototype on other chains. It had no ENS code, no resolver and no contracts.
- **No file in this repository comes from that prototype.** Every line here was written during the event.
- Third-party libraries (Hardhat, viem, OpenZeppelin, the MCP SDK) are used as published.

AI assistance is listed in [AI_ATTRIBUTION.md](AI_ATTRIBUTION.md).
