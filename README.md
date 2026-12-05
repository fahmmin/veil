# ens-backend

**An API where every endpoint is an ENS subname, and the resolver contract is the backend.**

Resolving a name is the API call. One resolver contract answers for every subname under a parent name and computes each answer live from chain state. There is no server and no database.

| Resolve this | Get this | Computed from |
|---|---|---|
| `eth-usdc.price.<parent>.eth` | the live price | a Uniswap v3 pool, at call time |
| `research.agents.<parent>.eth` | an AI agent's card: account, MCP endpoint, limits | the agent's onchain account |
| `agents.<parent>.eth` | the list of agents | the resolver's registry |

Status: day-one scaffold. Nothing is deployed yet. This file is updated as each part lands.

## What existed before this repo

Honest disclosure, because hackathon work must be new:

- **The idea** (one main identity with linked, limited agent wallets) was explored before the event in a private prototype on other chains. It had no ENS code, no resolver, and no contracts.
- **No file in this repository comes from that prototype.** Every line here was written during the event.
- Third-party libraries (Hardhat, viem, OpenZeppelin) are used as published.

AI assistance is listed in [AI_ATTRIBUTION.md](AI_ATTRIBUTION.md).
