// Record every spoken line once, into public/voice/, with ElevenLabs or with
// Kokoro, a free voice model that runs on this machine.
//
//   ELEVENLABS_API_KEY=… node scripts/generate-voice.mjs            record what is missing
//   node scripts/generate-voice.mjs --dry-run                        list lines and characters, no API
//   ELEVENLABS_API_KEY=… node scripts/generate-voice.mjs --voices    list the voices on the account
//   node scripts/generate-voice.mjs --kokoro                         record with Kokoro instead (needs uv; no key)
//
// The key may also live in .env.local (ignored by git). It is only used here, on
// this machine: the game ships the finished MP3s and never sees the key.
// Optional: ELEVENLABS_VOICE_ID (Squidly), ELEVENLABS_NARRATOR_VOICE_ID,
// ELEVENLABS_CRAB_VOICE_ID (each falls back to Squidly's), ELEVENLABS_MODEL_ID.
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { cards } from '../src/chapter-data.js'
import { voiceLines } from '../src/voice-lines.js'
import { clipKey } from '../src/voice-clips.js'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const output = join(root, 'public/voice')
const api = 'https://api.elevenlabs.io/v1'
// A premade ElevenLabs voice, used until a Squidly voice is chosen.
export const defaultVoiceId = '21m00Tcm4TlvDq8ikWAM'
export const defaultModelId = 'eleven_multilingual_v2'

// Kokoro-82M's default voice, American and female, for every speaker.
export const kokoroVoices = { squidly: 'af_heart', narrator: 'af_heart', crab: 'af_heart' }
export const kokoroModelId = 'kokoro-82m-v1.0'
// The game has the browser voice speak at 0.88 of its usual pace. Kokoro's
// usual pace is no slower than that voice's, so its sentences are slowed too.
export const kokoroSpeed = 0.9

export const voicesFrom = env => {
  const squidly = env.ELEVENLABS_VOICE_ID || defaultVoiceId
  return { squidly, narrator: env.ELEVENLABS_NARRATOR_VOICE_ID || squidly, crab: env.ELEVENLABS_CRAB_VOICE_ID || squidly }
}

// One file per voice, model and wording, so a re-run only records what changed.
// `said` is what the voice is given for a line, when that is not the line itself.
export const planClips = (lines, voices, modelId, said = text => text) => lines.map(({ text, speaker }) => {
  const voiceId = voices[speaker] ?? voices.squidly
  const id = createHash('sha1').update(`${voiceId}|${modelId}|${said(text)}`).digest('hex').slice(0, 16)
  return { text, speaker, voiceId, file: `${id}.mp3` }
})

// When each word starts (ms), keyed by its character position in the text, from
// ElevenLabs' per-character timing. If the alignment drifted from the text, fall
// back to spreading the words over the clip.
export const wordTimes = (text, alignment) => {
  const starts = alignment?.character_start_times_seconds ?? []
  const exact = alignment?.characters?.join('') === text
  const duration = (alignment?.character_end_times_seconds?.at(-1) ?? 0) * 1000
  return [...text.matchAll(/\S+/gu)].map(match => [match.index,
    Math.round(exact ? starts[match.index] * 1000 : duration * match.index / Math.max(1, text.length))])
}

// What Kokoro is sent in place of the words it would get wrong. It spells out
// a card name written in capitals ("GO" as "G, O"), so that goes in lower case
// with its stress raised. A few words of the game's lines are given their
// sounds: it spells out "hmph", says "aac" as one word, and in places reads the
// verb "use" as the noun and the noun "object" as the verb. And a word tapped
// on its own loses what follows a curly apostrophe ("won’t"), so apostrophes
// are sent straight.
const cardWords = new Set(Object.values(cards).flatMap(card => card.label.split(' ')))
const sounds = { hmph: 'hˈʌmf', aac: 'ˌAˌAsˈi', use: 'jˈuz', object: 'ˈɑbʤəkt' }
export const spokenText = text => text.replace(/(?<=\p{L})’(?=\p{L})/gu, "'").replace(/\p{L}+/gu, word => {
  const lower = word.toLowerCase()
  if (sounds[lower]) return `[${lower}](/${sounds[lower]}/)`
  return word.length > 1 && word === word.toUpperCase() && cardWords.has(word) ? `[${lower}](+2)` : word
})

