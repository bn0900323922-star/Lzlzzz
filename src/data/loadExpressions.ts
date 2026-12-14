import { LoadEmotion } from '../types';

export const LOAD_SPRITE_WIDTH = 640;
export const LOAD_SPRITE_HEIGHT = 1616;
export const LOAD_SPRITE_ASPECT_RATIO = LOAD_SPRITE_WIDTH / LOAD_SPRITE_HEIGHT;
export const LOAD_DEFAULT_SPRITE_SRC = '/assets/sprites/load_diff/load_7905.webp';

export interface ExpressionVariantSet {
  rest: readonly string[];
  talk: readonly string[];
}

/**
 * All 50 uniform 640x1616 transparent cutouts of Load, visually verified
 * face-by-face and grouped into resting (closed mouth) and speaking (open/parted mouth) sets.
 */
export const LOAD_EXPRESSION_SETS: Record<LoadEmotion, ExpressionVariantSet> = {
  neutral: {
    rest: ['7905', '7908', '7948', '7952'],
    talk: ['7921', '7944', '7932'],
  },
  cold: {
    rest: ['7937', '7908'],
    talk: ['7911', '7932'],
  },
  frown: {
    rest: ['7907'],
    talk: ['7911', '7938'],
  },
  angry: {
    rest: ['7910', '7934'],
    talk: ['7915', '7938'],
  },
  sad: {
    rest: ['7919', '7936'],
    talk: ['7935', '7947'],
  },
  surprised: {
    rest: ['7904'],
    talk: ['7939', '7904'],
  },
  smile: {
    rest: ['7906', '7922', '7931'],
    talk: ['7912', '7914', '7923', '7933'],
  },
  closed_smile: {
    rest: ['7929', '7945'],
    talk: ['7946'],
  },
  closed_blush_smile: {
    rest: ['7951'],
    talk: ['7953'],
  },
  smirk: {
    rest: ['7920', '7943', '7949'],
    talk: ['7941'],
  },
  shy: {
    rest: ['7909', '7925', '7928', '7950', '7954'],
    talk: ['7926'],
  },
  blush: {
    rest: ['7918', '7924', '7927', '7955', '7916'],
    talk: ['7917'],
  },
  deep_blush: {
    rest: ['7940', '7942'],
    talk: ['7917', '7926'],
  },
};

export const ALL_LOAD_DIFF_CODES: readonly string[] = [
  '7904', '7905', '7906', '7907', '7908', '7909', '7910', '7911', '7912', '7914',
  '7915', '7916', '7917', '7918', '7919', '7920', '7921', '7922', '7923', '7924',
  '7925', '7926', '7927', '7928', '7929', '7931', '7932', '7933', '7934', '7935',
  '7936', '7937', '7938', '7939', '7940', '7941', '7942', '7943', '7944', '7945',
  '7946', '7947', '7948', '7949', '7950', '7951', '7952', '7953', '7954', '7955',
];

export function diffCodeToSrc(code: string): string {
  return `/assets/sprites/load_diff/load_${code}.webp`;
}

const VALID_SET = new Set<string>(Object.keys(LOAD_EXPRESSION_SETS));

const EMOTION_ALIAS_MAP: Record<string, LoadEmotion> = {
  gentle_peek: 'smile',
  peek: 'shy',
  blink: 'neutral',
  sleepy: 'closed_smile',
  happy: 'smile',
  jealous: 'angry',
  annoyed: 'frown',
  displeased: 'frown',
  shocked: 'surprised',
  flustered: 'deep_blush',
  warm_smile: 'closed_blush_smile',
};

export function normalizeLoadExpressionEmotion(raw?: string): LoadEmotion {
  const key = String(raw || '').trim().toLowerCase();
  if (VALID_SET.has(key)) return key as LoadEmotion;
  return EMOTION_ALIAS_MAP[key] || 'neutral';
}

function stableHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const BLUSH_OR_SHY_EMOTIONS = new Set<LoadEmotion>([
  'shy',
  'blush',
  'deep_blush',
  'closed_blush_smile',
]);

/**
 * Blushing / shyness is strictly gated: ONLY warranted when the user teases, flirts,
 * praises/compliments Load, acts intimately, or Load's reply explicitly expresses physical shyness.
 * Normal everyday chat must NEVER trigger blush / deep_blush / closed_blush_smile / shy.
 */
