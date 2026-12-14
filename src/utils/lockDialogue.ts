const RECENT_LOCK_LINES_KEY = 'xiaoshouji_recent_lock_lines_v1';
const RECENT_REASON_INDICES_KEY = 'xiaoshouji_recent_lock_indices_v1';

export function getRecentLockLines(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_LOCK_LINES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((x): x is string => typeof x === 'string' && x.trim().length > 0);
      }
    }
  } catch {
    // ignore
  }
  return [];
}

export function rememberLockLine(line: string) {
  const clean = line.trim();
  if (!clean) return;
  try {
    const prev = getRecentLockLines().filter((x) => x !== clean);
    const next = [...prev, clean].slice(-12);
    localStorage.setItem(RECENT_LOCK_LINES_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

function pickNonRepeatingIndex(bucketKey: string, length: number): number {
  if (length <= 1) return 0;
  let usedMap: Record<string, number[]> = {};
  try {
    const raw = localStorage.getItem(RECENT_REASON_INDICES_KEY);
    if (raw) usedMap = JSON.parse(raw) || {};
  } catch {
    usedMap = {};
  }

  const recent = Array.isArray(usedMap[bucketKey]) ? usedMap[bucketKey] : [];
  let candidates: number[] = [];
  for (let i = 0; i < length; i++) {
    if (!recent.includes(i)) candidates.push(i);
  }
  if (candidates.length === 0) {
    const lastIdx = recent[recent.length - 1];
    candidates = Array.from({ length }, (_, i) => i).filter((i) => i !== lastIdx);
  }

  const picked = candidates[Math.floor(Math.random() * candidates.length)] ?? 0;
  const maxKeep = Math.max(1, length - 1);
  usedMap[bucketKey] = [...recent.filter((i) => i !== picked), picked].slice(-maxKeep);
  try {
    localStorage.setItem(RECENT_REASON_INDICES_KEY, JSON.stringify(usedMap));
  } catch {
    // ignore
  }
  return picked;
}

function getAppCategoryHint(appName: string): 'video' | 'social' | 'shop' | 'game' | 'general' {
  const n = appName.toLowerCase();
  if (/(抖音|tiktok|youtube|yt|b站|bilibili|快手|视频|reel)/.test(n)) return 'video';
  if (/(小红书|instagram|ig|line|threads|微信|qq|微博|twitter|x)/.test(n)) return 'social';
  if (/(淘宝|京东|拼多多|闲鱼|购物|商城)/.test(n)) return 'shop';
  if (/(游戏|原神|王者|星铁|吃鸡|恋与|光与夜)/.test(n)) return 'game';
  return 'general';
}

const GENERAL_LOCK_BUILDERS: Array<(name: string) => string> = [
  (name) => `小猫爪子往哪儿伸，「${name}」我先叼走保管啦，过来蹭蹭掌心再还你`,
  (name) => `一不留神就想偷偷去点「${name}」，先把小猫牵回来顺顺毛再说`,
  (name) => `「${name}」暂时归我啦，谁让某只小猫总爱背着我东张西望的`,
  (name) => `伸爪想点「${name}」被我按住咯，乖乖过来喵一声还是贴一下自己选`,
  (name) => `把「${name}」藏起来逗你玩一会儿，看小猫急了会怎么往我怀里钻`,
  (name) => `「${name}」先扣下当逗猫棒啦，哪只小猫先把我哄舒坦了就还给哪只`,
  (name) => `别拿小爪子挠「${name}」啦，先抬起小脑袋来看看我好不好`,
  (name) => `「${name}」今天暂停营业哦，只接受小猫用撒娇和贴贴来换`,
  (name) => `是我顺手把「${name}」锁了，怎么，小猫还想炸毛挠我不成`,
  (name) => `「${name}」被我收进兜里咯，想讨回去的话先乖乖把爪子递过来`,
  (name) => `看你点「${name}」点得那么溜，我故意拦一下，看小猫怎么软下来求我`,
  (name) => `小家伙又想跑去「${name}」玩野啦？先圈在我手边哄两句才放行`,
];

const CATEGORY_LOCK_BUILDERS: Record<
  'video' | 'social' | 'shop' | 'game' | 'general',
  Array<(name: string) => string>
> = {
  video: [
    (name) => `「${name}」里的东西有比我还逗趣吗？先把小猫耳朵揪回来再看`,
    (name) => `一钻进「${name}」就叫都叫不回头，这回先按住小猫不许乱刷啦`,
    (name) => `不准在「${name}」里看别人家的小玩意了，今天只能黏着我`,
    (name) => `「${name}」先替你关掉哦，等这只迷糊猫想起该黏我了再打开`,
  ],
  social: [
    (name) => `又想踮着脚尖溜进「${name}」看热闹？先过来让我摸摸头再说`,
    (name) => `「${name}」暂时打不开咯，先把我的掌心蹭暖了才准出门乱逛`,
    (name) => `老抱着「${name}」不放，我都快怀疑自己不是你最黏的猫窝了`,
    (name) => `把「${name}」拎起来藏好，免得小猫一进去又野得不见影`,
  ],
  shop: [
    (name) => `又想扑进「${name}」里抓毛线球啦？先停爪陪我待两分钟`,
    (name) => `「${name}」先帮你收着，免得小猫只顾着看零食玩具忘了理我`,
    (name) => `想去「${name}」挑东西之前，是不是得先乖乖让我顺顺毛呀`,
  ],
  game: [
    (name) => `「${name}」就这么好玩呀？连过来窝进我手心的时间都没有了吗`,
    (name) => `先把「${name}」扣住，看小猫急着讨食的样子多可爱，哄我两句就给你开`,
    (name) => `再对「${name}」这么上心我可要吃醋了，乖乖收起爪子先来贴贴`,
  ],
  general: [],
};

export function pickVariedRealLockReason(appName: string): string {
  const cat = getAppCategoryHint(appName);
  const pool = [...CATEGORY_LOCK_BUILDERS[cat], ...GENERAL_LOCK_BUILDERS];
  const idx = pickNonRepeatingIndex(`real_lock_${cat}`, pool.length);
  const line = pool[idx](appName);
  rememberLockLine(line);
  return line;
}

export function pickVariedCoaxFallback(
  kind: 'unlocked' | 'sweet_more' | 'grumpy',
  appName: string
): string {
  const pools: Record<'unlocked' | 'sweet_more' | 'grumpy', string[]> = {
    unlocked: [
      `好啦好啦，小猫都蹭到掌心里来了哪还舍得锁，「${appName}」给你解开，不许玩疯了忘记回来`,
      `行吧，耳朵都垂下来装可怜了，「${appName}」放行，待会儿记得自己跑回来找我贴贴`,
      `真是拿爱撒娇的小猫没半点办法，「${appName}」开锁咯，乖乖去吧别太晚睡`,
      `哼，这次就当顺完毛的小奖励，「${appName}」还给你，回头不许再用背影对着我`,
      `看你终于肯乖乖低头蹭过来，「${appName}」这把锁就替你解开吧，小粘人精`,
      `算了算了，小爪子都被我握热了，「${appName}」给你打开，记得眼里还得有我`,
    ],
    sweet_more: [
      `耳朵倒是动了一下，可小猫还没真正往手心里蹭，再来一句更甜的看看`,
      `尾巴好像开始轻轻晃了哦，再撒个娇我就忍不住帮你把锁解开了`,
      `嗯，顺毛才顺到一半，乖猫再贴近一点说句好听的`,
      `这声听着有点像小奶猫在试探呀，再多黏糊我一句，马上就给你开`,
      `嘴角都忍不住往上弯了，但还想再逗你一下，再哄我一句嘛`,
      `爪子刚收起来一点点，再往我这儿凑近些说句话，我就心软了`,
    ],
    grumpy: [
      `小猫别想敷衍蒙混过关呀，这语气听着还像在炸毛，软下来再说一遍`,
      `连敷衍都带着小刺，这样我可不舍得松开手，「${appName}」继续扣着咯`,
      `想拿三言两语就叼走「${appName}」呀？再乖乖换个撒娇的说法来哄我`,
      `耳朵还竖得那么高可不行哦，放软声音蹭蹭我再讨开锁`,
      `不行不行，这句听着像在挠人而不是撒娇，重来一句贴心的`,
      `小家伙还在跟我较劲吗？软着声音叫一声好听的我就考虑放你`,
    ],
  };

  const list = pools[kind];
  const idx = pickNonRepeatingIndex(`coax_fb_${kind}`, list.length);
  const line = list[idx];
  rememberLockLine(line);
  return line;
}

export function pickVariedHardCoaxBlock(appName: string): string {
  const lines = [
    `刚才还竖着毛不肯理我，现在刚晃两下尾巴就想讨回「${appName}」，先再让我逗一下`,
    `哪有这么快就放过小猫的道理，乖乖多蹭两下把刚才的小脾气抵掉`,
    `急什么呀小家伙，「${appName}」跑不掉的，再说一句软和的话我就真给你开`,
    `才刚肯低头蹭掌心，让我再多顺两下毛就还你，别急着溜`,
    `态度比刚才乖多了，但小猫还得再娇声哄一哄才算数`,
  ];
  const idx = pickNonRepeatingIndex('hard_coax_block', lines.length);
  const line = lines[idx];
  rememberLockLine(line);
  return line;
}
