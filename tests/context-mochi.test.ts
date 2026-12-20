// Mod-level tests. Run with `claude plugin test` from the plugin directory.
import { expect, mock, test } from 'claude-code/testing'

const BAND = {
  plugin: 'context-mochi',
  component: 'AbovePrompt',
  requestId: 'above-prompt',
  viewport: { columns: 100, rows: 30 },
  props: {},
  surface: 'desktop',
} as const

const TERMINAL = { ...BAND, surface: 'terminal' } as const

type Usage = {
  input_tokens: number
  output_tokens: number
  cache_read_input_tokens: number
  cache_creation_input_tokens: number
}

const usageOf = (contextTokens: number): Usage => ({
  input_tokens: 0,
  output_tokens: 50,
  cache_read_input_tokens: contextTokens,
  cache_creation_input_tokens: 0,
})

// Answer every model request with the usage the test sets.
function stubModel(on: any) {
  const box = { usage: usageOf(0) }
  on('turn.step', async function* ($: any, e: any) {
    yield { kind: 'text', index: 0, text: 'ok' }
    return { turnId: e.turnId, index: e.index, answer: 'ok', toolUses: [], stopReason: 'end_turn', usage: box.usage }
  })
  return box
}

async function step($: any, extra: Record<string, unknown> = {}) {
  const stream = $.turn.step({ turnId: 't', index: 0, model: 'claude-test', messageCount: 1, ...extra })
  let s = await stream.next()
  while (s.done !== true) s = await stream.next()
  return s.value
}

const mochiIn = (text: string) => (text.match(/🍡/g) ?? []).length
const mochiText = async (ui: any) => (await ui.find({ type: 'Text', text: /🍡/ }))?.children?.join('') ?? ''
const noMochi = async (ui: any) => expect(await ui.find({ type: 'Text', text: /🍡/ })).toBeUndefined()

// One main-conversation request that leaves `contextTokens` in the context.
async function fillTo($: any, model: { usage: Usage }, contextTokens: number, extra: Record<string, unknown> = {}) {
  model.usage = usageOf(contextTokens)
  await step($, extra)
}

async function startSession($: any, on: any) {
  const clock = mock.clock(on)
  on('session.start', () => ({ cwd: '/work' }))
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  return clock
}

test('no mochi before the first request', async ($, on) => {
  stubModel(on)
  await noMochi(await $.ui.mount(BAND))
})

test('half the context brings half the mochi', { options: { full_at_tokens: 400_000 } }, async ($, on) => {
  await fillTo($, stubModel(on), 200_000)
  const ui = await $.ui.mount(BAND)
  expect(mochiIn(await mochiText(ui))).toBe(6)
  expect(await ui.find({ type: 'Text', text: /50% 200k\/400k/ })).toBeDefined()
})

test('a subagent request does not change the mochi', { options: { full_at_tokens: 400_000 } }, async ($, on) => {
  const model = stubModel(on)
  await fillTo($, model, 100_000)
  await fillTo($, model, 380_000, { agentId: 'sub-1' })
  const ui = await $.ui.mount(BAND)
  expect(mochiIn(await mochiText(ui))).toBe(3)
})

test('the model reply passes through unchanged', async ($, on) => {
  stubModel(on)
  const result = await step($)
  expect(result.answer).toBe('ok')
})

for (const source of ['clear', 'compact']) {
  test(`${source === 'clear' ? '/clear' : 'auto-compaction'} wipes out the mochi`, async ($, on) => {
    const model = stubModel(on)
    on('classic.SessionStart', () => ({}))
    await fillTo($, model, 300_000)
    await $.classic.SessionStart({ source })
    await noMochi(await $.ui.mount(BAND))
  })
}

test('resuming a session keeps the mochi', async ($, on) => {
  const model = stubModel(on)
  on('classic.SessionStart', () => ({}))
  await fillTo($, model, 300_000)
  await $.classic.SessionStart({ source: 'resume' })
  const ui = await $.ui.mount(BAND)
  expect(mochiIn(await mochiText(ui))).not.toBe(0)
})

test('max_mochi sets how many there are when full', { options: { full_at_tokens: 100_000, max_mochi: 4 } }, async ($, on) => {
  await fillTo($, stubModel(on), 100_000)
  const ui = await $.ui.mount(BAND)
  expect(mochiIn(await mochiText(ui))).toBe(4)
})

test('the crowd wanders about as time passes', async ($, on) => {
  const model = stubModel(on)
  const clock = await startSession($, on)
  await fillTo($, model, 160_000)
  const ui = await $.ui.mount(BAND)
  const before = await mochiText(ui)
  await clock.advance(2000)
  const after = await mochiText(ui)
  expect(after).not.toBe(before)
})

test('the terminal draws the mochi as dot art', { options: { full_at_tokens: 400_000 } }, async ($, on) => {
  await fillTo($, stubModel(on), 200_000)
  const ui = await $.ui.mount(TERMINAL)
  const raster = await ui.find({ type: 'Raster' })
  expect(raster).toBeDefined()
  expect(raster.props.rows).toBe(2)
  expect(await ui.find({ type: 'Text', text: /50% 200k\/400k/ })).toBeDefined()
})

test('the dot-art mochi hop as time passes', async ($, on) => {
  const model = stubModel(on)
  const clock = await startSession($, on)
  await fillTo($, model, 160_000)
  const ui = await $.ui.mount(TERMINAL)
  const before = (await ui.find({ type: 'Raster' })).props.cells
  await clock.advance(2000)
  const after = (await ui.find({ type: 'Raster' })).props.cells
  expect(after).not.toBe(before)
})

test('at the configured limit the label turns red', { options: { full_at_tokens: 100_000 } }, async ($, on) => {
  await fillTo($, stubModel(on), 100_000)
  const ui = await $.ui.mount(BAND)
  expect(mochiIn(await mochiText(ui))).toBe(12)
  const label = await ui.find({ type: 'Text', text: /100%/ })
  expect(label.props.color).toBe('red')
})

test('a 1M model counts against its 1M window', async ($, on) => {
  await fillTo($, stubModel(on), 117_000, { model: 'claude-opus-5-5[1m]' })
  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ type: 'Text', text: /^11% 117k\/1M$/ })).toBeDefined()
})
