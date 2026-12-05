import { newGame, applyAction, chooseMove, nextRound, editions, actingSeat } from "./rules.js";

const storeKey = "muddy-pigs:room-v1";
const namespace = "muddy-pigs-farm-v1-";
const randomId = () => crypto.randomUUID();
const newCode = () => String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
export const levels = ["normal", "medium", "hard"];
const scripts = new Map();
export function loadLibrary(file) {
  if (!scripts.has(file))
    scripts.set(
      file,
      new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = new URL(file, document.baseURI).href;
        script.onload = resolve;
        script.onerror = () => {
          script.remove();
          scripts.delete(file);
          reject(Error("network"));
        };
        document.head.append(script);
      }),
    );
  return scripts.get(file);
}
export function savedRoom() {
  try {
    return JSON.parse(sessionStorage.getItem(storeKey));
  } catch {
    return null;
  }
}
function remember(value) {
  try {
    if (value) sessionStorage.setItem(storeKey, JSON.stringify(value));
    else sessionStorage.removeItem(storeKey);
  } catch {}
}
export function publicView(room, id, online) {
  const me = room.seats.findIndex((p) => p.id === id),
    g = room.game;
  return {
    me,
    match: room.match,
    rev: room.rev,
    edition: room.edition || "classic",
    seats: room.seats.map((p) => ({ ...p, online: p.bot || online.has(p.id) })),
    game: g
      ? {
          ...g,
          deck: [],
          deckCount: g.deck.length,
          players: g.players.map((p, i) => ({ ...p, hand: i === me ? p.hand.slice() : [] })),
        }
      : null,
    event: room.event,
  };
}
export function acceptMove(room, id, rev, move) {
  const g = room.game;
  if (!g || room.rev !== rev || room.seats[actingSeat(g)]?.id !== id || !move || typeof move !== "object")
    return false;
  const action = { type: move.type, slot: move.slot };
  if (action.type === "play" && !["rain","bird"].includes(g.players[g.turn].hand[action.slot])) {
    action.owner = move.owner;
    action.index = move.index;
  }
  if (action.type === "defend") action.index = move.index;
  const event = applyAction(g, action);
  if (!event) return false;
  room.event = event;
  room.rev++;
  return true;
}

