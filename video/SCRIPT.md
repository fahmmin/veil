# Demo video: script and shot list

Target length **3:37** (ETHGlobal accepts 2:00 to 4:00; outside that it is rejected).

Rules we must keep (from ETHGlobal's submission guide):

- 720p or better. We cut at 1920×1080.
- A real human voice. No text-to-speech, no music with captions in place of talking.
- No sped-up footage. Waiting is removed with cuts, never by playing faster.
- No phone recording of a screen.
- Backstory stays under about 20 seconds. Then the product.

Who makes what:

- **YOU** = Fahmin on camera or Fahmin's voice over the clip.
- **CLIP** = a file in `video/out/`, built by `node video/build.js`.

| # | Time | Picture | Who | Words (say it your way) |
|---|------|---------|-----|--------------------------|
| 1 | 0:00–0:12 | You, on camera, close. | YOU | "Every API today lives on a server someone can switch off, behind a key someone can take away. What if the API was just a name, and the backend was a contract?" |
| 2 | 0:12–0:20 | `01-title` : title card. | CLIP + your voice | "This is Veil. It lives at backend.eth. Every endpoint is an ENS name. The resolver contract is the backend." |
| 3 | 0:20–0:50 | `02-site-lookup` : the live site, the price card and the endpoint table, zoomed. | CLIP + your voice | "Ask ENS for `eth-usdc.price.backend.eth` and you get the ETH price. Nobody stored that number. The resolver read a Uniswap pool at the moment you asked. No server, no API key. Any ENS library can call it." |
| 4 | 0:50–1:15 | `03-architecture` : the drawing builds up, one arrow at a time. | CLIP + your voice | "One wildcard resolver answers every subname. `price` reads Uniswap. `agents` reads agent wallets. `rep` adds up what they did. Nothing sits off the chain." |
| 5 | 1:15–1:25 | You, on camera. | YOU | "Now give that API to an AI agent, and give the agent money. That is the scary part. So the agent's wallet is also a name, and the name carries its limits." |
| 6 | 1:25–2:21 | `04-agent-run` : a real Claude Code session, recorded live and played in real time. Its only tool is our wallet. It reads the price, checks its limits, swaps on Uniswap, then tries to pay someone and is refused. | CLIP + your voice | "This is Claude Code with one tool: its wallet. It reads the price by name. It checks its own limits by name. It swaps on Uniswap, a real transaction. Then it tries to send money somewhere else. The contract says no: this wallet may only call Uniswap. The agent never held a key that could do more." |
| 7 | 2:21–2:36 | `05-site-wallet` : the wallet card and the refused-transaction stamps on the site. | CLIP + your voice | "Every limit and every refusal is public. And the off switch is the name. Remove the name and the wallet stops, while its record stays." |
| 8 | 2:36–3:17 | `06-burner-page` then `06-site-burners` : the burner page doing a real run (connect, sign, join, fund, proof, open, swap), then the pseudonym record on the site. Replace the first part with your own OBS recording with MetaMask popups. | CLIP or YOU + your voice | "Last part. Traders want a fresh wallet per trade but lose their history each time. Here I sign once, join a group, and a brand new key proves it belongs to someone in that group, without saying who. It gets a wallet that can only trade. Every wallet I open adds up under one pseudonym name. No link between them." |
| 9 | 3:17–3:29 | `07-receipts` : verified contracts and the transaction list. | CLIP + your voice | "Everything is on Sepolia, verified, with real transactions. What is still test-only is written in the README." |
| 10 | 3:29–3:37 | You, on camera. Then `08-end` card. | YOU | "Veil. The name is the API." |

## What each clip really shows

- `04-agent-run` is a terminal recording of a real Claude Code session made by `node video/record-term.js`
  (`video/term.cast.json`: every byte the program printed, with its time). It plays in real time. Only the seconds
  Claude Code takes to start are cut. The swap in it is Sepolia transaction
  `0xab5f0e4fe49a509480bbf7ed01ddbc68fdbf9460fcf5eb4f52fce1b1e35160a4`. The yellow notes and the zooms are added.
- `06-burner-page` is a browser recording of https://backend-eth.vercel.app/burner.html doing a real run, made by
  `node scripts/e2e-burner-page.js` with a test key in place of a wallet extension. The waits for blocks are cut.
  For real wallet popups, record the same page yourself with MetaMask.
- The other site clips are recordings of https://backend-eth.vercel.app reading Sepolia live.

## Recording yourself

- OBS, 1920×1080, 30 fps, camera at eye level, window light in front of you.
- Record shots 1, 5 and 10 on camera. Record the voice for the others while watching the clips, in one go per clip.
- Drop your files in `video/me/` as `shot-01.mp4`, `shot-05.mp4`, `shot-10.mp4` and `voice-02.wav` … `voice-09.wav`.
