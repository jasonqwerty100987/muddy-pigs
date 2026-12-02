// The twelve pig cards stay on the table. Only these 54 cards enter the draw pile.
export const copies = Object.freeze({ mud: 21, rain: 4, barn: 9, bolt: 4, rod: 4, scrub: 8, door: 4 });
export const dirtyCount = (player) => player.pigs.filter((pig) => pig.dirty).length;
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

export function newGame(seats = 2, mode = "ai", random = Math.random) {
  if (
    ![2, 3, 4].includes(seats) ||
    !["ai", "local", "online"].includes(mode) ||
    (mode === "ai" && seats !== 2)
  )
    throw Error("Invalid table");
  const deck = shuffle(
    Object.entries(copies).flatMap(([card, n]) => Array(n).fill(card)),
    random,
  );
  const state = {
    version: 1,
    mode,
    turn: 0,
    number: 1,
    winner: null,
    deck,
    discard: [],
    history: [],
    players: Array.from({ length: seats }, () => ({
      pigs: Array.from({ length: 7 - seats }, freshPig),
      hand: [],
    })),
  };
  for (const player of state.players) draw(state, player, 3, random);
  return state;
}

// Returns a copy key so mouse, touch, AI and previews use exactly the same target rules.
export function targetIssue(state, kind, owner, index) {
  if (!Number.isInteger(owner) || !Number.isInteger(index)) return "choosePig";
  const pig = state.players[owner]?.pigs[index];
  if (!pig) return "choosePig";
  const opponent = ["scrub", "bolt"].includes(kind);
  if (opponent && owner === state.turn) return "opponentOnly";
  if (!opponent && owner !== state.turn) return "ownOnly";
  switch (kind) {
    case "mud":
      return pig.dirty ? "alreadyDirty" : null;
    case "barn":
      return pig.barn ? "alreadyBarn" : null;
    case "rod":
      return !pig.barn ? "needBarn" : pig.rod ? "alreadyRod" : null;
    case "door":
      return !pig.barn ? "needBarn" : !pig.dirty ? "needDirty" : pig.door ? "alreadyDoor" : null;
    case "scrub":
      return !pig.dirty ? "alreadyClean" : pig.door ? "doorBlocks" : null;
    case "bolt":
      return !pig.barn ? "noBarn" : pig.rod ? "rodBlocks" : null;
    default:
      return "choosePig";
  }
}

export function targets(state, kind) {
  if (state.winner !== null) return [];
  if (kind === "rain") return [{ owner: null, index: null }];
  return state.players.flatMap((player, owner) =>
    player.pigs.flatMap((_, index) =>
      targetIssue(state, kind, owner, index) ? [] : [{ owner, index }],
    ),
  );
}

export const canExchange = (state) =>
  state.winner === null &&
  state.players[state.turn].hand.length === 3 &&
  state.players[state.turn].hand.every((kind) => targets(state, kind).length === 0);

export function rainLosses(state) {
  return state.players.map((player) => player.pigs.filter((pig) => pig.dirty && !pig.barn).length);
}

// An action is validated in full before moving any cards.
export function applyAction(state, action, random = Math.random) {
  if (state.winner !== null) return null;
  const { type, slot, owner, index } = action;
  const actor = state.turn;
  const player = state.players[actor];
  const card = player.hand[slot];
  if (type === "exchange") {
    if (!canExchange(state)) return null;
  } else {
    if (!Number.isInteger(slot) || !card || !["play", "discard"].includes(type)) return null;
    if (type === "play" && card !== "rain" && targetIssue(state, card, owner, index)) return null;
  }
  const kind = type === "play" ? card : type;
  const before = state.players.map((p) => p.pigs.map((pig) => ({ ...pig })));
  const indices = state.players.map(() => []);
  const shown = type === "exchange" ? player.hand.slice() : [card];
  if (type === "exchange") {
    state.discard.push(...player.hand.splice(0));
  } else {
    player.hand.splice(slot, 1);
    if (type === "discard" || !["barn", "rod", "door"].includes(card)) state.discard.push(card);
    if (type === "play" && card === "rain") {
      state.players.forEach((p, o) =>
        p.pigs.forEach((pig, i) => {
          if (pig.dirty) indices[o].push(i);
          if (!pig.barn) pig.dirty = false;
        }),
      );
    } else if (type === "play") {
      const pig = state.players[owner].pigs[index];
      indices[owner].push(index);
      if (card === "mud") pig.dirty = true;
      if (card === "scrub") pig.dirty = false;
      if (["barn", "rod", "door"].includes(card)) pig[card] = true;
      if (card === "bolt") {
        state.discard.push("barn");
        if (pig.door) state.discard.push("door");
        pig.barn = pig.door = false;
      }
    }
  }
  const changes = state.players.map(
    (p, i) => dirtyCount(p) - before[i].filter((pig) => pig.dirty).length,
  );
  const entry = {
    id: state.number,
    actor,
    kind,
    shown,
    owner: kind === "rain" ? null : (owner ?? null),
    index: index ?? null,
    changes,
  };
  state.history.push(entry);
  if (state.history.length > 100) state.history.shift();
  if (dirtyCount(player) === player.pigs.length) {
    state.winner = actor;
  } else {
    draw(state, player, type === "exchange" ? 3 : 1, random);
    state.turn = (actor + 1) % state.players.length;
    state.number++;
  }
  return { ...entry, before, indices };
}

export function chooseMove(state, random = Math.random, level = "medium") {
  if (state.winner !== null) return null;
  if (canExchange(state)) return { type: "exchange" };
  const actor = state.turn;
  const own = state.players[actor];
  const losses = rainLosses(state);
  const choices = [];
  own.hand.forEach((kind, slot) => {
    choices.push({
      action: { type: "discard", slot },
      score: 0.5 + (targets(state, kind).length ? 0 : 1),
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
