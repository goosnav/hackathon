# Goosnav Hackathon

[Open the live host and join screen](https://goosnav-hackathon.quantumsnav.workers.dev/). No installation or Cloudflare setup is needed to run an event.

## Run a round

1. Select **Set up hackathon** on the computer connected to the TV. Choose the time, rules and three reels. The default is one hour. Each reel draws one line with equal probability. Try Random word or Constraint, or edit the entries.
2. Select **Create room**, then **TV view**. Players and judges scan the QR code or enter the six digits on the same website. Each person uses their own browser. A team can share a player. Everyone can draw a 16 × 16 portrait.
3. Approve the judges you recognize. **Hide on TV** hides rules on the host screen. Players and judges retain their copy. Rules are honor-based. Start the radio on the projector if you want music. You can paste a YouTube video link. Some videos restrict embedding.
4. Select **Spin & start**. The third reel stops after five seconds and the shared countdown starts. Players can send percentages, notes and demo links until time expires. The host can pause, resume or end early. TV view rotates through 16 players every 12 seconds. Use the arrows to change pages.
5. Judges rank up to three projects. First earns 3 points, second 2 and third 1. Judges can revise their ballot until the host selects **Reveal winners**. Check the vote count first. Tied scores share a place. Only entries with points appear on the podium.
6. Save a screenshot if you want a record. **New round** keeps the roster and settings and clears submissions, votes and results.

## Access and storage

Anyone can host. Treat the room code as an invitation. Anyone with it can join during an open phase and see the roster, progress and links. Judges need host approval. Ballots stay private. The host can remove people before results. Rooms allow up to 128 participants plus the host.

Keep the original browser profile and its site data. **My rooms** on the home screen restores access on that device. The six digits alone cannot recover host control. Each room expires seven days after its last change. Music is local to each device.

## Development

Use Node 22.23 or compatible, npm and Chrome. Run `npm ci`, then `npm run dev`. Open the printed local URL. Run `npm test` for room tests and `node tests/browser.mjs` for a full round against localhost port 8787. Set BASE_URL to exercise a deployment. Each browser run creates an isolated room. For a separate capacity check, run `node tests/capacity.mjs`. It joins 125 simulated players and three judges, posts progress, checks TV pagination and votes.

Run `npm run deploy` with Wrangler authenticated to the intended Cloudflare account. The included configuration publishes static assets, creates the SQLite Durable Object binding and sets IP limits on creation and joining. No separate database, secrets or YouTube API key are required. There is no automatic Git deployment. Room polling consumes Worker and Durable Object requests. Check account quotas before large events.

The Worker enforces roles, deadlines and scoring. The browser draws the reels, timer, portraits and charts. The wizard uses Klerf from the Goosnav 3D character library. The Shopify theme supplied the fonts, wallpaper and Goosnav icons. The local QR encoder is Kazuhiko Arase’s MIT-licensed qrcode-generator 2.0.4. Music streams from YouTube.
