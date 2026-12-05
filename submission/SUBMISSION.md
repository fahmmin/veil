# ETHGlobal submission: answers to paste

Project name: **Veil**

## Short description (max 100 characters)

Wallets for AI agents and traders: named by ENS, limited onchain, with a ZK track record.

## Description

Veil gives AI agents and traders wallets that are safe to hand over and safe to throw away.

It starts with an API that has no server. Every endpoint is an ENS name under `backend.eth`. When you resolve `eth-usdc.price.backend.eth`, one resolver contract reads a Uniswap v3 pool at that moment and returns the price. Nothing is stored, and there is no base URL, database or API key. Any ENS library is a client.

On top of that, Veil has two kinds of wallet.

**Agent wallets.** The owner creates a wallet for an AI agent in one transaction. The wallet is also a name, such as `trade.agents.backend.eth`. Its limits are public records on that name: how much it may spend per call and per day, and which contract it may call. The agent holds one key that can only ask the wallet to act. The wallet checks the name, the purpose and the limits before every call. Removing the name is the off switch: the wallet stops, and its track record stays. We ship an MCP tool so an agent such as Claude can read prices by name, check its own limits, swap on Uniswap, and be refused onchain when it steps outside its job.

**Burner wallets.** A trader joins a group once with a secret identity. After that, any fresh key can open a throwaway wallet by showing a zero-knowledge proof that "someone in the group made me", without saying who. Nobody can link the wallet to the trader or to their other wallets. But every wallet opened by the same person counts under one pseudonym name, so the track record survives when the wallet is thrown away.

Everything runs on Ethereum Sepolia with verified contracts and real transactions: allowed swaps, refused payments, and two burner wallets opened with real proofs. It is testnet only and not audited. The README lists every limit, including that our burner group is small and that we made all of its members ourselves.

## How it's made

**Contracts** (Solidity 0.8.28, Hardhat, OpenZeppelin, 24 tests):

- `ApiResolver` is an ENSIP-10 wildcard resolver set on `backend.eth`, an ENSv2 name on Sepolia. ENS sends every subname to `resolve(name, data)`. The contract reads the labels like a URL path (`price`, `agents`, `rep`, `burners`, `anon`) and builds the text or address record from chain state during the call.
- `AgentAccount` is a small contract wallet. `execute` checks the caller is the agent key, that the wallet's name is still listed in the resolver, that the target is allowed, and the per-call and per-day ETH limits. It counts calls and volume, which the resolver serves as records.
- `BurnerRegistry` runs a Semaphore v4 group. `openBurner` checks a Semaphore proof whose message is bound to the caller's address, so a proof cannot be copied by someone else. The proof's nullifier under a fixed scope is the pseudonym, which is the same for every wallet one identity opens, and tells nobody which identity it is.

**How the partner tech fits:**

- **ENS** is the API layer and the identity layer. Resolving a name is the API call. Agent wallets and pseudonyms are subnames that were never registered; the wildcard resolver answers for them. Removing a name is an access-control action, not only a label change.
- **Uniswap** is used twice. The resolver reads `slot0` of the WETH/USDC 0.05% v3 pool to compute the price inside the ENS lookup. Agent and burner wallets trade through `SwapRouter02.exactInputSingle`, which is the only contract they are allowed to call.
- **Semaphore** provides the group and the proof check for burner wallets. Proofs are made in Node with the Semaphore packages.

**Agent side:** a Node library and an MCP server (MCP SDK, viem) with four tools: `call`, `wallet_status`, `pay` and `swap_eth_for_usdc`. It dry-runs each action first, so a refusal comes back as a named contract error such as `TargetNotAllowed`.

**Frontend:** plain HTML, CSS and viem from a CDN, hosted on Vercel. It has no backend of its own. The page only resolves ENS names.

**Hacky and worth a mention:**

- The price endpoint does fixed-point maths on `sqrtPriceX96` inside a view call made by the ENS Universal Resolver, and returns it as a decimal string in a text record.
- The off switch is one line: the wallet asks the resolver "am I still the account for my name?" before it spends.
- `hardhat-verify`'s Sourcify mode calls a retired API, so we wrote a short script that posts to Sourcify's v2 API. All six contracts match their source exactly.
- The demo video's agent clip is a replay of a real Claude Code session using our MCP tool, with a real Sepolia swap in it.

