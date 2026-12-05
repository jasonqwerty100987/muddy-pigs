import {
  newGame,
  dirtyCount, prettyCount, nextRound, editions, actingSeat, gameMode, isDeluxe, defenseTargets, playableHandSize,
  targetIssue,
  targets,
  canExchange,
  rainLosses,
  applyAction,
  chooseMove,
} from "./rules.js";
import { cards, issues, ruleText, icon } from "./copy.js";
import { drawPigPortrait, mountFarm } from "./farm.js";
import { art } from "./art.js";
import { FarmRoom, savedRoom, loadLibrary, levels } from "./room.js";
import {
  escapeHTML,
  levelName,
  homeHTML,
  difficultyHTML, editionPicker, editionName,
  lobbyHTML,
  roomMessage,
  roomInvite,
} from "./entrance.js";

const $ = (id) => document.getElementById(id);
const read = (key) => {
  try {
    return JSON.parse(localStorage.getItem("muddy-pigs:" + key));
  } catch {
    return null;
  }
};
const store = (key, value) => {
  try {
    localStorage.setItem("muddy-pigs:" + key, JSON.stringify(value));
  } catch {
    /* Storage is optional. */
  }
};
const prefs = read("prefs") || {};
let lang = prefs.lang === "en" ? "en" : "zh";
const systemMotion = matchMedia("(prefers-reduced-motion: reduce)");
let reduced = prefs.reduced ?? systemMotion.matches;
function preferences() {
  store("prefs", { lang, reduced });
}
const l = (zh, en) => (lang === "zh" ? zh : en);
const translated = ([zh, en]) => l(zh, en);
const cardName = (kind) => translated(cards[kind][0]);
const value = (name, attr = "") => `<button type="button" data-act="${name}" ${attr}>`;
const navButton = (act, img, label, extra = "") =>
  `${value(act, `class="nav-button ${extra}" aria-label="${label}" title="${label}"`)}${icon(img)}<span>${label}</span></button>`;
let state = null,
  screen = "home",
  room = null,
  connecting = false,
  entryMessage = "",
  qr = "",
  qrPending = false;
let edition = editions.includes(read("edition")) ? read("edition") : "beauty";
let nickname = String(read("nickname") || "").slice(0, 20);
const incoming = new URL(location.href).searchParams.get("room");
let joinCode = /^\d{6}$/.test(incoming || "") ? incoming : "";
let seenMatch = null,
  seenEvent = 0,
  levelContext = "quick",
  soloLevel = "medium";
const save = () => {
  if (state && state.mode !== "online") store("match", state);
};
let viewer = 0,
  opponent = 1;
let selection = null,
  notice = "",
  phase = "ready",
  currentEvent = null,
  aiAction = null;
let mobileLogOpen = false;
let modal = joinCode ? "join" : null;
let setupMode = "ai",
  setupSeats = 2,
  inspected = null,
  aiTimer = 0,
  transitionTimer = 0,
  focusBefore = null;
const farms = { own: mountFarm($("own-canvas")), other: mountFarm($("other-canvas")) };
const seatName = (seat) =>
  state.mode === "online"
    ? escapeHTML(room.snapshot.seats[seat].name)
    : state.mode === "ai"
      ? seat === 0
        ? state.humanName
          ? escapeHTML(state.humanName)
          : l("你", "You")
        : l("榛果", "Hazel")
      : l(`玩家 ${seat + 1}`, `Player ${seat + 1}`);
const fieldName = (seat) =>
  state.mode === "online"
    ? seat === viewer
      ? l("我的农场", "My farm")
      : l(`${seatName(seat)}的农场`, `${seatName(seat)}’s farm`)
    : state.mode === "ai"
      ? seat === 0
        ? l("我的农场", "My farm")
        : l("榛果的农场", "Hazel’s farm")
      : l(`玩家 ${seat + 1} 的农场`, `Player ${seat + 1}’s farm`);
const currentCard = () => (selection === null ? null : state.players[viewer].hand[selection]);
const canAct = () =>
  screen === "table" &&
  !room?.busy &&
  !room?.lost &&
  phase === "ready" &&
  !modal &&
  state.winner === null &&
  actingSeat(state) === viewer;
const count = (o) => dirtyCount(state.players[o]);
const expansion = () => gameMode(state?.edition) !== "classic";
const goal = () => expansion() ? l("让自己的三只猪全脏或全漂亮。","Get three muddy pigs or three pretty pigs.") :
  l(`把自己的 ${state.players[viewer].pigs.length} 只猪都弄脏。`,`Get all ${state.players[viewer].pigs.length} of your pigs muddy.`);
const prettyStatus = pig => pig.pretty ? l("漂亮", "Pretty") : pig.dirty ? l("脏", "Mud") : l("净", "Clean");
const round = () => Math.ceil(state.number / state.players.length);
const pigNumber = (i) => l(`${i + 1} 号猪`, `Pig ${i + 1}`);
const statusText = (pig) =>
  [
    pig.pretty ? l("漂亮猪", "Pretty pig") : pig.dirty ? l("脏猪", "Muddy") : l("干净", "Clean"),
    ...["barn", "door", "rod"].filter((k) => pig[k]).map(cardName),
  ].join(" · ");
const announce = (message) => {
  $("announcement").textContent = message;
};
function describe(e) {
  if (e.kind === "incoming") {
    const target = e.owner == null ? "" : l(` · ${seatName(e.owner)}的${pigNumber(e.index)}`, ` · ${seatName(e.owner)} / ${pigNumber(e.index)}`);
    return l(`${seatName(e.actor)}打出${cardName(e.shown[0])}，等待防御`, `${seatName(e.actor)} played ${cardName(e.shown[0])}. Awaiting defense`) + target;
  }
  if (e.kind === "pass") return l(`${seatName(e.actor)}放弃防御。`, `${seatName(e.actor)} passed on defense.`);
  if (e.kind === "extraMud" || e.kind === "lipstick") return l(`${seatName(e.actor)}用${cardName(e.kind)}保住${pigNumber(e.index)}，补一张牌。`, `${seatName(e.actor)} saved ${pigNumber(e.index)} with ${cardName(e.kind)} and drew one.`);
  if (e.owner != null && e.saved?.[e.owner]?.includes(e.index)) return l(`${seatName(e.owner)}的${pigNumber(e.index)}挡住了${cardName(e.kind)}。`, `${seatName(e.owner)}’s ${pigNumber(e.index)} blocked ${cardName(e.kind)}.`);

  if (e.kind === "bird") return l(`${seatName(e.actor)} 打出幸运小鸟${e.shown.length > 1 ? "，多余的小鸟已弃掉" : "，继续处理手牌"}`,`${seatName(e.actor)} played Lucky Bird${e.shown.length > 1 ? " and discarded extra birds" : " to play on"}.`);
  if (e.kind === "win" && state.winKind === "pretty") return l(`${seatName(e.actor)}的猪全都打扮好了，获胜！`,`${seatName(e.actor)} won with three pretty pigs!`);
  if (e.kind === "win")
    return l(
      `${seatName(e.actor)}的猪全部变脏，获胜！`,
      `${seatName(e.actor)} won with a fully muddy herd!`,
    );
  if (e.kind === "exchange")
    return l(
      `${seatName(e.actor)} 公开换牌 · ${e.shown.map(cardName).join("、")}`,
      `${seatName(e.actor)} exchanged · ${e.shown.map(cardName).join(", ")}`,
    );
  if (e.kind === "discard")
    return l(
      `${seatName(e.actor)} 弃掉了${cardName(e.shown[0])}`,
      `${seatName(e.actor)} discarded ${cardName(e.shown[0])}`,
    );
  if (e.kind === "rain")
    return l(
      `${seatName(e.actor)} 打出大雨 · 洗净 ${-e.changes.reduce((a, b) => a + b, 0)} 只`,
      `${seatName(e.actor)} played Rainstorm · ${-e.changes.reduce((a, b) => a + b, 0)} washed`,
    );
  return l(
    `${seatName(e.actor)} 使用${cardName(e.kind)} · ${seatName(e.owner)}的${pigNumber(e.index)}`,
    `${seatName(e.actor)} played ${cardName(e.kind)} · ${seatName(e.owner)} / ${pigNumber(e.index)}`,
  );
}

