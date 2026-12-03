// Server mode's eggs (server.js): an egg whose agent has had its prompt waits in a queue until the
// server gives a pull, then hatches, in the order the eggs became ready. Pure: the pull, the clock
// and what to do with a pet come in, so node tests drive it.

// Shared state: the queued agents' addresses, oldest first, so every copy agrees.
export const QUEUE_KEY = "pets.queue";

// How long the puller waits before asking again after each refusal. A wait (429) uses the time
// the server gave instead.
export const RETRY_MS = { unreachable: 30_000, server: 30_000, question: 60_000, token: 300_000 };
// Herdr's fetch has no timeout: a pull with no answer after this is reported unreachable and the
// queue moves on (if it answers later, its pet still goes to the next egg).
export const PULL_TIMEOUT_MS = 30_000;

// The queue after this render. waiting: the eggs ready to hatch now; eggs: every listed agent with
// no pet. A queued egg keeps its place while it is an egg, even when its agent stops working or a
// list copy that started later hasn't seen it ready; new ones join at the end in the order given;
// an egg that got a pet or whose agent went is gone.
export function nextQueue(queue, waiting, eggs) {
  const still = new Set(eggs);
  const kept = Array.isArray(queue) ? queue.filter((a, i) => still.has(a) && queue.indexOf(a) === i) : [];
  const known = new Set(kept);
  return [...kept, ...waiting.filter((a) => !known.has(a) && still.has(a))];
}

// Who gets a pet pulled for `address`: that egg if it's still queued, else the first one waiting
// (the pull is spent either way), else nobody (the pet is still in the collection on the server).
export const targetOf = (queue, address) => (queue.includes(address) ? address : queue[0] ?? null);

// One pull at a time. tick(getQueue) asks for a pull for the first queued egg when the last answer
// allows it; onPet(address, pet) hatches it; onStatus(status) hears each change of kind (ok, wait,
// unreachable, server, token, question), to show an error once. Returns whether a pet came.
export function makePuller({ pull, now = Date.now, onPet, onStatus }) {
  let busy = false, busySince = 0, gen = 0, retryAt = 0, status = { kind: "ok" };
  const set = (s) => {
    const changed = s.kind !== status.kind;
    status = s;
    if (changed) onStatus?.(s);
  };
  return {
    status: () => status,
    retryAt: () => retryAt,
    async tick(getQueue) {
      const first = getQueue()[0];
      if (busy && now() - busySince >= PULL_TIMEOUT_MS) {
        // The pull in flight never answered: say so, and let the next tick ask again.
        busy = false;
        retryAt = now() + RETRY_MS.unreachable;
        set({ kind: "unreachable", message: `no answer from the Pets server in ${PULL_TIMEOUT_MS / 1000} s` });
        return false;
      }
      if (busy || first === undefined || now() < retryAt) return false;
      busy = true;
      busySince = now();
      const mine = ++gen;
      const current = () => busy && gen === mine;
      try {
        const r = await pull();
        if (!current()) {
          // Answered after its timeout: a pet was still spent on the server, so it hatches an egg.
          if (r.ok) { const to = targetOf(getQueue(), first); if (to !== null) onPet(to, r.pet); }
          return false;
        }
        if (r.ok) {
          // Packs pile up on the server: with one still there the next egg asks now, else at the refill.
          const next = r.pulls?.ready || !r.pulls?.next ? now() : Date.parse(r.pulls.next);
          retryAt = Number.isNaN(next) ? now() : next;
          const to = targetOf(getQueue(), first);
          if (to !== null) onPet(to, r.pet);
          set({ kind: "ok" });
          return true;
        }
        const next = r.kind === "wait" ? Date.parse(r.next) : NaN;
        retryAt = Number.isNaN(next) ? now() + (RETRY_MS[r.kind] ?? RETRY_MS.server) : next;
        set(r.kind === "wait" ? { kind: "wait", next: r.next } : { kind: r.kind in RETRY_MS ? r.kind : "server", message: r.message });
        return false;
      } finally {
        if (current()) busy = false;
      }
    },
  };
}