// What Kokoro is asked for a line. A word on its own (a tapped word, a card's
// name) is asked for as it would be said to someone: stressed, at Kokoro's own
// pace, and as a sentence of its own after `lead`, which the recorder cuts off.
// Unstressed, Kokoro hurries small words; with no sentence before it, it says
// many words badly ("no" as "now", "first" as "verst"). And "a" on its own is
// said as its name, the way people read it out: as "uh" it is too short to hear.
export const kokoroLead = 'Here is the next word.'
export const kokoroJob = text => {
  const spoken = spokenText(text)
  return /\s/u.test(spoken) ? { text: spoken, speed: kokoroSpeed, lead: '' }
    : { text: spoken === 'a' ? '[a](/ˈA/)' : spoken.startsWith('[') ? spoken : `[${spoken}](+2)`, speed: 1, lead: kokoroLead }
}
// What it is asked names the clip's file, so a changed rule records the line again.
export const kokoroSaid = text => JSON.stringify(kokoroJob(text))

// When each word starts (ms), from Kokoro's own start for every word it spoke.
// If it divided the text into words differently, spread the words over the clip.
export const spokenWordTimes = (text, starts, duration) => {
  const words = [...text.matchAll(/\S+/gu)]
  const exact = starts.length === words.length
  return words.map((match, index) => [match.index, Math.round(exact ? starts[index] : duration * match.index / Math.max(1, text.length))])
}

// One Kokoro process (scripts/kokoro-voice.py, started through uv, which
// fetches what it needs the first time) records every line: each is sent as a
// line of JSON and answered with one.
const kokoroRecorder = dir => {
  const child = spawn('uv', ['run', '--quiet', '--script', join(root, 'scripts/kokoro-voice.py')], { stdio: ['pipe', 'pipe', 'inherit'] })
  const failed = new Promise((_, reject) => child.on('error', error => reject(new Error(error.code === 'ENOENT'
    ? 'Kokoro is run through uv, which was not found. Install it (https://docs.astral.sh/uv/), then run again.' : error.message))))
  child.stdin.on('error', () => {})
  const answers = createInterface({ input: child.stdout })[Symbol.asyncIterator]()
  return {
    async record(clip) {
      child.stdin.write(`${JSON.stringify({ file: join(dir, clip.file), voice: clip.voiceId, ...kokoroJob(clip.text) })}\n`)
      const { value, done } = await Promise.race([answers.next(), failed])
      if (done) throw new Error('Kokoro stopped before the line was recorded. Recorded clips so far are kept.')
      const { duration, starts } = JSON.parse(value)
      return { duration, words: spokenWordTimes(clip.text, starts, duration) }
    },
    close: () => child.stdin.end(),
  }
}