export function isBlushOrShyWarranted(userText?: string, replyText?: string): boolean {
  const u = String(userText || '').trim();
  const r = String(replyText || '').trim();
  const userTriggersShyness =
    /(好帅|真帅|超帅|太帅|好酷|真好看|长得好|好可爱|喜欢你|最爱你|好想你|亲亲|亲一口|亲一下|抱紧|贴贴|撩你|撩我|逗你|脸红|耳朵红|害羞|心动|乖乖|夸夸|夸你|想亲|嫁给你|娶你|表白|摸摸头|摸头|戳.*脸|心跳|好撩|甜死了|撩死|只看你)/.test(
      u
    );
  const replyShowsPhysicalShyness =
    /(脸红|耳尖.*红|耳根.*红|耳朵.*红|发烫|心跳.*快|别这样看我|太近了|犯规|别撩|受不了你|才没有害羞|别逗我)/.test(
      r
    );
  return userTriggersShyness || replyShowsPhysicalShyness;
}

export function sanitizeEmotionAgainstConversation(
  emotion: LoadEmotion,
  userText?: string,
  replyText?: string
): LoadEmotion {
  if (!BLUSH_OR_SHY_EMOTIONS.has(emotion)) return emotion;
  if (isBlushOrShyWarranted(userText, replyText)) return emotion;
  const r = String(replyText || '').trim();
  if (emotion === 'closed_blush_smile') return 'closed_smile';
  if (emotion === 'shy') {
    return /(开心|笑|晚安|早安|不错|挺好)/.test(r) ? 'smile' : 'neutral';
  }
  return /(开心|笑|晚安|早安|不错|挺好|喜欢)/.test(r) ? 'smile' : 'neutral';
}

/**
 * Immediate expression reaction right after the user sends/speaks a message,
 * reading what the user said before Load finishes generating a reply.
 */
export function inferListeningEmotionFromUser(userText: string): LoadEmotion {
  const u = String(userText || '').trim();
  if (!u) return 'neutral';

  if (/(左见|林创|别的男生|前男友|拉黑|删除|滚|讨厌你|烦死|不理你|再见)/.test(u)) {
    return 'angry';
  }
  if (/(不高兴|生气|别这样|算了|随便|无聊|敷衍)/.test(u)) {
    return 'frown';
  }
  if (/(难过|哭|委屈|疼|受伤|好累|撑不住|失落|孤单|怕|对不起)/.test(u)) {
    return 'sad';
  }
  if (/(亲亲|亲一下|亲一口|抱紧|最爱你|嫁给你|娶你|表白|贴贴|心跳|太近了|好撩)/.test(u)) {
    return 'deep_blush';
  }
  if (/(好帅|真帅|超帅|好可爱|喜欢你|好想你|撩你|夸你|摸摸头|戳.*脸)/.test(u)) {
    return 'blush';
  }
  if (/(害羞|脸红|耳朵红|别逗我)/.test(u)) {
    return 'shy';
  }
  if (/(真的吗|居然|竟然|吓死|出事了|怎么会这样|！？|\?{2,}|！！)/.test(u)) {
    return 'surprised';
  }
  if (/(逗|猜|哼|输|赌)/.test(u)) {
    return 'smirk';
  }
  if (/(晚安|早安|睡|开心|哈哈|谢谢|太好了|吃饭|喝奶茶)/.test(u)) {
    return 'smile';
  }
  return 'neutral';
}

/**
 * Deterministic semantic emotion scoring across BOTH what the user said and what Load replies.
 * Guarantees Load's displayed expression NEVER contradicts his spoken words and NEVER blushes
 * during ordinary conversation.
 */
