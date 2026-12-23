# Squidly — Guide Me Home prototype

A full-screen prototype of one continuous journey across **five chapters**, with 20 authored AAC message tasks and four mini-games.

The game combines speech-bubble dialogue, environmental animation and chapter-transition cutscenes. Communication unlocks progress; clicking the scenery lets Squidly swim locally without bypassing a message task.

| Chapter | Story and communication practice |
| --- | --- |
| 1 — Into the Cave | Search the dark water for shelter (mini-game: a search with a small patch of sight), then get a light, move the rock and enter the cave with action messages. |
| 2 — The Echoing Chamber | Ask Crab for help, say no to the anchor Crab offers, request Crab’s light, then open the gate by turning the pipes of its lock until they lead the light to the keyhole (mini-game: a pipe puzzle against the clock). |
| 3 — The Compass Shell | Wake the shell, match the pairs of cards that float out of it (mini-game: turn over two cards at a time), collect its compass and place it on the stone marker. Combines the original shell and spatial-instruction chapters. |
| 4 — The Way Across | Understand why Crab is sad, offer help, plan opening the gate before crossing, then find the way through a reef maze and ride the current along that same way, pressing at every turn (mini-game: a maze, then timing). Combines sequencing and the social problem into one encounter. |
| 5 — Home Again | Recall the character, problem, feeling, route, helpful action and ending; hear a recap, then retell the adventure freely. |

Each message task shows seven authored choices: all required words and at least two distractors. [Chapter data](src/chapter-data.js) defines each task’s choices and the chapter’s full vocabulary. Cards retain category order and stay unchanged during a task; the selection changes only between tasks. Seven is a prototype layout choice, not a clinical threshold. Cards support selection and dragging. These are proposed communication practice opportunities, not claims of clinical effectiveness. The final retelling is not automatically scored; picture-support fading and clinician validation remain future work.

The four mini-games (added after the second user test) are the arcade part of the adventure. Each takes the whole scene, with no window around it, and is one short round: the task’s instructions stay where a message task shows them, a bar or a few small lights show what is left, and a lost round offers Try again (and, for the timed ride through the reef, Skip). A round lost before is replayed a little gentler, and in solo play a game stands still while the map, the menu or the chapter checklist is open. They are played with a mouse, a finger or the keyboard (arrow keys, Space and Enter). They need no message, so they are play between message tasks rather than communication practice, and their timing will not suit every access method; the map can jump past one. The shared frame is in [minigames.js](src/minigames.js), the games in [arcade-games.js](src/arcade-games.js), their rules and every number that sets their difficulty in [minigame-logic.js](src/minigame-logic.js), and their sounds are made by [make-sfx.mjs](scripts/make-sfx.mjs).

## Getting started

Everything needed to keep developing is in this repository; nothing outside it is read.

```bash
git clone https://github.com/0oooh/squidly-handover.git
cd squidly-handover
npm install        # links vendor/open-mascot, no network packages
npm run dev        # http://127.0.0.1:4182
npm run check      # tests + project validation
npm run build      # writes dist/ (what Vercel serves, see vercel.json)
```

Requires Node.js 20 or later. `dist/` is committed, so run `npm run build` and commit it together with source changes.

| Folder | What it holds |
| --- | --- |
| `src/`, `index.html`, `styles.css` | The game. Chapters and tasks are in `src/chapter-data.js`, spoken lines in `src/voice-lines.js`. |
| `public/` | Shipped art, AAC cards, audio, fonts and recorded voice. |
| `tests/` | `node --test` suites. |
| `scripts/` | Build, validation, voice recording, sound effects and card extraction. |
| `vendor/squidly-mascot-lab/` | The Squidly character: its code (`src/`), editor (`npm run dev` inside the folder) and tests. The game build copies `src/` into `dist/mascot`. |
| `vendor/open-mascot/` | MIT mascot engine used for expressions. |
| `source-assets/` | Source AAC sheets the cards are cut from, original backgrounds and the storyboard. |
| `art/` | Concept art and the prompts used for generated images. |

## Run locally

```bash
npm run dev
```

Open <http://127.0.0.1:4182>.

## Squidly sessions

