import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rowFilter, allHidden, spaceFilter } from '../row-visibility.js';

const source = { mod: 'spaces-fixture', key: 'fixture.folded' };
const block = { id: 'spaces', content: { mod: source.mod } };
const layout = { children: [block] };
const agents = [{ address: 't1', pinned: true }, { address: 'remote/t2' }, { address: 'other/t3' }];
const visible = (config, tree, value) => agents.filter(rowFilter(config, tree, () => value) ?? (() => true));

test('visibility is opt-in; a hidden or inactive source cannot hide agents', () => {
  assert.deepEqual(visible(undefined, layout, [null]), agents);
  assert.deepEqual(visible(source, { children: [{ ...block, hidden: true }] }, [null]), agents);
  assert.deepEqual(visible(source, { type: 'stack', active: 'other', children: [block, { id: 'other' }] }, [null]), agents);
});

test('a visible source hides rows on only the folded machines, including pinned rows', () => {
  assert.deepEqual(visible(source, layout, [null]), [agents[1], agents[2]]);
  assert.deepEqual(visible(source, { floating: [block] }, ['remote']), [agents[0], agents[2]]);
  assert.deepEqual(visible(source, layout, []), agents);
});

test('a remote helper is hidden by its own machine, not its parent’s', () => {
  const helper = { address: 'remote/t4', parent: agents[0].address };
  assert.deepEqual([agents[0], helper].filter(rowFilter(source, layout, () => ['remote'])), [agents[0]]);
  assert.deepEqual([agents[0], helper].filter(rowFilter(source, layout, () => [null])), [helper]);
});

test('malformed input does not hide rows', () => {
  assert.deepEqual(visible(source, layout, 'remote'), agents);
  assert.deepEqual(visible(source, layout, [null, 42]), agents);
  assert.deepEqual(visible({ key: source.key }, layout, [null]), agents);
});

test('allHidden is true only when a filter hides every agent there is', () => {
  const filter = rowFilter(source, layout, () => [null, 'remote', 'other']);
  assert.equal(allHidden(agents, filter), true);
  assert.equal(allHidden(agents, rowFilter(source, layout, () => ['remote'])), false);
  assert.equal(allHidden([], filter), false);
  assert.equal(allHidden(agents, null), false);
});

const spaces = { mod: 'spaces-fixture', key: 'fixture.spaces' };
const crew = [
  { address: 't1', space: 's1' },
  { address: 'remote/t2', space: 'remote/s2' },
  { address: 't3', space: 's3', focused: true },
  { address: 't4', space: 's4', status: 'blocked' },
  { address: 't5', space: 's5' },
];
const inSpaces = (value, all = [], tree = layout) => crew.filter(spaceFilter(spaces, tree, () => value, all) ?? (() => true)).map((a) => a.address);

test('space visibility is opt-in: no list, a bad list or a hidden source shows every agent', () => {
  const everyone = crew.map((a) => a.address);
  assert.equal(spaceFilter(undefined, layout, () => ['s1']), null);
  assert.deepEqual(inSpaces(null), everyone);
  assert.deepEqual(inSpaces('s1'), everyone);
  assert.deepEqual(inSpaces(['s1', 42]), everyone);
  assert.deepEqual(inSpaces(['s1'], [], { children: [{ ...block, hidden: true }] }), everyone);
});

test('only agents in the listed spaces, plus the focused one and those that need you', () => {
  assert.deepEqual(inSpaces(['s1', 'remote/s2']), ['t1', 'remote/t2', 't3', 't4']);
  assert.deepEqual(inSpaces([]), ['t3', 't4']);
});

test('an agent whose helper, at any depth, is blocked or failed stays', () => {
  const all = [{ address: 'h1', parent: 't5' }, { address: 'h2', parent: 'h1', status: 'error' }];
  assert.deepEqual(inSpaces([], all), ['t3', 't4', 't5']);
});

test('with a part, only a shown block drawing that part counts: a stale list cannot linger', () => {
  const parts = { ...spaces, part: 'spaces' };
  const tree = (part, hidden = false) => ({ children: [{ id: 'top', content: { mod: spaces.mod, props: { part: 'top' } } }, { id: 'list', hidden, content: { mod: spaces.mod, props: { part } } }] });
  const filtered = (t) => crew.filter(spaceFilter(parts, t, () => ['s1']) ?? (() => true)).map((a) => a.address);
  assert.deepEqual(filtered(tree('spaces')), ['t1', 't3', 't4']);
  assert.deepEqual(filtered(tree('spaces', true)), crew.map((a) => a.address));
  assert.deepEqual(filtered(tree('agents')), crew.map((a) => a.address));
  assert.equal(spaceFilter({ ...spaces, part: 7 }, layout, () => ['s1']), null);
});
