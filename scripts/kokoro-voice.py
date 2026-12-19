# /// script
# requires-python = ">=3.10,<3.13"
# dependencies = [
#   "kokoro==0.9.4",
#   "soundfile",
#   "en-core-web-sm @ https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.8.0/en_core_web_sm-3.8.0-py3-none-any.whl",
# ]
#
# [tool.uv]
# exclude-newer = "2026-12-08T07:30:00Z"
# ///
# Speaks lines with Kokoro-82M, a voice model that runs on this machine
# (Apache-2.0, https://huggingface.co/hexgrad/Kokoro-82M). Started through uv
# by scripts/generate-voice.mjs, which sends one JSON object per line on stdin:
# {"file", "text", "voice", "speed", "lead"}. Each is written to its file as an
# MP3 and answered on stdout with {"duration", "starts"}: the clip's length, and
# when each word (whatever stands between spaces) starts, in milliseconds.
# The packages are held to those of the day the voice was first recorded, so
# that every clip comes from the same set: with torch 2.16, which came later,
# the spaCy part Kokoro reads with no longer starts.
import json
import sys
import warnings

warnings.filterwarnings('ignore')

import numpy as np
import soundfile as sf
from kokoro import KPipeline

RATE = 24000
pipelines = {}


def speak(text, voice, speed, lead):
    # A voice's first letter is its accent: "a" American English, "b" British.
    accent = voice[0]
    if accent not in pipelines:
        pipelines[accent] = KPipeline(lang_code=accent, repo_id='hexgrad/Kokoro-82M')
    pipeline = pipelines[accent]
    if lead:
        # Kokoro says a word on its own poorly ("no" comes out as "now", "first"
        # as "verst"), and well as a sentence of its own after another. So the
        # line is said after `lead` and cut out, in the pause between the two.
        # Its sounds are worked out first, from the line alone, because a full
        # stop after it changes how some words are read ("am." as "a.m.").
        sounds = pipeline.g2p(text)[0]
        result, = pipeline(f'{lead} [word](/{sounds}/).', voice=voice, speed=speed)
        at = max(index for index, token in enumerate(result.tokens) if token.phonemes == sounds)
        before = next(token for token in reversed(result.tokens[:at]) if any(c.isalpha() for c in token.text))
        cut = int((before.end_ts + result.tokens[at].start_ts) / 2 * RATE)
        return np.asarray(result.audio)[cut:], [0.0]
    pieces, starts, offset, new_word = [], [], 0.0, True
    for result in pipeline(text, voice=voice, speed=speed):
        for token in result.tokens or []:
            at = None if token.start_ts is None else offset + token.start_ts
            if new_word:
                starts.append(at)
            elif starts[-1] is None:
                starts[-1] = at
            new_word = bool(token.whitespace)
        pieces.append(np.asarray(result.audio))
        offset += len(pieces[-1]) / RATE
    audio = np.concatenate(pieces)
    # A word the model gave no time for starts with the word before it.
    for index, at in enumerate(starts):
        if at is None:
            starts[index] = starts[index - 1] if index else 0.0
    return audio, starts


def tidy(audio, starts):
    # Kokoro leaves about a third of a second of silence before the voice and
    # half a second after it. A tapped word should answer at once, so keep 50 ms
    # before and 200 ms after.
    peak = float(np.abs(audio).max())
    loud = np.nonzero(np.abs(audio) > peak * .03)[0]
    head = max(0, int(loud[0]) - RATE // 20)
    audio = audio[head:int(loud[-1]) + RATE // 5].copy()
    # Its voice is quieter than the game's sounds: twice as loud, short of clipping.
    audio *= min(2.0, .97 / peak)
    fade = min(RATE // 100, len(audio) // 2)
    audio[:fade] *= np.linspace(0, 1, fade)
    audio[-fade:] *= np.linspace(1, 0, fade)
    return audio, [max(0.0, at - head / RATE) for at in starts]


for line in sys.stdin:
    if not line.strip():
        continue
    job = json.loads(line)
    audio, starts = tidy(*speak(job['text'], job['voice'], job['speed'], job['lead']))
    sf.write(job['file'], audio, RATE, format='MP3')
    print(json.dumps({'duration': round(len(audio) / RATE * 1000), 'starts': [round(at * 1000) for at in starts]}), flush=True)