function renderTop() {
  document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
  document.documentElement.classList.toggle("reduce", reduced);
  $("brand").innerHTML =
    `<span class="brand-mark">${art("logo")}</span><div><h1>${l("脏小猪", "Muddy Pigs")}</h1><div class="brand-sub">${l("MUDDY PIGS", "DRECKSAU")}</div></div>`;
  $("nav").innerHTML =
    navButton("rules", "book", l("玩法", "Rules")) +
    navButton("language", "lang", l("EN", "中文"), "language") +
    (screen === "home"
      ? ""
      : navButton("back-home", "barn", room ? l("房间", "Room") : l("首页", "Home"), "primary"));
  $("nav").setAttribute("aria-label", l("游戏菜单", "Game menu"));
}

function targetOutcome(kind, pig, owner) {
  const farm = state.players[owner];
  if ((kind === "pretty" && prettyCount(farm) + 1 === farm.pigs.length) ||
      (kind === "escape" && pig.dirty && dirtyCount(farm) + 1 === farm.pigs.length)) {
    if (kind === "escape" && isDeluxe(state.edition) && owner !== viewer) return l("未防御则对手赢","Rival wins if unblocked");
    return owner === viewer ? l("我方获胜","You win") : l("对手获胜","Rival wins");
  }
  const labels = {
    pretty: ["撑伞装扮", "Dress up"],
    escape: pig.dirty ? ["恢复脏猪", "Reveal mud"] : ["恢复净猪", "Reveal clean"],
    mud: ["净→脏", "Mud"],
    scrub: ["脏→净", "Wash"],
    barn: ["建猪舍", "Build"],
    rod: ["装避雷针", "Fit rod"],
    door: ["钉木门", "Board up"],
    bolt: pig.door ? ["拆舍和门", "Break both"] : ["拆猪舍", "Break barn"],
  };
  return translated(labels[kind]);
}
function renderFarm(side, owner) {
  const player = state.players[owner],
    n = count(owner);
  const kind = currentCard();
  const multi = side === "other" && state.players.length > 2;
  const seats = state.players.map((_, o) => o).filter((o) => o !== viewer);
  const tabs = multi
    ? `<div class="opponents">${seats
        .map((o) => {
          const available =
            ["bolt", "scrub","pretty","escape"].includes(kind) && targets(state, kind).some((t) => t.owner === o);
          return `${value("opponent", `data-seat="${o}" class="rival-tab ${o === owner ? "active" : ""} ${available ? "possible" : ""}" aria-pressed="${o === owner}" title="${fieldName(o)}"`)}P${o + 1} <b>${expansion() ? l("泥","M") + count(o) + " / " + l("美","P") + prettyCount(state.players[o]) : count(o) + "/" + state.players[o].pigs.length}</b></button>`;
        })
        .join("")}</div>`
    : "";
  $(side + "-head").innerHTML =
    `<div class="farm-title"><span class="farm-icon">${icon(side === "own" ? "barn" : "leaf")}</span><h2>${multi ? l("对手农场", "Rival farms") : fieldName(owner)}</h2>${side === "other" && (state.mode === "ai" || room?.snapshot?.seats[owner]?.bot) ? `<small class="ai-tag">AI · ${levelName(l, room?.snapshot?.seats[owner]?.level || state.difficulty || "medium")}</small>` : ""}</div>${multi ? tabs : expansion() ? `<div class="progress beauty-count"><b>${l("脏","Mud")} ${n}/3</b><b>${l("美","Pretty")} ${prettyCount(player)}/3</b></div>` : `<div class="progress"><span class="pips">${player.pigs.map((_, i) => `<i class="${i < n ? "filled" : ""}"></i>`).join("")}</span><b>${n}/${player.pigs.length}</b><span>${l("脏猪", "muddy")}</span></div>`}`;
  if (!player.pigs.length) $(side + "-head").innerHTML += `<small>${l("决胜局旁观","Tiebreak spectator")}</small>`;
  if (side === "other" && phase === "reveal" && aiAction) {
    const preview =
      aiAction.type === "exchange"
        ? state.players[state.turn].hand
        : [state.players[state.turn].hand[aiAction.slot]];
    $(side + "-head").insertAdjacentHTML(
      "beforeend",
      `<div class="revealed-card" role="status">${preview.map((k) => `<span class="k-${k}">${art(k)}${cardName(k)}</span>`).join("")}</div>`,
    );
  }
  const pens = $(side + "-pens");
  pens.style.setProperty("--count", player.pigs.length);
  pens.innerHTML = player.pigs
    .map((pig, index) => {
      const legal = kind && kind !== "rain" && !targetIssue(state, kind, owner, index);
      const rain = kind === "rain" && (pig.pretty || pig.dirty);
      const blocked =
        owner !== viewer &&
        ((kind === "scrub" && pig.dirty && pig.door) || (kind === "bolt" && pig.barn && pig.rod));
      const preview = rain
        ? pig.pretty ? l("伞挡雨","Parasol") : pig.barn
          ? l("挡雨", "Sheltered")
          : l("将洗净", "Will wash")
        : blocked
          ? kind === "scrub"
            ? l("门已钉牢", "Boarded")
            : l("有避雷针", "Rod fitted")
          : null;
      const aiFocus =
        phase === "reveal" &&
        aiAction?.type === "play" &&
        aiAction.owner === owner &&
        aiAction.index === index;
      return `${value("pig", `class="pen ${legal ? "legal" : ""} ${rain ? "forecast" : ""} ${aiFocus ? "aim" : ""}" data-owner="${owner}" data-index="${index}" aria-label="${fieldName(owner)} · ${pigNumber(index)} · ${statusText(pig)}${legal ? " · " + l("可选择", "Available") : ""}"`)}<span class="target-ring"></span><span class="pen-tag ${pig.pretty ? "pretty" : pig.dirty ? "muddy" : ""}">${preview || (legal ? `${index + 1} · ${targetOutcome(kind, pig, owner)}` : `<b>${index + 1}</b><i></i>${prettyStatus(pig)}`)}${
        legal || preview
          ? ""
          : ["barn", "door", "rod"]
              .filter((k) => pig[k])
              .map(icon)
              .join("")
      }</span></button>`;
    })
    .join("");
  let event = null;
  if (currentEvent) {
    const e = currentEvent;
    if (e.kind === "win" && owner === state.winner)
      event = { id: e.id, kind: "win", indices: player.pigs.map((_, i) => i), before: player.pigs };
    else if (e.kind !== "win" && (e.indices[owner].length || e.kind === "rain"))
      event = { id: e.id, kind: e.kind, indices: e.indices[owner], before: e.before[owner] };
  }
  farms[side].update({ pigs: player.pigs, side, event, reduced });
}

