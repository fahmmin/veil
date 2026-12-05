# Product requirements: backend.eth

Status: built and live on Ethereum Sepolia. This document describes what the product is for, what it does today, and what it does not do. Addresses and transactions are in the [README](README.md).

## 1. Summary

backend.eth is an API where every endpoint is an ENS name and one resolver contract is the backend. Resolving a name is the call; the answer is computed from chain state at that moment. On top of that API sit two kinds of wallet:

- **Agent wallets**: named, limited wallets an AI agent can spend from, switched off by removing the name.
- **Throwaway trading wallets**: wallets opened from a fresh key with a zero-knowledge proof, whose track record builds up under a pseudonym that cannot be traced to the person.

## 2. Problem

1. **Agents need three trusted services to spend money.** An API to read from, a key to authenticate with, and a wallet whose limits are enforced by someone's server. Each is a server to run, a secret to store and a dashboard to trust.
2. **A trader has to choose between privacy and a track record.** Trading from one wallet builds a record and exposes everything. Trading from fresh wallets is private and starts from zero every time.

Both are lookups and rules. Ethereum already has a global lookup system with programmable answers: ENS.

## 3. Users

| User | What they want | What they do here |
|---|---|---|
| Owner of a name (a person or team running agents) | Give agents money without giving them the keys to everything | Creates named wallets with limits, removes a name to stop an agent |
| AI agent (through an MCP client) | Read data and pay, without holding API keys | Resolves names to read, calls its wallet to pay or swap |
| Trader | Trade from disposable wallets and still build a record | Joins the group once, opens wallets from fresh keys, points others at the pseudonym |
| App or other agent reading the data | Check a price, an agent's limits or a record without an account | Resolves a name with any ENS client |

## 4. Goals

- G1. Every read is an ENS lookup. A client needs one string, the parent name, and no contract address, base URL or API key.
- G2. No answer is stored text. Prices, limits, balances and records are computed during the lookup.
- G3. An agent wallet cannot exceed its limits or leave its purpose, and this is enforced onchain.
- G4. Removing a name stops the wallet behind it.
- G5. A record survives the wallet that earned it, for both named and throwaway wallets.
- G6. A throwaway wallet does not reveal which group member opened it.
- G7. Everything shown in a demo is a real transaction that anyone can look up.

## 5. Non-goals

- Mainnet deployment or real funds.
- A price oracle safe for settling money.
- Limits on ERC-20 amounts.
- A relayer or other private way to fund a fresh key.
- Proof that a pseudonym is one unique human.
- A score of how good an agent or trader is. The record is activity only.
- Creating or removing wallets from the web page. This is done with scripts.

## 6. Requirements

Status key: **Live** = running on Sepolia and exercised there. **Local** = covered by unit tests only.

### 6.1 API by name

| ID | Requirement | Status |
|---|---|---|
| A1 | One wildcard resolver (ENSIP-10) answers every name under the parent | Live |
| A2 | `<pair>.price.<parent>` returns the Uniswap v3 pool price with 6 decimals, in both directions | Live |
| A3 | `price.<parent>`, `agents.<parent>`, `burners.<parent>` list what exists; the parent lists the routes | Live |
| A4 | Unknown names, unknown keys and names under another parent return nothing | Local |
| A5 | Only the owner can add feeds or add and remove agents | Local |

### 6.2 Agent wallets

| ID | Requirement | Status |
|---|---|---|
| W1 | One transaction creates a funded wallet, gives its key gas money and names it `<label>.agents.<parent>` | Live |
| W2 | Per-call and per-day ETH limits; a call over either is refused | Live (per-call), Local (per-day and daily reset) |
| W3 | Optional list of allowed contracts; a call to any other is refused | Live |
| W4 | The wallet checks its name before every spend; a removed name means no spend | Local |
| W5 | The owner can change limits, replace the agent key and withdraw | Local, withdraw Live |
| W6 | The name serves the wallet's address, purpose, balance, limits, spend today and call count | Live |
| W7 | The owner key and the agent key are different keys | Live |

### 6.3 Reputation

| ID | Requirement | Status |
|---|---|---|
| R1 | `rep.<parent>` returns calls and volume added up over every agent wallet | Live |
| R2 | A removed wallet's calls and volume stay in the total | Local |

