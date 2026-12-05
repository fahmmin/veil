# Research, strategy and structure

## What it is, for whom

backend.eth is an API where every endpoint is an ENS name and one contract answers. On it sit named, limited wallets for AI agents and throwaway trading wallets whose record follows a pseudonym. Full detail: [PRD.md](../PRD.md).

Visitors, in order of importance: hackathon judges and sponsor engineers (ENS, Uniswap), then developers who run agents, then traders.

## Alternatives a visitor already knows

- Agent wallets with limits kept in ENS records (AgentKey, AgentPass, Harness): the limits are text someone wrote, or a server enforces them.
- Hosted price and wallet APIs: a base URL, an API key, a company in the middle.
- Burner wallets (GhostWallet, Bonfire): private, but every wallet starts with no history.

## What the page must land in the first seconds

1. The name is the API: you resolve `eth-usdc.price.backend.eth` and get a live price. No server.
2. It is real: live on Sepolia, verified source, every claim links to a transaction.
3. One action: **See it live** (the page that only resolves names).

## Message per section (landing page)

| Section | Purpose |
|---|---|
| Top bar | Brand, three anchors, one button |
| Hero | The claim, a live price resolved in front of the visitor, the three-line client |
| One lookup | How a name becomes an answer, in three steps |
| Endpoints | The API as a ruled table of names and live answers |
| Agent wallets | Limits and purpose enforced by the chain; real allowed and refused transactions as stamps |
| Off switch | Remove the name, the wallet stops |
| Burners | Fresh key + proof, record under a pseudonym, live numbers |
| Receipts | Verified contracts, tests, transactions: numbers that can be checked |
| Honest limits | What is not true yet |
| Footer | Addresses, network |

## App (prototype) screens

Overview, Endpoints, Agent wallets, Reputation, Burners (with the Open burner flow), Activity, Console. One job each, listed in [prototype/DESIGN.md](../docs/app/DESIGN.md).

## Constraints

- Static files only, no build step, no server. The landing and live pages are served from `docs/` (GitHub Pages).
- The landing page shows only live or checkable facts. No invented metrics, no testimonials.
- The app prototype uses fixed data and stays out of git until it is wired to the chain.
- Keyboard focus visible everywhere, text contrast at least 4.5:1 on every card colour, reduced-motion respected.