export function resolveSynchronizedLoadEmotion(opts: {
  userText?: string;
  replyText: string;
  llmEmotion?: string;
}): LoadEmotion {
  const reply = String(opts.replyText || '').trim();
  const user = String(opts.userText || '').trim();
  const llm = normalizeLoadExpressionEmotion(opts.llmEmotion);

  if (!reply) {
    const base = llm !== 'neutral' ? llm : inferListeningEmotionFromUser(user);
    return sanitizeEmotionAgainstConversation(base, user, reply);
  }

  // Strip comforting or negated negative phrases (e.g., "别难过", "没生气", "不许哭") before checking negative cues
  const replyNegativeScan = reply.replace(
    /(?:别|不要|不许|别再|没|没有|不会|才没|才没有|不至于|哪有|不再)(?:太|那么|再|一直|这么)?(?:生气|吃醋|难过|委屈|哭|掉眼泪|失落|孤单|不开心|不高兴|害怕|吓到|伤心|烦)/g,
    ''
  );
  const hasNegatedPositivePhrase = /(?:不|没|别|哪有|才没|笑不出)(?:开心|高兴|笑|喜欢)/.test(reply);
  const hasPositiveReplyCue =
    !hasNegatedPositivePhrase &&
    /(开心|高兴|笑|喜欢|爱|甜|温柔|乖|抱|早安|晚安|太好|好梦|不错|哈哈|真好|开心点)/.test(reply);

  // 1. Strong negative / stern / jealous cues in Load's actual spoken words take top priority
  const isAngryReply =
    /(生气|吃醋|不许|谁让你|凭什么|别靠近|警告|滚|算账|闭嘴|敢再|烦躁|找他去|提他|拉黑.*干嘛|不想要我|记账|收拾你|还敢|试试看)/.test(
      replyNegativeScan
    );
  if (isAngryReply) return 'angry';

  const isFrownReply =
    /(别敷衍|少来这套|真拿你没办法|怎么又|别乱跑|别瞎想|不听话|哼|太慢了|嫌我|说谎|骗我|不许再|装饰品|狡辩|真行啊|敷衍我|别转移话题|老实交代)/.test(
      replyNegativeScan
    );
  if (isFrownReply && !hasPositiveReplyCue) {
    return /(哈哈|逗你|玩笑|小猫|傻瓜|笨蛋)/.test(reply) ? 'smirk' : 'frown';
  }

  const isColdReply = /(随你|懒得管|随便你|无所谓|不用了|自己看着办|省省吧)/.test(replyNegativeScan);
  if (isColdReply && !hasPositiveReplyCue) return 'cold';

  const isSadReply =
    /(难过|委屈|孤单|舍不得|好想你|别丢下|一个人|心疼|失落|哭|眼泪|疼吗|别走|对不起|抱歉|吓到我|伤心)/.test(
      replyNegativeScan
    );
  if (isSadReply && !hasPositiveReplyCue) return 'sad';

  const isNegatedHappy =
    /(不开心|不高兴|没开心|笑不出|开心不起来|高兴不起来)/.test(reply) &&
    !/(才没有|哪有|骗你的|逗你|别不开心|不要不开心)/.test(reply);
  if (isNegatedHappy) {
    return /(委屈|难过|哭)/.test(replyNegativeScan) ? 'sad' : 'frown';
  }

  const isSurprisedReply =
    !hasPositiveReplyCue &&
    /(竟然|真的吗|真的假的|怎么会这样|怎么可能|这么意外|居然|吓了一跳|吓死我了|等一下|慢着|不会吧|真敢说)/.test(
      replyNegativeScan
    );
  if (isSurprisedReply) return 'surprised';

  const blushAllowed = isBlushOrShyWarranted(user, reply);

  // 2. Strong blush / flustered / affectionate cues (strictly gated by blushAllowed)
  if (blushAllowed) {
    const isDeepBlushReply =
      /(别这样看我|太近了|犯规|受不了|别撩|脸红|耳朵.*红|发烫|心跳|亲一下|亲一口|抱紧|别再说了|招架不住)/.test(
        reply
      );
    if (isDeepBlushReply) {
      return /(喜欢|爱|乖|晚安|笑|真好|抱)/.test(reply) ? 'closed_blush_smile' : 'deep_blush';
    }

    const isShyReply = /(才没有害羞|扭过头|别逗我|害羞|移开视线)/.test(reply);
    if (isShyReply) return 'shy';

    const isBlushReply = /(脸红|耳尖|耳根|心动|脸.*热|害羞|偏爱|只给你)/.test(reply);
    if (isBlushReply) return 'blush';
  }

  // 3. Playful teasing / smirk
  const isSmirkReply =
    /(坏笑|猜猜|抓到你|逃不掉|输给我|逗你|看你往哪跑|小猫|嘴硬|得意|不愧是|自己送上门|真乖|惩罚|拆穿|拿捏|认栽|骗你的|上钩|小把戏|早猜到了)/.test(
      reply
    );
  if (isSmirkReply) return 'smirk';

  // 4. Tender closed-eye smile vs regular warm smile
  const isClosedSmileReply =
    !hasNegatedPositivePhrase &&
    /(晚安|睡吧|好梦|辛苦了|摸摸|哄|一直陪着你|有我在|最喜欢|乖乖|真好|温柔|抱一抱|听话)/.test(
      reply
    );
  if (isClosedSmileReply) {
    return blushAllowed ? 'closed_blush_smile' : 'closed_smile';
  }

  const isSmileReply =
    !hasNegatedPositivePhrase &&
    /(开心|喜欢|早安|笑|不错|哈哈|太好了|陪着你|答应你|好啊|当然|随时|挺好|漂亮|好看)/.test(
      reply
    );
  if (isSmileReply) return 'smile';

  // 5. Cross-check user context + LLM emotion against contradiction guards
  const negativeLlm = llm === 'angry' || llm === 'frown' || llm === 'cold' || llm === 'sad';
  const positiveOrWarmLlm =
    llm === 'smile' ||
    llm === 'closed_smile' ||
    llm === 'closed_blush_smile' ||
    llm === 'blush' ||
    llm === 'deep_blush' ||
    llm === 'shy' ||
    llm === 'smirk';
  const warmPositiveUser = /(喜欢|想你|晚安|早安|谢谢|开心|抱|夸|好看|帅)/.test(user);
  const softReply = /(嗯|好|行|听你的|陪你|过来|我在)/.test(reply);
  const hasNegativeReplyCue =
    /(不高兴|不开心|烦躁|生气|讨厌|滚|别吵|闭嘴|少来|懒得|不理|冷淡|难过|委屈|哭|叹气|算了)/.test(
      replyNegativeScan
    );

  if ((negativeLlm || llm === 'surprised') && (hasPositiveReplyCue || (warmPositiveUser && softReply))) {
    return 'smile';
  }
  if (
    positiveOrWarmLlm &&
    (hasNegativeReplyCue ||
      (/(左见|林创|拉黑|滚|烦|不理)/.test(user) && !/(开玩笑|逗|放心|开心|笑)/.test(reply)))
  ) {
    if (/(生气|滚|闭嘴)/.test(replyNegativeScan)) return 'angry';
    if (/(难过|委屈|哭)/.test(replyNegativeScan)) return 'sad';
    return 'frown';
  }
  if (llm === 'surprised') {
    return isSurprisedReply ? 'surprised' : hasPositiveReplyCue ? 'smile' : 'neutral';
  }
  if (llm !== 'neutral') {
    return sanitizeEmotionAgainstConversation(llm, user, reply);
  }

  // Fallback check on user input so Load's face still responds naturally without unwarranted blush
  const userInferred = inferListeningEmotionFromUser(user);
  if ((userInferred === 'deep_blush' || userInferred === 'blush') && blushAllowed) {
    return userInferred === 'deep_blush' ? 'blush' : 'blush';
  }
  if (userInferred === 'angry' || userInferred === 'sad') {
    return userInferred === 'angry' ? 'frown' : 'sad';
  }
  if (userInferred === 'smile' && softReply) {
    return 'smile';
  }
  return 'neutral';
}