Run `PORT=5501 node dev-server.mjs` before opening a session in Chrome. Choose **Apps / Development / Local 5501**. For a two-player check, open the invite in an incognito window on the same computer. Both windows need access to the local server. To preview the built game at three session sizes and compare it with solo play, run `npm run build` and open <http://127.0.0.1:5501/tests/preview-session.html>.

Either player can continue the story, edit a message, start a map activity or control reading and volume. Browsing the map is private. The shared round keeps running while a player looks at the map or menu. The player who solves the maze or retries the ride controls its turns. In a session, Space is reserved for switch selection. Use Enter to advance dialogue.

## Recorded voice

Every spoken line is a recording in `public/voice/`, made with
[Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache-2.0), a voice
model that runs on this machine with no key and no fee, in its default American
female voice (`af_heart`). After changing any spoken text, record again;
`npm run check` fails until the recordings match the text:

```bash
npm run voice -- --kokoro --dry-run   # how many lines are not recorded yet
npm run voice -- --kokoro             # records into public/voice/ (re-runs record only what changed)
npm run build
```

This needs [uv](https://docs.astral.sh/uv/). The first run downloads Kokoro's
Python packages and its model (about 310 MB) into uv's and Hugging Face's
caches in the home folder; nothing is installed in this repository. Sentences
are recorded at 0.9 of Kokoro's pace, close to the pace the browser voice is
given. A word on its own (a tapped word, a card's name) is stressed and keeps
Kokoro's own pace. The words Kokoro would misread are given their sounds in
`spokenText` in `scripts/generate-voice.mjs`.

To record with ElevenLabs voices instead:

```bash
echo 'ELEVENLABS_API_KEY=your-key' >> .env.local   # stays on this machine (.env* is git-ignored)
npm run voice -- --dry-run    # what will be recorded, and how many characters
npm run voice -- --voices     # voice ids on your account
npm run voice                 # records into public/voice/ (re-runs record only what changed)
npm run build
```

Optional settings in `.env.local`: `ELEVENLABS_VOICE_ID` (Squidly),
`ELEVENLABS_NARRATOR_VOICE_ID`, `ELEVENLABS_CRAB_VOICE_ID` (each falls back to
Squidly's) and `ELEVENLABS_MODEL_ID` (default `eleven_multilingual_v2`). The
game plays a recording whenever one exists for the text, with the word bounce
following the recorded timing, and falls back to the browser voice otherwise
(for example a Speak message other than the right answer). The journey retold in
Chapter 5 is recorded sentence by sentence, so any order of it is heard in the
recorded voice. With recordings the menu credits the voice as AI-generated. ElevenLabs' free plan does not allow commercial use;
check the plan before shipping recordings. The lines come from `src/voice-lines.js`.

## Music

All five chapters and the cave search use the underwater theme. Chapter
films use the ambient pad. The pipes, the pairs and the reef maze share an
arcade track. The Music buttons in the menu set the volume of all three tracks.
The game crossfades over 2.4 seconds and lowers the music during speech.
[Audio credits](public/audio/CREDITS.md) lists the authors, CC0 sources and
conversion details. [Music settings](src/music.js) maps scenes to local files.

## Verify

```bash
npm run check
npm run build
```

The prototype uses the existing private Squidly SVG runtime and matching illustrated backgrounds. It does not require WebGL or a physics engine.

## Licence

Proprietary to Squidly. Only Squidly and people it authorises may use this code; see [LICENSE.md](LICENSE.md).

## Third-party material

- **Squidly character code** (`vendor/squidly-mascot-lab`): proprietary to Squidly, under the same terms as this repository.
- **open-mascot** (`vendor/open-mascot`): MIT, copied from [open-mascot-studio](https://github.com/0oooh/open-mascot-studio).
- **Mulberry Symbols** (`public/aac/mulberry`): © Steve Lee, [CC BY-SA 2.0 UK](https://creativecommons.org/licenses/by-sa/2.0/uk/), from [mulberrysymbols.org](https://mulberrysymbols.org/), on cards exported from Squidly AAC.
- **Fredoka** (`public/fonts`): SIL Open Font License, see `public/fonts/Fredoka-OFL.txt`.
- **Music and sound effects**: see [Audio credits](public/audio/CREDITS.md).
- **Voice**: synthesised with Kokoro-82M (Apache-2.0).
