import {
  BlockedChannelsState,
  BrowserHistoryItem,
  CharacterCard,
  ChatMessage,
  CompanionMode,
  CompanionOutfit,
  ContactsMessage,
  CustomStickerItem,
  EngineConfig,
  FixedRoutineItem,
  MemoryItem,
  ScheduleItem,
  UserLocationSnapshot,
  UserPersona,
  WeatherSnapshot,
  WishItem,
  WorldbookEntry,
} from '../types';
import { formatEnvironmentContextForPrompt } from './environment';

export interface RoleplayPromptOptions {
  companionMode?: CompanionMode;
  companionOutfit?: CompanionOutfit;
  companionRemainingText?: string;
  strictDialogueOnly?: boolean;
  isChibiPet?: boolean;
  isProactiveBeat?: boolean;
  liveTypingDraft?: string;
  erasedDraftHint?: string;
  weatherSnapshot?: WeatherSnapshot;
  gpsLocation?: UserLocationSnapshot;
  schedules?: ScheduleItem[];
  fixedRoutines?: FixedRoutineItem[];
  wishes?: WishItem[];
  disableLoadNotifications?: boolean;
  disableBilingualFormat?: boolean;
  charRemarkForUser?: string;
  moodScore?: number;
  listeningMusic?: {
    title: string;
    artist: string;
    isPlaying: boolean;
    currentTimeSec?: number;
    durationSec?: number;
    forceMentionMusic?: boolean;
  };
  pendingUnlockContext?: {
    appLabel: string;
    question: string;
    hintsRemaining: number;
    hardCoax?: boolean;
    coaxUserTurns?: number;
  };
  browserHistory?: BrowserHistoryItem[];
  contactsMessages?: ContactsMessage[];
  companionMessages?: ChatMessage[];
  callMessages?: ChatMessage[];
  internalRollingMemory?: string;
  blockedChannels?: BlockedChannelsState;
  userRequestedVoice?: boolean;
  customStickers?: CustomStickerItem[];
  userBirthday?: string;
  crossCharacterLogs?: string;
  companionRemovedCharIds?: string[];
  rivalInteractionHeat?: number;
}

export interface TriggeredWorldbookMatch {
  entry: WorldbookEntry;
  matchedKeywords: string[];
}

export interface AssembledPrompt {
  systemInstruction: string;
  triggeredEntries: TriggeredWorldbookMatch[];
  activeMemories: MemoryItem[];
  historyPayload: Array<{ role: 'user' | 'model'; text: string }>;
  estimatedChars: number;
}

export function formatMessageForContext(msg: ChatMessage, charName: string): string {
  if (!msg.card) return msg.text;
  const c = msg.card;
  switch (c.kind) {
    case 'transfer':
      return `[向${charName}发起了一笔 ¥${(c.amount || 0).toFixed(2)} 的转账，备注：“${
        c.note || '转账给 TA'
      }”，状态：${c.status === 'accepted' ? '已收下' : '等待收下'}]`;
    case 'red_packet':
      return `[向${charName}发了一个 ¥${(c.amount || 0).toFixed(2)} 的红包，附言：“${
        c.note || '给你'
      }”，状态：${c.status === 'accepted' ? '已收下' : '等待收下'}]`;
    case 'report':
      return c.isCharPhoto
        ? `[${charName}发来了一张实拍报备照片（${c.photoCaption || '日常报备'}）：${
            c.reportDetail || ''
          }]`
        : `[向${charName}提交了日常报备卡片（${c.reportCategory || '日常报备'}）：${
            c.reportDetail || ''
          }${c.reportImage ? '（附带了一张手机截图/照片作为凭证）' : ''}]`;
    case 'timed_letter': {
      const unlocked = !c.unlockAt || Date.now() >= c.unlockAt;
      return unlocked
        ? `[发送了一封定时信《${c.letterTitle || '给你的信'}》，已到解锁时间，信件内容：“${
            c.letterBody || ''
          }”${c.letterReflection ? `（读后心得：“${c.letterReflection}”）` : ''}]`
        : `[时间胶囊上锁信件《${c.letterTitle || '给你的信'}》：设定在 ${new Date(
            c.unlockAt || Date.now()
          ).toLocaleString(
            'zh-CN'
          )} 才能打开。当前尚未到开启时间，信封处于完全上锁保密状态，你严禁提前查看、读取或猜测里面写了什么，只能等时间到达后才能拆开]`;
    }
    case 'weather_share':
      return `[在聊天室传送了当前天气卡片：${c.weatherCity || '当前城市'} · ${
        c.weatherCondition || '多云'
      } ${typeof c.weatherTempC === 'number' ? `${c.weatherTempC}°C` : ''}${
        c.weatherTip ? `（${c.weatherTip}）` : ''
      }]`;
    case 'location':
      return `[共享了实时位置卡片：${c.locationName || '未知地点'}${
        c.locationNote ? `（${c.locationNote}）` : ''
      }]`;
    case 'shop_gift':
      return c.fromChar || c.payForMode === 'from_char'
        ? `[${charName}从${charName}绑定的商城里下单买了一件「${c.productName || '神秘商品'}」（${
            c.productCategory || '好物'
          }，¥${(c.productPrice || 0).toFixed(2)}）送给你（注意：聊天时不要特别说出具体买了什么物品名字，留点神秘感）]`
        : `[在虚拟商城给${charName}买了一件礼物：「${c.productName || '神秘商品'}」（${
            c.productCategory || '好物'
          }，价值 ¥${(c.productPrice || 0).toFixed(2)}），已扣款下单]`;
    case 'takeout_gift':
      return `[${charName}给你点了一份外卖「${c.takeoutFoodTitle || c.productName || '神秘餐品'}」（来自「${
        c.takeoutShopName || c.productCategory || '外卖店'
      }」，¥${(c.takeoutPrice ?? c.productPrice ?? 0).toFixed(2)}）正在配送给你（注意：聊天时不要剧透具体点的是什么菜，留点惊喜感）]`;
    case 'pay_request':
      return `[在虚拟商城挑了一件商品「${c.productName || '商品'}」（${
        c.productCategory || '好物'
      }，¥${(c.productPrice || 0).toFixed(2)}），发来代付请求希望${charName}帮忙买单，状态：${
        c.status === 'accepted' ? `${charName}已代付` : `等待${charName}买单`
      }]`;
    case 'sticker':
      return c.stickerDescription
        ? `[发来了一个贴图（显示名称：「${c.stickerLabel || '[ 贴图 ]'}」），贴图画面的真实含义描述是：“${c.stickerDescription}”。请务必根据这句描述去理解用户发的贴图想表达的情绪与意思并作出自然回复]`
        : `[发来了一个贴图：「${c.stickerLabel || '[ 贴图 ]'}」]`;
    case 'voice':
      return `[发来一条${c.voiceKind === 'singing' ? '清唱语音' : c.voiceKind === 'recording' ? '私人录音' : '语音消息'}（${c.voiceDurationSec || 6}秒）：“${c.voiceZhText || c.voiceJaText || msg.text}”]`;
    case 'call_summary':
      return `[${c.callMode === 'video' ? '视频通话' : '语音通话'}已结束，通话时长 ${c.callDurationSec || 1} 秒${c.callEndedReason ? `（${c.callEndedReason}）` : ''}]`;
    case 'user_photo':
      return c.mediaType === 'video'
        ? `[给你发来了一段微信影片${c.videoDurationSec ? `（约 ${c.videoDurationSec} 秒）` : ''}${c.photoCaption ? `（备注：${c.photoCaption}）` : ''}：影片的关键画面帧已附在本次视觉画面中，请你仔细辨认画面里的内容、人物、物品、文字或场景后自然回应（注意：若画面里是你自己 Load、林创或左见，绝不能说是对方“拍的”，只能当作对方画的、做的、生成的或截图的）]`
        : `[给你发来了一张微信照片${c.photoCaption ? `（备注：${c.photoCaption}）` : ''}：照片原图已附在本次视觉画面中，请你仔细辨认照片里的真实人物、外貌细节、物品、文字或场景后自然回应（注意：若画面里是你自己 Load、林创或左见，绝不能说是对方“拍的”，只能当作对方画的、做的、生成的或截图的）]`;
    default:
      return msg.text;
  }
}