/**
 * Selects the exact 640x1616 cutout WebP matching the emotion, nuance of text,
 * and current speaking mouth state (rest vs. talk).
 */
export function pickLoadDifferentialSprite(opts: {
  emotion: LoadEmotion;
  isSpeaking?: boolean;
  mouthOpenPhase?: boolean;
  replyText?: string;
  userText?: string;
  seedKey?: string;
}): { code: string; src: string; emotion: LoadEmotion } {
  const emotion = normalizeLoadExpressionEmotion(opts.emotion);
  const set = LOAD_EXPRESSION_SETS[emotion] || LOAD_EXPRESSION_SETS.neutral;
  const useTalk = Boolean(opts.isSpeaking && opts.mouthOpenPhase && set.talk.length > 0);
  const pool = useTalk ? set.talk : set.rest;
  const reply = String(opts.replyText || '');

  // Nuance refinement inside multi-variant moods so subtle smiles vs shy/blush match precisely
  if (!useTalk) {
    if (emotion === 'deep_blush') {
      const code = /(笑|喜欢|乖|爱|开心|真好)/.test(reply) ? '7942' : '7940';
      return { code, src: diffCodeToSrc(code), emotion };
    }
    if (emotion === 'blush') {
      const code = /(笑|喜欢|乖|真好|早安|晚安)/.test(reply)
        ? pool[stableHash(`${opts.seedKey || ''}|${reply}`) % 4] // 7918, 7924, 7927, 7955 (all blush smiles)
        : '7916';
      return { code, src: diffCodeToSrc(code), emotion };
    }
    if (emotion === 'shy') {
      const code = /(看|躲|避|别|偷)/.test(reply) ? '7954' : pool[stableHash(`${opts.seedKey || ''}|${reply}`) % pool.length];
      return { code, src: diffCodeToSrc(code), emotion };
    }
  } else {
    if (emotion === 'deep_blush') {
      const code = /(羞|别|才没有|小声)/.test(reply) ? '7926' : '7917';
      return { code, src: diffCodeToSrc(code), emotion };
    }
  }

  const idx = stableHash(`${emotion}|${opts.seedKey || ''}|${reply}`) % pool.length;
  const code = pool[idx];
  return { code, src: diffCodeToSrc(code), emotion };
}