export class FarmRoom {
  constructor(update, notify) {
    this.update = update;
    this.notify = notify;
    this.links = new Map();
    this.online = new Set();
    this.closed = false;
  }
  async open({ host, name, code, restore, edition = "beauty" }) {
    this.host = host;
    this.name = name;
    this.code = restore?.code || code || newCode();
    this.token = restore?.token || randomId();
    this.id = restore?.id || randomId();
    if (host) {
      this.room = restore?.room || {
        seats: [{ id: this.id, name, bot: false }],
        edition,
        game: null,
        match: 0,
        rev: 0,
        event: null,
      };
      this.vault = restore?.vault || {};
      this.online.add(this.id);
    }
    if (!window.Peer) await loadLibrary("peerjs.min.js");
    for (let attempt = 0; ; attempt++) {
      if (this.closed) throw Error("cancelled");
      try {
        await this.openPeer();
        break;
      } catch (e) {
        if (e.message !== "unavailable-id" || !host || attempt >= 3) throw e;
        this.peer?.destroy();
        if (restore) await new Promise((resolve) => setTimeout(resolve, 900));
        else this.code = newCode();
      }
    }
    if (this.closed) throw Error("cancelled");
    if (host) this.emit();
    else await this.connect();
  }
  openPeer() {
    return new Promise((resolve, reject) => {
      const peer = new window.Peer(
        this.host ? namespace + this.code : undefined,
        window.MUDDY_PIGS_SIGNAL || { secure: true },
      );
      this.peer = peer;
      let ready = false;
      const timer = setTimeout(() => reject(Error("network")), 17000);
      peer.on("open", () => {
        clearTimeout(timer);
        ready = true;
        resolve();
      });
      peer.on("connection", (c) => {
        if (this.host && !this.closed) this.receive(c);
        else c.close();
      });
      peer.on("error", (e) => {
        clearTimeout(timer);
        if (this.closed) return;
        if (!ready) reject(Error(e.type));
        else if (this.joinReject) this.joinReject(Error(e.type));
      });
      peer.on("disconnected", () => {
        const reconnect = () => {
          if (this.closed || !peer.disconnected) return;
          try {
            peer.reconnect();
          } catch {}
          this.signalTimer = setTimeout(reconnect, 3000);
        };
        if (ready && !this.closed) {
          clearTimeout(this.signalTimer);
          this.signalTimer = setTimeout(reconnect, 1200);
        }
      });
    });
  }
  receive(conn) {
    let id = null,
      heartbeat,
      missed = 0;
    const detach = () => {
      clearTimeout(timeout);
      clearInterval(heartbeat);
      if (this.links.get(id) === conn) {
        this.links.delete(id);
        this.online.delete(id);
        this.emit();
      }
    };
    const timeout = setTimeout(() => {
      if (!id) conn.close();
    }, 9000);
    conn.on("data", (msg) => {
      if (this.closed || !msg || typeof msg !== "object") return;
      missed = 0;
      if (!id) {
        if (
          msg.type !== "hello" ||
          typeof msg.name !== "string" ||
          !msg.name.trim() ||
          typeof msg.token !== "string" ||
          !/^[-a-f0-9]{36}$/i.test(msg.token)
        ) {
          conn.send({ error: "invalid" });
          return;
        }
        id = this.vault[msg.token];
        if (!id) {
          if (this.room.game) {
            conn.send({ error: "started" });
            return;
          }
          if (this.room.seats.length >= 4) {
            conn.send({ error: "full" });
            return;
          }
          id = randomId();
          this.vault[msg.token] = id;
          this.room.seats.push({ id, name: msg.name.trim().slice(0, 20), bot: false });
          this.room.rev++;
        }
        const old = this.links.get(id);
        if (old?.open) {
          old.send({ error: "replaced" });
          setTimeout(() => old.close(), 150);
        }
        const seat = this.room.seats.find((s) => s.id === id);
        if (seat?.cover) {
          seat.bot = false;
          delete seat.cover;
          delete seat.level;
          this.room.rev++;
        }
        clearTimeout(timeout);
        this.links.set(id, conn);
        this.online.add(id);
        heartbeat = setInterval(() => {
          if (this.closed || !conn.open || ++missed > 3) {
            detach();
            conn.close();
            return;
          }
          conn.send({ type: "ping" });
        }, 4000);
        this.emit();
        return;
      }
      if (this.links.get(id) !== conn) return;
      if (msg.type === "away") {
        detach();
        conn.close();
        return;
      }
      if (msg.type === "leave") {
        if (!this.room.game) this.remove(id);
        else conn.close();
      } else if (msg.type === "act") {
        if (acceptMove(this.room, id, msg.rev, msg.move)) this.emit();
        else {
          conn.send({ error: "stale" });
          this.send(conn, id);
        }
      }
    });
    conn.on("close", detach);
    conn.on("error", () => {
      detach();
      conn.close();
    });
  }
  connect() {
    return new Promise((resolve, reject) => {
      const c = this.peer.connect(namespace + this.code, { reliable: true, serialization: "json" });
      this.conn = c;
      let joined = false,
        heartbeat,
        missed = 0;
      const fail = (e) => {
        clearTimeout(timer);
        if (this.conn === c) this.joinReject = null;
        reject(e);
      };
      const timer = setTimeout(() => {
        fail(Error("network"));
        c.close();
      }, 16000);
      this.joinReject = fail;
      c.on("open", () => c.send({ type: "hello", name: this.name, token: this.token }));
      c.on("data", (m) => {
        if (this.closed || c !== this.conn || !m) return;
        missed = 0;
        if (m.type === "ping") {
          c.send({ type: "pong" });
          return;
        }
        if (m.error) {
          if (!joined) {
            fail(Error(m.error));
            c.close();
          } else if (["removed", "closed", "replaced"].includes(m.error)) {
            this.close(false);
            this.notify(m.error);
          } else {
            this.busy = false;
            this.notify(m.error);
          }
          return;
        }
        if (!m.view) return;
        if (!joined)
          heartbeat = setInterval(() => {
            if (this.closed || c !== this.conn) {
              clearInterval(heartbeat);
              return;
            }
            if (++missed > 5) {
              clearInterval(heartbeat);
              c.close();
            }
          }, 4500);
        joined = true;
        clearTimeout(timer);
        this.joinReject = null;
        this.id = m.id;
        this.snapshot = m.view;
        this.busy = false;
        this.lost = false;
        this.retries = 0;
        this.save();
        this.update();
        resolve();
      });
      c.on("close", () => {
        clearInterval(heartbeat);
        if (this.closed || c !== this.conn) return;
        if (!joined) {
          fail(Error("network"));
          return;
        }
        this.lost = true;
        this.busy = false;
        this.update();
        this.retry();
      });
      c.on("error", () => {
        if (!joined) fail(Error("network"));
        c.close();
      });
    });
  }
  retry() {
    if (this.closed) return;
    clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(
      async () => {
        try {
          await this.connect();
        } catch (e) {
          if (this.closed) return;
          if (["started", "full", "removed", "closed", "replaced"].includes(e.message)) {
            this.close(false);
            this.notify(e.message);
          } else this.retry();
        }
      },
      Math.min(5500, 1000 * (1 + (this.retries = (this.retries || 0) + 1))),
    );
  }
  save() {
    remember({
      host: this.host,
      name: this.name,
      code: this.code,
      id: this.id,
      token: this.token,
      ...(this.host ? { room: this.room, vault: this.vault } : {}),
    });
  }
  send(c, id) {
    if (c.open) c.send({ id, view: publicView(this.room, id, this.online) });
  }
  emit() {
    if (this.closed) return;
    this.snapshot = publicView(this.room, this.id, this.online);
    this.save();
    for (const [id, c] of this.links) this.send(c, id);
    this.update();
    const g = this.room.game,
      seat = g && this.room.seats[actingSeat(g)];
    if (!g || g.winner !== null || !seat.bot) {
      clearTimeout(this.botTimer);
      this.botRev = null;
      return;
    }
    const rev = this.room.rev;
    if (rev === this.botRev) return;
    this.botRev = rev;
    clearTimeout(this.botTimer);
    this.botTimer = setTimeout(() => {
      if (!this.closed && acceptMove(this.room, seat.id, rev, chooseMove(g, Math.random, seat.level)))
        this.emit();
    }, 2600);
  }
  play(move) {
    if (this.closed || this.busy || this.lost) return;
    if (this.host) {
      if (acceptMove(this.room, this.id, this.room.rev, move)) this.emit();
      else this.notify("stale");
    } else if (this.conn?.open) {
      this.busy = true;
      this.conn.send({ type: "act", rev: this.snapshot.rev, move });
      this.update();
    }
  }
  addBot(level) {
    if (!this.host || this.room.game || this.room.seats.length >= 4 || !levels.includes(level)) return;
    const name = ["Hazel", "Pip", "Clover"].find(
      (n) => !this.room.seats.some((s) => s.bot && s.name === n),
    );
    this.room.seats.push({ id: randomId(), name, bot: true, level });
    this.room.rev++;
    this.emit();
  }
  remove(id) {
    if (!this.host || this.room.game || id === this.id) return;
    this.room.seats = this.room.seats.filter((p) => p.id !== id);
    for (const [token, seat] of Object.entries(this.vault)) if (seat === id) delete this.vault[token];
    const conn = this.links.get(id);
    if (conn?.open) {
      conn.send({ error: "removed" });
      setTimeout(() => conn.close(), 150);
    }
    this.links.delete(id);
    this.online.delete(id);
    this.room.rev++;
    this.emit();
  }
  cover(index) {
    if (!this.host || this.room.game?.winner !== null) return;
    const seat = this.room.seats[index];
    if (!seat || seat.bot || this.online.has(seat.id)) return;
    seat.bot = true;
    seat.cover = true;
    seat.level = "medium";
    this.room.rev++;
    this.emit();
  }
  deal() {
    if (
      !this.host ||
      this.room.game ||
      this.room.seats.length < 2 ||
      !this.room.seats.every((s) => s.bot || this.online.has(s.id))
    )
      return;
    this.room.game = newGame(this.room.seats.length, "online", Math.random, this.room.edition || "classic");
    this.room.match++;
    this.room.event = null;
    this.room.rev++;
    this.emit();
  }
  setEdition(edition) {
    if (!this.host || this.room.game || !editions.includes(edition)) return;
    this.room.edition = edition;
    this.room.rev++;
    this.emit();
  }
  nextRound() {
    if (!this.host) return;
    const next = nextRound(this.room.game);
    if (!next) return;
    this.room.game = next;
    this.room.match++;
    this.room.event = null;
    this.room.rev++;
    this.emit();
  }
  lobby() {
    if (!this.host || this.room.game?.winner == null) return;
    this.room.game = null;
    this.room.event = null;
    this.room.rev++;
    this.emit();
  }
  close(notify = true, forget = true) {
    if (this.closed) return;
    this.closed = true;
    clearTimeout(this.botTimer);
    clearTimeout(this.retryTimer);
    clearTimeout(this.signalTimer);
    if (notify) {
      if (this.host) {
        for (const c of this.links.values()) if (c.open) c.send({ error: "closed" });
      } else if (this.conn?.open) this.conn.send({ type: "leave" });
    }
    if (forget) remember(null);
    if (notify) setTimeout(() => this.peer?.destroy(), 150);
    else this.peer?.destroy();
  }
}