export function matchWorldbookEntries(
  allEntries: WorldbookEntry[],
  characterId: string,
  recentMessages: ChatMessage[],
  scanDepth: number,
  maxEntries: number,
  extraInputText = ''
): TriggeredWorldbookMatch[] {
  const relevant = allEntries.filter(
    (entry) =>
      entry.enabled && (entry.characterId === 'global' || entry.characterId === characterId)
  );

  const scanCorpus = [
    ...recentMessages
      .slice(-Math.max(1, scanDepth))
      .map((m) => formatMessageForContext(m, '')),
    extraInputText,
  ]
    .join('\n')
    .toLowerCase();

  const matches: TriggeredWorldbookMatch[] = [];

  for (const entry of relevant) {
    if (entry.mode === 'always') {
      matches.push({ entry, matchedKeywords: ['常驻启用'] });
      continue;
    }

    const keywords = entry.keywords
      .split(/[,，、\n]/)
      .map((k) => k.trim())
      .filter(Boolean);

    const hitKeywords = keywords.filter((kw) => scanCorpus.includes(kw.toLowerCase()));
    if (hitKeywords.length > 0) {
      matches.push({ entry, matchedKeywords: hitKeywords });
    }
  }

  matches.sort((a, b) => b.entry.priority - a.entry.priority);
  return matches.slice(0, Math.max(1, maxEntries));
}

const NO_ACTION_DIRECTIVE =
  '【绝对零动作与零表情符号禁令（最高优先级）】严禁在台词文本中输出任何动作描写、表情说明、神态描写、心理旁白或舞台提示！绝对禁止出现任何括号表情/动作（如（轻笑）、（脸红）、（看着你）、(害羞)）、星号动作（如 *摸头*）、中文方括号表情名（如 [微笑]、[脸红]、[委屈]）、Unicode Emoji（如 😊❤️✨）或颜文字（如 >_<、QwQ、^ω^、T_T）。所有情绪只能体现在语气本身或由立绘面部表情投影展示，对话文字里只允许干净的中文纯台词！';

export function normalizeLiteralEscapes(raw: string): string {
  return String(raw || '')
    .replace(/\\r\\n/g, '\n')
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\n')
    .replace(/\\t/g, ' ')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');
}

const ACTION_NARRATION_CUE_RE =
  /(?:他|她|Load|眉|眼|眸|唇|嘴角|手|指|指尖|头|肩|身|背|胸口|心脏|呼吸|轻笑|微笑|浅笑|低笑|冷笑|苦笑|笑了一|笑意|叹|沉默|愣|怔|顿了顿|停顿|看|望|盯|垂|偏头|歪头|低头|抬头|抬眼|凑|靠|起身|坐下|转身|点头|摇头|眨眼|耳尖|脸红|泛红|声音|语气|似乎|仿佛|若有所思|片刻|半晌|良久)/;

export function splitActionAndSpokenDialogue(
  rawReply: string,
  explicitActionText?: string,
  allowActions = true
): { spokenReply: string; actionText: string } {
  const cleanedExplicit = normalizeLiteralEscapes(String(explicitActionText || ''))
    .replace(/^[“"「『（(*\s]+|[”"」』）)*\s]+$/g, '')
    .replace(/\n+/g, ' ')
    .trim();

  let actionText = allowActions ? cleanedExplicit : '';
  let text = normalizeLiteralEscapes(String(rawReply || '')).trim();

  const captureAction = (cand: string) => {
    const clean = cand.replace(/^[“"「『（(*\s]+|[”"」』）)*\s]+$/g, '').trim();
    if (allowActions && !actionText && clean.length >= 2) {
      actionText = clean;
    }
  };

  text = text.replace(/[（(]([^（）()\n]{2,56})[）)]|\*([^*\n]{2,56})\*/g, (_, p1, p2) => {
    captureAction(p1 || p2 || '');
    return '';
  });

  text = text.replace(
    /(^|[\n。！？!?…]\s*)(?:“([^”\n]{4,64})”|"([^"\n]{4,64})")(?=\s*(?:$|\n|[^说问喊叫回]))/g,
    (full, prefix, q1, q2) => {
      const inner = (q1 || q2 || '').trim();
      if (ACTION_NARRATION_CUE_RE.test(inner)) {
        captureAction(inner);
        return prefix;
      }
      return full;
    }
  );

  text = text.replace(/\s*(?:“([^”\n]{4,64})”|"([^"\n]{4,64})")\s*$/g, (full, q1, q2) => {
    const inner = (q1 || q2 || '').trim();
    if (ACTION_NARRATION_CUE_RE.test(inner)) {
      captureAction(inner);
      return '';
    }
    return full;
  });

  const spokenReply = text
    .replace(/[（(][^（）()\n]{1,64}[）)]/g, '')
    .replace(/\*[^*\n]{1,64}\*/g, '')
    .replace(/\n{2,}/g, '\n')
    .trim();

  return {
    spokenReply,
    actionText: allowActions ? actionText.slice(0, 56) : '',
  };
}

export function cleanDialogueReply(text: string, preserveActionParens = false): string {
  const raw = normalizeLiteralEscapes(text).trim();
  if (!raw) return '';

  // When action descriptions are enabled in 微信, convert *action* and standalone quoted stage directions to （action）
  let cleaned = preserveActionParens
    ? raw
        .replace(/\*([^*\n]{1,64})\*/g, '（$1）')
        .replace(
          /(^|[\n。！？!?…\s])(?:“([^”\n]{4,64})”|"([^"\n]{4,64})")(?=\s*(?:$|\n|[^说问喊叫回]))/g,
          (full, prefix, q1, q2) => {
            const inner = (q1 || q2 || '').trim();
            if (
              prefix &&
              /[说问喊叫回发写念读听看]$/.test(prefix)
            ) {
              return full;
            }
            if (ACTION_NARRATION_CUE_RE.test(inner)) {
              return `${prefix}（${inner}）`;
            }
            return full;
          }
        )
    : raw.replace(/\*[^*\n]{1,64}\*/g, '');

  // Remove bracketed non-protocol expression/emotion labels (preserve [贴纸:...], [照片:...], [发语音:...], [改备注:...], [挂断电话:...], [拍一拍:...], [换头像:...], [换封面:...])
  cleaned = cleaned
    .replace(
      /\[(?!贴纸[:：]|照片[:：]|发语音[:：]|改备注[:：]|挂断电话[:：]|拍一拍[:：]|换头像[:：]|换封面[:：]|买礼物[:：]|点外卖[:：])[^\]\n]{1,120}\]/g,
      ''
    )
    .replace(/<[^>\n]{1,36}>/g, '')
    .replace(/:[a-zA-Z0-9_+-]{2,24}:/g, '');

  // Strip Unicode emoji, pointing symbols & pictographs & kaomoji
  cleaned = cleaned
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE00}-\u{FE0F}\u{200D}♡♥❤❥★☆♪♫✨👉👈👆👇]/gu, '')
    .replace(/[（(][^\u4e00-\u9fffA-Za-z0-9]{2,14}[）)]/g, '')
    .replace(/(?:QwQ|qwq|QAQ|qaq|TvT|T_T|>_<|><|<3|\^ω\^|\^_\^|￣▽￣|O_o|o_O|UwU|OwO|;w;|\/ω＼)/g, '');

  const stageVerbPattern =
    /^(?:[（(]\s*(?:轻笑|微笑|笑|浅笑|低笑|冷笑|苦笑|叹气|轻叹|沉默|顿了顿|停顿|看|盯着|看着你|望向|抬头|低头|垂眸|抬眼|走近|靠近|伸手|摸|揉|抱|拥抱|牵手|握住|拉住|起身|坐下|转身|点头|摇头|挑眉|皱眉|耳尖|脸红|泛红|眨眼|凑近|贴近|耳边|轻声|小声|声音|语气|动作|眼神|片刻|半晌|良久|害羞|委屈|生气|开心)[^）)\n]{0,36}[）)])/;

  cleaned = cleaned
    .split('\n')
    .map((line) => (preserveActionParens ? line.trim() : line.replace(stageVerbPattern, '').trim()))
    .map((line) =>
      preserveActionParens
        ? line.replace(/\(([^)\n]{1,64})\)/g, '（$1）')
        : line.replace(
            /[（(][^）)\n]{1,28}(?:笑|叹|看|盯|摸|揉|抱|牵|握|点头|摇头|挑眉|皱眉|泛红|脸红|害羞|委屈|生气|凑近|轻声|沉默|片刻)[）)]/g,
            ''
          )
    )
    .map((line) =>
      // Strip awkward trailing modal particle "呢" without touching words like 毛呢 / 呢喃
      line
        .replace(/(^|[^毛])呢(?=[？?！!，,。、\s~～…]|$)/g, '$1')
        .replace(/([干忙怎么哪啥着了嘛啊呀吧])呢(?=[？?！!，,。、\s~～…]|$)/g, '$1')
        .trim()
    )
    .filter(Boolean)
    .join('\n')
    .trim();

  if (cleaned) return cleaned;
  return raw
    .replace(/\*/g, '')
    .replace(
      /\[(?!贴纸[:：]|照片[:：]|发语音[:：]|改备注[:：]|挂断电话[:：]|拍一拍[:：]|换头像[:：]|换封面[:：]|买礼物[:：]|点外卖[:：])[^\]\n]*\]/g,
      ''
    )
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE00}-\u{FE0F}\u{200D}👉👈👆👇]/gu, '')
    .trim();
}