const NEGATIVE_VALENCE_EMOTIONS = new Set<LoadEmotion>(['angry', 'frown', 'cold', 'sad']);
const POSITIVE_VALENCE_EMOTIONS = new Set<LoadEmotion>([
  'smile',
  'closed_smile',
  'closed_blush_smile',
  'blush',
  'deep_blush',
  'shy',
]);

const NATURAL_EMOTION_TRANSITIONS: Record<LoadEmotion, readonly LoadEmotion[]> = {
  neutral: ['smile', 'smirk', 'closed_smile', 'frown', 'shy'],
  smile: ['closed_smile', 'smirk', 'neutral', 'blush', 'closed_blush_smile'],
  closed_smile: ['smile', 'neutral', 'smirk', 'closed_blush_smile', 'shy'],
  closed_blush_smile: ['blush', 'smile', 'closed_smile', 'shy'],
  smirk: ['smile', 'neutral', 'frown', 'blush'],
  shy: ['blush', 'closed_smile', 'smile', 'deep_blush', 'neutral'],
  blush: ['closed_blush_smile', 'shy', 'smile', 'deep_blush'],
  deep_blush: ['blush', 'shy', 'closed_blush_smile'],
  cold: ['neutral', 'frown', 'sad'],
  frown: ['cold', 'sad', 'angry', 'neutral'],
  angry: ['frown', 'cold'],
  sad: ['frown', 'cold', 'neutral'],
  surprised: ['neutral', 'smile', 'smirk', 'frown', 'shy', 'blush'],
};

export function isEmotionValenceCompatible(
  segDirect: LoadEmotion,
  candidate: LoadEmotion
): boolean {
  if (NEGATIVE_VALENCE_EMOTIONS.has(segDirect) && POSITIVE_VALENCE_EMOTIONS.has(candidate)) {
    return false;
  }
  if (POSITIVE_VALENCE_EMOTIONS.has(segDirect) && NEGATIVE_VALENCE_EMOTIONS.has(candidate)) {
    return false;
  }
  return true;
}

/**
 * Plans smooth, natural expression pacing across a multi-sentence reply:
 * supports 3-4 distinct natural expressions when warranted by text cues,
 * while strictly blocking blushing/shy expressions on normal non-flirty dialogue.
 */