export const requestClip = async ({ fetch = globalThis.fetch, apiKey, voiceId, modelId, text }) => {
  const response = await fetch(`${api}/text-to-speech/${voiceId}/with-timestamps?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': apiKey, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ text, model_id: modelId }),
  })
  if (!response.ok) {
    const error = new Error(`ElevenLabs ${response.status}: ${(await response.text()).slice(0, 300)}`)
    error.status = response.status
    throw error
  }
  const { audio_base64: audio, alignment } = await response.json()
  return {
    audio: Buffer.from(audio, 'base64'),
    words: wordTimes(text, alignment),
    duration: Math.round((alignment?.character_end_times_seconds?.at(-1) ?? 0) * 1000),
  }
}

const readEnvFile = async () => {
  try {
    const entries = (await readFile(join(root, '.env.local'), 'utf8')).split('\n')
      .map(line => line.match(/^\s*(ELEVENLABS_[A-Z_]+)\s*=\s*"?([^"\n]*)"?\s*$/)).filter(Boolean)
    return Object.fromEntries(entries.map(([, key, value]) => [key, value]))
  } catch { return {} }
}
const exists = async path => { try { return (await stat(path)).size > 0 } catch { return false } }
const pause = ms => new Promise(done => setTimeout(done, ms))

const main = async () => {
  const env = { ...await readEnvFile(), ...process.env }
  const kokoro = process.argv.includes('--kokoro')
  const apiKey = env.ELEVENLABS_API_KEY, modelId = kokoro ? kokoroModelId : env.ELEVENLABS_MODEL_ID || defaultModelId
  const voices = kokoro ? kokoroVoices : voicesFrom(env)
  const plan = planClips(voiceLines(), voices, modelId, kokoro ? kokoroSaid : undefined)
  if (process.argv.includes('--dry-run')) {
    const chars = plan.reduce((total, clip) => total + clip.text.length, 0)
    const missing = []
    for (const clip of plan) if (!await exists(join(output, clip.file))) missing.push(clip)
    console.log(`${plan.length} lines, ${chars} characters. Not recorded yet: ${missing.length} (${missing.reduce((n, c) => n + c.text.length, 0)} characters).`)
    for (const speaker of ['squidly', 'narrator', 'crab']) console.log(`  ${speaker}: ${plan.filter(c => c.speaker === speaker).length} lines, voice ${voices[speaker]}`)
    return
  }
  if (!kokoro && !apiKey) {
    console.error('Set ELEVENLABS_API_KEY (in the shell or .env.local), then run again, or record with --kokoro. Nothing was recorded.')
    process.exitCode = 1
    return
  }
  if (process.argv.includes('--voices')) {
    const response = await fetch(`${api}/voices`, { headers: { 'xi-api-key': apiKey } })
    if (!response.ok) throw new Error(`ElevenLabs ${response.status}: ${await response.text()}`)
    for (const voice of (await response.json()).voices) console.log(`${voice.voice_id}  ${voice.name}  ${voice.labels ? Object.values(voice.labels).join(', ') : ''}`)
    return
  }
  await mkdir(output, { recursive: true })
  const manifestPath = join(output, 'manifest.json')
  let previous = {}
  try { previous = JSON.parse(await readFile(manifestPath, 'utf8')).clips ?? {} } catch { /* first run */ }
  const clips = {}
  const save = () => writeFile(manifestPath, `${JSON.stringify({ provider: kokoro ? 'kokoro' : 'elevenlabs', model: modelId, voices, clips }, null, 2)}\n`)
  const recorder = kokoro ? kokoroRecorder(output) : null
  let recorded = 0, kept = 0
  for (const clip of plan) {
    const key = clipKey(clip.text), path = join(output, clip.file)
    const known = previous[key]
    if (known?.src === `./public/voice/${clip.file}` && await exists(path)) { clips[key] = known; kept++; continue }
    for (let attempt = 1; ; attempt++) {
      try {
        // Kokoro writes the file itself; ElevenLabs sends the audio back.
        const { audio, words, duration } = recorder ? await recorder.record(clip) : await requestClip({ apiKey, voiceId: clip.voiceId, modelId, text: clip.text })
        if (audio) await writeFile(path, audio)
        clips[key] = { src: `./public/voice/${clip.file}`, speaker: clip.speaker, duration, words }
        recorded++
        // Save as we go, so an interrupted run keeps everything recorded so far.
        await save()
        console.log(`✓ ${recorded}/${plan.length - kept}  ${clip.text.slice(0, 60)}`)
        break
      } catch (error) {
        if (error.status === 401 || error.status === 403) throw new Error(`${error.message}\nCheck the API key and its permissions. Recorded clips so far are kept.`)
        if (error.status === 404) throw new Error(`${error.message}\nVoice ${clip.voiceId} was not found. Run with --voices and set ELEVENLABS_VOICE_ID.`)
        if (recorder || attempt >= 4) throw error
        await pause(1500 * attempt)
      }
    }
  }
  recorder?.close()
  await save()
  console.log(`Done: ${recorded} recorded, ${kept} already up to date. Run npm run build to ship them.`)
}

if (import.meta.url === `file://${process.argv[1]}`) await main()