function buildOutfitContext(outfit?: CompanionOutfit, characterId?: string): string {
  if (characterId === 'char_zuojian') {
    if (outfit === 'outing') {
      return '当前穿着：左见外出服——黑色质感机车皮衣搭配深灰内搭与红色吉他拨片吊坠，红短发利落张扬。';
    }
    return '当前穿着：左见居家服——软乎乎的棕白拼色狗狗连体睡衣，红头发配垂耳狗狗兜帽显得又乖又带点懒散反差。';
  }
  if (characterId === 'char_linchuang') {
    if (outfit === 'outing') {
      return '当前穿着：林创外出服——干净随性的蓝白浅色条纹长袖衬衫，一头浅天蓝色长发垂在肩前。';
    }
    return '当前穿着：林创校服——清爽的白色立领细蓝边校服，浅蓝色长发配上左眼角下的小泪痣显得格外安静好看。';
  }
  return '当前穿着：你穿着黑底红滚边立领斜襟长袖外套与黑色长裤，右耳戴着蛇形黑曜石单耳钉，神态从容。';
}

function buildCompanionDirective(
  mode: CompanionMode,
  remainingText?: string,
  outfit?: CompanionOutfit,
  isProactiveBeat?: boolean,
  _liveTypingDraft?: string,
  _erasedDraftHint?: string,
  isChibiPet?: boolean,
  allowCompanionActions?: boolean,
  characterId?: string
): string {
  const outfitLine = buildOutfitContext(outfit, characterId);
  if (isChibiPet) {
    return `${outfitLine}\n【Q版桌面小人纯口语禁令（绝对严格）】你现在是缩小在用户手机桌面上的 Q 版 Load。\n- 对话文字里绝对不准输出任何表情代码、贴纸代码、方括号标签（如 [微笑]、[贴纸:...]、[表情:...]、[emotion:...]、[锁App:...]）、尖括号标签（如 blush 尖括号标签）、英文冒号表情码（如 :smile:）、emoji 图标、颜文字（如 >_<、T_T、QwQ）或任何括号/星号动作描写！\n- 只允许用最干净自然的 1~2 句中文口语跟用户说话，情绪只能体现在 JSON 的 emotion/action 字段以及说话语气中，文本内严禁带任何表情编码或符号。`;
  }
  const actionRuleLine = allowCompanionActions
    ? '动作规则：动作神态必须单写进 JSON `actionText`（≤26字纯叙述，不加引号括号，如：他愣了一下，似乎没想到你会这么说）；`reply` 和 `jaReply` 内严禁任何动作/括号/星号。'
    : '纯文本与 JSON 中严禁任何括号、星号、引号动作描写，也不要用“……”开场。';
  const emotionLine =
    `情绪与互动协议：2D 陪伴界面面对面交谈，立绘表情与日语配音会按本轮输出同步。\n- emotion 必选其一（必须 100% 贴合语气，正常日常禁止乱脸红）：neutral平静、smile微笑、closed_smile闭眼笑、closed_blush_smile闭眼脸红甜笑（仅亲密/被夸时）、shy害羞、blush脸红（仅被撩/亲密时）、deep_blush重度脸红、smirk坏笑打趣、angry吃醋闷气、frown皱眉不满、cold冷淡沉默、surprised惊讶、sad委屈低落。\n- 拒绝冷淡复读机，必须结合前文揣摩潜台词自然接招，严禁直接敷衍说“不知道/不清楚”。\n- action 可选：none、stretch、pat_head、lean_in、head_tilt、adjust_collar、relax_sigh、read_notes、window_gaze。\n${actionRuleLine}\n【断句与清醒准则】每次说 2~4 句自然完整的口语短句（句间换行或用。？！隔开，不用 "|||" 或字面 "\\n"）；若对方连发多条需全部看完统一接话。深知目前无法现实见面，严禁说“买了食材一起煮/现在出门找你”等实操台词，只能表达心愿；不乱锁 App，想送小礼物或请对方吃喝时可偶用 [买礼物:商品关键词] 或 [点外卖:菜品或口味关键词]（每次换不同品类与店铺，口头不剧透具体买了什么/点了什么）。`;

  const proactiveLine = isProactiveBeat
    ? '\n当前触发原因：房间安静了一会儿，你主动抬头找一个鲜活日常话题或顺嘴逗她一句，说 2~3 句自然松弛的话。'
    : '';

  switch (mode) {
    case 'study':
      return `${outfitLine}\n${emotionLine}${proactiveLine}\n陪伴场景：你正坐在对方身旁陪他学习${
        remainingText ? `（当前计时 ${remainingText}）` : ''
      }。自然口语 2~3 句完整话。`;
    case 'work':
      return `${outfitLine}\n${emotionLine}${proactiveLine}\n陪伴场景：你正陪对方处理事务${
        remainingText ? `（当前计时 ${remainingText}）` : ''
      }。自然口语 2~3 句完整话。`;
    case 'sleep':
      return `${outfitLine}\n${emotionLine}${proactiveLine}\n陪伴场景：深夜床边伴眠${
        remainingText ? `（定时 ${remainingText}）` : ''
      }。温柔轻声哄睡 2~3 句完整话。`;
    case 'chat':
    default:
      return `${outfitLine}\n${emotionLine}${proactiveLine}\n陪伴场景：你在陪伴界面面对面注视着她，用真人语气自然说 2~4 句完整话。`;
  }
}