export function planReplySegmentEmotions(
  segments: string[],
  userText: string,
  primaryEmotion: LoadEmotion,
  llmEmotion: LoadEmotion
): LoadEmotion[] {
  const fullReply = segments.join(' ');
  const safePrimary = sanitizeEmotionAgainstConversation(primaryEmotion, userText, fullReply);
  if (segments.length <= 1) return segments.map(() => safePrimary);

  const blushAllowedOverall = isBlushOrShyWarranted(userText, fullReply);
  const maxDistinct = Math.min(4, segments.length);
  const plan: LoadEmotion[] = [safePrimary];
  const used = new Set<LoadEmotion>([safePrimary]);
  let current = safePrimary;
  let segsSinceSwitch = 0;

  for (let i = 1; i < segments.length; i += 1) {
    const segText = segments[i];
    const segDirect = sanitizeEmotionAgainstConversation(
      resolveSynchronizedLoadEmotion({ replyText: segText }),
      userText,
      segText
    );
    const rawSeg = sanitizeEmotionAgainstConversation(
      resolveSynchronizedLoadEmotion({
        userText,
        replyText: segText,
        llmEmotion,
      }),
      userText,
      segText
    );
    const neighbors = (NATURAL_EMOTION_TRANSITIONS[current] || NATURAL_EMOTION_TRANSITIONS.neutral).filter(
      (emo) => blushAllowedOverall || !BLUSH_OR_SHY_EMOTIONS.has(emo)
    );

    // Immediate valence shift if text explicitly turns unhappy or warms up
    if (
      segDirect !== 'neutral' &&
      segDirect !== current &&
      !isEmotionValenceCompatible(segDirect, current)
    ) {
      if (used.size < maxDistinct || used.has(segDirect)) {
        current = segDirect;
        used.add(current);
      } else {
        current = 'neutral';
      }
      segsSinceSwitch = 0;
      plan.push(current);
      continue;
    }

    if (used.size >= maxDistinct) {
      segsSinceSwitch += 1;
      plan.push(current);
      continue;
    }

    // Pace switches across the reply: allow 3~4 matched expressions without rapid jitter
    const isLast = i === segments.length - 1;
    const minGapMet = segsSinceSwitch >= 1 || segments.length <= 4 || isLast;

    const canSwitchToDirect =
      minGapMet &&
      segDirect !== 'neutral' &&
      segDirect !== current &&
      !used.has(segDirect) &&
      isEmotionValenceCompatible(segDirect, current);

    const canSwitchToNeighbor =
      minGapMet &&
      rawSeg !== 'neutral' &&
      rawSeg !== current &&
      !used.has(rawSeg) &&
      neighbors.includes(rawSeg) &&
      isEmotionValenceCompatible(segDirect, rawSeg);

    // If segments are rich enough (3-4) and current text has neutral/default mood, gently step to a fitting neighbor so 3-4 matched expressions stay lively without contradicting words
    const fallbackStep =
      minGapMet &&
      segDirect === 'neutral' &&
      segments.length >= 3 &&
      used.size < Math.min(3, segments.length) &&
      neighbors.find((emo) => emo !== current && !used.has(emo) && emo !== 'neutral');

    if (canSwitchToDirect) {
      current = segDirect;
      used.add(current);
      segsSinceSwitch = 0;
    } else if (canSwitchToNeighbor) {
      current = rawSeg;
      used.add(current);
      segsSinceSwitch = 0;
    } else if (fallbackStep) {
      current = fallbackStep;
      used.add(current);
      segsSinceSwitch = 0;
    } else {
      segsSinceSwitch += 1;
    }

    plan.push(current);
  }

  return plan;
}

const retainedSpriteImages = new Map<string, HTMLImageElement>();
let preloaded = false;

export function preloadSingleLoadSprite(src: string): Promise<void> {
  if (typeof window === 'undefined' || !src) return Promise.resolve();
  const existing = retainedSpriteImages.get(src);
  if (existing && existing.complete && existing.naturalWidth > 0) {
    if (typeof existing.decode === 'function') {
      return existing.decode().catch(() => {});
    }
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const img = existing || new Image();
    img.decoding = 'async';
    retainedSpriteImages.set(src, img);
    const done = () => {
      if (typeof img.decode === 'function') {
        void img.decode().catch(() => {}).finally(() => resolve());
      } else {
        resolve();
      }
    };
    img.onload = done;
    img.onerror = () => resolve();
    if (!img.src) img.src = src;
    if (img.complete && img.naturalWidth > 0) done();
  });
}

export function preloadCoreLoadDiffSprites(): void {
  if (preloaded || typeof window === 'undefined') return;
  preloaded = true;
  const priorityCodes = [
    '7905', '7906', '7904', '7907', '7909', '7910', '7912', '7915', '7916',
    '7917', '7918', '7919', '7920', '7921', '7926', '7929', '7935', '7937',
    '7939', '7940', '7941', '7942', '7946', '7951', '7953', '7954',
  ];
  const prioritySet = new Set(priorityCodes);
  for (const code of priorityCodes) {
    void preloadSingleLoadSprite(diffCodeToSrc(code));
  }
  // Preload remaining sprites shortly after so ALL 50 differential expressions decode in memory with zero flash
  window.setTimeout(() => {
    for (const code of ALL_LOAD_DIFF_CODES) {
      if (!prioritySet.has(code)) {
        void preloadSingleLoadSprite(diffCodeToSrc(code));
      }
    }
  }, 180);
}
