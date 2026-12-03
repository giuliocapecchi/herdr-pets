import { test } from "node:test";
import assert from "node:assert/strict";
import { checkSettings, readSettings, makeClient, mergeCollection, syncCollection } from "../server.js";
import { parseCollection, MAX_BYTES } from "../collection.js";

const pet = (id, over = {}) => ({ id, species: "cat", rarity: "common", eyes: "dot", hat: null, shiny: false, name: "Pepper", stats: [45, 6, 20, 30, 12], metAt: "2026-12-04T09:00:00.000Z", ...over });
const answer = (status, body) => ({ status, ok: status >= 200 && status < 300, url: "", text: async () => JSON.stringify(body), json: async () => body });

function fakeFetch(...replies) {
  const calls = [];
  const fetch = async (url, opts = {}) => {
    calls.push({ url, ...opts });
    const r = replies.shift();
    if (r instanceof Error) throw r;
    return r;
  };
  return { fetch, calls };
}

test("settings: an https URL without the trailing slash and a token; anything else is refused with the reason", () => {
  assert.deepEqual(checkSettings(" https://example.test/pets/ ", " pets_abc "), { url: "https://example.test/pets", token: "pets_abc" });
  assert.throws(() => checkSettings("example.test", "t"), /https/);
  assert.throws(() => checkSettings("ftp://example.test", "t"), /https/);
  assert.throws(() => checkSettings("https://example.test", " "), /token/);
});

test("plain http only to this computer: the token never crosses the network in clear", () => {
  assert.throws(() => checkSettings("http://pets.example.test", "pets_t"), /https/);
  assert.throws(() => checkSettings("http://localhost.example.test", "pets_t"), /https/);
  assert.deepEqual(checkSettings("http://localhost:3000/pets", "pets_t"), { url: "http://localhost:3000/pets", token: "pets_t" });
  assert.equal(checkSettings("http://127.0.0.1:3000", "pets_t").url, "http://127.0.0.1:3000");
});

test("no setting means local mode, exactly as before; the setting is one shared value every list copy reads", () => {
  assert.equal(readSettings(undefined), null);
  assert.equal(readSettings(null), null);
  assert.equal(readSettings({ url: "https://x.test" }), null);
  assert.equal(readSettings("https://x.test"), null);
  assert.deepEqual(readSettings({ url: "https://x.test", token: "pets_t" }), { url: "https://x.test", token: "pets_t" });
});

test("a pull sends only the token: no body, no agent, workspace or terminal", async () => {
  const f = fakeFetch(answer(200, { pet: pet("a"), pulls: { ready: false, next: "2026-12-04T09:02:00.000Z" } }));
  const r = await makeClient({ url: "https://x.test", token: "pets_t", fetch: f.fetch }).pull();
  assert.equal(r.ok, true);
  assert.equal(r.pet.id, "a");
  assert.deepEqual(f.calls, [{ url: "https://x.test/api/herdr/pull", method: "POST", headers: { authorization: "Bearer pets_t" } }]);
});

test("each refusal becomes a kind the puller understands", async () => {
  const c = (reply) => makeClient({ url: "https://x.test", token: "t", fetch: fakeFetch(reply).fetch }).pull();
  assert.deepEqual(await c(answer(429, { error: "wait", pulls: { next: "2026-12-04T09:02:00.000Z" } })), { ok: false, kind: "wait", next: "2026-12-04T09:02:00.000Z" });
  assert.equal((await c(answer(409, { error: "Prima rispondi", question: true }))).kind, "question");
  assert.equal((await c(answer(401, { error: "Token revocato" }))).kind, "token");
  assert.match((await c(answer(401, { error: "Token revocato" }))).message, /Token revocato/);
  const down = await c(new Error("connect ECONNREFUSED"));
  assert.equal(down.kind, "unreachable");
  assert.match(down.message, /ECONNREFUSED/);
  const broken = await c(answer(500, { error: "boom" }));
  assert.equal(broken.kind, "server");
  assert.match(broken.message, /500/);
  // A 200 whose pet isn't a pet is the server's fault, never a pet.
  assert.equal((await c(answer(200, { pet: { species: "unicorn" } }))).kind, "server");
});

test("the server's pets become the local file; agent and place stay from this machine, by pet id", () => {
  const local = JSON.stringify({ v: 1, pets: [{ ...pet("a"), agent: "Claude Code", place: "work" }, { ...pet("old"), agent: "Codex", place: "x" }] });
  const col = mergeCollection([pet("a"), pet("b")], local, { b: { agent: "pi", place: "home" } });
  assert.deepEqual(col.pets.map((p) => [p.id, p.agent, p.place]), [["a", "Claude Code", "work"], ["b", "pi", "home"]]);
  assert.equal(parseCollection(JSON.stringify(col)).bad, 0);
});