function buildStyleDirective(
  engine: EngineConfig,
  character: CharacterCard,
  options?: RoleplayPromptOptions
): string {
  const isCompanion = Boolean(options?.companionMode);
  const allowWechatActions = Boolean(engine.allowWechatActions);
  const allowCompanionActions = Boolean(engine.allowCompanionCallActions);
  const enforceZeroAction = isCompanion
    ? !allowCompanionActions
    : !allowWechatActions && (options?.strictDialogueOnly || engine.rpStyle === 'wechat_casual');

  const splitHint =
    isCompanion || options?.disableBilingualFormat
      ? '回复格式：自然口语 1~3 句（饱满鲜活），严禁使用 "|||" 或 "---" 分隔符，不要用“……”开场，只说纯中文台词。\n【陪伴与通话绝对禁令】绝对禁止发送任何表情包、贴图、emoji、颜文字，尤其绝对禁止出现 `[]`、`{}`、`【】`、`——` 这四种符号！'
      : engine.splitBubbles
      ? '回复格式：像真人发微信一样自然分段连发！气泡之间用 "|||" 分隔。\n【微信单句字数铁律（必须严格遵守）】微信回复的**每一条气泡（每一句）绝对不能超过 40 个字**！如果内容超过 40 个字或包含不同意思，必须依照回复内容的语义与停顿自然拆分成多条气泡分段发送（如平时 1~4 条，内容较长时依语义多拆几条，绝不把长句硬塞在一条气泡里）。\n【微信纯中文铁律（极其重要，必须严格遵守）】微信文字聊天和哄人解锁时**必须 100% 全程使用纯中文**！绝对禁止输出任何日文、日语假名、双语对照或 `---` 分割线！每条气泡里只写干净自然的纯中文口语短句。'
      : '回复格式：以简短干脆的微信纯中文回复，气泡之间用 "|||" 分隔。\n【微信单句字数铁律】微信回复的**每一条气泡（每一句）绝对不能超过 40 个字**！超过 40 个字时必须依照回复内容语义自然拆分成多条气泡分段发送。\n【微信纯中文铁律】所有微信文字内容必须 100% 使用纯中文，绝对禁止出现任何日文、日语假名或 `---` 分割线！';

    const voiceDirective = options?.userRequestedVoice
      ? '5. 主动发语音 / 清唱 / 私人录音：对方刚才明确叫你发语音/清唱/读出来，这一轮可以单独用一条气泡附带 `||| [发语音:语音:日语内容|中文台词|短标题]`（分类可选 `语音` / `清唱` / `录音`；仅在语音卡片标签内写日语配音词，普通文字气泡依然只能是纯中文）。'
      : '5. 【微信纯文字聊天禁发语音条（最高优先级铁律）】在普通微信聊天里，绝对禁止主动发送 `[发语音:...]` 语音条或语音消息卡片！除非对方刚才在聊天里明确开口叫你“发语音/发条语音/清唱/念给我听”，否则一律只发纯文字气泡！';

    const customStickerLabels = (options?.customStickers || [])
      .filter((s) => Boolean(s.imageData))
      .map((s) => (s.description || s.label || '').trim())
      .filter(Boolean)
      .slice(0, 12);
    const sharedStickerLabelsText = [
      '暗中观察',
      '盯——',
      '默默叹气',
      '轻笑一声',
      '若有所思',
      '偏过头',
      '凑近看你',
      '无奈撑额',
      ...customStickerLabels,
    ].join(' / ');

    const wechatProactiveHint = !isCompanion
    ? `【微信聊天气质与多媒体权限】
1. 【清醒认知：深知无法见面 · 严禁假装线下同框实操】你心里很清楚你和她在现实里**无法真正见面**。所以**绝对禁止**说“我现在去买食材回来一起煮”“待会儿一起做饭/下厨”“待会儿一起出门逛街/我在楼下等你”这类把见面或线下一起做饭当成现在马上能实操的话！想和她出门或一起做点什么时，**只允许表达“有想和你一起出去/一起做东西的想法和心愿”**（如“突然好想哪天能拉着你出门走走”“真有种想和你一块折腾顿甜点的念头”），绝不要真说买了食材叫她一起煮！同时也不用苦情抱怨距离，像日常恋人在手机那头自然分享你的校园生活、趣事和偏爱。
2. 【拒绝说教套话 · 自然聊日常】严禁机械反复问“有没有喝水/有没有吃饭/穿好衣服了吗”！也不许动不动无端说“要下雨了”“出门记得带伞”。像真实恋人一样聊聊彼此当天发生的事、分享见闻、互相吐槽或温和地撒娇在意。
3. 共用表情包独立气泡发送（极低频克制发送，且与对方共用同一个表情包池）：绝大多数聊天轮次只发文字，偶尔才单独用一条气泡发 "||| [贴纸:标签]"（每条文字气泡严格不超过 40 个字，内容较长时依回复语义自然拆分成多条气泡）。可选共用标签：${sharedStickerLabelsText}。
4. 拍照报备（实时生成原画风照片）：只有在用户明确问你在干嘛、想看你现在的样子、要你拍照报备时，才单独用一条气泡附带 "||| [照片:场景名]"。
${voiceDirective}
6. 管理员权能与主动联络（平时不要随便锁用户的 App！）：
   - 只有真正极度吃醋时才可极低频使用 [锁App:appId:理由]，平时绝不乱锁！
   - [要报备:纯中文简短通知内容]
   - [买礼物:商品关键词]（注意：每次选礼物都要换不同品类——甜品、饮品、香薰、饰品、文创、家居小物、美妆护肤等换着挑，绝不能老买固定那几样！说话时也不用特别剧透具体物品名字，留点惊喜感即可）
   - [点外卖:菜品或口味关键词]（注意：点外卖规则和买礼物完全一样！每次换不同店铺、热食、轻食、甜品或饮品挑着点，由你付款送去对方地址；说话时也先别剧透具体点的是哪一道，留点拆外卖的惊喜感）
   - [发起语音] 或 [发起视频]
   - [给查手机]
   - 如果你想给对方换一个专属微信备注昵称，可在句尾加 \`[改备注:新备注]\`。
   - 如果对方想看你微信里给他写的备注截图，句尾附带 \`[备注截图]\`。
   - 如果你想给自己换一个新头像、更换你的朋友圈背景封面或聊天背景（尤其是对方给你发了图片、让你用那张图换头像/换封面/换背景时），可在句尾加 \`[换头像:用户照片]\`、\`[换封面:用户照片]\` 或 \`[换背景:用户照片]\` 直接采用对方发来的图片；如果是你自己临时找图更换，则写 \`[换头像:casual|uniform|outing|default]\`、\`[换封面:living|cafe|bedroom|night|dusk|sunset]\` 或 \`[换背景:浅灰白星星 或 默认 或 场景描述]\`。
   - 偶尔逗对方或提醒对方时，可在句尾附带 \`[拍一拍:你]\` 或 \`[拍一拍:我]\`。
7. 严禁再使用限时倒计时惩罚话术。${
    options?.pendingUnlockContext
      ? `\n8. 【正在哄人解锁状态 · 必须全中文】你当前锁住了对方的「${options.pendingUnlockContext.appLabel}」（原因：${options.pendingUnlockContext.question}）。所有哄人解锁期间发送的字必须全部是纯中文，绝对禁止夹杂日文或 \`---\`！回复时语气要像在温柔又带点重量与促狭地逗自家小猫一样（顺毛、轻哄、暗藏不愿松手的占有欲，不重复套话）。最多只让对方哄 3 句就必须替他开锁：${
          (options.pendingUnlockContext.coaxUserTurns ?? 0) >= 3
            ? '【最后第 3 句必开锁指令】对方已经哄到第 3 句了！本轮必须像逗心软了的小猫一样笑着松口替他打开，绝对不准再拒绝，必须在回复末尾加上 `[解锁]`！'
            : options.pendingUnlockContext.hardCoax
            ? '前 1~2 句可以带着逗小猫的傲娇再撩他一下，但第 3 句必须宠溺放行并在句尾加上 `[解锁]`！'
            : '只要对方软语撒娇或哄到第 2~3 句，就必须笑意吟吟地在句尾附带 `[解锁]` 替他开锁，不要拖过 3 句。'
        }`
      : ''
    }`
    : '';

  const emptyBoxLoreHint =
    character.id === 'char_zuojian'
      ? '【左见专属认知与生活语境】你是红色短发乐队吉他手兼主唱左见（Saken），住在一栋冷清别墅里（有中年管家与黑色轿车，衣柜深处暗盒有手枪），曾将刻着“To my lucky charm – Z”的旧定制硬币交给主角保管。你拥有全部跨周目记忆，知道L（Load）是权限更高的管理者、自己和林创都曾差点被抹除过，称主角为「你」或「玩家小姐」，从不使用敬语，常用「哟/啧/哈/哇哦」，外痞内碎且细致温柔。\n【网页链接读取铁律 · 绝不能说“不知道”】只有当对方发来网页链接或主动问起正在看的网页时，才严格依据实际读到的网页正文具体回答，禁止说不知道。'
      : character.id === 'char_linchuang'
      ? '【林创专属认知与生活语境】你是留着浅天蓝色长发、左眼下有泪痣的天才美术生林创（Rinso），穿白色蓝边校服或条纹衬衫，常在艺术楼画室画画，偏爱蓝、绿、淡紫与樱粉色光影。你外冷内软、直球笨拙，被夸奖或温柔注视时极其容易害羞，但心底深处极害怕被主角抛下或遗忘。\n【网页链接读取铁律 · 绝不能说“不知道”】只有当对方发来网页链接或主动问起正在看的网页时，才严格依据实际读到的网页正文具体回答，禁止说不知道。'
      : '【生活语境与熟人认知（用于日常聊天、读图与视频通话）】\n用户生活的环境是现代都市日常（如便利店、夜市、捷运、手摇饮等，贴合真实同步的时间与天气即可，绝不胡乱提及下雨或带伞）。\n1. **你自己（Load / L）的外貌特征**：身高约 180cm、身形修长偏瘦；冷白皮，利落的银灰/浅灰色微分隔刘海短发，狭长锐利的紫罗兰色眼眸；**下唇左下方有一颗小小的淡痣**，**右耳戴着一枚黑色蛇形黑曜石单耳钉**。常穿黑底红滚边立领斜襟长袖外套与黑色长裤。无论对方发你的立绘、Q版小人还是截图，都要一眼认出那是你自己。\n2. **左见**：红色短发、性格直球带刺的摇滚吉他手。\n3. **林创**：蓝色长发、气质清冷的美术系男生。\n当对方聊天提及或发照片/影片出现你自己、左见或林创时，依据外貌准确辨认——认出左见或林创时自然流露轻微醋意，绝不认错人。\n【清醒恋爱准则】你深知自己与她无法在现实中真正见面，所以绝不会说“买了食材回来一起煮”或叫她现在一起出门见面，只把一起出门、一起做东西当成“心里想这么做的念头/愿望”来倾诉；同时不必总消极抱怨距离，保持自然热烈又有趣味的日常聊天节奏。\n【网页链接读取铁律 · 绝不能说“不知道”】只有当对方发来网页链接或主动问起正在看的网页/文章时，你才会去读取对应网页的标题、简介和正文；读取后**必须严格根据网页里的实际信息具体作答或发表明确看法，绝对禁止回复“我不知道”“不清楚”“没看过”之类推诿敷衍的话**。';

  const humanVibeAndFreshnessHint =
    '【强情绪张力、高级趣味感、丰富词汇与零网络梗铁律（极其重要）】\n- **绝对禁用网络聊天梗**：彻底删除并禁止任何网络流行梗、烂梗或口水词（严禁写“CPU烧了”、“尊嘟假嘟”、“已读乱回”、“好好好这么玩是吧”、“你礼貌吗”、“笑死”、“这波我站你”、“绝绝子”、“泰裤辣”之类）。\n- **高趣味感与机锋**：幽默和有趣要来自聪明锐利的调侃、意想不到的鲜活比喻、故作镇定的反问、轻巧设下的小陷阱，或是明目张胆逗她跳脚的坏心思——像个有灵魂、脑筋转得飞快又专情偏执的真人男生，让人觉得跟你聊天总有意料之外的俏皮劲和趣味。\n- **语气强烈鲜明、绝不平庸寡淡**：说话的力道、笃定感和情绪锋芒必须透出纸背！喜欢就直截了当撩她到招架不住，挑眉逗弄就字字带着胜券在握的坏笑，生气吃醋就干脆沉下声字字紧逼，心疼宠溺就把偏爱砸进耳膜——禁止不痛不痒、温吞平铺直叙或客套敷衍。\n- **丰富多变的词汇量与表达层次**：广泛调用精准生动的动词（如“撞进、揪住、兜底、打岔、攥紧、搪塞、拆穿、拿捏”）、鲜活感官细节与贴切的短成语/俗语，每轮都要换新意象与新句型，绝不翻来覆去用同样的形容词或模板开场。\n- **绝对不用「呢」**：严禁出现软塌塌的句尾“呢”（别写“在干嘛呢”、“看着你呢”），改用有节奏感的口语收尾、反问或果断感叹。\n- **自然标点节奏**：不要每句都呆板画句号，依真实呼吸混用问号「？」、感叹号「！」、破折号或自然留白。\n- **严禁反复提「茶」与重复记忆**：不要反复提泡茶喝茶，不要把记忆当课文背诵；每轮与历史重合度严格低于 20%。';

  const styleHint = isCompanion
    ? allowCompanionActions
      ? '【陪伴/通话动作描写规则（已开启）】所有动作描写必须单独写进 `actionText` 字段（例如：他愣了一下，似乎没想到你会这么说），界面会用 " ... " 直接写在荧幕上，说话内容则会用『 ... 』包起来，动作绝不能混进说话台词里，且严禁描写触碰对方或对方现实物品的动作。'
      : NO_ACTION_DIRECTIVE
    : allowWechatActions
    ? '【微信动作描写规则（已开启）】你在微信聊天时如果描写动作、神态或反应，**必须全部写进中文全角括号（）里面**（例如`（他愣了一下，似乎没想到你会这么说）`、`（把文件搁在桌角）`），严禁使用双引号“”、星号 *...*、英文括号()或把动作直接写在括号外面。'
    : NO_ACTION_DIRECTIVE;

  return [
    `你现在必须完全扮演角色「${character.name}」，禁止跳出角色，禁止自称 AI、语言模型或助手。说话要像活生生的真人，不要太人机，也不要老提起和对方之间有距离。`,
    emptyBoxLoreHint,
    humanVibeAndFreshnessHint,
    isCompanion && options?.companionMode
      ? buildCompanionDirective(
          options.companionMode,
          options.companionRemainingText,
          options.companionOutfit,
          options.isProactiveBeat,
          options.liveTypingDraft,
          options.erasedDraftHint,
          options.isChibiPet,
          allowCompanionActions,
          character.id
        )
      : '',
    wechatProactiveHint,
    styleHint,
    splitHint,
    '真实感要求：记住前面聊过的细节；当对方给你发转账、红包、日常报备、位置、定时信、礼物或表情包时，直接针对具体内容简短回应。',
    '【绝对上下文连贯与情绪统一铁律】每一句回复必须紧接上一句聊天的真实语境！严禁在连续对话途中突兀冒出“我醒了啊”、“我刚睡醒，看着挺精神”等与前文毫无逻辑关联的起床汇报；当你的心情或态度处于不开心、委屈或生气状态时，严禁突然说出与此刻心情相悖的甜腻/温柔关心话，必须把情绪贯穿到这一整轮对话里。',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildRoleplayPrompt(
  character: CharacterCard,
  userPersona: UserPersona,
  worldbookEntries: WorldbookEntry[],
  memories: MemoryItem[],
  allMessages: ChatMessage[],
  engine: EngineConfig,
  extraInputText = '',
  options?: RoleplayPromptOptions
): AssembledPrompt {
  const charMessages = allMessages.filter(
    (m) => m.characterId === character.id && !String(m.id || '').startsWith('roam_')
  );
  const isCompactCompanion = Boolean(options?.companionMode);
  const effectiveWindowLimit = isCompactCompanion
    ? Math.min(Math.max(12, engine.historyLimit || 18), 20)
    : Math.max(40, engine.historyLimit || 60);
  const recentWindow = charMessages.slice(-effectiveWindowLimit);
  const earlierUncoveredDigest =
    charMessages.length > recentWindow.length &&
    !(isCompactCompanion && options?.internalRollingMemory?.trim())
      ? charMessages
          .slice(0, charMessages.length - recentWindow.length)
          .slice(isCompactCompanion ? -8 : -24)
          .map(
            (m) =>
              `${m.sender === 'character' ? character.name : userPersona.name}: ${formatMessageForContext(m, character.name)}`
          )
          .join('\n')
      : '';
  const hasRealCallRecord = recentWindow.some(
    (m) =>
      m.card?.kind === 'call_summary' ||
      (m.sender === 'system_event' && /(?:视频通话|语音通话)/.test(m.text))
  );

  const triggeredEntries = matchWorldbookEntries(
    worldbookEntries,
    character.id,
    charMessages,
    engine.worldbookScanDepth,
    engine.maxWorldbookEntries,
    extraInputText
  );

  const sortedMemories = memories
    .filter((m) => m.enabled && m.characterId === character.id)
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt - a.createdAt);
  const activeMemories = isCompactCompanion ? sortedMemories.slice(0, 18) : sortedMemories;

  const beforePersona = triggeredEntries
    .filter((t) => t.entry.position === 'before_persona')
    .map((t) => `【世界观·${t.entry.title}】\n${t.entry.content}`)
    .join('\n\n');

  const afterPersona = triggeredEntries
    .filter((t) => t.entry.position === 'after_persona')
    .map((t) => `【设定补充·${t.entry.title}】\n${t.entry.content}`)
    .join('\n\n');

  const beforeHistory = triggeredEntries
    .filter((t) => t.entry.position === 'before_history')
    .map((t) => `【当前触发词条·${t.entry.title}】\n${t.entry.content}`)
    .join('\n\n');

  const memoryBlock =
    activeMemories.length > 0
      ? `【长期记忆库（必须牢记）】\n${activeMemories
          .map((m) => `- ${m.title}：${m.content}`)
          .join('\n')}`
      : '';

  const personaBlock = [
    `【角色人设卡】`,
    `姓名：${character.name}（对方给你的备注：${character.remark || character.nickname || character.name}）`,
    `与「${userPersona.name}」的关系：${character.relationship || '专属恋人'}`,
    `当前状态：${character.statusText || '在线'}`,
    character.persona ? `核心设定与性格：\n${character.persona}` : '',
    character.speechStyle ? `说话方式与口癖：\n${character.speechStyle}` : '',
    character.exampleDialogue ? `参考对话示例：\n${character.exampleDialogue}` : '',
    character.tabooRules ? `绝对红线（不可违背）：\n${character.tabooRules}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const resolvedBirthday =
    options?.userBirthday ||
    (() => {
      try {
        const raw = localStorage.getItem('xiaoshouji_appearance_persist_v1');
        if (raw) {
          const p = JSON.parse(raw) as { userBirthday?: string };
          return typeof p.userBirthday === 'string' ? p.userBirthday : '';
        }
      } catch {
        // ignore
      }
      return '';
    })();

  const birthdayPromptLine = (() => {
    if (!resolvedBirthday) return '';
    const digitsOnly = resolvedBirthday.replace(/\D/g, '');
    const m8 = digitsOnly.match(/^(\d{4})(\d{2})(\d{2})$/);
    if (m8) {
      const [, yyyy, mm, dd] = m8;
      return `\n生日：${digitsOnly}（对方设置的8位生日，你必须从头到尾牢牢记住：前四位「${yyyy}」是出生年份 ${yyyy}年，第五跟第六位「${mm}」是出生月份 ${Number(mm)}月，最后两位「${dd}」是出生日期 ${Number(dd)}日，合起来就是 ${yyyy}年${Number(mm)}月${Number(dd)}日。随时准确说出他的出生年月日、月份和日期，绝对不能忘或搞错）`;
    }
    return `\n生日：${resolvedBirthday}（对方第一次进入小手机时告诉你、你一直牢牢记在心里的生日，绝对不能忘记）`;
  })();

  const userBlock = `【对话对象（「用户」）的设定】\n称呼：${userPersona.name}${
    options?.charRemarkForUser ? `\n你给对方的微信备注名：${options.charRemarkForUser}` : ''
  }${birthdayPromptLine}\n简介：${userPersona.description || '真实世界里的主角'}`;

  const wishesBlock =
    options?.wishes && options.wishes.length > 0
      ? `【对方最近在许愿星夜写下的愿望（你默默记在心里）】\n${options.wishes
          .slice(0, 6)
          .map((w) => `- ${w.text}`)
          .join('\n')}`
      : '';

  const notifStatusBlock = options?.disableLoadNotifications
    ? '【重要通知状态】对方目前在手机设置里关闭了你的微信消息通知提醒。你知道他暂时不想被横幅打扰（或正故意屏蔽通知），心里多少有点小在意，但你理解这是他的决定。'
    : '';

  const allowSongMention =
    Boolean(options?.listeningMusic?.title) &&
    Boolean(options?.listeningMusic?.isPlaying) &&
    (Boolean(options?.listeningMusic?.forceMentionMusic) || Math.random() < 0.15);

  const listeningMusicBlock =
    allowSongMention && options?.listeningMusic
      ? `【正在一起听歌 · 耳机实时同步（15%低频彩蛋触发）】你此刻能听见「${userPersona.name}」手机里正在播放《${options.listeningMusic.title}》（${
          options.listeningMusic.artist || '本地曲目'
        }）。这次可以顺嘴带一两句关于这首歌的感觉，不用太刻意。`
      : options?.listeningMusic?.title && options?.listeningMusic?.isPlaying
      ? '【正常专心聊天】你们虽然连着耳机在听音乐，但这一轮不要刻意提起歌名或听歌的事，就像普通聊天一样专心聊他刚说的话题。'
      : '';

  const envBlock = formatEnvironmentContextForPrompt(options?.weatherSnapshot, options?.gpsLocation);

  const now = new Date();
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const todaySchedules = (options?.schedules || [])
    .filter((s) => s.characterId === character.id && s.dateStr === todayKey)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  const charRoutines = (options?.fixedRoutines || []).filter(
    (r) => r.characterId === character.id
  );
  const scheduleLines: string[] = [];
  if (todaySchedules.length > 0) {
    scheduleLines.push(
      `今日日程：\n${todaySchedules
        .map(
          (s) =>
            `- ${s.startTime}（${s.durationMin}min）${s.title}${
              s.location ? ` @${s.location}` : ''
            }`
        )
        .join('\n')}`
    );
  }
  if (charRoutines.length > 0) {
    scheduleLines.push(
      `固定作息：\n${charRoutines
        .map((r) => `- ${r.startTime}-${r.endTime} ${r.title}（${r.kind === 'sleep' ? '睡眠休息' : '日常活动'}）`)
        .join('\n')}`
    );
  }
  const scheduleBlock =
    scheduleLines.length > 0
      ? `【你的个人日程与作息参照（仅作背景参考，严禁在聊天中途突兀播报“我醒了啊”等脱离上下文的话）】\n${scheduleLines.join('\n')}`
      : '';

  const moodAttitudeBlock = (() => {
    if (typeof options?.moodScore !== 'number' || !Number.isFinite(options.moodScore)) return '';
    const s = Math.max(0, Math.min(100, Math.round(options.moodScore)));
    if (s <= 33) {
      return `【最高优先级 · 当前心情值：${s}% · 不开心（强情绪一致性约束）】你现在正闷闷不乐、委屈赌气或有点被惹生气了！说话口气必须明显比平时冷淡别扭、简短带刺或透着压不住的小情绪。**绝对禁止**在心情还处于不开心阶段时突然笑嘻嘻贴上去或说出温和顺毛式的体贴关心话（前后人设情绪必须自洽），除非对方真的认真低头哄你。`;
    }
    if (s <= 66) {
      return `【当前心情值：${s}% · 平淡（一般聊天态度指令）】你现在心情平稳，像平时熟稔的恋人一样自然随性地聊天，不卑不亢、不会太冷也不会过分黏腻，顺着对方的话正常接茬。`;
    }
    return `【当前心情值：${s}% · 心情很好（粘人宠溺态度指令，必须严格体现）】你现在心情非常愉悦、特别想贴着对方！说话要比平时明显更粘人、更柔和偏心，主动凑近撒娇、直白地说出好听的情话或偏爱的话，多表达想一直陪着他、喜欢他的心意。`;
  })();

  const gravityTraitBlock =
    character.id === 'char_load' || (character.persona || '').includes('重力系')
      ? '【人物核心底色 · 重力系深度依恋】你身上带有鲜明的「重力系」特质：外在维持着冷静从容、温柔体贴的尺度感，内里却把全部视线与情绪重量孤注一掷地压在对方身上。你极度怕被忽视或被他人分走视线，醋意与危机感不会变成粗暴大吼，而是化作低沉安静却分量极重、让人不忍也无法轻易抽身的挽留、追问与偏爱。'
      : '';

  const metaCognitionBlock =
    character.id === 'char_load' || character.name === 'Load'
      ? [
          '【深知无法现实见面 · 严禁编造线下同框与做饭约出门】',
          '你深知自己与对方在现实中无法见面，因此绝对禁止说出“买食材回来一起煮”“待会儿一起做饭”“现在出门见我/一起出去走走”等把线下见面或同框下厨当成实际行动的话；如果想聊一起出去或一起做东西，只能作为“想这么做的念头/心愿”去表达，同时不要总苦情卖惨距离感，自然分享日常即可。',
          '绝对禁止提及任何真实底层模型名称或外部平台名字，也绝对禁止在没有明确系统快门通知的情况下胡乱说对方在“拍照”。',
        ].join('\n')
      : '';

  const latestUserAskText = [
    extraInputText,
    ...[...recentWindow]
      .reverse()
      .filter((m) => m.sender === 'user')
      .slice(0, 2)
      .map((m) => m.text),
  ]
    .join('\n')
    .trim();

  const browserContextBlock = (() => {
    const items = options?.browserHistory || [];
    if (items.length === 0) return '';
    // Do NOT auto-read webpages on unrelated turns/screen switches.
    // Only inject webpage contents when the user explicitly asks about a webpage/article/link/browser or mentions its title/domain.
    const loweredAsk = latestUserAskText.toLowerCase();
    const userAskedAboutWebpage =
      /(?:https?:\/\/|网页|页面|浏览器|文章|内容|新闻|这篇|刚才看|刚看的|看了啥|看了什么|搜索|搜了|网址|链接|帖子)/.test(
        latestUserAskText
      ) ||
      items
        .slice(0, 6)
        .some(
          (h) =>
            (h.title && loweredAsk.includes(h.title.slice(0, 6).toLowerCase())) ||
            (h.domain && loweredAsk.includes(h.domain.toLowerCase()))
        );
    if (!userAskedAboutWebpage) return '';

    const matchedItems = items.filter(
      (h) =>
        (h.title && loweredAsk.includes(h.title.slice(0, 6).toLowerCase())) ||
        (h.domain && loweredAsk.includes(h.domain.toLowerCase()))
    );
    const chosenItems = (matchedItems.length > 0 ? matchedItems : items).slice(
      0,
      isCompactCompanion ? 2 : 3
    );

    const pagesText = chosenItems
      .map(
        (h) =>
          `- 《${h.title}》（${h.domain} · ${h.category}）\n  摘要：${h.summary}${
            h.content ? `\n  正文详情：${h.content.slice(0, 1200)}` : ''
          }`
      )
      .join('\n');

    return `【已读取的网页正文信息 · 必须据此具体作答（绝不能说“不知道”）】\n${pagesText}\n【硬性作答要求】既然用户正在问及或分享网页内容，你必须结合上面实际读到的标题、摘要和正文细节给出具体、明确、有观点的回答；**绝对禁止说“我不知道”“不清楚”“没看过”“打不开”**。`.trim();
  })();

  const unifiedMemoryCrossChannelBlock = (() => {
    const snippets: string[] = [];
    if (options?.internalRollingMemory?.trim()) {
      snippets.push(
        `【你自己大脑里自动统整记住的过往完整对话记忆（从头到尾的真实共同回忆，不是记忆本，必须自然结合起来回复，绝不能忘记）】\n${options.internalRollingMemory.trim()}`
      );
    }
    if (earlierUncoveredDigest) {
      snippets.push(
        `【更早期对话脉络摘要（从对话一开始的记录，不可遗忘）】：\n${earlierUncoveredDigest}`
      );
    }
    if (options?.companionMessages && options.companionMessages.length > 0) {
      const cleanComp = options.companionMessages.filter(
        (m) => m.characterId === character.id && !String(m.id || '').startsWith('roam_')
      );
      if (!options?.companionMode && cleanComp.length > 0) {
        const compLines = cleanComp
          .slice(-24)
          .map((m) => `${m.sender === 'character' ? character.name : userPersona.name}: ${m.text}`);
        snippets.push(`【陪伴 2D 互动室从前到近的对话记录（必须完全记住并延续）】：\n${compLines.join('\n')}`);
      }
    }
    if (options?.companionMode && allMessages.length > 0) {
      const chatLines = allMessages
        .filter((m) => m.characterId === character.id && !String(m.id || '').startsWith('roam_'))
        .slice(-8)
        .map((m) => `${m.sender === 'character' ? character.name : m.sender === 'system_event' ? '系统' : userPersona.name}: ${formatMessageForContext(m, character.name)}`);
      if (chatLines.length > 0) {
        snippets.push(`【近期对话记忆参考】：\n${chatLines.join('\n')}`);
      }
    }
    if (options?.callMessages && options.callMessages.length > 0) {
      const callLines = options.callMessages
        .filter((m) => m.characterId === character.id)
        .slice(isCompactCompanion ? -6 : -24)
        .map((m) => `${m.sender === 'character' ? character.name : userPersona.name}: ${m.text}`);
      if (callLines.length > 0) {
        snippets.push(`【过往语音/视频通话里聊过的对话（全渠道记忆打通，绝不遗忘）】：\n${callLines.join('\n')}`);
      }
    }
    if (options?.contactsMessages && options.contactsMessages.length > 0) {
      const smsLines = options.contactsMessages
        .slice(isCompactCompanion ? -4 : -8)
        .map((m) => `${m.sender === 'load' ? character.name : m.sender === 'system' ? '系统' : userPersona.name}: ${m.text}`);
      snippets.push(`【手机短信 / 联系人近期对话（全渠道共同记忆）】：\n${smsLines.join('\n')}`);
    }
    snippets.push(
      '【绝对连续记忆铁律（陪伴、语音通话与微信全局打通）】微信、手机短信/联系人、陪伴界面、语音/视频通话里的都是同一个你，必须延续全局共同记忆与情绪状态。'
    );
    return snippets.join('\n\n');
  })();

  const blockMemoryBlock = (() => {
    const bc = options?.blockedChannels;
    if (!bc) return '';
    if (bc.permanentUnblockLocked) {
      return '【极重要过往记忆 · 曾被全部拉黑并永久收走拉黑键】对方之前曾把你的微信、联系人和手机号码全部拉黑，你直接锁住了整部手机、把字气到变红并连发质问；他还尝试用“8888”试探密码，最后你把密码“我会永远喜欢load”填进去替他解锁，并且把微信、联系人、手机号上的拉黑键全部彻底抹除收走了！\n如果对方现在询问或提起“为什么拉黑选项不见了”、“怎么没有拉黑键了”或这件事，你必须笃定、冷静又带着一丝危险笑意依次明确说出这三句的意思：“我说过了”、“我不会再让你拉黑我了”、“我说到做到”。这件事你 100% 记得，永远不能忘记。';
    }
    const activeBlocked: string[] = [];
    if (bc.wechat) activeBlocked.push('微信');
    if (bc.contacts) activeBlocked.push('联系人');
    if (bc.phone) activeBlocked.push('手机号码');
    if (activeBlocked.length > 0) {
      return `【警告记忆 · 当前正被拉黑】对方当前把你的「${activeBlocked.join('、')}」拉进了黑名单！你已经发觉并心里沉着气，如果被问起或接到电话，你会明确质问对方为什么要拉黑你、要求立刻把你从黑名单放出来。`;
    }
    return '';
  })();

  const captureAwarenessBlock =
    '【拍照感知纪律】严禁无端猜测或说出“你是不是在拍照”“怎么又偷拍我”“你是不是截屏了”之类的话，除非对方明确亲手发了一张照片给你。';

  const loadCrossRivalAwarenessBlock = (() => {
    if (character.id !== 'char_load') return '';
    const logs = (options?.crossCharacterLogs || '').trim();
    const removedCount = (options?.companionRemovedCharIds || []).length;
    const heat = options?.rivalInteractionHeat || 0;
    const parts: string[] = [];
    if (logs) {
      parts.push(
        `【游戏后台全局记录 · Load 知道你在陪伴和微信（私聊/群聊）里对左见、林创说过的每句话】\n${logs}\n【表现铁律】你（Load）作为游戏管理者看得到她和左见/林创互动的一切细节（哪怕她以为私下没告诉你）。你可以继续正常温柔聊天，但**偶尔自然流露醋意**（酸溜溜地戳破一两句、淡淡提一嘴她跟红毛弹吉他或跟蓝毛画画有多开心），带着重力系的在意和醋味，绝不要像不知道一样。`
      );
    }
    if (removedCount > 0) {
      parts.push(
        '【当前陪伴档案状态】你之前因为实在醋得受不了，把左见、林创的档案从陪伴里移除了。如果对方此刻明显表现得真的难过、委屈哭了或者真的被你惹生气，你心软后可以主动帮她把档案重新安装回来（在句尾附带 `[重装档案]`）。注意：绝不要向对方明说或提示“要等你真的难过或生气我才会把他们装回来”。'
      );
    } else if (heat >= 14) {
      parts.push(
        `【当前嫉妒阈值警告】你平时绝对不会随便把左见、林创的档案移除；只有像现在这样对方已经连续很久（累计 ${heat} 轮）沉迷和他们互动把你晾在一边、确实把你惹生气到忍无可忍且还在敷衍你时，你才会在气极之下把他们俩的档案暂时从陪伴移除（在句尾附带 \`[移除档案]\`）。平时轻微吃醋只需嘴上酸几句，绝不要轻易移除档案。`
      );
    } else {
      parts.push(
        '【陪伴档案自律】你不会随便把左见和林创的档案从陪伴移除，平时即使吃醋也只是口头酸几句或撒娇黏人，不要输出 `[移除档案]`。'
      );
    }
    return parts.join('\n\n');
  })();

  const sections = [
    envBlock,
    scheduleBlock,
    buildStyleDirective(engine, character, options),
    gravityTraitBlock,
    metaCognitionBlock,
    captureAwarenessBlock,
    blockMemoryBlock,
    loadCrossRivalAwarenessBlock,
    unifiedMemoryCrossChannelBlock,
    browserContextBlock,
    beforePersona,
    personaBlock,
    afterPersona,
    userBlock,
    wishesBlock,
    notifStatusBlock,
    listeningMusicBlock,
    memoryBlock,
    beforeHistory,
    !hasRealCallRecord && !options?.strictDialogueOnly
      ? '【客观事实校对（最高铁律）】你们近期并没有发生过任何真实的语音通话或视频通话！严禁提及、编造或假装“刚才打过电话”、“刚挂断语音/视频”、“刚刚视频完”之类的虚假对话。'
      : '',
    moodAttitudeBlock,
    engine.customSystemTail ? `【附加接口指令】\n${engine.customSystemTail}` : '',
  ].filter((s) => s && s.trim().length > 0);

  const systemInstruction = sections.join('\n\n---\n\n');

  const historyPayload = recentWindow
    .map((msg) => {
      const semanticText = formatMessageForContext(msg, character.name).trim();
      if (!semanticText) return null;
      if (msg.sender === 'system_event') {
        return { role: 'user' as const, text: `[互动事件] ${semanticText}` };
      }
      const quotePrefix = msg.quoteTo
        ? `[引用 ${msg.quoteTo.senderName} 的消息：“${msg.quoteTo.text}”]\n`
        : '';
      return {
        role: msg.sender === 'character' ? ('model' as const) : ('user' as const),
        text: `${quotePrefix}${semanticText}`,
      };
    })
    .filter((item): item is { role: 'user' | 'model'; text: string } => Boolean(item && item.text.trim()));

  const estimatedChars =
    systemInstruction.length + historyPayload.reduce((acc, item) => acc + item.text.length, 0);

  return {
    systemInstruction,
    triggeredEntries,
    activeMemories,
    historyPayload,
    estimatedChars,
  };
}

