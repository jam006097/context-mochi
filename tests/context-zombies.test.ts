// Mod-level tests. Run with `claude plugin test` from the plugin directory.
import { expect, mock, test } from 'claude-code/testing'

const BAND = {
  plugin: 'context-zombies',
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

const zombiesIn = (text: string) => (text.match(/🧟/g) ?? []).length
const hordeText = async (ui: any) => (await ui.find({ type: 'Text', text: /🧟/ }))?.children?.join('') ?? ''

test('no zombies before the first request', async ($, on) => {
  stubModel(on)
  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ type: 'Text', text: /🧟/ })).toBeUndefined()
})

test('half the context brings half the horde', { options: { full_at_tokens: 400_000 } }, async ($, on) => {
  const model = stubModel(on)
  model.usage = usageOf(200_000)
  await step($)
  const ui = await $.ui.mount(BAND)
  expect(zombiesIn(await hordeText(ui))).toBe(6)
  expect(await ui.find({ type: 'Text', text: /50% 200k\/400k/ })).toBeDefined()
})

test('a subagent request does not change the horde', { options: { full_at_tokens: 400_000 } }, async ($, on) => {
  const model = stubModel(on)
  model.usage = usageOf(100_000)
  await step($)
  model.usage = usageOf(380_000)
  await step($, { agentId: 'sub-1' })
  const ui = await $.ui.mount(BAND)
  expect(zombiesIn(await hordeText(ui))).toBe(3)
})

test('the model reply passes through unchanged', async ($, on) => {
  stubModel(on)
  const result = await step($)
  expect(result.answer).toBe('ok')
})

test('/clear wipes out the horde', async ($, on) => {
  const model = stubModel(on)
  on('classic.SessionStart', () => ({}))
  model.usage = usageOf(300_000)
  await step($)
  await $.classic.SessionStart({ source: 'clear' })
  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ type: 'Text', text: /🧟/ })).toBeUndefined()
})

test('the crowd wanders about as time passes', async ($, on) => {
  const model = stubModel(on)
  const clock = mock.clock(on)
  on('session.start', () => ({ cwd: '/work' }))
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  model.usage = usageOf(160_000)
  await step($)
  const ui = await $.ui.mount(BAND)
  const before = await hordeText(ui)
  await clock.advance(2000)
  const after = await hordeText(ui)
  expect(after).not.toBe(before)
})

test('the terminal draws the horde as pixel art', { options: { full_at_tokens: 400_000 } }, async ($, on) => {
  const model = stubModel(on)
  model.usage = usageOf(200_000)
  await step($)
  const ui = await $.ui.mount(TERMINAL)
  const raster = await ui.find({ type: 'Raster' })
  expect(raster).toBeDefined()
  expect(raster.props.rows).toBe(2)
  expect(await ui.find({ type: 'Text', text: /50% 200k\/400k/ })).toBeDefined()
})

test('the pixel zombies shamble as time passes', async ($, on) => {
  const model = stubModel(on)
  const clock = mock.clock(on)
  on('session.start', () => ({ cwd: '/work' }))
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  model.usage = usageOf(160_000)
  await step($)
  const ui = await $.ui.mount(TERMINAL)
  const before = (await ui.find({ type: 'Raster' })).props.cells
  await clock.advance(2000)
  const after = (await ui.find({ type: 'Raster' })).props.cells
  expect(after).not.toBe(before)
})

test('at the configured limit the label turns red', { options: { full_at_tokens: 100_000 } }, async ($, on) => {
  const model = stubModel(on)
  model.usage = usageOf(100_000)
  await step($)
  const ui = await $.ui.mount(BAND)
  expect(zombiesIn(await hordeText(ui))).toBe(12)
  const label = await ui.find({ type: 'Text', text: /100%/ })
  expect(label.props.color).toBe('red')
})

test('a 1M model counts against its 1M window', async ($, on) => {
  const model = stubModel(on)
  model.usage = usageOf(117_000)
  await step($, { model: 'claude-opus-5-5[1m]' })
  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ type: 'Text', text: /^11% 117k\/1M$/ })).toBeDefined()
})
