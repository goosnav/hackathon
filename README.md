# Goosnav Hackathon

[Open the hackathon](https://goosnav-hackathon.quantumsnav.workers.dev/)

## Host a round

1. On the TV computer, choose **Set up hackathon**. Pick **Solo** (default) or **Random teams**, then set the time, rules and three constraints.
2. Select **Create room** and **TV view**. Players and judges join on their own devices with the QR code or six digits. Approve the judges you recognize.
3. Select **Spin**. Everyone gets 20 seconds by default to keep or reroll. The bars show each choice’s share of votes cast. Turnout counts the host, players and approved judges once each. Changing a vote moves it. More reroll votes than keep votes gives a fresh draw and vote. A tie, including zero votes, starts the round. Set the grace period to zero to skip voting.
4. When the build starts, the host radio shuffles the YouTube mixes. If autoplay is blocked, press play. You can choose a video or turn music off.
5. Players share progress, notes and a demo link before time expires. Adding or changing a link during judging marks the project late, including the whole team for a team entry. Links close when winners are published. TV view rotates through groups of 16. Rules stay on personal screens even if hidden on the TV.

Random teams form at the first spin or when the prompt locks. Players pair up, with one trio for an odd group of three or more. Rerolls keep assignments. Late arrivals join one of the smallest teams or start a new one when all teams have three. Players report progress individually and judges rank each team once.

## Pick winners

Everyone uses the same roster. The host and approved judges can add missing names during judging. If nobody joins, add names manually or select **Finish solo**.

Approved judges rank up to three entries for 3, 2 and 1 points. With no approved judges, the host ranks them. Approving a judge replaces the host ballot. Only totals appear on the podium. Equal points favor entries without a late link, then more first-place votes, then more second-place votes. The room draws once for exact ties and saves the order. Up to three entries place, even when a remaining entry has zero points.

Check the vote count before selecting **Reveal winners**. Save a screenshot for your records. **New round** clears write-ins, submissions and votes. Connected names and settings carry over.

## Prompts

The default product, customer and revenue lists give 512,000 combinations. Edit the lists or swap in other constraints. **Random word** samples the full [bundled English list](dictionary/README.md) of 274,137 entries. Rare and offensive words can appear. A dictionary draw skips the last draw’s words and duplicates within the same prompt.

**Interpret the prompt with AI** is optional and off by default. The host browser runs SmolLM2 135M Instruct Q4_0 in a separate worker using Wllama. It downloads about 90 MiB from this site on first use and caches verified weights when possible. No inference service or API key is involved. The room receives the resulting suggestion. The raw constraints stay visible. Select **Use original** to discard a poor suggestion. Invalid, stale or failed generations never hold up the timer.

## Access

Anyone can host. Treat the code as an invitation. Members can see names, portraits, progress and links. Rules are honor-based. The limit is 128 players, judges and write-ins combined, plus the host.

Keep the original browser profile and site data. **My rooms** restores access there. A room code alone cannot restore host control. Rooms expire seven days after the last change.

## Development

Use Node 22.23 or compatible, npm and Chrome. Run `npm ci` and `npm run dev`. The app uses one Cloudflare Worker and one SQLite Durable Object per room. Server deadlines and alarms resolve votes even if the host disconnects.

The npm dev and deploy scripts prepare the optional model from the neighboring Homunculus cache, a file specified by `SMOLLM_GGUF`, or a pinned Hugging Face download. Generated weights stay out of Git. The build verifies SHA-256 and splits the file for Cloudflare. Set `REQUIRE_INFERENCE=1` to fail the build if preparation fails.

Run `npm test` for deterministic checks. Browser checks default to localhost port 8787. Set `BASE_URL` to test an isolated Worker. Each room test creates temporary data.

| Command | Coverage |
| --- | --- |
| `node tests/browser.mjs` | Wizard, phone portraits, tied review, timer, reload, voting, podium |
| `node tests/room-modes.mjs` | Rerolls, slow approvals, shared write-ins, solo play, unavailable media |
| `node tests/turnout.mjs` | Concurrent votes, changed choices, pending judge exclusion and final turnout |
| `node tests/capacity.mjs` | 125 simulated players, three judges, TV rotation and scoring |
| `node scripts/check-inference.mjs` | Fresh model and cached weights with downloads blocked |
| `node tests/live-media.mjs` | Shared suggestion, original prompt recovery and audible playback attempt |

Test a separate Worker with its own name and storage before release. Deploy with `REQUIRE_INFERENCE=1 npm run deploy` from an authenticated checkout. Git pushes do not deploy this Worker automatically. Worker requests and storage count toward the Cloudflare account’s usage.

Klerf comes from the Goosnav 3D character library. The Shopify theme supplied the XP assets. The QR encoder is Kazuhiko Arase’s MIT-licensed qrcode-generator. Model and runtime licenses are in public/.
