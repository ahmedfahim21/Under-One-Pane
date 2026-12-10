# Under One Pane

A two-player browser adventure about getting the last seeds on the block home before the storm.

The story begins at the Rooftop Conservatory, the greenhouse Ivo and Nell tend above a row of slate roofs. When the footbridge goes, they have to find their way across the block with a seed launcher, a hand-cranked fan, and each other. One gardener grows a vine across the gap. The other holds it there in the wind until their partner can fasten it to the far roof.

<img src="art/screenshots/palm-house.webp" alt="The Under One Pane title screen, with Ivo and Nell carrying seeds past the lit palm house in the rain" width="100%">

## What you do together

| Chapter | How the two gardeners work together |
| --- | --- |
| The Vine Bridge | Grow and bend a crossing, catch pears from an espalier, steer a sail ferry, and collect pollen from the back of a silk moth. Ivo steers and takes the samples. Nell controls thrust and folds the wings to land. |
| Runaway Cart | Route freight through the rooftops. One player reads the waybill, drives and brakes while the other sets the switches and locks the siding. Repair the inspection line joint by joint. |
| The Last Shutter | Divert water to the beds, ring the carillon, and dive beneath the palm house. One player works the bell while the other swims on its air hose. The last delivery takes both gardeners to Mrs. Sen’s window. |

| Bending the vine across the roofs | Two gardeners fly the silk moth |
|:---:|:---:|
| <img src="art/screenshots/vine-bridge.webp" alt="Split-screen game showing the two gardeners on opposite sides of the vine bridge" width="500"> | <img src="art/screenshots/moth-garden.webp" alt="Split-screen game showing the two riders on the silk moth above the flower beds" width="500"> |

## Play it

- Local split screen. Select Play locally, then choose who plays Ivo and Nell. Share one keyboard or assign a controller to either screen. The diagrams highlight the bindings for each player.
- Online co-op. Pick your gardener and start a room, then send the link or the short room code (like `KXP-M4Q`). Your friend opens the link or enters the code under Join a friend. Check your input, then both select Ready to play. If either player disconnects, the game holds and both confirm before continuing.

During play, use Signal partner to send Ready here, Wait for me or Try again. Voice is optional. Each player chooses Join voice and confirms before the game requests their microphone. Mute or leave voice at any time. Voice works on HTTPS or localhost. Read Privacy and Voice consent under Options, or visit `/privacy` and `/consent` on the server.

On a phone, send or copy the invitation to a laptop or desktop with a keyboard or controller. Opening an invite on a phone keeps the seat available.

A saved local game offers Continue from checkpoint and Restart game. Pause during play to restart the current chapter. Teams can enter a public name. Each chapter and the full campaign are timed, with separate online and local boards under Options → Leaderboard. Films, pauses, and time spent waiting for a partner are excluded.

Options → Player controls shows each player's keys and buttons.

## Run it locally

Use Node.js 22.15 or newer and pnpm 10.

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm start
```

Open [localhost:2567](http://localhost:2567). A second device on the same network can join using the host’s LAN address and port 2567. Use localhost in two browser windows to test voice on one computer.

To put the game on another host, run `pnpm package`. It writes `release/under-one-pane.zip`, static files with `index.html` at the root. Online rooms, invitations and team times go through coop.ahmedfahim.dev.

The link preview card (`assets/brand/share-card.jpg`) and home-screen icon are drawn from the game's painting and title lettering. After changing either, run `pnpm share-card` on a Mac with Google Chrome to redraw them.

## What's inside

| Location | What it does |
| --- | --- |
| `src/campaign/` | Shared physics, puzzle rules, checkpoints, and scene timing. |
| `src/render/` | Three.js scenes, character rigs, responsive machinery, and the two cameras. |
| `src/ui/` and `src/input/` | Title art, menus, play prompts, and per-player controls. |
| `server/` and `src/online/` | Two-seat Colyseus rooms, reconnects, and WebRTC voice setup. |
| `scripts/build.mjs` | Builds a small game page with the title art and fonts inline, plus one content-hashed pack of models, surfaces and audio that downloads while the title is open. |

Run `pnpm typecheck` and `pnpm test`. Use `pnpm test:campaign` to run the workshop and district routes. After changing a prop mesh, use `node scripts/bake-colliders.mjs --check` to verify its collision profile.

## Credits

Made by [Fahim Ahmed](https://ahmedfahim.dev/). The game uses original greenhouse environments, Tripo Studio models, and ElevenLabs dialogue and sound. Old Standard TT and Archivo Narrow ship with their SIL Open Font Licenses.
