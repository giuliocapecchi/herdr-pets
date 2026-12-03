// Server mode (optional): a Herdr Pets server draws the pets, at the pace it decides, and keeps the
// collection; collection.json becomes a copy of it. Set with the palette's "Pets: connect to a
// server" (an address and a personal token, kept in Herdr's shared state: localStorage is one per
// mod and props, and the dialog and every list copy have their own props); without it the mod
// rolls locally as always. Only the token goes to the server: agent, space and terminal names stay
// here. Pure: fetch and the file functions come in, so node tests use stand-ins.
import { validPet } from "./roll.js";
import { parseCollection, MAX_BYTES, utf8Length } from "./collection.js";

// Shared state: { url, token }, read by every copy (the dialog writes it, the lists read it).
export const SERVER_KEY = "pets.server";
// Shared state: pet id -> { agent, place }, which agent a pulled pet went to, on this machine only.
export const WHERE_KEY = "pets.server.where";
export const BACKUP_PATH = "data/pets/collection.before-server.json";

export function checkSettings(url, token) {
  const u = String(url ?? "").trim().replace(/\/+$/, "");
  const t = String(token ?? "").trim();
  // The token goes in every request: in clear (http) only to this computer, for a local server.
  const local = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/.test(u);
  if (!/^https:\/\/[^\s/]+/.test(u) && !local) throw new Error("the server address must start with https:// (http:// only for localhost)");
  if (!t) throw new Error("the token is missing: make one on the Pets page (Collega Herdr)");
  return { url: u, token: t };
}

// The saved settings (the SERVER_KEY shared value), or null for local mode.
export function readSettings(value) {
  return value && typeof value.url === "string" && value.url && typeof value.token === "string" && value.token
    ? { url: value.url, token: value.token } : null;
}

const serverPet = (p) => validPet(p) && typeof p.id === "string" && typeof p.metAt === "string" && !Number.isNaN(Date.parse(p.metAt));

// Every answer as { ok: true, ... } or { ok: false, kind, message }: kind is wait (with next),
// question (answer on the page first), token (revoked or wrong), unreachable or server.
export function makeClient({ url, token, fetch }) {
  async function call(method, path) {
    let res, body;
    try {
      res = await fetch(`${url}${path}`, { method, headers: { authorization: `Bearer ${token}` } });
    } catch (e) {
      return { ok: false, kind: "unreachable", message: `Pets server not reachable (${e?.message ?? e})` };
    }
    try { body = await res.json(); } catch { body = null; }
    const said = typeof body?.error === "string" ? body.error : `HTTP ${res.status}`;
    if (res.status === 429 && typeof body?.pulls?.next === "string") return { ok: false, kind: "wait", next: body.pulls.next };
    if (res.status === 409 && body?.question) return { ok: false, kind: "question", message: said };
    if (res.status === 401) return { ok: false, kind: "token", message: said };
    if (!res.ok || !body) return { ok: false, kind: "server", message: `Pets server error ${res.status}: ${said}` };
    return { ok: true, body };
  }
  return {
    async pull() {
      const r = await call("POST", "/api/herdr/pull");
      if (!r.ok) return r;
      if (!serverPet(r.body.pet)) return { ok: false, kind: "server", message: "the Pets server answered a pull without a valid pet" };
      return { ok: true, pet: r.body.pet, pulls: r.body.pulls ?? {} };
    },
    async collection() {
      const r = await call("GET", "/api/herdr/collection");
      if (!r.ok) return r;
      const b = r.body;
      if (b.v !== 1 || !Array.isArray(b.pets) || !b.pets.every(serverPet)) return { ok: false, kind: "server", message: "the Pets server sent a collection this mod can't read" };
      return { ok: true, question: b.question === true, pulls: b.pulls ?? {}, pets: b.pets };
    },
  };
}

// The server's pets as a collection file: the game fields from the server, agent and place from
// this machine (the where map, else the entry already in the local file), else empty.
export function mergeCollection(pets, localText, where) {
  let local = [];
  // An unreadable old file has no agent names to keep. The first overwrite backs it up; said either way.
  try { local = parseCollection(localText).pets; } catch (e) { console.warn(`pets: the local collection.json isn't readable (${e.message}); it is replaced by the server's copy`); }
  const byId = new Map(local.map((e) => [e.id, e]));
  return { v: 1, pets: pets.map((p) => {
    const w = where?.[p.id] ?? byId.get(p.id);
    return { id: p.id, species: p.species, rarity: p.rarity, eyes: p.eyes, hat: p.hat, shiny: p.shiny, name: p.name,
      stats: [...p.stats], agent: w?.agent ?? "", place: w?.place ?? "", metAt: p.metAt };
  }) };
}

// Brings the local file in line with the server. While the person hasn't answered the question on
// the page, the file is left alone (it may be the collection they are about to import). The first
// time it is overwritten, the old file is kept once at backupPath. current() says whether these
// settings are still the saved ones: an answer that comes after a change of server or token, or a
// disconnect, writes nothing (kind stale).
export async function syncCollection({ client, read, write, path, backupPath, where, current = () => true }) {
  const r = await client.collection();
  if (!r.ok) return r;
  if (!current()) return { ok: false, kind: "stale", message: "the server settings changed during the sync" };
  if (r.question) return { ok: false, kind: "question", message: "answer the question on the Pets page first", pulls: r.pulls };
  const text = await read(path);
  const next = JSON.stringify(mergeCollection(r.pets, text, where));
  if (next === text) return { ok: true, count: r.pets.length, pulls: r.pulls };
  if (utf8Length(next) > MAX_BYTES) {
    return { ok: false, kind: "server", message: `the server's collection (${r.pets.length} pets) is bigger than the 1 MiB Herdr can read back: collection.json is left as it is` };
  }
  if (!current()) return { ok: false, kind: "stale", message: "the server settings changed during the sync" };
  if (text !== null && (await read(backupPath)) === null) await write(backupPath, text, null);
  await write(path, next, text);
  return { ok: true, count: r.pets.length, pulls: r.pulls };
}