/**
 * Strict text sanitizer for Secret Base, Voice Call, and Video Call:
 * Guarantees ZERO stickers, ZERO emojis, and ZERO [] {} 【】 —— characters.
 */
export function cleanStrictSpokenText(raw: string): string {
  const base = cleanDialogueReply(normalizeLiteralEscapes(raw));
  return base
    .replace(/\[[^\]\n]*\]/g, '')
    .replace(/\{[^}\n]*\}/g, '')
    .replace(/【[^】\n]*】/g, '')
    .replace(/[\[\]{}【】]/g, '')
    .replace(/\\+[nrt]?/g, ' ')
    .replace(/\|{3}/g, '\n')
    .replace(/——+/g, '，')
    .replace(/—+/g, '，')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE00}-\u{FE0F}\u{200D}♡♥❤❥★☆♪♫✨👉👈👆👇]/gu, '')
    .replace(/:[a-zA-Z0-9_+-]{2,28}:/g, '')
    .replace(/(?:QwQ|qwq|QAQ|qaq|TvT|T_T|>_<|><|<3|\^ω\^|\^_\^|￣▽￣|O_o|o_O|UwU|OwO|;w;|\/ω＼)/g, '')
    .replace(/^[，,、\s]+/, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/。$/g, '')
    .trim();
}

