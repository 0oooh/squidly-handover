import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, access } from 'node:fs/promises'

test('retelling supplies five labelled picture supports with existing assets', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8')
  const section = html.match(/<section class="story-pictures"[\s\S]*?<\/section>/)[0]
  assert.match(section, /hidden/)
  const pictures = [...section.matchAll(/<img src="\.\/([^\"]+)" alt="([^\"]+)"/g)]
  assert.equal(pictures.length, 5)
  for (const [, path, alt] of pictures) {
    assert.ok(alt.length > 10)
    await access(new URL(`../${path}`, import.meta.url))
  }
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8')
  assert.match(main, /pictures.hidden = !retelling/)
  assert.match(main, /retelling \? 'Finish' : 'Play'/)
  assert.match(main, /querySelector\('#story-pictures'\).hidden = true/)
})
