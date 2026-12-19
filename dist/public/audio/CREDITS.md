# Audio credits

## Music

- [Underwater Theme II](https://opengameart.org/content/underwater-theme-ii) by Cleyton Kauffman plays during exploration, dialogue and AAC tasks. Converted from the original WAV into `underwater.ogg` and `underwater.m4a`. The source page and archive readme identify it as CC0.
- [Underwater Ambient Pad](https://opengameart.org/content/underwater-ambient-pad) by isaiah658 plays during the chapter films. Converted from the original CC0 WAV into `cinematic.mp3`.
- [Time to Puzzle it Up!](https://opengameart.org/content/time-to-puzzle-it-up) by Julie Damsgaard (Spring Spring, [Spring Enterprises](https://spring-enterprises.neocities.org/)) plays during the pipe, memory and maze games. Downloaded on 2026-12-18 under [CC0](./Spring-Spring-license.txt) and converted to `arcade-puzzle.mp3` at 44.1 kHz and 96 kbps with two-pass loudness normalization targeting -20 LUFS and -2 dBTP.

The two underwater tracks and the Kenney effects were downloaded on 2026-09-08.

## Kenney effects

`gate-rumble.mp3` uses the CC0 Kenney mining impact (`rock.mp3`), pitched down, slowed and filtered with echo for the sliding stone gate.

- [Interface Sounds](https://kenney.nl/assets/interface-sounds) — Kenney, CC0. `glass_001` → `light`. Converted to MP3.
- [Impact Sounds](https://kenney.nl/assets/impact-sounds) — Kenney, CC0. `impactMining_000` → `rock` (lowered 3 dB on 2026-12-08 so it no longer clips). Converted to MP3.

`cave-echo.mp3` is the Kenney `glass_001` sound with a short repeating echo added for the passage shot.

`bubble-pop.mp3` is Kenney Interface Sounds `drop_003.ogg`, converted to MP3. It uses the same bundled CC0 licence as the other Interface Sounds effects.

`next.mp3` is Kenney Interface Sounds `click_003`, at 35% amplitude with a 4 ms tail fade from 3 ms, padded to 120 ms for encoding. Used only for advancing dialogue, instead of the longer `back_001` effect.

## Original effects

`card-place`, `card-remove`, `success`, `retry`, `swim`, `poke`, `flip`, `step`, `bump`, `ding`, `tick`, `go`, `found`, `fanfare` and `lose` are synthesised for this game by `scripts/make-sfx.mjs` (bubbles, a marimba-like bar and filtered noise), so they need no credit. They replaced Kenney sounds on 2026-12-08 after testers flagged the sound effects: the old swim was a bright hiss, the retry cue was the loudest effect, and poke and rock clipped. Run `node scripts/make-sfx.mjs` to rebuild them.

## Voice

The spoken lines in `public/voice/` are not recordings of a person. They are synthesised by `scripts/generate-voice.mjs --kokoro` with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (hexgrad, Apache-2.0), in its `af_heart` voice.

[CC0 licence](https://creativecommons.org/publicdomain/zero/1.0/), [Cleyton Kauffman](https://soundcloud.com/cleytonkauffman)