function targetPrompt(kind) {
  if (kind === "extraMud" || kind === "lipstick") return translated(issues.responseOnly);
  if (kind === "bird") return l("打出小鸟后，可继续出剩下的手牌，最后一起补牌。","Play the bird, use or discard the remaining cards, then refill.");
  if (["pretty","escape"].includes(kind) && targets(state,kind).length) return l("可选自己或对手的猪。点发亮的目标出牌。","Tap a highlighted pig on either farm.");
  if (kind === "rain") {
    const losses = rainLosses(state);
    return (
      state.players
        .map((_, i) => l(`${seatName(i)} ${losses[i]} 只`, `${seatName(i)} ${losses[i]}`))
        .join(" · ") + l(" 将被洗净", " will wash")
    );
  }
  if (!targets(state, kind).length)
    return l("暂无合法目标，可弃掉这张牌。", "No legal target. You may discard this card.");
  return ["bolt", "scrub"].includes(kind)
    ? l("点对手农场中发亮的目标出牌。", "Tap a highlighted rival pig to play.")
    : l("点自己农场中发亮的目标出牌。", "Tap a highlighted pig on your farm to play.");
}
function actionCard(kind, slot, enabled) {
  const [name, desc, tag] = cards[kind];
  return `${value("card", `data-slot="${slot}" class="playing-card k-${kind} ${selection === slot ? "selected" : ""}" aria-pressed="${selection === slot}" ${enabled ? "" : "disabled"}`)}<div class="card-art">${art(kind)}</div><div class="card-words"><span class="card-type">${translated(tag)}</span><strong>${translated(name)}</strong><span class="card-text">${translated(desc)}</span></div></button>`;
}
function renderHand() {
  const kind = currentCard(),
    player = state.players[viewer];
  const hideHand =
    modal === "pass" || (state.mode === "local" && (phase === "resolve" || actingSeat(state) !== viewer));
  const isMyTurn =
    !room?.busy && !room?.lost && actingSeat(state) === viewer && state.winner === null && phase === "ready";
  const caption = kind ? cardName(kind) : l("我的手牌", "My hand");
  $("hand-head").innerHTML =
    `<div class="hand-title">${icon("cards")}<h2>${caption}</h2></div><span class="hand-hint">${kind ? l("再点一次收起", "Tap again to put back") : l("点牌查看效果", "Tap a card to inspect")}</span>`;
  const handKey = JSON.stringify([lang, hideHand, isMyTurn, state.birdDrawn, hideHand ? [] : player.hand]);
  if ($("hand").dataset.key !== handKey) {
    $("hand").dataset.key = handKey;
    $("hand").innerHTML = hideHand
      ? Array(3)
          .fill(`<div class="hidden-card">${art("back")}</div>`)
          .join("")
      : player.hand.map((k, i) => actionCard(k, i, isMyTurn && (!state.birdDrawn || i < playableHandSize(state)))).join("");
  }
  for (const button of $("hand").querySelectorAll("[data-slot]")) {
    const selected = Number(button.dataset.slot) === selection;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  }
  const cmd = $("commands");
  if (state.pending && !hideHand && phase === "ready" && !room?.lost && (!room || room.snapshot.seats[actingSeat(state)]?.online)) {
    cmd.innerHTML = `<span class="action-hint" role="status">${l(`等待${seatName(actingSeat(state))}回应${cardName(state.pending.card)}。`, `Waiting for ${seatName(actingSeat(state))} to respond to ${cardName(state.pending.card)}.`)}</span>`;
    return;
  }
  if (state.winner !== null) {
    cmd.innerHTML = value("show-result", 'class="solid-button"') + l("查看本局结果","View result") + "</button>";
    return;
  }
  const exchange = !hideHand && isMyTurn && canExchange(state);
  const offlineSeat = room?.snapshot?.seats[actingSeat(state)];
  const waitingForSeat = room && !room.lost && !offlineSeat?.online && state.winner === null;
  const hint =
    (waitingForSeat
      ? l(
          `${seatName(actingSeat(state))}已离线，等待重连。${room.host ? "可从「房间」选择 AI 代打。" : ""}`,
          `${seatName(actingSeat(state))} is offline. Waiting for reconnection.${room.host ? " Open Room for AI cover." : ""}`,
        )
      : "") ||
    (room?.lost ? roomMessage(l, "lost") : room?.busy ? l("正在提交出牌…", "Sending your move…") : "") ||
    notice ||
    (kind
      ? targetPrompt(kind)
      : phase === "reveal"
        ? aiPreview()
        : phase === "resolve" && currentEvent
          ? describe(currentEvent)
          : isMyTurn && state.bird ? l("幸运小鸟连出中 · 继续出牌或弃牌，最后补三张。","Lucky Bird · play or discard the rest of your hand before drawing.") : isMyTurn
            ? exchange
              ? l(
                  "三张都无法使用，可以一次换三张。",
                  "All three cards are unplayable. You may exchange them.",
                )
              : l("选一张手牌，查看它能影响哪些猪。", "Pick a card to see which pigs it affects.")
            : l("等待对手行动。", "Waiting for the other farm."));
  cmd.innerHTML = `<span class="action-hint" role="status">${hint}</span><span class="action-buttons">${kind && isMyTurn ? `${value("discard", 'class="text-button"')}${l("弃这张", "Discard")}</button>` : ""}${kind === "bird" && isMyTurn ? value("bird", 'class="solid-button"') + l("打出小鸟","Play bird") + "</button>" : ""}${kind === "rain" && isMyTurn ? `${value("rain", 'class="solid-button"')}${l("打出大雨", "Play rainstorm")}</button>` : ""}${exchange ? `${value("exchange", 'class="solid-button"')}${l("公开换三张", "Exchange all 3")}</button>` : ""}</span>`;
}

