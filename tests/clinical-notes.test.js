import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chapters, challenges } from '../src/chapter-data.js'
import { clinicalChapters, clinicalTasks, clinicalSources, clinicalNote, clinicalNotesHTML } from '../src/clinical-notes.js'

test('every real task has an explicit practice mapping, with no orphaned clinical tasks', () => {
  assert.equal(clinicalChapters.length, chapters.length)
  assert.deepEqual(Object.keys(clinicalTasks).sort(), challenges.map(task => task.id).sort())
  for (const task of challenges) {
    const note = clinicalNote(task.chapterIndex, task.id)
    for (const field of ['focus', 'target', 'support', 'observe', 'limit', 'rationale']) assert.ok(note[field]?.length > 10, `${task.id}: ${field}`)
    assert.equal(note.target, clinicalTasks[task.id][1])
    for (const id of note.sources) assert.ok(clinicalSources[id], `${task.id}: ${id}`)
  }
  assert.throws(() => clinicalNote(99), RangeError)
  assert.throws(() => clinicalNote(0, 'invented'), RangeError)
})

test('sources link to verified institutions or original studies and distinguish scope from efficacy', () => {
  const hosts = new Set(['www.asha.org', 'www.nice.org.uk', 'doi.org', 'pubs.asha.org'])
  for (const source of Object.values(clinicalSources)) {
    const url = new URL(source.url)
    assert.equal(url.protocol, 'https:')
    assert.ok(hosts.has(url.hostname))
    assert.ok(source.kind && source.summary && source.boundary)
  }
  assert.match(clinicalSources.modeling.boundary, /Small sample/)
  assert.match(clinicalSources.storyStudy.boundary, /not Squidly|not.*Squidly/)
  assert.match(clinicalSources.cp.boundary, /diagnosis alone does not/)
  assert.match(clinicalNote(4).limit, /does not assess or automatically score/)
  assert.match(clinicalNote(3).rationale, /indirect/)
})

test('references stay collapsed with safe external links and no implied clinical validation', () => {
  for (const [index] of chapters.entries()) {
    const html = clinicalNotesHTML(index)
    assert.doesNotMatch(html, /<details\s+open|undefined|<script|<iframe/)
    assert.match(html, /Rationale &amp; sources/)
    assert.match(html, /Proposed practice/)
    assert.match(html, /No clinical outcomes have been established/)
    assert.match(html, /Suitability &amp; access/)
    const links = [...html.matchAll(/<a\b[^>]*>/g)]
    assert.equal(links.length, clinicalChapters[index].sources.length + 1)
    links.forEach(([link]) => assert.match(link, /target="_blank" rel="noopener noreferrer"/))
    assert.match(html, /opens in a new tab/)
  }
})

test('map and game menu share notes without replacing Play or modifying game scoring', async () => {
  const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')
  const [map, menu, index, preview, css] = await Promise.all([
    read('src/journey-map.js'), read('ui-preview-controls.js'), read('index.html'), read('map-preview.html'), read('src/clinical-notes.css'),
  ])
  assert.match(map, /clinicalNotesHTML\(chapterIndex, taskId\)/)
  assert.match(map, /class="journey-clinical"[^>]*hidden/)
  assert.match(map, /selected.chapterIndex, selected.id/)
  assert.match(map, /journey-play-step'\).addEventListener\('click', \(\) => start\(selected\)/)
  assert.match(map, /event.key === 'Escape' && !clinicalPanel.hidden/)
  assert.match(menu, /clinicalNotesHTML\(chapter.number - 1\)/)
  assert.match(menu, /addEventListener\('toggle', \(\) => menuMotion.refresh\(\), true\)/)
  for (const entry of [index, preview]) assert.match(entry, /src\/clinical-notes.css/)
  assert.match(css, /overflow-y: auto/)
  assert.match(css, /\.journey-clinical\[hidden\]/)
})
