# Demo video: script and shot list

Length **3:07** (ETHGlobal accepts 2:00 to 4:00; outside that it is rejected).

Rules we must keep (from ETHGlobal's submission guide):

- 720p or better. We cut at 1920×1080.
- A real human voice. No text-to-speech, no music with captions in place of talking.
- No sped-up footage. Waiting is removed with cuts, never by playing faster.
- No phone recording of a screen.
- Backstory stays under about 20 seconds. Then the product.

How it is put together:

1. `node video/build.js` renders the clips into `video/out/` (title, live site, drawings, the real Claude Code session, the burner page run).
2. `node video/final.js` joins them with Fahmin's own recordings in `video/me/` (one camera take, one narration take),
   cuts the narration to each clip, cleans the sound and burns in subtitles. The result is `video/out/final.mp4`, 3:07.

The order, the cut points and every subtitle line are in `video/final.js`. The recordings and the rendered files stay out of the repo.

## What each clip really shows

- `04-agent-run` is a terminal recording of a real Claude Code session made by `node video/record-term.js`
  (`video/term.cast.json`: every byte the program printed, with its time). It plays in real time. Only the seconds
  Claude Code takes to start are cut. The swap in it is Sepolia transaction
  `0xab5f0e4fe49a509480bbf7ed01ddbc68fdbf9460fcf5eb4f52fce1b1e35160a4`. The yellow notes and the zooms are added.
- `06-burner-page` is a browser recording of https://veil-eth.vercel.app/burner.html doing a real run, made by
  `node scripts/e2e-burner-page.js` with a test key in place of a wallet extension. The waits for blocks are cut.
  For real wallet popups, record the same page yourself with MetaMask.
- The other site clips are recordings of https://veil-eth.vercel.app reading Sepolia live.