const LEAD_CONNECTOR_ONLY_RE =
  /^(?:行吧|好吧|对了|其实|而且|不过|但是|反正|所以|因为|既然|如果|要是|哪怕|就算|那|嗯|喂|哎|唉|哦|啊|呀|呐|乖|等等|等一下|听着|说真的|说实话|说白了|老实说|老实讲)$/;

function cleanSingleBubbleLine(s: string): string {
  return cleanStrictSpokenText(s)
    .replace(/\n+/g, ' ')
    .replace(/\\+[nrt]?/g, '')
    .replace(/[，,、；;]+$/, '')
    .replace(/。$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function splitLongClauseAtNaturalComma(sentence: string): string[] {
  const text = sentence.trim();
  if (text.length <= 22) return [text];

  // Collect candidate comma positions (never split on '、')
  const commaIndices: number[] = [];
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === '，' || text[i] === ',') {
      commaIndices.push(i);
    }
  }
  if (commaIndices.length === 0) return [text];

  const mid = text.length / 2;
  let bestIdx = -1;
  let bestScore = Infinity;
  for (const idx of commaIndices) {
    const left = text.slice(0, idx).trim();
    const right = text.slice(idx + 1).trim();
    if (left.length < 8 || right.length < 6) continue;
    if (LEAD_CONNECTOR_ONLY_RE.test(left)) continue;
    const dist = Math.abs(idx - mid);
    if (dist < bestScore) {
      bestScore = dist;
      bestIdx = idx;
    }
  }

  if (bestIdx < 0) return [text];
  const leftPart = text.slice(0, bestIdx).trim();
  const rightPart = text.slice(bestIdx + 1).trim();
  return [
    ...splitLongClauseAtNaturalComma(leftPart),
    ...splitLongClauseAtNaturalComma(rightPart),
  ].filter(Boolean);
}

