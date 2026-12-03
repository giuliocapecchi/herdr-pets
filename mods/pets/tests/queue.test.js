import { test } from "node:test";
import assert from "node:assert/strict";
import { nextQueue, targetOf, makePuller, RETRY_MS, PULL_TIMEOUT_MS } from "../queue.js";

const T0 = Date.UTC(2026, 11, 4, 9, 0);
const pet = (id) => ({ id, species: "cat", rarity: "common", eyes: "dot", hat: null, shiny: false, name: "Pepper", stats: [45, 6, 20, 30, 12], metAt: "2026-12-04T09:00:00.000Z" });

test("eggs queue in the order they hatch; one that gets a pet or goes leaves the queue", () => {
  let q = nextQueue([], ["t2", "t1"], ["t1", "t2", "t3"]);
  assert.deepEqual(q, ["t2", "t1"]);
  q = nextQueue(q, ["t1", "t3", "t2"], ["t1", "t2", "t3"]);
  assert.deepEqual(q, ["t2", "t1", "t3"]);
  // t2 got its pet, t4 never was an egg here.
  q = nextQueue(q, ["t3", "t1"], ["t1", "t3"]);
  assert.deepEqual(q, ["t1", "t3"]);
});

test("a queued egg keeps its place when its agent stops working (idle, needs you) or another list copy hasn't seen it ready", () => {
  let q = nextQueue([], ["a", "b"], ["a", "b"]);
  q = nextQueue(q, [], ["a", "b"]);
  assert.deepEqual(q, ["a", "b"]);
  q = nextQueue(q, ["b"], ["a", "b", "c"]);
  assert.deepEqual(q, ["a", "b"]);
});

test("a stored queue that isn't a list starts over from the waiting eggs", () => {
  assert.deepEqual(nextQueue({ broken: true }, ["t1"], ["t1"]), ["t1"]);
  assert.deepEqual(nextQueue(null, [], []), []);
});

test("a pulled pet goes to the egg it was asked for, or to the first one still waiting if that egg left", () => {
  assert.equal(targetOf(["t1", "t2"], "t1"), "t1");
  assert.equal(targetOf(["t2", "t3"], "t1"), "t2");
  assert.equal(targetOf([], "t1"), null);
});

function rig(answers) {
  let now = T0;
  const got = [], statuses = [], asked = [];
  let queue = ["t1", "t2"];
  const puller = makePuller({
    pull: async () => { asked.push(now); return answers.shift(); },
    now: () => now,
    onPet: (address, p) => { got.push([address, p.id]); queue = queue.filter((a) => a !== address); },
    onStatus: (s) => statuses.push(s.kind),
  });
  return { puller, got, statuses, asked, tick: () => puller.tick(() => queue), at: (ms) => { now = ms; }, setQueue: (q) => { queue = q; } };
}

test("a ready pull hatches the first egg, then the next waits for the time the server gave", async () => {
  const next = new Date(T0 + 120_000).toISOString();
  const r = rig([{ ok: true, pet: pet("a"), pulls: { ready: false, next } }, { ok: true, pet: pet("b"), pulls: { ready: false, next: null } }]);
  assert.equal(await r.tick(), true);
  assert.deepEqual(r.got, [["t1", "a"]]);
  r.at(T0 + 119_000);
  assert.equal(await r.tick(), false);
  r.at(T0 + 120_000);
  assert.equal(await r.tick(), true);
  assert.deepEqual(r.got, [["t1", "a"], ["t2", "b"]]);
  assert.equal(r.asked.length, 2);
});

test("with more packs in the pile, the next egg hatches straight away instead of waiting for the refill", async () => {
  const refill = new Date(T0 + 120_000).toISOString();
  const r = rig([{ ok: true, pet: pet("a"), pulls: { ready: true, stock: 2, next: refill } }, { ok: true, pet: pet("b"), pulls: { ready: true, stock: 1, next: refill } }]);
  assert.equal(await r.tick(), true);
  assert.equal(await r.tick(), true);
  assert.deepEqual(r.got, [["t1", "a"], ["t2", "b"]]);
  assert.deepEqual(r.asked, [T0, T0]);
});