function disk(files) {
  const writes = [];
  return {
    files, writes,
    read: async (p) => files[p] ?? null,
    write: async (p, text, expected) => {
      if ((files[p] ?? null) !== (expected ?? null)) throw new Error("changed meanwhile");
      files[p] = text; writes.push(p);
    },
  };
}
const PATH = "c.json", BACKUP = "c.before-server.json";

test("while the question on the page waits, the local file isn't touched", async () => {
  const d = disk({ [PATH]: '{"v":1,"pets":[]}' });
  const client = makeClient({ url: "https://x.test", token: "t", fetch: fakeFetch(answer(200, { v: 1, question: true, pulls: {}, pets: [] })).fetch });
  const r = await syncCollection({ client, read: d.read, write: d.write, path: PATH, backupPath: BACKUP, where: {} });
  assert.equal(r.kind, "question");
  assert.deepEqual(d.writes, []);
});

test("the first sync keeps a copy of the old file, once; then the file is the server's", async () => {
  const old = JSON.stringify({ v: 1, pets: [{ ...pet("mine"), agent: "Claude Code", place: "w" }] });
  const d = disk({ [PATH]: old });
  const reply = () => answer(200, { v: 1, question: false, pulls: { ready: true, next: null }, pets: [pet("s1")] });
  const client = makeClient({ url: "https://x.test", token: "t", fetch: fakeFetch(reply(), reply()).fetch });
  const r = await syncCollection({ client, read: d.read, write: d.write, path: PATH, backupPath: BACKUP, where: {} });
  assert.equal(r.ok, true);
  assert.equal(d.files[BACKUP], old);
  assert.deepEqual(JSON.parse(d.files[PATH]).pets.map((p) => p.id), ["s1"]);
  await syncCollection({ client, read: d.read, write: d.write, path: PATH, backupPath: BACKUP, where: {} });
  assert.equal(d.files[BACKUP], old, "the copy is never overwritten");
});

test("a sync that can't reach the server changes nothing and says why", async () => {
  const d = disk({ [PATH]: "x" });
  const client = makeClient({ url: "https://x.test", token: "t", fetch: fakeFetch(new Error("offline")).fetch });
  const r = await syncCollection({ client, read: d.read, write: d.write, path: PATH, backupPath: BACKUP, where: {} });
  assert.equal(r.kind, "unreachable");
  assert.deepEqual(d.writes, []);
});

test("a file already equal to the server's isn't backed up nor written", async () => {
  const same = JSON.stringify(mergeCollection([pet("s1")], null, {}));
  const d = disk({ [PATH]: same });
  const client = makeClient({ url: "https://x.test", token: "t", fetch: fakeFetch(answer(200, { v: 1, question: false, pulls: {}, pets: [pet("s1")] })).fetch });
  const r = await syncCollection({ client, read: d.read, write: d.write, path: PATH, backupPath: BACKUP, where: {} });
  assert.equal(r.ok, true);
  assert.deepEqual(d.writes, []);
});

test("an answer for settings that were changed or removed meanwhile writes nothing", async () => {
  const d = disk({ [PATH]: '{"v":1,"pets":[]}' });
  const client = makeClient({ url: "https://x.test", token: "t", fetch: fakeFetch(answer(200, { v: 1, question: false, pulls: {}, pets: [pet("s1")] })).fetch });
  const r = await syncCollection({ client, read: d.read, write: d.write, path: PATH, backupPath: BACKUP, where: {}, current: () => false });
  assert.equal(r.ok, false);
  assert.equal(r.kind, "stale");
  assert.deepEqual(d.writes, []);
});

test("a server collection too big for Herdr to read back is refused, the local file stays", async () => {
  const many = Array.from({ length: Math.ceil(MAX_BYTES / 100) }, (_, i) => pet(`p${i}`));
  const d = disk({ [PATH]: '{"v":1,"pets":[]}' });
  const client = makeClient({ url: "https://x.test", token: "t", fetch: fakeFetch(answer(200, { v: 1, question: false, pulls: {}, pets: many })).fetch });
  const r = await syncCollection({ client, read: d.read, write: d.write, path: PATH, backupPath: BACKUP, where: {} });
  assert.equal(r.ok, false);
  assert.equal(r.kind, "server");
  assert.match(r.message, /1 MiB/);
  assert.deepEqual(d.writes, []);
});
