// The twelve pig cards stay on the table. Only these 54 cards enter the draw pile.
export const copies = Object.freeze({ mud: 21, rain: 4, barn: 9, bolt: 4, rod: 4, scrub: 8, door: 4 });
export const beautyCopies = Object.freeze({ pretty: 16, escape: 12, bird: 4 });
const originalEditions = ["classic", "beauty", "tournament"];
const deluxeEditions = ["totalClassic", "totalBeauty", "totalTournament"];
export const editions = [...originalEditions, ...deluxeEditions];
export const isDeluxe = edition => deluxeEditions.includes(edition);
export const gameMode = edition => isDeluxe(edition) ? originalEditions[deluxeEditions.indexOf(edition)] : edition || "classic";
export const actingSeat = state => state.pending?.responder ?? state.turn;
export const playableHandSize = state => state.players[state.turn].hand.length - (state.birdDrawn || 0);
const counterFor = { rain: "extraMud", scrub: "extraMud", escape: "lipstick" };
export const dirtyCount = (player) => player.pigs.filter((pig) => pig.dirty && !pig.pretty).length;
export const prettyCount = (player) => player.pigs.filter((pig) => pig.pretty).length;
const freshPig = () => ({ dirty: false, barn: false, rod: false, door: false });

function shuffle(cards, random) {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

function draw(state, player, count, random) {
  while (count-- > 0) {
    if (!state.deck.length) state.deck = shuffle(state.discard.splice(0), random);
    if (!state.deck.length) return;
    player.hand.push(state.deck.pop());
  }
}

export function newGame(seats = 2, mode = "ai", random = Math.random, edition = "classic", finalists = null) {
  if (
    ![2, 3, 4].includes(seats) ||
    !["ai", "local", "online"].includes(mode) ||
    (mode === "ai" && seats !== 2) || !editions.includes(edition)
  )
    throw Error("Invalid table");
  const basic = gameMode(edition) === "classic";
  const inventory = {...copies, ...(basic ? {} : beautyCopies)};
  if (isDeluxe(edition)) {
    inventory.extraMud = 2;
    if (!basic) inventory.lipstick = 2;
  }
  const deck = shuffle(
    Object.entries(inventory).flatMap(([card, n]) => Array(n).fill(card)),
    random,
  );
  const state = {
    version: 1,
    mode,
    edition,
    turn: 0,
    number: 1,
    winner: null,
    deck,
    discard: [],
    history: [],
    players: Array.from({ length: seats }, (_, seat) => ({
      pigs: Array.from({ length: finalists && !finalists.includes(seat) ? 0 : basic ? 7 - seats : 3 }, freshPig),
      hand: [],
    })),
  };
  for (const player of state.players) if (player.pigs.length) draw(state, player, 3, random);
  if (gameMode(edition) === "tournament") state.series = { round:1, mud:0, pretty:0, scores:Array(seats).fill(0), champion:null, finalists:null };
  return state;
}

function scoreRound(state) {
  const series = state.series, winner = state.winner;
  if (!series) return;
  if (series.finalists) { series.champion = winner; return; }
  const points = ++series[state.winKind];
  series.scores[winner] += points;
  if (points < 3) return;
  const best = Math.max(...series.scores);
  const leaders = series.scores.flatMap((score,i) => score === best ? [i] : []);
  if (leaders.length === 1) series.champion = leaders[0];
  else series.finalists = leaders;
}

export function nextRound(state, random = Math.random) {
  const series = state?.series;
  if (!series || state.winner == null || series.champion != null) return null;
  const next = newGame(state.players.length, state.mode, random, state.edition, series.finalists);
  next.series = {...series, scores:series.scores.slice(), round:series.round + 1};
  next.humanName = state.humanName;
  next.difficulty = state.difficulty;
  next.turn = series.round % next.players.length;
  while (!next.players[next.turn].pigs.length) next.turn = (next.turn + 1) % next.players.length;
  return next;
}

// Returns a copy key so mouse, touch, AI and previews use exactly the same target rules.
export function targetIssue(state, kind, owner, index) {
  if (kind === "lipstick" || kind === "extraMud") return "responseOnly";
  if (!Number.isInteger(owner) || !Number.isInteger(index)) return "choosePig";
  const pig = state.players[owner]?.pigs[index];
  if (!pig) return "choosePig";
  if (kind === "pretty") return pig.pretty ? "alreadyPretty" : pig.door ? "doorBlocks" : null;
  if (kind === "escape") return pig.pretty ? null : "needPretty";
  const opponent = ["scrub", "bolt"].includes(kind);
  if (opponent && owner === state.turn) return "opponentOnly";
  if (!opponent && owner !== state.turn) return "ownOnly";
  switch (kind) {
    case "mud":
      if (pig.pretty) return "parasol";
      return pig.dirty ? "alreadyDirty" : null;
    case "barn":
      return pig.barn ? "alreadyBarn" : null;
    case "rod":
      return !pig.barn ? "needBarn" : pig.rod ? "alreadyRod" : null;
    case "door":
      if (pig.pretty) return "prettyDoor";
      return !pig.barn ? "needBarn" : !pig.dirty ? "needDirty" : pig.door ? "alreadyDoor" : null;
    case "scrub":
      if (pig.pretty) return "parasol";
      return !pig.dirty ? "alreadyClean" : pig.door ? "doorBlocks" : null;
    case "bolt":
      return !pig.barn ? "noBarn" : pig.rod ? "rodBlocks" : null;
    default:
      return "choosePig";
  }
}

export function targets(state, kind) {
  if (state.winner !== null || state.pending) return [];
  if (kind === "rain" || kind === "bird") return [{ owner: null, index: null }];
  return state.players.flatMap((player, owner) =>
    player.pigs.flatMap((_, index) =>
      targetIssue(state, kind, owner, index) ? [] : [{ owner, index }],
    ),
  );
}

export const canExchange = (state) =>
  state.winner === null && !state.pending && !state.bird &&
  state.players[state.turn].hand.length === 3 &&
  state.players[state.turn].hand.every((kind) => targets(state, kind).length === 0);

export function rainLosses(state) {
  return state.players.map((player) => player.pigs.filter((pig) => pig.dirty && !pig.barn && !pig.pretty).length);
}

// A defense protects one pig. A rainstorm may give several farms a response.
export function defenseTargets(state, seat = actingSeat(state)) {
  const p = state.pending;
  if (!p) return [];
  if (p.card !== "rain") return p.owner === seat && p.owner !== state.turn && !p.saved[seat].includes(p.index) ? [p.index] : [];
  return state.players[seat].pigs.flatMap((pig, i) =>
    pig.dirty && !pig.pretty && !pig.barn && !p.saved[seat].includes(i) ? [i] : []);
}
function offerDefense(state) {
  const p = state.pending;
  while (p.step <= state.players.length) {
    p.responder = (state.turn + p.step) % state.players.length;
    if (state.players[p.responder].hand.includes(counterFor[p.card]) && defenseTargets(state).length) return true;
    p.step++;
  }
  return false;
}
function record(state, kind, actor, shown, owner, index, before, indices, details = {}) {
  const changes = state.players.map((p,i) => dirtyCount(p) - dirtyCount({pigs:before[i]}));
  const entry = { id:(state.seq ?? state.number - 1) + 1, actor, kind, shown, owner:owner ?? null, index:index ?? null, changes, ...details };
  state.seq = entry.id;
  state.history.push(entry);
  if (state.history.length > 100) state.history.shift();
  return {...entry, before, indices};
}

export function applyAction(state, action, random = Math.random) {
  if (state.winner !== null || !action) return null;
  const actor = state.turn, player = state.players[actor];
  const before = state.players.map(p => p.pigs.map(pig => ({...pig})));
  const indices = state.players.map(() => []);
  let {type, slot, owner, index} = action;
  let card = player.hand[slot], saved, event;
  if (state.pending) {
    const p = state.pending, seat = p.responder, defender = state.players[seat];
    if (type === "defend") {
      const counter = counterFor[p.card];
      if (!Number.isInteger(slot) || defender.hand[slot] !== counter || !defenseTargets(state).includes(index)) return null;
      const birdDefense = state.bird && seat === actor;
      if (birdDefense && slot >= playableHandSize(state)) state.birdDrawn--;
      defender.hand.splice(slot, 1);
      state.discard.push(counter);
      p.saved[seat].push(index);
      const handSize = defender.hand.length;
      draw(state, defender, 1, random);
      if (birdDefense && defender.hand.length > handSize) state.birdDrawn = (state.birdDrawn || 0) + 1;
      indices[seat].push(index);
      event = record(state, counter, seat, [counter], seat, index, before, indices);
    } else if (type === "pass") {
      p.step++;
      event = record(state, "pass", seat, [], null, null, before, indices);
    } else return null;
    if (offerDefense(state)) return event;
    ({card, owner, index, saved} = p);
    delete state.pending;
    indices.forEach(list => list.length = 0);
    type = "play";
    event = null;
  } else {
    if (type === "exchange") {
      if (!canExchange(state)) return null;
      const shown = player.hand.splice(0);
      state.discard.push(...shown);
      event = record(state, type, actor, shown, null, null, before, indices);
    } else {
      if (!Number.isInteger(slot) || !card || slot >= playableHandSize(state) || !["play", "discard"].includes(type)) return null;
      if (type === "play" && !["rain","bird"].includes(card) && targetIssue(state, card, owner, index)) return null;
      player.hand.splice(slot,1);
      if (type === "discard" || !["barn","rod","door","pretty"].includes(card)) state.discard.push(card);
      if (type === "discard") event = record(state, type, actor, [card], null, null, before, indices);
      if (type === "play" && isDeluxe(state.edition) && Object.hasOwn(counterFor,card)) {
        state.pending = {card, owner:owner ?? null, index:index ?? null, step:1, saved:state.players.map(() => [])};
        if (offerDefense(state)) return record(state, "incoming", actor, [card], owner, index, before, indices);
        delete state.pending;
      }
    }
  }
  if (type === "play") {
    const shown = [card];
    if (card === "bird") {
      state.bird = true;
      const extra = player.hand.filter(c => c === "bird");
      state.discard.push(...extra);
      shown.push(...extra);
      player.hand = player.hand.filter(c => c !== "bird");
    } else if (card === "rain") {
      state.players.forEach((p,o) => p.pigs.forEach((pig,i) => {
        if (!pig.dirty || pig.pretty || saved?.[o].includes(i)) return;
        indices[o].push(i);
        if (!pig.barn) pig.dirty = false;
      }));
    } else if (!saved?.[owner].includes(index)) {
      const pig = state.players[owner].pigs[index];
      indices[owner].push(index);
      if (card === "mud") pig.dirty = true;
      if (card === "scrub") pig.dirty = false;
      if (card === "pretty") pig.pretty = true;
      if (card === "escape") { delete pig.pretty; state.discard.push("pretty"); }
      if (["barn", "rod", "door"].includes(card)) pig[card] = true;
      if (card === "bolt") {
        state.discard.push("barn");
        if (pig.door) state.discard.push("door");
        pig.barn = pig.door = false;
      }
    }
    event = record(state,card,actor,shown,owner,index,before,indices,saved ? {saved} : {});
  }
  for (let offset = 0; offset < state.players.length; offset++) {
    const seat = (actor + offset) % state.players.length, farm = state.players[seat];
    if (!farm.pigs.length) continue;
    const style = dirtyCount(farm) === farm.pigs.length ? "mud" : prettyCount(farm) === farm.pigs.length ? "pretty" : null;
    if (style) { state.winner = seat; state.winKind = style; scoreRound(state); break; }
  }
  if (state.winner === null && !(state.bird && playableHandSize(state))) {
    draw(state, player, type === "exchange" || state.bird ? 3 - player.hand.length : 1, random);
    state.bird = false;
    delete state.birdDrawn;
    do { state.turn = (state.turn + 1) % state.players.length; } while (!state.players[state.turn].pigs.length);
    state.number++;
  }
  return event;
}

export function chooseMove(state, random = Math.random, level = "medium") {
  if (state.winner !== null) return null;
  if (state.pending) {
    const p = state.pending, slot = state.players[p.responder].hand.indexOf(counterFor[p.card]);
    const indices = defenseTargets(state);
    if (p.card === "escape" && state.players[p.responder].pigs[p.index].dirty &&
        dirtyCount(state.players[p.responder]) + 1 === state.players[p.responder].pigs.length) return {type:"pass"};
    return {type:"defend", slot, index:indices[0]};
  }
  if (canExchange(state)) return { type: "exchange" };
  const actor = state.turn;
  const own = state.players[actor];
  const losses = rainLosses(state);
  const choices = [];
  own.hand.slice(0, playableHandSize(state)).forEach((kind, slot) => {
    choices.push({
      action: { type: "discard", slot },
      score: ["extraMud","lipstick"].includes(kind) ? -1 : 0.5 + (targets(state, kind).length ? 0 : 1),
    });
    for (const { owner, index } of targets(state, kind)) {
      const farm = state.players[owner];
      const pig = farm?.pigs[index];
      let score;
      switch (kind) {
        case "mud":
          score = dirtyCount(own) === own.pigs.length - 1 ? 100 : 9 + (pig.barn ? 2 : 0);
          break;
        case "barn":
          score = pig.dirty ? 7 : 4;
          break;
        case "rod":
          score = pig.door ? 8 : pig.dirty ? 5 : 3;
          break;
        case "door":
          score = 8.5 + (pig.rod ? 1 : 0);
          break;
        case "scrub":
          score =
            4 +
            dirtyCount(farm) +
            (pig.barn ? 1 : 0) +
            (dirtyCount(farm) === farm.pigs.length - 1 ? 7 : 0);
          break;
        case "bolt":
          score = 2 + (pig.dirty ? 2 : 0) + (pig.door ? 4 : 0);
          break;
        case "rain":
          score = Math.max(...losses.filter((_, i) => i !== actor)) * 5 - losses[actor] * 6;
          break;
        case "bird": score = 15; break;
        case "pretty":
          if (owner === actor) score = prettyCount(own) === own.pigs.length - 1 ? 100 : 9 + prettyCount(own) * 2 - (pig.dirty ? 5 : 0);
          else score = prettyCount(farm) === farm.pigs.length - 1 ? -100 : pig.dirty ? 3 + dirtyCount(farm) * 2 : -12;
          break;
        case "escape":
          if (owner === actor) score = pig.dirty && dirtyCount(own) === own.pigs.length - 1 ? 100 : pig.dirty ? 3 + dirtyCount(own) - prettyCount(own) : -8;
          else score = pig.dirty && dirtyCount(farm) === farm.pigs.length - 1 ? -100 : 4 + prettyCount(farm) * 2 - (pig.dirty ? 4 : 0);
          break;
      }
      if (level === "hard") {
        const rivals = state.players.filter((_, i) => i !== actor);
        if (kind === "rain") {
          score +=
            rivals.filter(
              (r) => dirtyCount(r) === r.pigs.length - 1 && r.pigs.some((p) => p.dirty && !p.barn),
            ).length * 7;
          score -= losses[actor] * 2;
        } else if (kind === "scrub" && dirtyCount(farm) === farm.pigs.length - 1) score += 6;
        else if (kind === "mud" && pig.barn && own.hand.includes("door")) score += 3;
        else if (kind === "door" && pig.rod) score += 4;
      }
      choices.push({ action: { type: "play", slot, owner, index }, score });
    }
  });
  return choices
    .map((choice) => ({
      ...choice,
      score: choice.score + random() * (level === "normal" ? 10 : level === "hard" ? 0.45 : 1.3),
    }))
    .sort((a, b) => b.score - a.score)[0].action;
}
