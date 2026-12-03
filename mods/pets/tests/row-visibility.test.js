import { test } from 'node:test';
import assert from 'node:assert/strict';
import { visibleAgents } from '../row-visibility.js';

const source = { mod: 'spaces-fixture', key: 'fixture.folded' };
const block = { id: 'spaces', content: { mod: source.mod } };
const layout = { children: [block] };
const spaces = [{ id: 'here', machine: null }, { id: 'there', machine: 'remote' }];
const agents = [{ space: 'here', pinned: true }, { space: 'there' }, { space: 'loading' }];
const visible = (config, tree, value) => visibleAgents(agents, spaces, config, tree, () => value);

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

test('malformed input does not hide rows', () => {
  assert.deepEqual(visible(source, layout, 'remote'), agents);
  assert.deepEqual(visible(source, layout, [null, 42]), agents);
  assert.deepEqual(visible({ key: source.key }, layout, [null]), agents);
});