test("no pull: the egg stays queued and the puller waits until the server's next", async () => {
  const next = new Date(T0 + 90_000).toISOString();
  const r = rig([{ ok: false, kind: "wait", next }, { ok: true, pet: pet("a"), pulls: { next: null } }]);
  await r.tick();
  assert.deepEqual(r.got, []);
  assert.equal(r.puller.status().kind, "wait");
  assert.equal(r.puller.status().next, next);
  r.at(T0 + 89_999); await r.tick();
  assert.equal(r.asked.length, 1);
  r.at(T0 + 90_000); await r.tick();
  assert.deepEqual(r.got, [["t1", "a"]]);
});

test("server unreachable: the egg stays, the error is reported once, and it retries by itself", async () => {
  const r = rig([{ ok: false, kind: "unreachable", message: "connection refused" }, { ok: false, kind: "unreachable", message: "connection refused" }, { ok: true, pet: pet("a"), pulls: { next: null } }]);
  await r.tick();
  assert.equal(r.puller.status().kind, "unreachable");
  r.at(T0 + RETRY_MS.unreachable); await r.tick();
  assert.deepEqual(r.statuses, ["unreachable"]);
  r.at(T0 + 2 * RETRY_MS.unreachable); await r.tick();
  assert.deepEqual(r.got, [["t1", "a"]]);
  assert.deepEqual(r.statuses, ["unreachable", "ok"]);
});

test("a revoked token and an unanswered question wait longer, never hatch a local pet", async () => {
  const r = rig([{ ok: false, kind: "token", message: "revoked" }, { ok: false, kind: "question", message: "answer first" }]);
  await r.tick();
  assert.equal(r.puller.status().kind, "token");
  r.at(T0 + RETRY_MS.token - 1); await r.tick();
  assert.equal(r.asked.length, 1);
  r.at(T0 + RETRY_MS.token); await r.tick();
  assert.equal(r.puller.status().kind, "question");
  assert.deepEqual(r.got, []);
});

test("a pull that arrives after its egg left goes to the next egg in the queue", async () => {
  let release;
  const r = rig([]);
  const puller = makePuller({
    pull: () => new Promise((ok) => { release = ok; }),
    now: () => T0,
    onPet: (address, p) => r.got.push([address, p.id]),
  });
  let queue = ["t1", "t2"];
  const pending = puller.tick(() => queue);
  assert.equal(await puller.tick(() => queue), false, "one pull at a time");
  queue = ["t2"];
  release({ ok: true, pet: pet("a"), pulls: { next: null } });
  await pending;
  assert.deepEqual(r.got, [["t2", "a"]]);
});

test("an empty queue asks nothing", async () => {
  const r = rig([]);
  r.setQueue([]);
  assert.equal(await r.tick(), false);
  assert.equal(r.asked.length, 0);
});

test("a pull with no answer doesn't block the queue: after the timeout it's reported unreachable and tried again", async () => {
  let now = T0, calls = 0, late;
  const statuses = [], got = [];
  const puller = makePuller({
    pull: () => { calls++; return calls === 1 ? new Promise((ok) => { late = ok; }) : Promise.resolve({ ok: true, pet: pet("b"), pulls: { next: null } }); },
    now: () => now,
    onPet: (a, p) => got.push([a, p.id]),
    onStatus: (s) => statuses.push(s.kind),
  });
  let queue = ["t1", "t2"];
  puller.tick(() => queue);
  now = T0 + PULL_TIMEOUT_MS - 1;
  assert.equal(await puller.tick(() => queue), false);
  assert.equal(calls, 1);
  now = T0 + PULL_TIMEOUT_MS;
  assert.equal(await puller.tick(() => queue), false);
  assert.equal(puller.status().kind, "unreachable");
  assert.deepEqual(statuses, ["unreachable"]);
  now += RETRY_MS.unreachable;
  assert.equal(await puller.tick(() => queue), true);
  assert.deepEqual(got, [["t1", "b"]]);
  // The hung pull answers at last: the pull was spent, its pet goes to the next egg.
  queue = ["t2"];
  late({ ok: true, pet: pet("a"), pulls: { next: null } });
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(got, [["t1", "b"], ["t2", "a"]]);
});
