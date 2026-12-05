export const cards = {
  extraMud: [
    ["额外泥巴","Extra Mud"],
    ["遇到大雨或对手刷洗时，保住自己一只受影响的脏猪，立即补一张。","Save one of your muddy pigs from rain or a rival brush, then draw one."],
    ["防御","Defense"],
  ],
  lipstick: [
    ["口红","Lipstick"],
    ["对手让你的漂亮猪逃走时，保住它的装扮，立即补一张。","When a rival plays Runaway on your pretty pig, keep its outfit and draw one."],
    ["防御","Defense"],
  ],
  pretty: [
    ["漂亮猪","Pretty Pig"],
    ["打扮任一只未钉门的小猪。撑伞挡雨，保留下层猪面。","Dress up any unboarded pig. Its parasol keeps the face underneath safe."],
    ["装扮","Dress up"],
  ],
  escape: [
    ["逃走","Runaway"],
    ["移走任一只猪的装扮，恢复它之前的脏或净。","Remove any pig’s outfit to reveal its original muddy or clean face."],
    ["还原","Reveal"],
  ],
  bird: [
    ["幸运小鸟","Lucky Bird"],
    ["继续打出或弃掉其余手牌，再补三张。其他小鸟直接弃掉。","Play or discard your remaining hand, then draw three. Extra birds are discarded."],
    ["连出","Play on"],
  ],
  mud: [
    ["泥巴浴", "Mud bath"],
    ["让自己的一只干净猪变脏。", "Make one of your clean pigs muddy."],
    ["弄脏", "Mud"],
  ],
  rain: [
    ["大雨", "Rainstorm"],
    ["洗净所有露天脏猪，包括自己的。", "Wash every muddy pig without a barn, including yours."],
    ["全场", "Weather"],
  ],
  barn: [
    ["猪舍", "Barn"],
    [
      "为自己的一只猪挡雨。农夫仍可进门。",
      "Shelter one of your pigs from rain. Farmers can still enter.",
    ],
    ["建造", "Build"],
  ],
  bolt: [
    ["闪电", "Lightning"],
    ["拆掉对手没有避雷针的猪舍和门板。", "Destroy a rival barn and its boards unless it has a rod."],
    ["拆除", "Strike"],
  ],
  rod: [
    ["避雷针", "Lightning rod"],
    ["装在自己的猪舍上，永久防雷。", "Fit your barn with permanent lightning protection."],
    ["防雷", "Protect"],
  ],
  scrub: [
    ["农夫刷洗", "Scrubbing brush"],
    ["洗净对手一只没有钉门保护的脏猪。", "Wash one rival muddy pig without a boarded door."],
    ["洗净", "Wash"],
  ],
  door: [
    ["钉牢木门", "Boarded door"],
    ["给住着脏猪的自家猪舍钉门，挡住农夫。", "Board up your muddy pig’s barn to keep farmers out."],
    ["封门", "Protect"],
  ],
};
export const issues = {
  responseOnly:["这是防御牌。小猪受到对应攻击时，会提示你使用。","This is a defense. You’ll be prompted when a matching attack threatens your pig."],
  alreadyPretty:["这只猪已经打扮好了。","This pig is already dressed up."],
  prettyDoor:["漂亮猪的猪舍不能钉门。","A pretty pig’s barn cannot be boarded up."],
  needPretty:["逃走只能用在漂亮猪身上。","Choose a pig wearing an outfit."],
  parasol:["漂亮猪受装扮保护，先用逃走移除。","Use Runaway to remove the outfit first."],
  choosePig: ["选择一只猪。", "Choose a pig."],
  opponentOnly: ["这张牌要用在对手的农场。", "Use this card on a rival farm."],
  ownOnly: ["这张牌要用在自己的农场。", "Use this card on your own farm."],
  alreadyDirty: ["这只猪已经是脏的。", "This pig is already muddy."],
  alreadyBarn: ["这里已经有猪舍。", "This pig already has a barn."],
  needBarn: ["要先给这只猪建一个猪舍。", "This pig needs a barn first."],
  alreadyRod: ["这个猪舍已经有避雷针。", "This barn already has a lightning rod."],
  needDirty: ["只有住着脏猪的猪舍才能钉门。", "You can only board a barn with a muddy pig."],
  alreadyDoor: ["门上已经钉好了木板。", "The door is already boarded."],
  alreadyClean: ["这只猪已经是干净的。", "This pig is already clean."],
  doorBlocks: ["木门已钉牢，农夫进不去。", "The boarded door keeps the farmer out."],
  noBarn: ["这里只有猪，没有可拆的猪舍。", "There is no barn here to strike."],
  rodBlocks: ["避雷针保护着这个猪舍。", "The lightning rod protects this barn."],
};
export const ruleText = [
  [
    "把自己所有的猪弄脏，立即获胜。两人局每人 5 只，三人局 4 只，四人局 3 只。",
    "Make all your pigs muddy to win immediately. Each player gets 5 pigs with two players, 4 with three, or 3 with four.",
  ],
  [
    "轮到你时，点一张手牌查看效果，再点发亮的目标出牌。大雨作用于全桌，用「打出大雨」确认。再次点选中的手牌可以收起。",
    "On your turn, select a card to preview it, then tap a highlighted target to play. For rain, use Play rainstorm. Tap the selected card again to put it back.",
  ],
  [
    "每回合使用一张牌，或弃一张，之后补一张。三张都无法使用时，可公开这三张，一次换三张。抽牌堆耗尽会洗回弃牌。",
    "Play or discard one card, then draw one. If all three cards are unplayable, you may reveal and exchange all three. When the deck runs out, shuffle the discards back in.",
  ],
  [
    "屋顶挡雨，钉门挡农夫，避雷针防闪电。脏猪住进同时有门板和避雷针的猪舍，就能一直保持脏兮兮。",
    "Roofs stop rain, boards keep farmers out, and rods stop lightning. A muddy pig in a barn with boards and a rod stays muddy for the rest of the game.",
  ],
];
const paths = {
  book: '<path d="M3 5c3-1 6 0 9 2 3-2 6-3 9-2v14c-3-1-6 0-9 2-3-2-6-3-9-2zM12 7v14"/>',
  cards:
    '<rect x="7" y="5" width="13" height="16" rx="2"/><path d="M15 3H6a2 2 0 0 0-2 2v12m7-4 2-3 3 3-3 3z"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  lang: '<path d="M2 5h12M8 3v2m-4 4c2 3 4 5 8 7M11 6c-1 4-4 8-8 11m11 3 4-11 4 11m-7-3h6"/>',
  log: '<path d="M5 3h13a2 2 0 0 1 2 2v16H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm3 0v18m3-13h6m-6 4h6m-6 4h4"/>',
  flag: '<path d="M5 21V4c4-4 8 3 14-1v10c-6 4-10-3-14 1"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  leaf: '<path d="M4 19C1 9 8 4 20 3c0 12-6 17-13 15m-3 3 11-12"/>',
  barn: '<path d="m2 11 3-6 7-3 7 3 3 6-3-1v11H5V10ZM9 21v-8h6v8"/>',
  door: '<rect x="4" y="6" width="16" height="14" rx="2"/><path d="m5 16 14-6"/>',
  rod: '<path d="m14 2-8 12h6l-2 8 9-13h-7z"/>',
  drop: '<path d="M12 2C9 7 5 11 5 15a7 7 0 0 0 14 0c0-4-4-8-7-13Z"/>',
  mud: '<path d="M3 16c0-2 2-4 5-4 0-4 5-6 7-2 2-1 5 0 5 3 4 5-2 7-9 7-4 0-8 0-8-4Z"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  settings: '<path d="M3 6h18M3 12h18M3 18h18"/><path d="M7 4v4m9 2v4m-6 2v4" stroke-width="4"/>',
  people:
    '<circle cx="8" cy="8" r="3"/><path d="M2 20c0-8 12-8 12 0m1-14a3 3 0 0 1 0 6m1 3c4-1 6 2 6 5"/>',
  spark: '<path d="m12 2 2.3 7.7L22 12l-7.7 2.3L12 22l-2.3-7.7L2 12l7.7-2.3z"/>',
  play: '<path d="m8 4 12 8-12 8z"/>',
  exchange: '<path d="M3 8h16l-4-4m6 12H5l4 4"/>',
  pile: '<rect x="6" y="5" width="13" height="16" rx="2"/><path d="M15 2H5a2 2 0 0 0-2 2v12"/>',
};
export function icon(key) {
  return (
    '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
    paths[key] +
    "</svg>"
  );
}
