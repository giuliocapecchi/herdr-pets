import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rowFilter, allHidden } from '../row-visibility.js';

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