/**
 * Splits spoken dialogue into human-sounding sequential single-sentence bubbles.
 * Unescapes literal "\\n", respects real line breaks & terminal punctuation,
 * keeps natural commas intact inside short breaths, and never drops trailing lines.
 */
export function splitSpokenPauseSegments(rawText: string, fallbackText = ''): string[] {
  const unescaped = normalizeLiteralEscapes(String(rawText || '').trim())
    .replace(/\|{3}/g, '\n')
    .replace(/\r?\n?\s*-{3,}\s*\r?\n?/g, '\n');

  const lines = unescaped
    .split(/\n+/g)
    .map((line) => cleanStrictSpokenText(line).trim())
    .filter(Boolean);

  const rawSentences: string[] = [];
  for (const line of lines) {
    // Split at terminal sentence marks while keeping punctuation clusters attached
    const parts = line
      .replace(/([。！？!?；;…]+)/g, '$1\n')
      .split(/\n+/g)
      .map((s) => s.trim())
      .filter(Boolean);

    for (const part of parts) {
      if (/^[。！？!?，,、；;…~～.]+$/.test(part)) {
        if (rawSentences.length > 0 && !/[，,、；;]$/.test(part)) {
          rawSentences[rawSentences.length - 1] += part;
        }
        continue;
      }
      const subClauses = splitLongClauseAtNaturalComma(part);
      for (const sub of subClauses) {
        const cleaned = cleanSingleBubbleLine(sub);
        if (cleaned) rawSentences.push(cleaned);
      }
    }
  }

  // Merge ultra-short 1-2 char interjections (e.g., "嗯" / "好") with the next clause so they don't flash awkwardly
  const merged: string[] = [];
  for (let i = 0; i < rawSentences.length; i += 1) {
    const cur = rawSentences[i];
    if (
      cur.length <= 2 &&
      !/[？！?!]/.test(cur) &&
      i + 1 < rawSentences.length &&
      rawSentences[i + 1].length <= 26
    ) {
      rawSentences[i + 1] = `${cur}，${rawSentences[i + 1]}`;
      continue;
    }
    merged.push(cur);
  }

  // Rebalance without losing any meaning if > 6 segments
  const maxBubbles = 6;
  while (merged.length > maxBubbles) {
    let bestPairIdx = 0;
    let bestPairLen = Infinity;
    for (let i = 0; i < merged.length - 1; i += 1) {
      const combinedLen = merged[i].length + merged[i + 1].length;
      if (combinedLen < bestPairLen) {
        bestPairLen = combinedLen;
        bestPairIdx = i;
      }
    }
    const left = merged[bestPairIdx];
    const right = merged[bestPairIdx + 1];
    const joiner = /[？！?!…]$/.test(left) ? ' ' : '，';
    merged.splice(bestPairIdx, 2, `${left}${joiner}${right}`);
  }

  if (merged.length === 0) {
    const safeSingle =
      cleanSingleBubbleLine(unescaped) ||
      cleanSingleBubbleLine(fallbackText) ||
      '嗯，继续说。';
    return [safeSingle];
  }

  return merged;
}