### 6.4 Throwaway trading wallets

| ID | Requirement | Status |
|---|---|---|
| B1 | Anyone can join the group with an identity commitment | Live |
| B2 | A fresh key opens a wallet by presenting a valid Semaphore membership proof | Live |
| B3 | The proof is bound to the sender's address, so a copied proof is refused | Local |
| B4 | The wallet is owned by the fresh key and can only call the Uniswap router | Live (swap), Local (refusal) |
| B5 | All wallets of one identity share one pseudonym; different identities get different ones | Live (same), Local (different) |
| B6 | `<pseudonym>.anon.<parent>` returns wallet count, calls and volume for that pseudonym | Live |
| B7 | The record remains after the wallet is emptied | Local |

### 6.5 Clients

| ID | Requirement | Status |
|---|---|---|
| C1 | MCP server with `call`, `wallet_status`, `pay` and `swap_eth_for_usdc` | Live |
| C2 | A refused action is reported to the agent with the reason, before any gas is spent | Live |
| C3 | Payment to an ENS name as well as to an address | Live |
| C4 | Static demo page with no server that only resolves names: price, agent wallets, reputation, burners, and a box to resolve any name | Built, checked locally against Sepolia, not hosted |

## 7. Key flows

**Read a price.** Client resolves `eth-usdc.price.<parent>` → Universal Resolver calls the resolver → resolver reads the pool's `slot0` → returns the price as text.

**Agent spends.** Agent resolves its own name to find its wallet → calls `execute(target, value, data)` → wallet checks name, purpose and limits → forwards the call or reverts with the reason.

**Stop an agent.** Owner calls `removeAgent(label)` → the name stops resolving → the wallet's next `execute` reverts with `SwitchedOff` → its record moves into the permanent total.

**Open a throwaway wallet.** Trader joins the group once → later, a fresh key generates a proof with its own address as the message → `openBurner(proof, limits)` verifies it with Semaphore and deploys a wallet → the wallet trades → the record appears under the pseudonym.

## 8. Success measures

For the hackathon submission:

- Every Live requirement above has a Sepolia transaction or a name anyone can resolve.
- All deployed contracts have verified source.
- A new reader can call the live API with `npm install` and one command.
- The README states every known limit.

If this continued as a product:

- Names resolved per day, and how many distinct clients resolve them.
- Agent wallets created, and the share still active after 30 days.
- Refusals per wallet (limits doing their job).
- Size of the burner group and number of independent members, since that is what the privacy depends on.

## 9. Constraints and risks

| Risk | Effect | What we do about it |
|---|---|---|
| Spot price from `slot0` can be moved within a block | Wrong price served | Stated as a limit; use a time-weighted price before any money depends on it |
| Sepolia pools are thin and mispriced | Price looks wrong (about 47,000 USDC per ETH) | Labelled as a test pool on the page and in the README |
| Small or self-made burner group | The proof hides little | Stated; real privacy needs many independent members |
| Funding a fresh key from a known wallet | Links the burner to the funder | Stated; needs an exchange withdrawal or a relayer |
| Open joining | One person, many pseudonyms | Stated; a pseudonym means a consistent history, not a unique person |
| One owner key controls the resolver and can withdraw from agent wallets | Loss of that key is loss of everything under the name | Intended trust model, visible in the contracts; a multisig owner is the upgrade |
| Limits count ETH only | A token target could drain token balances | No token contract is ever an allowed target |
| ENSIP-26 agent keys are a draft | Key names may change | Keys are plain text records and easy to rename |
| Not audited | Unknown bugs | Testnet only |

## 10. Open questions

1. Should a pseudonym's owner be able to attach it to their name later, by choice, to turn a private record into a public one?
2. What should joining the burner group cost, so that pseudonyms are not free to multiply?
3. Should records count something better than calls and volume, such as realised profit, and can that be computed onchain honestly?
4. Is one parent name per owner right, or should one resolver serve many parents?

## 11. Next steps, in order

1. Host the demo page and publish the repository.
2. Run the "remove the name" flow and the kept-record flow on Sepolia so W4 and R2 move from Local to Live.
3. Add create and remove buttons to the page for a connected owner wallet.
4. Replace the spot price with a time-weighted one.
5. Add a relayer so a fresh key can be funded without a visible link.
