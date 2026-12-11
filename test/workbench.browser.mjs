import assert from 'node:assert/strict'
import test from 'node:test'
import { chromium, eventually } from './chromium.mjs'

test('built workbench exercises native input, mutation observation, layout, and normal delivery', {
  timeout: 45000
}, async t => {
  const browser = await chromium({ output: true })
  t.after(() => browser.close())
  const page = await browser.open()
  const run = expression => page.evaluate(expression)
  t.diagnostic(browser.version.product)

  assert.deepEqual(await run(`[
    document.querySelectorAll('[data-lane]').length,
    document.querySelectorAll('[data-card]').length,
    new URL(location.href).hostname,
    typeof MutationObserver,
    document.querySelector('[data-frame]').clientHeight > 300
  ]`), [3, 12, '127.0.0.1', 'function', true])

  await run(`document.querySelector('[data-card="credits"] [data-note]').focus()`)
  await page.call('Input.insertText', { text: '核对材料出处' })
  await run(`document.querySelector('[data-revision="quote-copy"] [data-action="apply"]').click()`)
  await eventually(() => run(`document.querySelector('[data-current]').dataset.revisionId === 'quote-copy'
    && document.querySelector('[data-current]').dataset.busy === 'false'`))
  assert.equal(await run(`document.querySelector('[data-card="credits"] [data-note]').value`),
    '核对材料出处')
  assert.match(await run(`document.querySelector('[data-card="coordinates"] [data-copy]').textContent`),
    /四号标尺/)
  assert.equal(await run(`document.querySelector('[data-metric="records"] dd').textContent`), '1')

  await run(`document.querySelector('[data-action="verify-press"]').click()`)
  assert.match(await run(`document.querySelector('[data-result="approval"]').textContent`), /可交印/)
  await run(`document.querySelector('[data-action="reset"]').click()
    document.querySelector('[data-field="mode"]').value = 'rebuild'
    document.querySelector('[data-revision="quote-copy"] [data-action="apply"]').click()`)
  await eventually(() => run(`document.querySelector('[data-current]').dataset.revisionId === 'quote-copy'
    && document.querySelector('[data-current]').dataset.busy === 'false'`))
  assert.equal(await run(`document.querySelector('[data-metric="added"] dd').textContent`), '4')
  assert.match(await run(`document.querySelector('[data-pane="report"]').textContent`), /整页重建/)
  assert.equal(await run(`document.querySelector('[data-card="credits"] [data-note]').value`), '')
})

test('card retype keeps generic editorial state and requires re-signing the new kind', {
  timeout: 45000
}, async t => {
  const browser = await chromium({ output: true })
  t.after(() => browser.close())
  const page = await browser.open()
  const run = expression => page.evaluate(expression)
  t.diagnostic(browser.version.product)

  await run(`document.querySelector('[data-card="glossary"] [data-note]').focus()`)
  await page.call('Input.insertText', { text: '换型前核对术语' })
  await run(`document.querySelector('[data-card="glossary"] [data-read]').click()`)
  await run(`document.querySelector('[data-card="glossary"] [data-action="approve-card"]').click()`)

  await run(`document.querySelector('[data-revision="convert-card"] [data-action="apply"]').click()`)
  await eventually(() => run(`document.querySelector('[data-current]').dataset.revisionId === 'convert-card'
    && document.querySelector('[data-current]').dataset.busy === 'false'`))

  assert.equal(await run(`document.querySelector('[data-card="glossary"]').dataset.kind`), 'table')
  assert.equal(await run(`document.querySelector('[data-card="glossary"] [data-note]').value`),
    '换型前核对术语')
  assert.equal(await run(`document.querySelector('[data-card="glossary"] [data-read]').checked`), true)
  assert.equal(await run(`document.querySelectorAll('[data-card="glossary"] [data-row-check]:checked').length`), 0)
  assert.equal(await run(`document.querySelector('[data-card="glossary"] [data-table-window]').scrollLeft`), 0)
  assert.equal(await run(`document.querySelector('[data-metric="notes"] dd').textContent`), '0')
  assert.equal(await run(`document.querySelector('[data-metric="read"] dd').textContent`), '0')

  await run(`document.querySelector('[data-action="verify-press"]').click()`)
  assert.match(await run(`document.querySelector('[data-result="approval"]').textContent`), /须复核/)
  const stale = await run(`document.querySelector('[data-signoff="glossary"]').textContent`)
  assert.match(stale, /待重签/)
  assert.match(stale, /旧凭证 · 文字 · 初校 · 签于 opening/)

  await run(`document.querySelector('[data-card="glossary"] [data-action="approve-card"]').click()`)
  await run(`document.querySelector('[data-action="verify-press"]').click()`)
  assert.match(await run(`document.querySelector('[data-result="approval"]').textContent`), /可交印/)
  assert.match(await run(`document.querySelector('[data-signoff="glossary"]').textContent`), /签核有效/)
})