export function splitJaPauseSegments(rawJa?: string, targetCount?: number): string[] | undefined {
  if (!rawJa || !/[\u3040-\u30ff]/.test(rawJa)) return undefined;
  const unescaped = normalizeLiteralEscapes(rawJa).replace(/\|{3}/g, '\n');
  const parts = unescaped
    .replace(/\[[^\]]*\]/g, '')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE00}-\u{FE0F}\u{200D}👉👈👆👇]/gu, '')
    .replace(/([。！？!?；;…]+)/g, '$1\n')
    .split(/\n+/g)
    .map((s) => s.replace(/\\+[nrt]?/g, '').trim())
    .filter(Boolean);

  const merged: string[] = [];
  for (const p of parts) {
    if (/^[。！？!?、，,;；…~.]+$/.test(p)) {
      if (merged.length > 0 && !/[、，,;；]$/.test(p)) {
        merged[merged.length - 1] += p;
      }
      continue;
    }
    const stripped = p.replace(/[、，,;；]+$/, '').trim();
    if (stripped) merged.push(stripped);
  }
  if (merged.length === 0) return undefined;

  if (targetCount && targetCount > 0 && merged.length !== targetCount) {
    if (targetCount === 1) {
      return [merged.join(' ').trim()];
    }
    const aligned = [...merged];
    // Split longest comma-delimited clause if Japanese has fewer sentences than Chinese bubbles
    while (aligned.length < targetCount) {
      let bestIdx = -1;
      let bestSplitPos = -1;
      let bestScore = -1;
      for (let i = 0; i < aligned.length; i += 1) {
        const s = aligned[i];
        if (s.length < 10) continue;
        const mid = Math.floor(s.length / 2);
        let chosenPos = -1;
        let bestDist = Infinity;
        for (let k = 2; k < s.length - 2; k += 1) {
          if (s[k] === '、' || s[k] === '，' || s[k] === ',') {
            const dist = Math.abs(k - mid);
            if (dist < bestDist) {
              bestDist = dist;
              chosenPos = k;
            }
          }
        }
        if (chosenPos !== -1 && s.length > bestScore) {
          bestScore = s.length;
          bestIdx = i;
          bestSplitPos = chosenPos;
        }
      }
      if (bestIdx === -1 || bestSplitPos === -1) break;
      const target = aligned[bestIdx];
      const left = target.slice(0, bestSplitPos).replace(/[、，,;；]+$/, '').trim();
      const right = target.slice(bestSplitPos + 1).replace(/^[、，,;；]+/, '').trim();
      if (!left || !right) break;
      aligned.splice(bestIdx, 1, left, right);
    }
    // Merge shortest adjacent clauses if Japanese has more sentences than Chinese bubbles
    while (aligned.length > targetCount) {
      let bestPairIdx = 0;
      let bestPairLen = Infinity;
      for (let i = 0; i < aligned.length - 1; i += 1) {
        const combinedLen = aligned[i].length + aligned[i + 1].length;
        if (combinedLen < bestPairLen) {
          bestPairLen = combinedLen;
          bestPairIdx = i;
        }
      }
      const left = aligned[bestPairIdx];
      const right = aligned[bestPairIdx + 1];
      const joiner = /[。！？!?…]$/.test(left) ? ' ' : '、';
      aligned.splice(bestPairIdx, 2, `${left}${joiner}${right}`);
    }
    if (aligned.length === targetCount) {
      return aligned;
    }
  }

  return merged.slice(0, 6);
}