function aiPreview() {
  if (!aiAction) return "";
  if (aiAction.type === "exchange")
    return l("榛果将公开换三张牌。", "Hazel will reveal and exchange three cards.");
  const k = state.players[state.turn].hand[aiAction.slot];
  if (aiAction.type === "discard")
    return l(`榛果准备弃掉${cardName(k)}。`, `Hazel will discard ${cardName(k)}.`);
  if (k === "bird") return l("榛果准备打出幸运小鸟。","Hazel is about to play Lucky Bird.");
  if (k === "rain") return l("榛果准备打出大雨。", "Hazel is about to play Rainstorm.");
  return l(
    `榛果将对${seatName(aiAction.owner)}的${pigNumber(aiAction.index)}使用${cardName(k)}。`,
    `Hazel will play ${cardName(k)} on ${seatName(aiAction.owner)} / ${pigNumber(aiAction.index)}.`,
  );
}
function pileTotals() {
  return `<b>${state.deckCount ?? state.deck.length}</b> ${l("抽牌", "deck")} <em>·</em> <b>${state.discard.length}</b> ${l("弃牌", "discard")}`;
}
function scoreboard() {
  const t = state.series;
  if (!t) return "";
  const names = state.players.map((_,i)=>`<li><span>${seatName(i)}</span><b>${t.scores[i]} ${l("分","pts")}</b></li>`).join("");
  return `<div class="series-board"><strong>${l("奖杯","Trophies")} ${t.pretty}/3 · ${l("泥桶","Buckets")} ${t.mud}/3</strong><ul>${names}</ul></div>`;
}
function renderSide() {
  const turnTitle =
    state.winner !== null
      ? l(`${seatName(state.winner)}赢了`, `${seatName(state.winner)} won`)
      : phase === "reveal"
        ? l("对手亮牌", "Hazel reveals")
        : phase === "resolve"
          ? l("出牌结算", "Card played")
           : state.pending ? l("等待防御", "Awaiting defense")
          : actingSeat(state) === viewer
            ? l("你的回合", "Your turn")
            : room
              ? l(`${seatName(actingSeat(state))}的回合`, `${seatName(actingSeat(state))}’s turn`)
              : l("对手回合", "Rival’s turn");
  $("turn").innerHTML =
    `<div class="turn-kicker">${icon("sun")}<span>${state.series ? l(`锦标赛 · 第 ${state.series.round} 局`,`Tournament · Round ${state.series.round}`) : editionName(l,state.edition) + " · " + l(`第 ${round()} 轮`, `Round ${round()}`)}</span></div><h2>${turnTitle}</h2><p>${goal()}</p><div class="turn-art" aria-hidden="true">${art("logo")}</div>`;
  $("mobile-ledger").innerHTML = icon("log") + pileTotals();
  $("mobile-ledger").setAttribute("aria-label", l("查看农场日志和牌堆", "View farm journal and piles"));
  const last = state.discard.at(-1);
  $("supply").innerHTML =
    `<h2>${icon("pile")}${l("公共牌堆", "Card piles")}</h2><div class="pile-pair"><div class="pile"><div class="pile-img back">${art("back")}</div><strong>${state.deckCount ?? state.deck.length}</strong><span>${l("抽牌堆", "Draw pile")}</span></div><div class="pile"><div class="pile-img ${last ? "face k-" + last : "empty"}">${last ? art(last) : icon("cards")}</div><strong>${state.discard.length}</strong><span>${l("弃牌堆", "Discards")}</span></div></div>`;
  const events = state.history.slice(-3).reverse();
  const recent = $("mobile-recent");
  recent.hidden = false;
  recent.innerHTML = events.length
    ? `${value("recent", `aria-expanded="${mobileLogOpen}"`)}${icon("clock")}<span>${describe(events[0])}</span><b>${mobileLogOpen ? l("收起", "Hide") : l("最近", "Recent")}</b></button>${mobileLogOpen ? `<ol>${events.map((e) => `<li>${describe(e)}</li>`).join("")}</ol>` : ""}`
    : `<span class="opening-goal">${icon("flag")}${goal()}</span>`;
  if (currentCard()) $("turn").querySelector("p").textContent = targetPrompt(currentCard());

  $("journal").innerHTML =
    `<div class="journal-head"><h2>${icon("log")}${l("农场日志", "Farm journal")}</h2>${value("history", 'class="text-button"')}${l("查看", "Open")}</button></div><ol>${events.length ? events.map((e) => `<li><i class="event-icon k-${e.shown[0]}">${icon(eventIcon(e))}</i><span>${describe(e)}</span></li>`).join("") : `<li><i class="event-icon">${icon("flag")}</i><span>${l("开局 · 所有小猪都是干净的。", "Game started · all pigs are clean.")}</span></li>`}</ol>`;
}
function eventIcon(e) {
  return (
    {
      mud: "mud",
      rain: "drop",
      barn: "barn",
      rod: "rod",
      door: "door",
      bolt: "rod",
      scrub: "spark",
      discard: "cards",
      exchange: "exchange",
    }[e.kind] || "flag"
  );
}
function render() {
  const respond = screen === "table" && state?.pending && actingSeat(state) === viewer && phase === "ready" && !room?.busy && !room?.lost;
  if (modal === "defense" && !respond) modal = null;
  if (!modal && respond) modal = "defense";
  renderTop();
  const entry = $("entry"),
    inGame = screen === "table";
  entry.hidden = inGame;
  document.querySelector(".workspace").hidden = !inGame;
  document.querySelector("main").classList.toggle("entrance", !inGame);
  if (!inGame) {
    const localSave = read("match");
    entry.setAttribute("aria-label", l("农场大厅", "Farm lobby"));
    const message = connecting
      ? roomMessage(l, "busy")
      : room?.lost
        ? roomMessage(l, "lost")
        : entryMessage;
    entry.className = screen === "lobby" ? "lobby-layout" : "home-layout";
    entry.innerHTML =
      screen === "lobby"
        ? lobbyHTML({ l, room, message, qr })
        : homeHTML({
            l,
            name: nickname,
            resume: !!localSave?.players && localSave.winner === null,
            restore: !!savedRoom(),
            busy: connecting,
            message,
            offline: location.protocol === "file:",
          });
    renderModal();
    return;
  }
  renderFarm("other", opponent);
  renderFarm("own", viewer);
  renderHand();
  renderSide();
  renderModal();
}
function dialog(title, body, close = true, cls = "") {
  return `<div class="shade"><section class="dialog ${cls}" role="dialog" aria-modal="true" aria-labelledby="dialog-title"><header><h2 id="dialog-title">${title}</h2>${close ? `${value("close", `class="close" aria-label="${l("关闭", "Close")}"`)}${icon("close")}</button>` : ""}</header>${body}</section></div>`;
}
function renderModal() {
  const layer = $("overlay");
  document.querySelector("main").inert = !!modal;
  if (!modal) {
    layer.innerHTML = "";
    return;
  }
  const closeButton = (act, txt) => `${value(act, 'class="solid-button wide"')}${txt}</button>`;
  if (modal === "difficulty") {
    layer.innerHTML = dialog(
      levelContext === "quick" ? l("快速 1v1", "Quick duel") : l("添加 AI 对手", "Add an AI player"),
      (levelContext === "quick" ? editionPicker(l,edition) : "") + difficultyHTML(l),
    );
  } else if (modal === "join") {
    layer.innerHTML = dialog(
      l("加入房间", "Join a room"),
      `<form id="join-form"><label class="field">${l("你的昵称", "Your name")}<input id="join-nick" maxlength="20" autocomplete="nickname" value="${escapeHTML(nickname)}" placeholder="${l("农场主", "Farmer")}"></label><label class="field">${l("六位房间号", "Six-digit room code")}<input id="room-input" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="000000" value="${escapeHTML(joinCode)}"></label><div class="entry-feedback" role="status">${connecting ? roomMessage(l, "busy") : escapeHTML(entryMessage)}</div><button type="submit" class="solid-button wide" ${connecting ? "disabled" : ""}>${l("进入房间", "Join room")}</button></form>`,
    );
  } else if (modal === "local") {
    layer.innerHTML = dialog(
      l("同屏轮流玩", "Pass & play"),
      editionPicker(l,edition) + `<p>${l("选择人数，在同一台设备上交替查看手牌。", "Choose the number of players sharing this device.")}</p><div class="seat-options">${[2, 3, 4].map((n) => `${value("seats", `data-option="${n}" class="option ${n === setupSeats ? "chosen" : ""}" aria-pressed="${n === setupSeats}"`)}${n}</button>`).join("")}</div>${closeButton("start", l("发牌开局", "Deal cards"))}`,
    );
  } else if (modal === "room-menu") {
    const v = room.snapshot;
    layer.innerHTML = dialog(
      l("房间", "Room") + " " + room.code,
      `<ul class="room-roster">${v.seats.map((p, i) => `<li>${escapeHTML(p.name)} <small>${p.bot ? "AI · " + levelName(l, p.level) : p.online ? l("在线", "Online") : l("离线", "Offline")}</small>${room.host && !p.bot && !p.online && v.game?.winner === null ? value("cover", `data-seat="${i}" class="text-button"`) + l("AI 代打", "AI cover") + "</button>" : ""}</li>`).join("")}</ul>${room.host && v.game?.winner != null ? closeButton("rematch", l("回到等候室", "Back to waiting room")) : ""}${closeButton("leave-room", room.host ? l("关闭房间并返回首页", "Close room and go home") : l("离开房间", "Leave room"))}`,
    );
  } else if (modal === "invite-link") {
    layer.innerHTML = dialog(
      l("邀请链接", "Invite link"),
      `<label class="field">${l("复制此链接发给朋友", "Copy this link for a friend")}<input id="invite-text" readonly value="${escapeHTML(roomInvite(room.code))}"></label>`,
    );
  } else if (modal === "rules") {
    const tableRules = screen === "table" ? state.edition || "classic" : room?.snapshot?.edition;
    const overview = !tableRules;
    const section = (title, paragraphs) => `<h3>${title}</h3>${paragraphs.map(text => `<p>${text}</p>`).join("")}`;
    const showBeauty = overview || gameMode(tableRules) !== "classic";
    const guide = [];
    if (showBeauty) guide.push(section(l("小猪选美","Pretty Pigs"), [
      l("每人三只猪。自己的猪全脏或全漂亮立即获胜，两种不能混算。","Each player has three pigs. Win as soon as all three are muddy or all three are pretty."),
      l("漂亮猪可盖在自己或对手的净猪、脏猪上。钉门挡装扮，已经装扮的猪也不能再钉门。屋顶和避雷针本身都挡不住装扮。","Dress up a clean or muddy pig on either farm. A boarded door stops an outfit, and an outfitted pig’s barn cannot be boarded. A roof or rod alone does not stop an outfit."),
      l("漂亮猪不受泥巴、大雨和刷洗影响。只有逃走可以移走装扮，露出之前的猪面。用逃走时，先看它下面是脏猪还是净猪。","Mud, rain and brushes leave an outfit in place. Runaway removes it and reveals the original face. Check which face is underneath before playing."),
      translated(cards.bird[1]),
    ]));
    if (overview || isDeluxe(tableRules)) {
      const defense = [translated(cards.extraMud[1])];
      if (showBeauty) defense.push(translated(cards.lipstick[1]));
      defense.push(l("你可以保留防御牌。受到对应攻击时才提示使用，每张保护一只猪。","You may keep a defense in hand. When the matching attack lands, you can spend one defense per pig."));
      guide.push(section(l("豪华组合包 · 防御","Deluxe · Defense"),defense));
    }
    if (overview || gameMode(tableRules) === "tournament") guide.push(section(l("选美锦标赛","Tournament"), [
      l("全漂亮拿奖杯，全脏拿泥桶。每叠依次值 1、2、3 分，发完一叠就比总分。并列领先者再打一局。","Win a trophy for pretty pigs or a bucket for muddy pigs. Each stack awards 1, 2 and 3 points in order. When either runs out, compare totals. Tied leaders play a decider."),
    ]));
    const labels = [["目标","Goal"],["出牌","Play a card"],["补牌与换牌","Draw & exchange"],["保护","Protection"]];
    const basicRules = ruleText.map((rule,i) => i === 0 && !overview && showBeauty ? "" : `<li><strong>${translated(labels[i])}</strong>${translated(rule)}</li>`).join("");
    layer.innerHTML = dialog(
      overview ? l("游戏玩法", "How to play") : editionName(l,tableRules),
      `${guide.join("")}<h3>${l("基础牌与回合","Base cards and turns")}</h3><ol class="rule-list">${basicRules}</ol>${value("motion", `class="motion" aria-pressed="${reduced}"`)}${icon("settings")}${l("减少动态效果", "Reduced motion")}<b>${reduced ? l("开", "On") : l("关", "Off")}</b></button><p class="credits">Frank Bebenroth · Drecksau · KOSMOS<br><a href="https://www.ggnf.de/spielanleitungen/drecksau/drecksau.pdf" target="_blank" rel="noopener noreferrer">${l("原版说明书（德文）", "Original rules (German)")}</a> · <a href="https://schweinsworld.de/downloads1/13006-Drecksau-sauschoen-spielanleitung.pdf" target="_blank" rel="noopener noreferrer">${l("选美扩展说明","Expansion rules")}</a> · <a href="https://www.brettspielversand.de/mediafiles/spieleanleitungen/kosmos/03-0493_DrecksauTotal_Anleitung.pdf" target="_blank" rel="noopener noreferrer">${l("豪华版说明书","Deluxe rules")}</a></p>`,
    );
  } else if (modal === "history") {
    layer.innerHTML = dialog(
      l("农场日志", "Farm journal"),
      `<p class="dialog-note">${pileTotals()}</p>${scoreboard()}<ol class="history-list">${
        state.history
          .slice()
          .reverse()
          .map((e) => `<li><b>${e.id}</b><span>${describe(e)}</span></li>`)
          .join("") ||
        `<li>${l("开局 · 所有小猪都是干净的。", "Game started · all pigs are clean.")}</li>`
      }</ol>`,
    );
  } else if (modal === "inspect") {
    const { owner, index } = inspected,
      pig = state.players[owner].pigs[index];
    layer.innerHTML = dialog(
      `${fieldName(owner)} · ${pigNumber(index)}`,
      `<canvas class="pig-portrait" width="440" height="256" aria-hidden="true"></canvas><h3>${pig.pretty ? l("漂亮猪 · 逃走后恢复为","Pretty pig · Runaway reveals ") + (pig.dirty ? l("脏猪","muddy") : l("净猪","clean")) : pig.dirty ? l("这是一只脏猪", "This pig is muddy") : l("这只猪很干净", "This pig is clean")}</h3><ul class="protection">${[
        ["barn", l("挡雨", "Stops rain")],
        ["door", l("挡农夫", "Stops farmers")],
        ["rod", l("防闪电", "Stops lightning")],
      ]
        .map(
          ([k, info]) =>
            `<li class="${pig[k] ? "installed" : ""}">${icon(k)} ${cardName(k)} <span>${pig[k] ? info : l("未安装", "Not fitted")}</span></li>`,
        )
        .join("")}</ul>`,
    );
    drawPigPortrait(layer.querySelector(".pig-portrait"), pig.dirty, index, owner === viewer, pig.pretty);
  } else if (modal === "defense") {
    const attack = state.pending.card, counter = attack === "escape" ? "lipstick" : "extraMud";
    const targets = defenseTargets(state);
    const intent = attack === "rain" ? l("大雨将洗净你露天的脏猪。每张额外泥巴能保住一只。","Rain will wash your unsheltered muddy pigs. Each Extra Mud saves one.") :
      attack === "escape" ? l("对手打出了逃走。使用口红，这只漂亮猪就能留下装扮。","A rival played Runaway. Use Lipstick to keep this pig’s outfit.") :
      l("对手派了农夫来刷洗。使用额外泥巴，这只猪就能保持脏兮兮。","A rival sent the farmer to scrub. Use Extra Mud to keep this pig muddy.");
    let reveal = "";
    if (attack === "escape") {
      const pig = state.players[viewer].pigs[state.pending.index];
      reveal = pig.dirty && count(viewer) + 1 === state.players[viewer].pigs.length ?
        l("放弃防御会露出你的最后一只脏猪，你立即获胜。","Passing reveals your last muddy pig and wins the round.") :
        pig.dirty ? l("放弃防御会露出一只脏猪。","Passing reveals a muddy pig.") :
          l("放弃防御会露出一只干净猪。","Passing reveals a clean pig.");
    }
    layer.innerHTML = dialog(l("要保护小猪吗？","Protect your pig?"), `<p>${seatName(state.turn)} · ${cardName(attack)}</p><p>${intent}</p>${reveal ? `<p><strong>${reveal}</strong></p>` : ""}<div class="defense-options">${targets.map(i => value("defend", `class="solid-button" data-index="${i}"`) + l(`${cardName(counter)} · 保护${pigNumber(i)}`, `${cardName(counter)} · Save ${pigNumber(i)}`) + "</button>").join("")}${value("pass-defense",'class="text-button"')}${l("保留手牌，放弃本次防御","Keep my card and pass")}</button></div><small>${l("打出防御牌后，立刻补一张。","Playing a defense lets you draw one immediately.")}</small>`,false);
    layer.querySelector("button")?.focus({preventScroll:true});
  } else if (modal === "pass") {
    layer.innerHTML = dialog(
      l("轮到下一位农场主", "Pass the device"),
      `<div class="pass-art">${art("back")}</div><h3>${fieldName(actingSeat(state))}</h3><p>${l("请将设备交给这位玩家，再查看手牌。", "Hand the device to this player before revealing the cards.")}</p>${closeButton("ready", l("我已接手，查看手牌", "Ready · reveal my cards"))}`,
      false,
      "center",
    );
  } else if (modal === "victory") {
    const series = state.series;
    const champion = series?.champion;
    const continuing = series && champion == null;
    const pretty = state.winKind === "pretty";
    const result = pretty ? l("三只猪全部打扮好了。","All three pigs are dressed up.") :
      l(`${count(state.winner)} 只小猪全都滚进了泥里。`, `All ${count(state.winner)} pigs are muddy.`);
    const reward = series && !(series.finalists && champion != null) ? l(`本局获得${pretty ? "奖杯" : "泥桶"}，计 ${series[state.winKind]} 分。`,`This round earns a ${pretty ? "trophy" : "bucket"} worth ${series[state.winKind]} points.`) : "";
    const next = continuing ? (!room || room.host ? closeButton("next-round", series.finalists ? l("开始决胜局","Play tiebreak") : l("下一局","Next round")) : l("等待房主发牌","Waiting for the host to deal")) :
      room ? (room.host ? closeButton("rematch",l("再来一局","Play again")) : l("等待房主","Waiting for host")) : closeButton("back-home",l("返回首页","Back to home"));
    layer.innerHTML = dialog(champion != null ? l("锦标赛冠军","Tournament champion") : pretty ? l("选美冠军！","Best in show!") : l("农场大获全胜！","A farmyard victory!"),
      `<div class="win-art">${art(pretty ? "pretty" : "trophy")}</div><h3>${seatName(champion ?? state.winner)}${l("赢了！"," won!")}</h3><p>${seatName(state.winner)} · ${result} ${reward}</p>${scoreboard()}${next}${value("close",'class="text-button"')}${l("回看牌桌","View final table")}</button>`, true,"center");

  }
}