## ENS prize

**Why we are applicable:**
ENS is the product, not an add-on. Every API endpoint, agent wallet and pseudonym is an ENS name answered by one ENSIP-10 wildcard resolver that computes records from chain state. Names carry an agent's limits as text records, and removing a name switches its wallet off.

**Line of code:** `contracts/ApiResolver.sol` line 164, `function resolve(bytes calldata name, bytes calldata data)`.
Link: https://github.com/fahmmin/veil/blob/9459883ed72d46c39b5c9a2db4b675a25e2fcc1f/contracts/ApiResolver.sol#L164

**Ease of use (1 to 10):** your call. Suggested: 7. It worked on the first try through viem, but we had to read the v2 registrar's ABI from verified source.

**Feedback:**
The v2 ETHRegistrar takes the resolver at registration, so one transaction after the commit gave us a working wildcard name, and viem's default Universal Resolver on Sepolia resolved our computed records on the first try, including three-label names that were never registered. What cost time: we could not find the v2 registrar's ABI or its Sepolia addresses in the docs and read them from verified source instead. A short "register a v2 name with a custom resolver from a script" page would have saved us an hour.

## Uniswap prize (if you enter it)

**Why we are applicable:**
A Uniswap v3 pool is read inside an ENS lookup to serve a live price by name, and our agent and burner wallets are contract wallets whose only allowed target is SwapRouter02. An AI agent swaps through it with onchain limits.

**Line of code:** `contracts/ApiResolver.sol` line 294 (`slot0` read) and `agent/wallet.js` line 76 (`exactInputSingle`).
Links: https://github.com/fahmmin/veil/blob/9459883ed72d46c39b5c9a2db4b675a25e2fcc1f/contracts/ApiResolver.sol#L294 and https://github.com/fahmmin/veil/blob/9459883ed72d46c39b5c9a2db4b675a25e2fcc1f/agent/wallet.js#L76

**Ease of use:** your call. Suggested: 7.

**Feedback:** see `FEEDBACK.md` in the repo: Sepolia pools priced far from market, several tokens called USDC, no library call for a human price from `sqrtPriceX96`.

## Files to upload

- Logo: `submission/logo.png` (512×512)
- Cover: `submission/cover.png` (1280×720)
- Screenshots: `submission/shot-1-live-price.png` to `shot-5-burners.png`

## Technology questions

**Live site:** https://veil-eth.vercel.app (the old address backend-eth.vercel.app still works)

**Ethereum developer tools:** Hardhat, viem, OpenZeppelin, Sourcify. Pick "Other" for Semaphore if it is not listed.

**Blockchain networks:** Ethereum Sepolia (pick "Ethereum" or "Sepolia", whichever the list has). Nothing else.

**Programming languages:** Solidity, JavaScript. Also HTML and CSS if they are listed.

**Web frameworks:** None. The site is plain HTML, CSS and JavaScript modules. Pick "None" or "Other".

**Databases:** None. All data is read from the chain through ENS.

**Design tools:** None. The pages and graphics were written by hand as HTML, CSS and SVG. (Pinterest was used for visual references only.)

**Other technologies:** type each and press Enter:
ENSIP-10 wildcard resolver, ENSv2, Uniswap v3, Semaphore v4, zero-knowledge proofs, Model Context Protocol (MCP), Claude Code, Vercel, Playwright

**How AI tools were used:**
Claude Code (Anthropic) was used as a coding assistant throughout, directed by me. The idea and scope are mine and were refined in conversation with it. It drafted the Solidity contracts, the Hardhat tests, the deploy and verify scripts, the MCP wallet tool, the web pages and the README, and it ran the deployments and test transactions on Sepolia with my test wallet. I reviewed the code, chose what to build and what to cut, and checked the results onchain and in the browser. Claude Code also built the animated parts of the demo video (title card, architecture drawing, screen-recording edits). The video's agent clip is a recording of Claude Code itself using our MCP wallet tool, which is the product being shown, not a development aid. No AI voice is used in the video. The repo's AI_ATTRIBUTION.md lists this by area.
