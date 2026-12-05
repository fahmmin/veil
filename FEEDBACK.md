# Feedback

Notes from building this project, for the sponsor teams.

## Uniswap

What we used: v3 pool `slot0` read inside an ENS resolver, and `SwapRouter02.exactInputSingle` called by a contract wallet on Sepolia.

What worked well:
- `SwapRouter02` wrapping ETH from `msg.value` meant our agent wallet never had to hold or approve WETH. For a wallet that only limits ETH, that kept the whole design small.
- `factory.getPool` plus `slot0` is all a contract needs for a price. The pool interface has not changed in years, which makes it safe to build other protocols on.

What cost us time:
- **Sepolia pools are priced far from the market.** The three WETH/USDC pools all sit near 46,800 USDC per ETH. We first assumed our fixed-point maths was wrong and spent time proving it was not. A maintained reference pool per testnet, or a line in the deployments page saying test pools are not arbitraged, would save that.
- **Which USDC?** Sepolia has several tokens called USDC. The deployments page lists Uniswap's contracts but not which test tokens have liquidity. We found the pools by trying fee tiers against the factory.
- **Reading a human price from `sqrtPriceX96` in Solidity** is still a do-it-yourself job: token order, two decimals values and overflow. A small official library function that returns a price in a fixed number of decimals for base and quote would remove a common source of bugs.
- **Forking Sepolia for tests** was refused by every free public RPC we tried, so the swap path was first exercised live rather than in a fork test.

## ENS

What we used: an ENSIP-10 wildcard resolver on an ENSv2 name on Sepolia, read through viem.

What worked well:
- The v2 `ETHRegistrar` accepts the resolver at registration, so one transaction after the commit gave us a working wildcard name.
- viem's default Universal Resolver on Sepolia resolved our computed records on the first try, including three-label names that were never registered.

What cost us time:
- We could not find the v2 registrar's ABI in the docs and read it from the verified source instead.
- `hardhat-verify`'s Sourcify mode calls a retired Sourcify API, so we posted to the v2 API from a short script ([scripts/verify.js](scripts/verify.js)). Not an ENS issue, but anyone following the ENS contract docs with Hardhat will hit it.
