import { art } from "./art.js";
import { icon } from "./copy.js";
import { levels } from "./room.js";

export const escapeHTML = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
export const levelName = (l, v) =>
  ({ normal: l("普通", "Normal"), medium: l("中等", "Medium"), hard: l("困难", "Hard") })[v];
const button = (id, text, cls = "soft", extra = "") =>
  `<button type="button" class="entry-button ${cls}" data-act="${id}" ${extra}>${text}</button>`;
export const roomInvite = (code) => {
  const u = new URL(location.href);
  u.search = "";
  u.hash = "";
  u.searchParams.set("room", code);
  return u.href;
};
export function roomMessage(l, key) {
  const labels = {
    network: [
      "连接房间服务失败，请检查网络后重试。",
      "Could not reach the room service. Check your connection and retry.",
    ],
    "peer-unavailable": [
      "找不到这个房间，请确认房号和房主是否在线。",
      "Room not found. Check the code and that the host is online.",
    ],
    "unavailable-id": ["房间号暂时被占用，请稍后重试。", "The room code is in use. Try again shortly."],
    full: ["这个房间已经坐满。", "This room is full."],
    started: ["这局已经开始，请等下一局。", "The game has started. Join the next round."],
    replaced: ["这个座位已在另一标签页打开。", "This seat was opened in another tab."],
    removed: ["你的座位已从房间移除。", "Your seat was removed from the room."],
    closed: ["房主已关闭房间。", "The host closed the room."],
    stale: ["牌桌已更新，请重新选择。", "The table changed. Choose again."],
    invalid: ["无法加入，请再试一次。", "Could not join. Try again."],
    code: ["请输入六位数字房间号。", "Enter a six-digit room code."],
    lost: ["与房主断开，正在重连…", "Host connection lost. Reconnecting…"],
    copied: ["邀请链接已复制。", "Invite link copied."],
    busy: ["正在连接房间…", "Connecting to the room…"],
  };
  const pair = labels[key] || labels.network;
  return l(...pair);
}
export function homeHTML({ l, name, resume, restore, busy, message, offline }) {
  const action = (id, mark, title, detail, style) =>
    button(
      id,
      `<i>${icon(mark)}</i><span><strong>${title}</strong><small>${detail}</small></span>`,
      `launch ${style}`,
      busy ? "disabled" : "",
    );
  return `<div class="home-cover"><img src="./farm-cover.svg" alt="" fetchpriority="high"><div class="cover-caption"><h2>${l("泥巴浴，还是选美秀？", "Mud bath or beauty show?")}</h2><p>${icon("people")}${l("2–4 人", "2–4 players")}<i></i>${icon("clock")}${l("约 10 分钟", "About 10 min")}</p></div></div>
 <section class="home-actions"><h2>${l("开始游戏", "Play a game")}</h2>
 <label class="field">${l("你的昵称", "Your name")}<input id="nick" maxlength="20" autocomplete="nickname" placeholder="${l("农场主", "Farmer")}" value="${escapeHTML(name)}"></label>
 ${action("quick", "spark", l("快速 1v1", "Quick duel"), l("挑选难度，挑战榛果 AI", "Pick a difficulty and take on Hazel"), "quick")}
 ${action("host", "barn", l("创建房间", "Create a room"), l("邀请朋友，也可以添加 AI", "Invite friends or add AI players"), "host")}
 ${action("join-screen", "people", l("加入房间", "Join a room"), l("输入朋友的六位房号", "Enter a friend’s six-digit code"), "join")}
 <div class="home-links">${button("local", icon("cards") + l("同屏轮流玩", "Pass & play"), "link", busy ? "disabled" : "")}${resume ? button("resume", icon("play") + l("继续本地对局", "Resume local game"), "link", busy ? "disabled" : "") : ""}${restore ? button("recover", icon("exchange") + l("重新连接房间", "Reconnect to room"), "link", busy ? "disabled" : "") : ""}</div>
 ${offline ? `<small>${l("离线文件可玩 AI 和同屏模式。联机将打开网页版。", "AI and pass & play work offline. Rooms open the web version.")}</small>` : ""}
 <div class="entry-feedback" role="status">${escapeHTML(message)}</div></section>`;
}
export function editionName(l, edition) {
  return {classic:l("经典","Classic"),beauty:l("小猪选美","Pretty Pigs"),tournament:l("选美锦标赛","Tournament")}[edition || "classic"];
}
export function editionPicker(l, edition, editable = true) {
  if (!editable) return `<p>${l("本房玩法","Room rules")} · <b>${editionName(l,edition)}</b></p>`;
  const hint = edition === "classic" ? l("把自己的猪全部弄脏即可获胜。","Make your whole herd muddy to win.") :
    edition === "beauty" ? l("每人三只猪。全脏或全漂亮，先达成者获胜。","Three pigs each. Win with an all-muddy or all-pretty herd.") :
    l("跨局收集奖杯和泥桶，任一叠发完后比总分。","Collect trophies and buckets across rounds. Score when one stack runs out.");
  return `<fieldset class="edition-picker"><legend>${l("玩法","Game rules")}</legend><div>${["classic","beauty","tournament"].map(e=>button("edition",editionName(l,e),e === edition ? "chosen" : "",`data-edition="${e}" aria-pressed="${e === edition}"`)).join("")}</div><small>${hint}</small></fieldset>`;
}
export function difficultyHTML(l) {
  const descriptions = {
    normal: l("轻松练习，熟悉手牌", "An easygoing way to learn the cards"),
    medium: l("兼顾弄脏小猪和保护猪舍", "Balances muddy pigs and well-protected barns"),
    hard: l("盯紧领先玩家，优先阻止胜利", "Targets the leader and blocks winning moves"),
  };
  return `<div class="level-list">${levels.map((level, i) => button("level", `<span class="level-mark">${icon(["leaf", "barn", "rod"][i])}</span><span><strong>${levelName(l, level)}</strong><small>${descriptions[level]}</small></span>`, "level-choice", `data-level="${level}"`)).join("")}</div>`;
}
export function lobbyHTML({ l, room, message, qr }) {
  const v = room.snapshot,
    occupied = v.seats.length;
  const seats = v.seats
    .map(
      (s, i) =>
        `<li><i class="seat-icon ${s.bot ? "bot" : ""}">${icon(s.bot ? "spark" : "people")}</i><span><strong>${escapeHTML(s.name)}${i === v.me ? " · " + l("你", "You") : ""}</strong><small>${s.bot ? "AI · " + levelName(l, s.level) : i === 0 ? l("房主", "Host") : s.online ? l("已就座", "Connected") : l("离线", "Offline")}</small></span>${room.host && i > 0 ? button("remove-seat", l("移除", "Remove"), "link", `data-seat="${i}"`) : ""}</li>`,
    )
    .join("");
  return `<section class="invite-panel"><h2>${l("邀请朋友入场", "Invite your friends")}</h2><small>${l("房间号", "Room code")}</small><strong class="big-code">${room.code}</strong><div class="room-qr">${qr || icon("barn")}</div><p>${l("扫码加入，或在首页输入房间号。", "Scan to join or enter the room code on the home screen.")}</p>${button("copy-invite", icon("people") + l("复制邀请链接", "Copy invite link"))}</section>
 <section class="home-actions seats"><header><h2>${l("等候开局", "Waiting room")}</h2><b>${occupied}/4</b></header>${editionPicker(l,v.edition,room.host)}<ul>${seats}${Array.from({ length: 4 - occupied }, () => `<li class="empty-seat">${icon("people")}${l("空位", "Open seat")}</li>`).join("")}</ul>
 ${room.host ? `${occupied < 4 ? button("add-bot", icon("plus") + l("添加 AI 对手", "Add an AI player")) : ""}${button("deal", icon("play") + l("开始对局", "Start game"), "primary", occupied < 2 || !v.seats.every((s) => s.online) ? "disabled" : "")}<small>${l("至少两位玩家即可开始，房主需保持页面打开。", "Start with at least two players. Keep the host tab open.")}</small>` : `<p>${l("等待房主开始对局。", "Waiting for the host to deal.")}</p>`}
 <div class="entry-feedback" role="status">${escapeHTML(message)}</div></section>`;
}
