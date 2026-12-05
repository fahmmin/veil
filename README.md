# Veil

Wallets for AI agents and traders, served from the ENS name `backend.eth`.

**An API where every endpoint is an ENS name, and the resolver contract is the backend.**

Resolving a name is the API call. One resolver contract answers for every subname of `backend.eth` and computes each answer from chain state at the moment you ask. There is no server, no database, no base URL and no API key. AI agents get a wallet that is also a name: remove the name and the wallet stops working. Traders get throwaway wallets whose track record follows them without pointing back at them.

**Live:** [backend-eth.vercel.app](https://backend-eth.vercel.app) (landing page), [backend-eth.vercel.app/burner.html](https://backend-eth.vercel.app/burner.html) (open a burner wallet with your own wallet) and [backend-eth.vercel.app/live.html](https://backend-eth.vercel.app/live.html) (a page with no server that only resolves names).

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
2. The bot resolves `eth-usdc.price.backend.eth` to get the pool price, then swaps 0.0005 ETH on Uniswap. The USDC goes to Mina's main wallet. [Transaction](https://sepolia.etherscan.io/tx/0x4e5a5130f960baac4a2c7ddc667bac249fa1dbf960af0b2263b027a950dbeeaa)
3. The bot is told to pay another address. The chain refuses: `TargetNotAllowed`. [Transaction](https://sepolia.etherscan.io/tx/0x8dcc54de9905182d523a166abe6cad2f9765ba57e90d041dbbc4f3a9ad5b54e1)
4. Her research agent pays the trade agent by name, `trade.agents.backend.eth`. [Transaction](https://sepolia.etherscan.io/tx/0xebeea764a2807b39a506f10a9d9fc6de96e78b9cd8c8ff8c07f0893ac168b6cd)
5. The research agent tries to pay 0.002 ETH. The chain refuses: `OverCallLimit`. [Transaction](https://sepolia.etherscan.io/tx/0xc92a4307e1c880095fc3b1464bfa2de0a259f1c948282e212ca0075ddd327207)
6. Anyone resolves `rep.backend.eth` and sees the activity of all her agent wallets added up under her one name.
7. If the bot misbehaves, Mina removes its name. Its next spend fails with `SwitchedOff`, because the wallet checks the name before every call.

Mina also trades for herself, and does not want every trade tied to `backend.eth`.

8. She joins a group once with an identity commitment. The group has four members.
9. A fresh key opens a trading wallet, `b1.burners.backend.eth`, by showing a zero-knowledge proof that someone in the group made it. The proof does not say who. [Transaction](https://sepolia.etherscan.io/tx/0x754956ff04447b72a8a46454bc530aed8e36de9015d26d7bd2866c3ada3b34a8)
10. The wallet swaps on Uniswap. [Transaction](https://sepolia.etherscan.io/tx/0x6e4783334665e7a38ba3cfe9e7cf6b4034dc0f3723dd35c65fdb8cd04b35a5c0) A second fresh key does the same as `b2`. [Open](https://sepolia.etherscan.io/tx/0x188b9b2d018309998f4006ef86a0c423b61beb78b840963b25a0b7909413a656), [swap](https://sepolia.etherscan.io/tx/0x11c0d8fa21b60980b9d60e85f26308ba0ea901f637944e4828e0cb5483920026)
11. Both wallets carry the same pseudonym, because one identity always produces the same one. Anyone can resolve `0xec5c82a42363ac083a0028714e5b8e7a6b8bb92c.anon.backend.eth` and read `wallets = 2`, `calls = 2`. The record belongs to the pseudonym: emptying a wallet and throwing its key away loses nothing.

Steps 9 to 11 are recorded in [deployments/sepolia-burners.json](deployments/sepolia-burners.json) by [scripts/burner-run.js](scripts/burner-run.js).

Steps 2 to 5 are real Sepolia transactions, recorded in [deployments/sepolia-run.json](deployments/sepolia-run.json) by [scripts/agent-run.js](scripts/agent-run.js). The two refusals were sent on purpose so the refusal itself is onchain.

## The endpoints

| Resolve this name | Key | Answer | Computed from |
|---|---|---|---|
| `backend.eth` | `endpoints` | `price,agents,rep,burners,anon` | the resolver |
| `price.backend.eth` | `list` | `eth-usdc,usdc-eth` | feeds the owner added |
| `eth-usdc.price.backend.eth` | `price`, `pool`, `block` | `46795.802600` | the Uniswap v3 pool's `slot0`, at call time |
| `agents.backend.eth` | `list` | `research,trade` | agents the owner added |
| `trade.agents.backend.eth` | address record | the agent's wallet | the registry in the resolver |
| `trade.agents.backend.eth` | `agent-context`, `agent-endpoint[mcp]` | what the agent does, where to reach it | set by the owner |
| `trade.agents.backend.eth` | `balance`, `limit-per-call`, `limit-per-day`, `spent-today`, `calls`, `restricted` | live numbers, in wei | the agent's wallet contract |
| `rep.backend.eth` | `agents`, `calls`, `volume` | totals over every agent wallet, including removed ones | each wallet contract, added up |
| `burners.backend.eth` | `list`, `members` | `b1,b2`, size of the group | the burner registry |
| `b1.burners.backend.eth` | address record, `pseudonym`, `calls`, `balance`, limits | a throwaway trading wallet | the wallet contract and the registry |
| `<pseudonym>.anon.backend.eth` | `wallets`, `calls`, `volume` | the record of every wallet behind one pseudonym | each wallet contract, added up |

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

## How the hidden link works

[BurnerRegistry](contracts/BurnerRegistry.sol) uses [Semaphore](https://semaphore.pse.dev) v4, which is already deployed on Sepolia. We wrote no circuit.

- **Join once.** An identity is a secret; its commitment goes into a Semaphore group.
- **Open a wallet from a fresh key.** The key sends a proof of group membership whose message is the key's own address, so a copied proof is useless to anyone else. Semaphore's verifier checks it onchain; the registry then deploys an [AgentAccount](contracts/AgentAccount.sol) owned by that key and limited to the Uniswap router.
- **The pseudonym.** A Semaphore proof carries a nullifier derived from the identity and a scope. The registry fixes the scope, so one identity always yields the same nullifier and nobody can compute which identity it came from. That nullifier is the pseudonym the record is counted under.
- **What is hidden.** Which group member is behind a wallet or a pseudonym.
- **What is not hidden.** That two wallets share a pseudonym: that is the point, it is what lets a record build up.

## How Uniswap is used

- **Reads.** Price endpoints are computed from a Uniswap v3 pool's `slot0` inside the ENS lookup. Any pool can be added as a feed with `setFeed(label, pool, baseIsToken0)`.
- **Burners.** Every throwaway wallet is limited to the same router, so a burner's record is a record of Uniswap swaps and nothing else.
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
  K[Fresh key] -- "openBurner(proof)" --> B[BurnerRegistry]
  B -- "verifyProof" --> Z[Semaphore]
  B -- "deploys" --> W
  R -- "pseudonym, record" --> B
  O[Owner<br/>main wallet] -- "createAgent / removeAgent / setFeed" --> R
```

| Part | File | What it does |
|---|---|---|
| Resolver | [contracts/ApiResolver.sol](contracts/ApiResolver.sol) | Routes names to answers, creates and removes agent wallets |
| Agent wallet | [contracts/AgentAccount.sol](contracts/AgentAccount.sol) | Holds ETH; the agent key can only `execute` inside the name, purpose and limit checks |
| Burner registry | [contracts/BurnerRegistry.sol](contracts/BurnerRegistry.sol) | Semaphore group, proof-gated wallet opening, records per pseudonym |
| Agent tool | [agent/mcp.js](agent/mcp.js), [agent/wallet.js](agent/wallet.js) | MCP server with `call`, `wallet_status`, `pay`, `swap_eth_for_usdc` |
| Landing page | [docs/index.html](docs/index.html) | Explains the project; every "live" number on it is an ENS lookup |
| Live page | [docs/live.html](docs/live.html) | One static file that only resolves names |

## Deployed on Sepolia

| What | Address |
|---|---|
| ENS name | [`backend.eth`](https://sepolia.app.ens.domains/backend.eth) |
| ApiResolver | [`0x99699eebd54435077f612938cd3dd250d2f92bc2`](https://sepolia.etherscan.io/address/0x99699eebd54435077f612938cd3dd250d2f92bc2) ([verified source](https://repo.sourcify.dev/11155111/0x99699eebd54435077f612938cd3dd250d2f92bc2)) |
| `research.agents.backend.eth` | [`0x55A71Bfd3cd248e7AcF548Ea3Dd204D0D29Bd816`](https://sepolia.etherscan.io/address/0x55A71Bfd3cd248e7AcF548Ea3Dd204D0D29Bd816) ([verified source](https://repo.sourcify.dev/11155111/0x55A71Bfd3cd248e7AcF548Ea3Dd204D0D29Bd816)) |
| `trade.agents.backend.eth` | [`0x87fB728C2Eb19fc1E7278A56f1F0c764F47630E2`](https://sepolia.etherscan.io/address/0x87fB728C2Eb19fc1E7278A56f1F0c764F47630E2) ([verified source](https://repo.sourcify.dev/11155111/0x87fB728C2Eb19fc1E7278A56f1F0c764F47630E2)) |
| BurnerRegistry | [`0x068889f276ccda39f4422f984633bb121dd41b7b`](https://sepolia.etherscan.io/address/0x068889f276ccda39f4422f984633bb121dd41b7b) ([verified source](https://repo.sourcify.dev/11155111/0x068889f276ccda39f4422f984633bb121dd41b7b)) |
| `b1.burners.backend.eth` | [`0xFa4C2324FeA437c6366744b58c53D925473AD3E5`](https://sepolia.etherscan.io/address/0xFa4C2324FeA437c6366744b58c53D925473AD3E5) |
| `b2.burners.backend.eth` | [`0x8989B43A8fF639EffF1d2b9f430BdEd36002574F`](https://sepolia.etherscan.io/address/0x8989B43A8fF639EffF1d2b9f430BdEd36002574F) |
| Semaphore (not ours) | [`0xC10E5102A2Cc077BE3B9740Fc0Ad7e27Ff8E0245`](https://sepolia.etherscan.io/address/0xC10E5102A2Cc077BE3B9740Fc0Ad7e27Ff8E0245) |
| Owner (main wallet) | [`0xcdaDd0E1aAE3A62ED588F66C33B4694aB9603cd2`](https://sepolia.etherscan.io/address/0xcdaDd0E1aAE3A62ED588F66C33B4694aB9603cd2) |
| Agent key (a different wallet) | [`0x1e4E86A7fFE557fE23b61E5a406a44D90acD8Fb6`](https://sepolia.etherscan.io/address/0x1e4E86A7fFE557fE23b61E5a406a44D90acD8Fb6) |
| Uniswap v3 pool used as the feed | [`0x3289680dD4d6C10bb19b899729cda5eEF58AEfF1`](https://sepolia.etherscan.io/address/0x3289680dD4d6C10bb19b899729cda5eEF58AEfF1) (WETH/USDC 0.05%) |

## Run it

Read the live API (no keys, no setup beyond install):

```bash
npm install
node scripts/resolve.js
```

Run the tests (24, on a local chain):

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

## Transactions in the demo video

Every transaction the video shows is on Sepolia and can be opened.

| In the video | What happened | Transaction |
|---|---|---|
| Agent run | Claude Code, through the wallet tool, swaps 0.0002 ETH on Uniswap | [`0xab5f0e4f…5160a4`](https://sepolia.etherscan.io/tx/0xab5f0e4fe49a509480bbf7ed01ddbc68fdbf9460fcf5eb4f52fce1b1e35160a4) |
| Agent run | The same agent tries to pay another wallet. The check fails before anything is sent, with `TargetNotAllowed` | no transaction: the wallet tool dry-runs first |
| Wallet stamps | Allowed swap from `trade.agents.backend.eth` | [`0x4e5a5130…dbeeaa`](https://sepolia.etherscan.io/tx/0x4e5a5130f960baac4a2c7ddc667bac249fa1dbf960af0b2263b027a950dbeeaa) |
| Wallet stamps | Refused: paying someone is not its purpose | [`0x8dcc54de…5b54e1`](https://sepolia.etherscan.io/tx/0x8dcc54de9905182d523a166abe6cad2f9765ba57e90d041dbbc4f3a9ad5b54e1) |
| Wallet stamps | Allowed: pay another agent by name | [`0xebeea764…68b6cd`](https://sepolia.etherscan.io/tx/0xebeea764a2807b39a506f10a9d9fc6de96e78b9cd8c8ff8c07f0893ac168b6cd) |
| Wallet stamps | Refused: over its per-call limit | [`0xc92a4307…327207`](https://sepolia.etherscan.io/tx/0xc92a4307e1c880095fc3b1464bfa2de0a259f1c948282e212ca0075ddd327207) |
| Burner page | Join the group from the browser | [`0x6350c85e…db8db5`](https://sepolia.etherscan.io/tx/0x6350c85ecbe566e2802a97ef7483e1f798621cbe5e2d4ead4c25d3df34db8db5) |
| Burner page | Fund the fresh key | [`0xa1c90de3…da683c`](https://sepolia.etherscan.io/tx/0xa1c90de343841f3b15f2ac7b23ff0353976d9d08339bf82bf3e09c69e2da683c) |
| Burner page | Open `b3.burners.backend.eth` with a proof made in the browser | [`0x7439f699…0443a4`](https://sepolia.etherscan.io/tx/0x7439f69921d1dd0be0731564d224b45432b9ea47b2b1cf6c80633f44710443a4) |
| Burner page | That burner swaps 0.0005 ETH on Uniswap | [`0x51018982…5edc00`](https://sepolia.etherscan.io/tx/0x51018982310b0a065b72a51afd11d63c0beee206f504316e58b4237c615edc00) |

The burner page rows come from `node scripts/e2e-burner-page.js`, which drives the real page in a browser with a test key in place of a wallet extension.

## Honest limits

- **Testnet only.** Sepolia's WETH/USDC pools are thin and priced far from the market, so the price endpoint shows about 46,800 USDC per ETH. The maths is right; the pool is a test pool.
- **Spot price, not an oracle.** `slot0` can be moved inside one block. Fine for a demo and for display, not for settling money. A TWAP from `observe()` is the upgrade.
- **Limits count ETH only.** The wallet caps ETH sent per call and per day. It does not cap ERC-20 amounts, so token contracts must not be added as allowed targets.
- **Reputation is activity, not quality.** `rep` and the pseudonym record add up calls and volume. They say how much, not how well.
- **A small crowd hides little.** The demo group has five identities and we created all of them. Privacy here is only as good as the number of independent people in the group.
- **Funding can give a burner away.** In the recorded run the fresh keys were funded from our agent key, which is visibly ours. A real user must fund a burner key from somewhere that does not point at them, such as an exchange withdrawal or a relayer. We built neither.
- **Joining is open.** One person can join with several identities and get several pseudonyms. A pseudonym proves a consistent history, not a unique human.
- **The proof check is tested live, not locally.** Unit tests replace Semaphore with a stand-in and cover our logic around it; the real verifier is exercised by the Sepolia run above.
- **An earlier deployment exists.** The first resolver (`0xb462642086474956f572bd5d9c5352f9ffe51548`) and its two wallets were replaced when burners were added. `backend.eth` points at the current one.
- **One owner key.** The main wallet is a single key with full control over the resolver and can withdraw from every agent wallet. That is the intended trust model, and it is visible in the contracts.
- **Draft standards.** The agent text keys follow ENSIP-26, which is still a draft.
- **Not audited.**

## What existed before this repo

- **The idea** (one main identity with linked, limited agent wallets) was explored before the event in a private prototype on other chains. It had no ENS code, no resolver and no contracts.
- **No file in this repository comes from that prototype.** Every line here was written during the event.
- Third-party libraries (Hardhat, viem, OpenZeppelin, Semaphore, the MCP SDK) are used as published.
- **The visual style** (dark poster, bento cards, rubber stamps) follows an earlier project by the same author. The stylesheet and pages here were written new for this repo; the design notes are in [design/](design/).

AI assistance is listed in [AI_ATTRIBUTION.md](AI_ATTRIBUTION.md).
