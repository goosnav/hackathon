# Goosnav Hackathon

[Open the hackathon](https://goosnav-hackathon.quantumsnav.workers.dev/)

## Host a game

1. On the TV computer, choose **Set up hackathon**. The default is one solo coding round with ranked voting. Other activities include script performances, poetry and story readings, art, and custom challenges.
2. Set the timer, rules and three constraints. **Advanced settings** lets you edit judging criteria and save or load a JSON settings file. The file contains setup choices only. Finish setup before the first spin.
3. Select **Create room** and **TV view**. Players and judges join on their own devices with the QR code or six digits. They can keep a pixel portrait, edit it or draw from scratch. Approve the judges you recognize.
4. Select **Spin**. Everyone gets 20 seconds by default to keep or reroll. The bars show votes cast. Each host, player and approved judge gets one vote and can change it. A reroll majority gives a fresh draw and vote. A tie, including zero votes, starts the timer. Set review time to zero to skip voting.
5. The host radio shuffles YouTube mixes when play starts. If autoplay is blocked, press play. Players share progress and notes. TV view rotates through groups of 16. Rules stay on personal screens even if hidden on the TV.

## Rounds and teams

**Regular rounds** add scores across 1–10 rounds. Play solo or form random pairs, with one trio for odd groups of three or more. Teams form at the first spin or when the prompt locks. Rerolls keep assignments. Late arrivals join a small team or start a new one. With fixed teams, points belong to the team. With **Shuffle teams each round**, each player carries their team's score into their individual total.

**Tournament bracket** randomly pairs entries for single elimination. Join before the first spin, which locks the player roster. You need at least two solo players or four players for teams. Teams stay fixed. First-stage byes advance automatically. All active matches share a prompt and timer. Play 1–10 games per matchup, with a new spin each game. The higher combined score advances after all configured games. Final standings use stage reached, then cumulative score. The highest-ranked losing semifinalist takes third.

## Submit work

Each player can share one link and one attachment per game. Teammates can submit separately and receive one shared score. Preview the work before saving.

- Attach a photo up to 24 MiB. The browser compresses it to a still JPEG with a longest side of at most 1,920 pixels. Keep the original.
- Type, paste or upload plain text up to 60,000 characters. Perform scripts or readings in person or share a recording link.
- Link to demos, repositories, PDFs or larger files. Google Docs, Sheets and Slides can preview inline if sharing permissions allow. Check access from another device. Other links open separately.

Adding or changing a link or attachment during judging marks the whole entry late. External documents can change independently. Submissions close when the host reveals results.

## Judge and advance

Approved judges vote. If there are none, the host votes. Approving a judge replaces the host ballot. In regular rounds the host and approved judges can add shared write-ins during judging. With nobody connected, enter names manually or select **Finish solo**.

Enable **Players can judge other entries** for mixed play. Approved judges can join as players before the first spin. Players cannot vote for themselves, their team or either side of their own bracket match. Players with byes and eliminated players can still judge other matches.

| Judging | How it works |
| --- | --- |
| Rank the top three | Award 3, 2 and 1 points to up to three regular entries. One ballot is enough to reveal results. |
| Pick match winners | Each pick earns one point. Every active bracket match needs a vote. |
| Score by criteria | Rate entries from 1 to 5. Each active entry needs at least one scorecard. The game score averages judges' weighted scores. |

Each activity suggests three criteria. Customize up to eight, with whole weights from 0 to 100 and at least one positive weight. A weight of zero makes a criterion optional feedback. Results show criterion averages. Check turnout before revealing results, since the host can publish before everyone votes.

Equal scores favor fewer games marked late, then more first-place and second-place votes where applicable. The room draws once for remaining ties and saves distinct places.

**Next round** or **Next game** keeps standings and write-ins. Save any work or results you need before advancing. Progress, submissions, feedback and ballots clear each game. **Start over** (or **New round** for a single game) resets the entire competition, including write-ins, while keeping connected members and settings.

## Prompts

The constraint machine uses 48 sprites from the Goosnav 3D library. One local WebP sheet supplies the artwork for every activity. The server chooses the words. Reloading a room preserves both the draw and its pictures. Reduced-motion mode shows the result without rolling. To regenerate the artwork, see `scripts/build-machine-art.py`.

The default product, customer and revenue lists give 512,000 combinations. Edit the lists or swap in other constraints. **Random word** samples the full [bundled English list](dictionary/README.md) of 274,137 entries. Rare and offensive words can appear. A dictionary draw skips the last draw’s words and duplicates within the same prompt.

For coding, **Interpret the prompt with AI** is optional and off by default. The host browser runs SmolLM2 135M Instruct Q4_0 in a separate worker using Wllama. It downloads about 90 MiB from this site on first use and caches verified weights when possible. No inference service or API key is involved. The room receives the resulting suggestion. The raw constraints stay visible. Select **Use original** to discard a poor suggestion. Invalid, stale or failed generations never hold up the timer.

## Access

Anyone can host. Treat the code as an invitation. Members can see names, portraits, progress, links and attachments. Rules are honor-based. The limit is 128 players, judges and write-ins combined, plus the host.

Keep the original browser profile and site data. **My rooms** restores access there. A room code alone cannot restore host control. Rooms expire seven days after the last change.

## Development

Use Node 22.23 or compatible, npm and Chrome. Run `npm ci` and `npm run dev`. The app uses one Cloudflare Worker and one SQLite Durable Object per room. Uploads share the room’s storage. No separate bucket, database setup or model API key is required. Server deadlines and alarms resolve votes even if the host disconnects.

The npm dev and deploy scripts prepare the optional model from the neighboring Homunculus cache, a file specified by `SMOLLM_GGUF`, or a pinned Hugging Face download. Generated weights stay out of Git. The build verifies SHA-256 and splits the file for Cloudflare. Set `REQUIRE_INFERENCE=1` to fail the build if preparation fails.

Run `npm test` for server, scoring, dictionary and interpreter checks. Leave the dev server running for browser tests. Browser checks default to localhost port 8787. Set `BASE_URL` to test an isolated Worker. Each room test creates temporary data.

| Command | Coverage |
| --- | --- |
| `node tests/machine.mjs` | Distinct model sprites, narrow layout, reduced motion, spin landing, poll and reload |
| `node tests/competitions.mjs` | Bracket byes, weighted scoring, advancement, restored podium and head-to-head voting |
| `node tests/mixed.mjs` | Judge role changes, self-vote exclusion, ballot completion and cumulative scores |
| `node tests/wizard.mjs` | Activity presets and settings file round trips on desktop and mobile layouts |
| `node tests/submissions.mjs` | Submission previews, shared access, reload and late changes |
| `node tests/browser.mjs` | Wizard, phone portraits, tied review, timer, reload, voting, podium |
| `node tests/room-modes.mjs` | Rerolls, slow approvals, shared write-ins, solo play, unavailable media |
| `node tests/turnout.mjs` | Concurrent votes, changed choices, pending judge exclusion and final turnout |
| `node tests/capacity.mjs` | 125 simulated players, three judges, TV rotation and scoring |
| `node scripts/check-inference.mjs` | Fresh model and cached weights with downloads blocked |
| `node tests/live-media.mjs` | Shared suggestion, original prompt recovery and audible playback attempt |

## Deploy to Cloudflare

Test a separate Worker with its own name and storage before release. Check the target Worker name in `wrangler.jsonc`. From a checkout with dependencies installed, run `npx wrangler login` if needed, then `npm run deploy`. Use `REQUIRE_INFERENCE=1 npm run deploy` to require the optional coding model. Git pushes do not deploy this Worker automatically. Worker requests and storage count toward the Cloudflare account’s usage.

Klerf comes from the Goosnav 3D character library. The Shopify theme supplied the XP assets. The QR encoder is Kazuhiko Arase’s MIT-licensed qrcode-generator. Model and runtime licenses are in public/.