function openModal(which) {
  if (!modal) focusBefore = document.activeElement;
  clearTimeout(aiTimer);
  modal = which;
  render();
  $("overlay").querySelector("button")?.focus({ preventScroll: true });
}
function closeModal() {
  if (modal === "pass" || modal === "defense") return;
  if (modal === "join" && connecting) {
    room?.close(false, false);
    room = null;
    connecting = false;
  }
  modal = null;
  render();
  if (focusBefore?.isConnected) focusBefore.focus({ preventScroll: true });
  else document.querySelector('[data-act="rules"]')?.focus({ preventScroll: true });
  if (screen !== "table") return;
  if (phase === "reveal" && aiAction) aiTimer = setTimeout(() => play(aiAction), 1500);
  else if (phase === "ready") scheduleAI();
  else if (phase === "resolve" && !transitionTimer) finishResolution();
}
function fly(source, target, kind) {
  if (reduced || !source || !target || !cards[kind]) return;
  const a = source.getBoundingClientRect(),
    b = target.getBoundingClientRect();
  const tile = document.createElement("span");
  tile.className = "flying-card k-" + kind;
  tile.innerHTML = art(kind);
  tile.style.left = a.left + a.width / 2 - 33 + "px";
  tile.style.top = a.top + a.height / 2 - 23 + "px";
  document.body.append(tile);
  const dx = b.left + b.width / 2 - a.left - a.width / 2,
    dy = b.top + b.height * 0.55 - a.top - a.height / 2;
  const motion = tile.animate(
    [
      { transform: "scale(.7) rotate(-9deg)", opacity: 0.7 },
      {
        transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 15}px) rotate(3deg)`,
        opacity: 1,
        offset: 0.5,
      },
      { transform: `translate(${dx}px,${dy}px) scale(.35)`, opacity: 0 },
    ],
    { duration: 480, easing: "ease-in-out" },
  );
  motion.onfinish = () => tile.remove();
  motion.oncancel = () => tile.remove();
}
function play(action) {
  if (room) {
    room.play(action);
    return;
  }
  const actor = actingSeat(state);
  const kind = state.players[actor].hand[action.slot];
  const from =
    actor === viewer
      ? document.querySelector(`[data-act="card"][data-slot="${action.slot}"]`)
      : document.querySelector(".other .farm-title");
  const to =
    action.type === "play" && !["rain","bird"].includes(kind)
      ? document.querySelector(`.pen[data-owner="${action.owner}"][data-index="${action.index}"]`)
      : action.type === "play"
        ? document.querySelector(".farms")
        : document.querySelector(".hand-head");
  const result = applyAction(state, action);
  if (!result) return;
  fly(from, to, kind);
  clearTimeout(aiTimer);
  selection = null;
  notice = "";
  aiAction = null;
  currentEvent = result;
  phase = "resolve";
  save();
  render();
  announce(describe(result));
  transitionTimer = setTimeout(finishResolution, reduced ? 520 : 1350);
}
function finishResolution() {
  transitionTimer = 0;
  if (modal) return;
  if (state.winner !== null) {
    currentEvent = { id: "win-" + state.number, kind: "win", actor: state.winner };
    render();
    transitionTimer = setTimeout(
      () => {
        transitionTimer = 0;
        if (!modal) {
          phase = "ready";
          openModal("victory");
        }
      },
      reduced ? 250 : 1500,
    );
  } else {
    phase = "ready";
    currentEvent = null;
    if (state.mode === "local" && viewer !== actingSeat(state)) {
      modal = "pass";
      viewer = actingSeat(state);
      opponent = (viewer + 1) % state.players.length;
    }
    render();
    scheduleAI();
  }
}
function scheduleAI() {
  clearTimeout(aiTimer);
  if (
    screen !== "table" ||
    state.mode !== "ai" ||
    actingSeat(state) === viewer ||
    state.winner !== null ||
    phase !== "ready" ||
    modal
  )
    return;
  aiTimer = setTimeout(() => {
    if (modal || phase !== "ready") return;
    aiAction = chooseMove(state, Math.random, state.difficulty || "medium");
    if (state.pending) { play(aiAction); return; }
    phase = "reveal";
    render();
    announce(aiPreview());
    aiTimer = setTimeout(() => play(aiAction), 1500);
  }, 850);
}
function restart() {
  clearTimeout(aiTimer);
  clearTimeout(transitionTimer);
  aiAction = null;
  currentEvent = null;
  phase = "ready";
  mobileLogOpen = false;
  screen = "table";
  state = newGame(setupMode === "ai" ? 2 : setupSeats, setupMode, Math.random, edition);
  state.difficulty = soloLevel;
  state.humanName = nickname.trim();
  viewer = 0;
  opponent = 1;
  selection = null;
  notice = "";
  modal = setupMode === "local" ? "pass" : null;
  save();
  render();
}
function resetTurnUI() {
  clearTimeout(aiTimer);
  clearTimeout(transitionTimer);
  transitionTimer = 0;
  selection = null;
  currentEvent = null;
  aiAction = null;
  phase = "ready";
  notice = "";
  mobileLogOpen = false;
}
function lobbyQR() {
  if (qr || qrPending || !room?.snapshot || screen !== "lobby") return;
  const live = room;
  qrPending = true;
  (window.qrcode ? Promise.resolve() : loadLibrary("qr.min.js"))
    .then(() => {
      if (room !== live) return;
      const code = window.qrcode(0, "M");
      code.addData(roomInvite(live.code));
      code.make();
      qr = code.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
      render();
    })
    .catch(() => {})
    .finally(() => {
      qrPending = false;
    });
}
function syncRoom() {
  if (!room?.snapshot) return;
  connecting = false;
  const v = room.snapshot;
  if (!v.game) {
    if (screen !== "lobby") {
      resetTurnUI();
      modal = null;
    }
    screen = "lobby";
    seenMatch = null;
    state = null;
    render();
    lobbyQR();
    return;
  }
  const first = screen !== "table" || seenMatch !== v.match;
  if (first) {
    resetTurnUI();
    viewer = v.me;
    opponent = (viewer + 1) % v.seats.length;
    modal = null;
    screen = "table";
    seenMatch = v.match;
    seenEvent = v.event?.id ?? 0;
  }
  state = v.game;
  if (first && state.winner !== null) modal = "victory";
  if (!first && v.event && v.event.id !== seenEvent) {
    seenEvent = v.event.id;
    const event = v.event;
    clearTimeout(transitionTimer);
    phase = "resolve";
    currentEvent = event;
    selection = null;
    notice = "";
    if (event.actor !== viewer) opponent = event.actor;
    else if (event.owner != null && event.owner !== viewer) opponent = event.owner;
    const from =
      event.actor === viewer
        ? document.querySelector(".hand-head")
        : document.querySelector(".other .farm-title");
    const target =
      event.owner != null
        ? document.querySelector(`.pen[data-owner="${event.owner}"][data-index="${event.index}"]`)
        : document.querySelector(".farms");
    fly(from, target, event.shown[0]);
    announce(describe(event));
    render();
    transitionTimer = setTimeout(finishResolution, reduced ? 520 : 1350);
  } else render();
}
function roomNotice(key) {
  if (["removed", "closed", "replaced"].includes(key)) {
    goHome();
    entryMessage = roomMessage(l, key);
    render();
    return;
  }
  entryMessage = roomMessage(l, key);
  notice = entryMessage;
  render();
}
async function enterRoom(host, restore = null) {
  if (connecting || room?.snapshot) return;
  if (location.protocol === "file:") {
    location.href =
      "https://jasonqwerty100987.github.io/muddy-pigs/" +
      (!host && /^\d{6}$/.test(joinCode) ? "?room=" + joinCode : "");
    return;
  }
  if (!host && !restore && !/^\d{6}$/.test(joinCode)) {
    entryMessage = roomMessage(l, "code");
    render();
    $("room-input")?.focus();
    return;
  }
  const name = (restore?.name || nickname.trim() || l("农场主", "Farmer")).slice(0, 20);
  store("nickname", name);
  nickname = name;
  entryMessage = "";
  connecting = true;
  render();
  const live = new FarmRoom(syncRoom, roomNotice);
  room = live;
  try {
    await live.open({ host, name, edition, code: host ? null : joinCode, restore });
  } catch (e) {
    if (room !== live) return;
    live.close(false, false);
    room = null;
    connecting = false;
    entryMessage = roomMessage(l, e.message);
    render();
  }
}
function goHome() {
  if (room) room.close();
  room = null;
  connecting = false;
  qr = "";
  qrPending = false;
  resetTurnUI();
  state = null;
  screen = "home";
  modal = null;
  entryMessage = "";
  const u = new URL(location.href);
  if (u.searchParams.has("room")) {
    u.searchParams.delete("room");
    history.replaceState(null, "", u);
  }
  render();
}
function resumeLocal() {
  const saved = read("match");
  if (!saved?.players || saved.mode === "online") return;
  resetTurnUI();
  state = saved;
  viewer = state.mode === "ai" ? 0 : actingSeat(state);
  opponent = (viewer + 1) % state.players.length;
  screen = "table";
  modal = state.winner !== null ? "victory" : state.mode === "local" ? "pass" : null;
  render();
  scheduleAI();
}
async function copyInvite() {
  const url = roomInvite(room.code);
  try {
    await navigator.clipboard.writeText(url);
    entryMessage = roomMessage(l, "copied");
    render();
  } catch {
    modal = "invite-link";
    render();
    $("invite-text")?.select();
  }
}

document.addEventListener("input", (e) => {
  if (e.target.id === "nick" || e.target.id === "join-nick") {
    nickname = e.target.value.slice(0, 20);
    store("nickname", nickname);
  }
  if (e.target.id === "room-input") {
    joinCode = e.target.value.replace(/[^0-9]/g, "").slice(0, 6);
    e.target.value = joinCode;
  }
});
document.addEventListener("submit", (e) => {
  if (e.target.id === "join-form") {
    e.preventDefault();
    enterRoom(false);
  }
});
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]");
  if (!b) return;
  const act = b.dataset.act;
  if (act === "quick" || act === "add-bot") {
    entryMessage = "";
    levelContext = act === "quick" ? "quick" : "bot";
    openModal("difficulty");
    return;
  }
  if ((act === "defend" || act === "pass-defense") && modal === "defense" && state.pending && actingSeat(state) === viewer) {
    const counter = state.pending.card === "escape" ? "lipstick" : "extraMud";
    const move = act === "defend" ? {type:"defend", slot:state.players[viewer].hand.indexOf(counter), index:Number(b.dataset.index)} : {type:"pass"};
    modal = null;
    play(move);
    return;
  }
  const chosenEdition = b.dataset.edition || b.dataset.box;
  if (act === "edition" && editions.includes(chosenEdition)) {
    if (screen === "lobby") { room?.setEdition(chosenEdition); return; }
    edition = chosenEdition; store("edition",edition); renderModal(); return;
  }
  if (act === "level") {
    const level = b.dataset.level;
    if (!levels.includes(level)) return;
    if (levelContext === "bot") {
      modal = null;
      room.addBot(level);
    } else {
      soloLevel = level;
      setupMode = "ai";
      restart();
    }
    return;
  }
  if (act === "local") {
    setupMode = "local";
    openModal("local");
    return;
  }
  if (act === "resume") {
    resumeLocal();
    return;
  }
  if (act === "host") {
    enterRoom(true);
    return;
  }
  if (act === "join-screen") {
    entryMessage = "";
    openModal("join");
    $("room-input")?.focus();
    return;
  }
  if (act === "recover") {
    const r = savedRoom();
    if (r) enterRoom(r.host, r);
    return;
  }
  if (act === "copy-invite") {
    copyInvite();
    return;
  }
  if (act === "remove-seat") {
    room.remove(room.snapshot.seats[Number(b.dataset.seat)].id);
    return;
  }
  if (act === "cover") {
    room.cover(Number(b.dataset.seat));
    return;
  }
  if (act === "deal") {
    room.deal();
    return;
  }
  if (act === "show-result" && state?.winner != null) { openModal("victory"); return; }
  if (act === "next-round") {
    if (room) { room.nextRound(); return; }
    const next = nextRound(state);
    if (!next) return;
    resetTurnUI(); state = next;
    viewer = state.mode === "ai" ? 0 : actingSeat(state);
    opponent = (viewer + 1) % state.players.length;
    modal = state.mode === "local" ? "pass" : null;
    save(); render(); scheduleAI(); return;
  }
  if (act === "rematch") {
    room.lobby();
    return;
  }
  if (act === "back-home") {
    if (room) openModal("room-menu");
    else goHome();
    return;
  }
  if (act === "leave-room") {
    goHome();
    return;
  }
  if (act === "recent") {
    mobileLogOpen = !mobileLogOpen;
    renderSide();
    return;
  }
  if (act === "language") {
    lang = lang === "zh" ? "en" : "zh";
    notice = "";
    preferences();
    render();
    return;
  }
  if (act === "motion") {
    reduced = !reduced;
    preferences();
    render();
    return;
  }
  if (act === "close") {
    closeModal();
    return;
  }
  if (act === "rules" || act === "history") {
    openModal(act);
    return;
  }
  if (act === "mode") {
    setupMode = b.dataset.option;
    renderModal();
    return;
  }
  if (act === "seats") {
    setupSeats = Number(b.dataset.option);
    renderModal();
    return;
  }
  if (act === "start") {
    restart();
    return;
  }
  if (act === "ready") {
    modal = null;
    render();
    return;
  }
  if (act === "opponent") {
    opponent = Number(b.dataset.seat);
    notice = "";
    render();
    return;
  }
  if (act === "card" && canAct()) {
    const slot = Number(b.dataset.slot);
    selection = selection === slot ? null : slot;
    notice = "";
    const kind = currentCard();
    if (["bolt", "scrub"].includes(kind)) {
      const legal = targets(state, kind);
      if (legal.length && !legal.some((t) => t.owner === opponent)) opponent = legal[0].owner;
    }
    render();
    document.querySelector(`[data-slot="${slot}"]`)?.focus({ preventScroll: true });
    return;
  }
  if (act === "pig" && !modal && phase === "ready") {
    const owner = Number(b.dataset.owner),
      index = Number(b.dataset.index),
      kind = currentCard();
    if (!kind) {
      inspected = { owner, index };
      openModal("inspect");
      return;
    }
    if (!canAct()) return;
    if (["rain","bird"].includes(kind)) {
      notice = targetPrompt(kind);
      renderHand();
      return;
    }
    const issue = targetIssue(state, kind, owner, index);
    if (issue) {
      notice = translated(issues[issue]);
      renderHand();
      announce(notice);
      return;
    }
    play({ type: "play", slot: selection, owner, index });
    return;
  }
  if (!canAct()) return;
  if (act === "exchange") play({ type: "exchange" });
  if (act === "discard" && selection !== null) play({ type: "discard", slot: selection });
  if (act === "bird" && currentCard() === "bird") play({ type:"play", slot:selection });
  if (act === "rain" && currentCard() === "rain") play({ type: "play", slot: selection });
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && modal) {
    closeModal();
    return;
  }
  if (e.key === "Escape" && selection !== null) {
    selection = null;
    notice = "";
    render();
    return;
  }
  if (e.key === "Tab" && modal) {
    const buttons = [
      ...$("overlay").querySelectorAll("button:not(:disabled), input:not(:disabled), a[href]"),
    ];
    if (!buttons.length) return;
    const index = buttons.indexOf(document.activeElement);
    if (index < 0 || (!e.shiftKey && index === buttons.length - 1) || (e.shiftKey && index === 0)) {
      e.preventDefault();
      buttons[e.shiftKey ? buttons.length - 1 : 0].focus();
    }
  }
});
systemMotion.addEventListener("change", (e) => {
  if (read("prefs")?.reduced == null) {
    reduced = e.matches;
    render();
  }
});
render();
const previousRoom = savedRoom();
if (previousRoom && (!joinCode || previousRoom.code === joinCode))
  enterRoom(previousRoom.host, previousRoom);

window.addEventListener("pagehide", () => {
  if (!room || room.closed) return;
  if (!room.host && room.conn?.open) room.conn.send({ type: "away" });
  room.close(false, false);
});
window.addEventListener("pageshow", (e) => {
  if (e.persisted && room?.closed) location.reload();
});
