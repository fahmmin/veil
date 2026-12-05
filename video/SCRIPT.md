# Demo video: script and shot list

Target length **3:20** (ETHGlobal accepts 2:00 to 4:00; outside that it is rejected).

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
| 2 | 0:12–0:20 | `01-title` : backend.eth title card. | CLIP + your voice | "This is backend.eth. Every endpoint is an ENS name. The resolver contract is the backend." |
| 3 | 0:20–0:50 | `02-site-lookup` : the live site, the price card and the endpoint table, zoomed. | CLIP + your voice | "Ask ENS for `eth-usdc.price.backend.eth` and you get the ETH price. Nobody stored that number. The resolver read a Uniswap pool at the moment you asked. No server, no API key. Any ENS library can call it." |
| 4 | 0:50–1:15 | `03-architecture` : the drawing builds up, one arrow at a time. | CLIP + your voice | "One wildcard resolver answers every subname. `price` reads Uniswap. `agents` reads agent wallets. `rep` adds up what they did. Nothing sits off the chain." |
| 5 | 1:15–1:25 | You, on camera. | YOU | "Now give that API to an AI agent, and give the agent money. That is the scary part. So the agent's wallet is also a name, and the name carries its limits." |
| 6 | 1:25–2:15 | `04-agent-run` : a real Claude Code session using our MCP tool. It reads the price, checks its limits, swaps on Uniswap, then tries to pay someone and is refused. | CLIP + your voice | "This is Claude with one tool: its wallet. It reads the price by name. It checks its own limits by name. It swaps on Uniswap, a real transaction. Then I tell it to send money somewhere else. The contract says no: this wallet may only call Uniswap. The agent never held a key that could do more." |
| 7 | 2:15–2:30 | `05-site-wallet` : the wallet card and the refused-transaction stamps on the site. | CLIP + your voice | "Every limit and every refusal is public. And the off switch is the name. Remove the name and the wallet stops, while its record stays." |
| 8 | 2:30–3:00 | `06-site-burners` : the burner section, then the pseudonym name. | CLIP + your voice | "Last part. Traders want a fresh wallet per trade but lose their history each time. Here a zero-knowledge proof opens a throwaway wallet. Nobody can link it to you or to your other wallets. But all of them add up under one pseudonym name. Two wallets, one record, no link." |
| 9 | 3:00–3:12 | `07-receipts` : verified contracts and the transaction list. | CLIP + your voice | "Everything is on Sepolia, verified, with real transactions. What is still test-only is written in the README." |
| 10 | 3:12–3:20 | You, on camera. Then `08-end` card. | YOU | "backend.eth. The name is the API." |

## What each clip really shows

- `04-agent-run` replays a real `claude -p` session recorded on 6 December 2026 (`video/run.json`, with the times
  of every step). The swap in it is Sepolia transaction
  `0x7b55045c588830c23a667695e2e0e1553dbd62b7f71a05e3e0740adb912023d7`. The 29 seconds of waiting for the block are
  cut, and the clip says so on screen. Nothing is played faster.
- The site clips are recordings of https://backend-eth.vercel.app reading Sepolia live.
- The site is read-only. There is no wallet popup in this cut because the app has no connect-wallet screen yet.

## Recording yourself

- OBS, 1920×1080, 30 fps, camera at eye level, window light in front of you.
- Record shots 1, 5 and 10 on camera. Record the voice for the others while watching the clips, in one go per clip.
- Drop your files in `video/me/` as `shot-01.mp4`, `shot-05.mp4`, `shot-10.mp4` and `voice-02.wav` … `voice-09.wav`.
