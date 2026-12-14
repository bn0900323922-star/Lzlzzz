import { XForumComment, XForumCreator, XForumPost } from '../types';

export const XFORUM_REFRESH_MS = 24 * 60 * 60 * 1000;

export const XFORUM_MEMBERSHIP_PLANS = [
  {
    id: 'weekly' as const,
    label: '周卡会员',
    shortLabel: '周卡',
    price: 28.9,
    durationMs: 7 * 24 * 60 * 60 * 1000,
    desc: '点亮蓝色六角形会员徽章，有效期 7 天',
  },
  {
    id: 'monthly' as const,
    label: '月卡会员',
    shortLabel: '月卡',
    price: 69.9,
    durationMs: 30 * 24 * 60 * 60 * 1000,
    desc: '点亮蓝色六角形会员徽章，有效期 30 天',
  },
  {
    id: 'permanent' as const,
    label: '永久会员',
    shortLabel: '永久卡',
    price: 569.9,
    durationMs: null,
    desc: '一次开通永久有效，蓝色六角形会员徽章永不过期',
  },
];

export interface XForumPostWithHint extends XForumPost {
  photoPromptHint?: string;
}

/**
 * Generates clean procedural SVG portrait badges for forum creators/commenters.
 * Never touches /assets/shop/* or /assets/takeout*.
 */
export function makeForumAvatarDataUrl(
  initials: string,
  bgHex: string,
  accentHex = '#FFFFFF'
): string {
  const safeChar = (initials || '友').slice(0, 2);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bgHex}" />
        <stop offset="100%" stop-color="${bgHex}CC" />
      </linearGradient>
    </defs>
    <rect width="80" height="80" rx="40" fill="url(#g)" />
    <circle cx="62" cy="18" r="14" fill="${accentHex}" fill-opacity="0.16" />
    <text x="40" y="47" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="25" font-weight="700" fill="${accentHex}">${safeChar}</text>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

/**
 * Verified real photographs exclusive to the forum (never shared with Shop or Takeout).
 */
export const FORUM_REAL_PHOTOS = {
  mangaDesk: '/src/assets/images/forum_manga_desk_1797049142911.jpg',
  mistyPier: '/src/assets/images/forum_misty_pier_1797049142203.jpg',
  scallionNoodles: '/src/assets/images/forum_scallion_noodles_1797049143731.jpg',
  deskSetup: '/src/assets/images/forum_desk_setup_1797049143567.jpg',
  rainyCrosswalk: '/src/assets/images/forum_rainy_crosswalk_1797049143962.jpg',
  gingerCat: '/src/assets/images/forum_ginger_cat_1797049145008.jpg',
  laceCake: '/src/assets/images/icon_photo_cake_lace_1796446275423.jpg',
  artbookProof: '/src/assets/images/forum_artbook_proof_1797049713142.jpg',
  sunbeamCorridor: '/src/assets/images/forum_sunbeam_corridor_1797049714417.jpg',
  tomatoClaypot: '/src/assets/images/forum_tomato_claypot_1797049714505.jpg',
  campingTarp: '/src/assets/images/forum_camping_tarp_1797049714965.jpg',
  ceramicTeacup: '/src/assets/images/forum_ceramic_teacup_1797049715902.jpg',
  morningFlowers: '/src/assets/images/forum_morning_flowers_1797049716438.jpg',
} as const;

export const FORUM_REAL_PHOTO_POOL: string[] = [
  FORUM_REAL_PHOTOS.mistyPier,
  FORUM_REAL_PHOTOS.deskSetup,
  FORUM_REAL_PHOTOS.gingerCat,
  FORUM_REAL_PHOTOS.scallionNoodles,
  FORUM_REAL_PHOTOS.rainyCrosswalk,
  FORUM_REAL_PHOTOS.mangaDesk,
  FORUM_REAL_PHOTOS.laceCake,
  FORUM_REAL_PHOTOS.artbookProof,
  FORUM_REAL_PHOTOS.sunbeamCorridor,
  FORUM_REAL_PHOTOS.tomatoClaypot,
  FORUM_REAL_PHOTOS.campingTarp,
  FORUM_REAL_PHOTOS.ceramicTeacup,
  FORUM_REAL_PHOTOS.morningFlowers,
];

/**
 * Matches a real forum photograph ONLY when the topic or content genuinely fits that photo.
 * Returns null instead of forcing an unrelated image onto an unmatched topic.
 */
export function tryMatchRealForumPhoto(hint = ''): string | null {
  const s = hint.toLowerCase();
  if (/猫|橘|咪|cat|pet|毛/.test(s)) return FORUM_REAL_PHOTOS.gingerCat;
  if (/砂锅|番茄|菌菇|汤面|soup|clay\s*pot/.test(s)) return FORUM_REAL_PHOTOS.tomatoClaypot;
  if (/葱油|拌面|荷包蛋|面|夜宵|晚饭|厨|noodle|food|餐/.test(s)) return FORUM_REAL_PHOTOS.scallionNoodles;
  if (/露营|天幕|草坡|帐篷|山脊|营地|camp|tarp|meadow/.test(s)) return FORUM_REAL_PHOTOS.campingTarp;
  if (/陶|茶杯|开窑|灰釉|窑变|ceramic|teacup|pottery/.test(s)) return FORUM_REAL_PHOTOS.ceramicTeacup;
  if (/买花|洋桔梗|尤加利|花市|插花|花束|flower|bouquet/.test(s)) return FORUM_REAL_PHOTOS.morningFlowers;
  if (/封面|打样|原画|画集|烫印|设定集|artbook|hardcover/.test(s)) return FORUM_REAL_PHOTOS.artbookProof;
  if (/漫画|分镜|线稿|沾水笔|墨水|ink|sketch|manga/.test(s)) return FORUM_REAL_PHOTOS.mangaDesk;
  if (/斜阳|光柱|走廊|光影|夕阳|黄昏|sunlight|corridor|golden\s*hour/.test(s)) return FORUM_REAL_PHOTOS.sunbeamCorridor;
  if (/雨|夜|十字路口|斑马线|路灯|散步|night|rain|crosswalk/.test(s)) return FORUM_REAL_PHOTOS.rainyCrosswalk;
  if (/桌搭|桌面|理线|键盘|台灯|绿植|desk|keyboard|setup/.test(s)) return FORUM_REAL_PHOTOS.deskSetup;
  if (/蛋糕|奶油|烘焙|甜品|cake|baking|cream/.test(s)) return FORUM_REAL_PHOTOS.laceCake;
  if (/海|码头|晨|雾|摄影|pier|sea|harbor|morning/.test(s)) return FORUM_REAL_PHOTOS.mistyPier;
  return null;
}

export function pickRealForumPhoto(hint = '', seed = ''): string {
  const matched = tryMatchRealForumPhoto(`${hint} ${seed}`);
  if (matched) return matched;
  let hash = 2166136261;
  const key = `${hint}|${seed}`;
  for (let i = 0; i < key.length; i += 1) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return FORUM_REAL_PHOTO_POOL[Math.abs(hash) % FORUM_REAL_PHOTO_POOL.length];
}

/**
 * Always returns a real photograph (never SVG gradient placeholders).
 */
export function buildForumFallbackPhotoUrl(
  postId: string,
  topicTag: string,
  hint: string,
  cycle: number
): string {
  return pickRealForumPhoto(`${topicTag} ${hint}`, `${postId}_${cycle}`);
}

const CREATORS_BASE: XForumCreator[] = [
  { id: 'xf_c1', name: '林折枝', handle: '@zhezhi_art', avatar: makeForumAvatarDataUrl('林', '#3F4E6C'), role: '连载漫画家', bio: '周更漫画《灰塔》主笔｜催更看置顶', isVerified: true, followersCount: 412800 },
  { id: 'xf_c2', name: '白昼Kuro', handle: '@kuro_lens', avatar: makeForumAvatarDataUrl('白', '#2D3748'), role: '摄影博主', bio: '胶片与建筑光影｜每周分享外景思路', isVerified: true, followersCount: 289400 },
  { id: 'xf_u1', name: '阿柚笔记', handle: '@ayou_daily', avatar: makeForumAvatarDataUrl('柚', '#C27D54'), role: '生活记录', bio: '巷口小馆与菜市场日常观察员', isVerified: false, followersCount: 84200 },
  { id: 'xf_u2', name: '橘子分镜本', handle: '@mikan_ink', avatar: makeForumAvatarDataUrl('橘', '#D97742'), role: '同人画手', bio: '半夜涂鸦专业户｜线条永远比成图快', isVerified: false, followersCount: 15900 },
  { id: 'xf_u3', name: '九木工坊', handle: '@kiumu_make', avatar: makeForumAvatarDataUrl('木', '#5B7065'), role: '手作道具师', bio: '木工与模型涂装日常', isVerified: false, followersCount: 23100 },
  { id: 'xf_u4', name: '快门0.5s', handle: '@shutter_half', avatar: makeForumAvatarDataUrl('快', '#475569'), role: '街拍摄影', bio: '雨夜路灯与旧电车收集者', isVerified: false, followersCount: 41800 },
  { id: 'xf_u5', name: '脆脆鲨电台', handle: '@shark_late', avatar: makeForumAvatarDataUrl('鲨', '#3B6E8C'), role: '游戏玩家', bio: '深夜联机不掉线｜偏好独立剧情向', isVerified: false, followersCount: 62500 },
  { id: 'xf_u6', name: '陈小北穿搭', handle: '@north_ootd', avatar: makeForumAvatarDataUrl('北', '#6B7280'), role: '极简穿搭', bio: '黑白灰棉麻爱好者｜实用主义衣橱', isVerified: false, followersCount: 95100 },
  { id: 'xf_u7', name: '墨水泡芙', handle: '@ink_puff', avatar: makeForumAvatarDataUrl('墨', '#6D597A'), role: '漫画助理', bio: '贴网点第108天｜办公室养了一只三花', isVerified: false, followersCount: 6430 },
  { id: 'xf_u8', name: '末班电车', handle: '@last_tram', avatar: makeForumAvatarDataUrl('电', '#374151'), role: '夜景博主', bio: '记录下班后安静的站台与天桥', isVerified: false, followersCount: 18700 },
  { id: 'xf_u9', name: '奶盖少糖', handle: '@foam_less', avatar: makeForumAvatarDataUrl('奶', '#B08968'), role: '烘焙学徒', bio: '周末在家试验巴斯克与碱水面包', isVerified: false, followersCount: 31200 },
  { id: 'xf_u10', name: '桌搭强迫症', handle: '@desk_clean', avatar: makeForumAvatarDataUrl('桌', '#4B5563'), role: '数码桌搭', bio: '极简桌面走线研究｜机械键盘收集癖', isVerified: false, followersCount: 24800 },
  { id: 'xf_u11', name: '小鹿山野', handle: '@deer_trail', avatar: makeForumAvatarDataUrl('鹿', '#4F772D'), role: '露营徒步', bio: '周末逃离写字楼｜轻量化徒步笔记', isVerified: false, followersCount: 27400 },
  { id: 'xf_u12', name: '七弦后摇', handle: '@bass_seven', avatar: makeForumAvatarDataUrl('弦', '#31495E'), role: '独立乐手', bio: '排练室调音与黑胶唱片分享', isVerified: false, followersCount: 9800 },
  { id: 'xf_u13', name: '像素猫猫', handle: '@pixel_meow', avatar: makeForumAvatarDataUrl('猫', '#7F5539'), role: '独立开发', bio: '一个人做像素小游戏｜欢迎提脑洞', isVerified: false, followersCount: 34500 },
  { id: 'xf_u14', name: '南风书签', handle: '@south_page', avatar: makeForumAvatarDataUrl('书', '#52606D'), role: '书评作者', bio: '每月精读六本书｜偏爱推理与随笔', isVerified: false, followersCount: 14100 },
  { id: 'xf_u15', name: '青苔窑烧', handle: '@moss_kiln', avatar: makeForumAvatarDataUrl('陶', '#588157'), role: '陶艺手作', bio: '拉坯失败九次成功一次的开窑日记', isVerified: false, followersCount: 11200 },
  { id: 'xf_u16', name: '旧底片拾荒', handle: '@film_scav', avatar: makeForumAvatarDataUrl('底', '#5C5470'), role: '胶片玩家', bio: '淘二手旁轴相机｜偏爱黑白颗粒感', isVerified: false, followersCount: 22300 },
];

const CREATORS_CYCLE_1: XForumCreator[] = [
  { id: 'xf_c1b', name: '冬川原画', handle: '@fuyukawa_art', avatar: makeForumAvatarDataUrl('川', '#354F52'), role: '角色原画师', bio: '新刊企划进行中｜角色设定集打样日记', isVerified: true, followersCount: 528900 },
  { id: 'xf_c2b', name: '弥生Yayo', handle: '@yayoi_style', avatar: makeForumAvatarDataUrl('弥', '#4A4E69'), role: '造型师', bio: '剧场与杂志外景造型记录', isVerified: true, followersCount: 364200 },
  { id: 'xf_u1b', name: '海盐气泡水', handle: '@soda_kitchen', avatar: makeForumAvatarDataUrl('盐', '#457B9D'), role: '深夜厨房', bio: '十五分钟快手下酒菜与汤面合集', isVerified: false, followersCount: 76400 },
  { id: 'xf_u2b', name: '水彩晕染', handle: '@aqua_wash', avatar: makeForumAvatarDataUrl('水', '#6B9080'), role: '插画作者', bio: '水彩建筑写生练习生', isVerified: false, followersCount: 19400 },
  { id: 'xf_u3b', name: '雨后便利店', handle: '@afterrain_24h', avatar: makeForumAvatarDataUrl('雨', '#4A5568'), role: '城市观察', bio: '收集霓虹灯牌和街角散步的橘猫', isVerified: false, followersCount: 33200 },
  { id: 'xf_u4b', name: '双核冒烟中', handle: '@cpu_smoking', avatar: makeForumAvatarDataUrl('核', '#2B2D42'), role: '外设测评', bio: '客制化轴体拆解｜追求静音顺滑手感', isVerified: false, followersCount: 91500 },
  { id: 'xf_u5b', name: '棉麻灰调', handle: '@linen_grey', avatar: makeForumAvatarDataUrl('棉', '#71717A'), role: '极简日常', bio: '断舍离进行到第三年｜只留喜欢的东西', isVerified: false, followersCount: 54100 },
  { id: 'xf_u6b', name: '绿皮车窗外', handle: '@train_window', avatar: makeForumAvatarDataUrl('车', '#386641'), role: '铁路摄影', bio: '追慢车旅行中｜每座小站都拍一张站牌', isVerified: false, followersCount: 21500 },
  { id: 'xf_u7b', name: '冷萃加冰', handle: '@cold_brew', avatar: makeForumAvatarDataUrl('萃', '#6F4E37'), role: '咖啡馆学徒', bio: '记录每日冲煮粉水比和天气变化', isVerified: false, followersCount: 16850 },
  { id: 'xf_u8b', name: '暗房红灯', handle: '@redlight_lab', avatar: makeForumAvatarDataUrl('暗', '#590D22'), role: '黑白冲洗', bio: '自己冲135胶卷｜手工印相爱好者', isVerified: false, followersCount: 13900 },
  { id: 'xf_u9b', name: '周末钓鱼佬', handle: '@weekend_fish', avatar: makeForumAvatarDataUrl('渔', '#2A6F97'), role: '户外随笔', bio: '看云看水发呆一整天', isVerified: false, followersCount: 12100 },
  { id: 'xf_u10b', name: '小橘猫监工', handle: '@cat_boss', avatar: makeForumAvatarDataUrl('橘', '#BC6C25'), role: '萌宠日常', bio: '键盘上的7斤压纸器日常照片', isVerified: false, followersCount: 48200 },
  { id: 'xf_u11b', name: '磁带B面', handle: '@tape_sideb', avatar: makeForumAvatarDataUrl('磁', '#3D405B'), role: '唱片收藏', bio: '老摇滚与城市民谣听感日记', isVerified: false, followersCount: 14700 },
  { id: 'xf_u12b', name: '早起买花人', handle: '@morning_lily', avatar: makeForumAvatarDataUrl('花', '#84A59D'), role: '花艺日常', bio: '清晨五点花市淘到的当季切花', isVerified: false, followersCount: 26300 },
];

export const CREATOR_POOLS: XForumCreator[][] = [CREATORS_BASE, CREATORS_CYCLE_1];

interface RawPostSeed {
  creatorIdx: number;
  content: string;
  topicTag: string;
  photoPrompt?: string;
  explicitPhoto?: string;
  minutesAgo: number;
  views: number;
  likes: number;
  shares: number;
  comments: Array<{
    creatorIdx: number;
    text: string;
    minutesAgo: number;
    likes: number;
  }>;
}

const EXTRA_FORUM_COMMENTS_POOL: string[] = [
  '这条质感真的太好了，点进来反复看了好几遍',
  '空气感和氛围都刚刚好，收藏当参考了',
  '好喜欢这种不经意的日常记录，看了心里很踏实',
  '光影层次特别自然，细节处理太舒服了',
  '莫名很解压，刷到这一条瞬间安静下来',
  '配色跟构图都很克制耐看，支持多发这类日常！',
  '我也超喜欢这种松弛的生活节奏，太治愈了',
  '忍不住点赞收藏，准备周末也照着试试看',
  '每一处小细节都透着认真生活的气息呀',
  '看着就让人心情变好，期待下一期分享～',
  '这种刚刚好的生活质感最打动人了',
  '色调好温柔，感觉连时间都慢了半拍',
  '半夜刷到这条居然被安抚到了，谢谢分享',
  '好真实好生动，已经开始期待后续更新了',
  '越看越有味道，评论区大家审美也都好统一',
  '已经分享给朋友一起看了，真的很有生活感',
];

function shuffleWithSeed<T>(items: T[], seedBase: number): T[] {
  const arr = [...items];
  let s = (seedBase >>> 0) || 1;
  for (let i = arr.length - 1; i > 0; i -= 1) {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    const j = s % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function randomInt(min: number, max: number): number {
  const lo = Math.ceil(min);
  const hi = Math.floor(max);
  return lo + Math.floor(Math.random() * Math.max(1, hi - lo + 1));
}

function pickUniqueInt(min: number, max: number, used: Set<number>): number {
  for (let attempt = 0; attempt < 240; attempt += 1) {
    const candidate = randomInt(min, max);
    if (!used.has(candidate)) {
      used.add(candidate);
      return candidate;
    }
  }
  let fallback = min;
  while (used.has(fallback)) fallback += 1;
  used.add(fallback);
  return fallback;
}

const POST_POOLS: RawPostSeed[][] = [
  [
    {
      creatorIdx: 0,
      content: '赶在截稿前把《灰塔》第74话跨页线稿推完了！这次把仰角透视拉低了不少，黑白反差比上一话更重，雨幕里的玻璃倒影改了四稿才满意。',
      topicTag: '#连载漫画幕后',
      explicitPhoto: FORUM_REAL_PHOTOS.mangaDesk,
      minutesAgo: 12,
      views: 284900,
      likes: 18420,
      shares: 1390,
      comments: [
        { creatorIdx: 3, text: '仰角透视真的太稳了，雨夜线条的张力一下子立起来了', minutesAgo: 10, likes: 412 },
        { creatorIdx: 8, text: '看到老师桌面上的沾水笔墨水瓶就有种赶稿紧张感了', minutesAgo: 9, likes: 198 },
        { creatorIdx: 15, text: '等实体单行本第七册一起收，特种纸印黑白一定很绝', minutesAgo: 7, likes: 84 },
        { creatorIdx: 4, text: '雨幕玻璃倒影那块改完确实更有压迫感', minutesAgo: 5, likes: 62 },
        { creatorIdx: 14, text: '连夜追更党表示已经定好明早的闹钟了', minutesAgo: 4, likes: 49 },
        { creatorIdx: 1, text: '黑白大反差在跨页上冲击力拉满，线条控制真稳', minutesAgo: 3, likes: 137 },
        { creatorIdx: 6, text: '主笔老师辛苦了！记得画完早点休息别熬太晚', minutesAgo: 2, likes: 91 },
        { creatorIdx: 10, text: '每次看幕后草稿都觉得网点和排线太细致了', minutesAgo: 1, likes: 55 },
      ],
    },
    {
      creatorIdx: 1,
      content: '清晨六点半去老码头拍的逆光海面，天还没完全透亮，水面泛着一层淡银色雾气。定焦 50mm 直出几乎不用调色。',
      topicTag: '#摄影随拍',
      explicitPhoto: FORUM_REAL_PHOTOS.mistyPier,
      minutesAgo: 28,
      views: 196300,
      likes: 14100,
      shares: 865,
      comments: [
        { creatorIdx: 5, text: '六点半的光线真的只有早起的人拍得到，雾气太干净了', minutesAgo: 24, likes: 529 },
        { creatorIdx: 17, text: '50mm 的空间压缩感放在老码头太合适了', minutesAgo: 20, likes: 174 },
        { creatorIdx: 9, text: '有点想把这张设成周末手机锁屏了', minutesAgo: 17, likes: 98 },
        { creatorIdx: 12, text: '海风吹过来感觉都很安静，适合戴耳机发呆', minutesAgo: 11, likes: 51 },
        { creatorIdx: 0, text: '银灰雾感层次感很好，直接能当场景色彩参考', minutesAgo: 8, likes: 310 },
        { creatorIdx: 4, text: '直出就能有这种冷银灰度，镜头素质和机位缺一不可', minutesAgo: 6, likes: 122 },
        { creatorIdx: 15, text: '每次去海边都起不来看清晨，只能跟着大佬云早起', minutesAgo: 4, likes: 73 },
        { creatorIdx: 11, text: '淡雾里的远景船影若隐若现，特别有电影序幕感', minutesAgo: 2, likes: 68 },
      ],
    },
    {
      creatorIdx: 2,
      content: '下班路过巷口买到刚出锅的葱油拌面，又自己煎了个流心荷包蛋盖上去。简单十块钱的晚饭反而吃得最踏实。',
      topicTag: '#深夜厨房',
      explicitPhoto: FORUM_REAL_PHOTOS.scallionNoodles,
      minutesAgo: 47,
      views: 92400,
      likes: 4840,
      shares: 412,
      comments: [
        { creatorIdx: 10, text: '葱油炸到焦香再拌面简直是碳水最高礼遇', minutesAgo: 40, likes: 153 },
        { creatorIdx: 6, text: '半夜十一点刷到这条直接开始翻冰箱了', minutesAgo: 35, likes: 89 },
        { creatorIdx: 7, text: '流心蛋黄戳破裹上面条那一口真的无敌', minutesAgo: 29, likes: 64 },
        { creatorIdx: 11, text: '比起外卖盒，自己装瓷碗里吃仪式感立刻翻倍', minutesAgo: 18, likes: 38 },
        { creatorIdx: 13, text: '顺手切点小青菜烫一烫就更齐活了', minutesAgo: 14, likes: 22 },
        { creatorIdx: 16, text: '这只粗陶碗越看越有烟火气，拌面看着贼香', minutesAgo: 10, likes: 47 },
        { creatorIdx: 4, text: '小葱炸到深琥珀色最香，口水都要流出来了', minutesAgo: 6, likes: 33 },
        { creatorIdx: 9, text: '简单一碗热面就能把加班的累冲淡一大半', minutesAgo: 3, likes: 59 },
      ],
    },
    {
      creatorIdx: 14,
      content: '独立游戏开发第 412 天的深夜悟道：玩家永远能用你想不到的顺序触发开关，比如把道具全卖掉再去跟最终 NPC 对话直接让剧情倒着播。修完这个 Bug 居然有点舍不得。',
      topicTag: '#独立开发日记',
      minutesAgo: 68,
      views: 61800,
      likes: 4920,
      shares: 318,
      comments: [
        { creatorIdx: 6, text: '求求你别修！保留下来当二周目邪道彩蛋成就吧', minutesAgo: 61, likes: 618 },
        { creatorIdx: 11, text: '“我以为用户会按顺序点击”是程序员三大错觉之首', minutesAgo: 53, likes: 274 },
        { creatorIdx: 3, text: '越是这种意料之外的交互玩家越爱截图到处传', minutesAgo: 41, likes: 116 },
        { creatorIdx: 15, text: '加一句 NPC 吐槽“你把东西都典当光了才来？”瞬间封神', minutesAgo: 25, likes: 192 },
        { creatorIdx: 9, text: '蹲一个试玩版上架，好爱这种带点小恶作剧的机制', minutesAgo: 19, likes: 43 },
        { creatorIdx: 1, text: '哈哈哈哈玩家永远能走开发者意想不到的野路子', minutesAgo: 14, likes: 81 },
        { creatorIdx: 12, text: '倒着播剧情听起来甚至有种meta解谜神作的味道', minutesAgo: 8, likes: 105 },
        { creatorIdx: 0, text: '支持留作隐藏分支！这种鲜活感很难刻意设计出来', minutesAgo: 4, likes: 144 },
      ],
    },
    {
      creatorIdx: 11,
      content: '花了一整个下午重新整理桌面理线，把多余的线材全部藏进桌下槽里，只留一把静音机械键盘、小台灯和一盆绿植，整个人看屏幕都顺眼多了。',
      topicTag: '#数码桌搭',
      explicitPhoto: FORUM_REAL_PHOTOS.deskSetup,
      minutesAgo: 93,
      views: 74500,
      likes: 3690,
      shares: 290,
      comments: [
        { creatorIdx: 6, text: '桌面看不见一根多余的线真的太治愈强迫症了', minutesAgo: 86, likes: 205 },
        { creatorIdx: 7, text: '浅灰配木纹桌面越看越耐看，完全不过时', minutesAgo: 74, likes: 118 },
        { creatorIdx: 4, text: '求问桌下理线槽是免打孔夹式的吗，稳不稳', minutesAgo: 60, likes: 71 },
        { creatorIdx: 14, text: '同款布局，写代码效率都会莫名高一点', minutesAgo: 44, likes: 46 },
        { creatorIdx: 16, text: '那盆小绿植在白墙前面太提气色了', minutesAgo: 32, likes: 29 },
        { creatorIdx: 2, text: '桌面留白多一点，坐在椅子上呼吸都轻松了', minutesAgo: 21, likes: 64 },
        { creatorIdx: 13, text: '极简桌面配暖光台灯，晚上坐着听歌刚刚好', minutesAgo: 11, likes: 52 },
        { creatorIdx: 5, text: '收纳完那一刻的成就感确实能撑一周好心情', minutesAgo: 5, likes: 39 },
      ],
    },
    {
      creatorIdx: 5,
      content: '下了整晚细雨，十一点半的十字路口积水把路灯和便利店招牌倒映在柏油路上，胶片剩最后三张全按在这段斑马线上了。',
      topicTag: '#夜间散步',
      explicitPhoto: FORUM_REAL_PHOTOS.rainyCrosswalk,
      minutesAgo: 124,
      views: 43200,
      likes: 2150,
      shares: 196,
      comments: [
        { creatorIdx: 17, text: '雨夜柏油路的反光用 800 度卷拍出来质感特别温柔', minutesAgo: 112, likes: 94 },
        { creatorIdx: 9, text: '每次走过下过雨的街口都有种世界刚被洗过一遍的安静', minutesAgo: 98, likes: 67 },
        { creatorIdx: 1, text: '低角度机位很克制，光斑一点都没有糊掉', minutesAgo: 81, likes: 185 },
        { creatorIdx: 13, text: '很适合配上慢节奏后摇当专辑封面', minutesAgo: 55, likes: 41 },
        { creatorIdx: 8, text: '看完立刻想撑把伞出门走两站路', minutesAgo: 40, likes: 28 },
        { creatorIdx: 14, text: '最后三张全留给同一个路口太浪漫了', minutesAgo: 26, likes: 74 },
        { creatorIdx: 3, text: '潮湿路面的色彩层次被灯光拉得特别饱满', minutesAgo: 15, likes: 53 },
        { creatorIdx: 12, text: '便利店暖光跟街头冷雨放在一起最有故事感', minutesAgo: 7, likes: 62 },
      ],
    },
    {
      creatorIdx: 7,
      content: '认真的问一句：浅灰、米白加炭黑是不是一年四季最不需要动脑筋的配色？从大衣、帆布袋到笔记本封面全都是这个色系，看着安静又不喧哗。',
      topicTag: '#极简穿搭',
      minutesAgo: 158,
      views: 158400,
      likes: 7630,
      shares: 192,
      comments: [
        { creatorIdx: 16, text: '浅灰配原木色是永远不会出错的安全区', minutesAgo: 140, likes: 195 },
        { creatorIdx: 11, text: '我的耳机、桌面和背包清一色冷灰调', minutesAgo: 122, likes: 88 },
        { creatorIdx: 10, text: '而且浅灰显干净，不会像全黑那样粘满毛毛一眼看出来', minutesAgo: 95, likes: 142 },
        { creatorIdx: 9, text: '阴天穿浅灰连帽衫出门最舒服了', minutesAgo: 62, likes: 51 },
        { creatorIdx: 2, text: '再搭一条燕麦色围巾整个人立刻温柔起来', minutesAgo: 48, likes: 73 },
        { creatorIdx: 17, text: '低饱和衣橱早上出门抓起哪件都能直接配', minutesAgo: 31, likes: 114 },
        { creatorIdx: 5, text: '素色穿搭在街拍背景里反而特别耐看', minutesAgo: 19, likes: 66 },
        { creatorIdx: 14, text: '连软件界面都喜欢调成黑白灰的人路过点了个赞', minutesAgo: 9, likes: 87 },
      ],
    },
    {
      creatorIdx: 10,
      content: '第一次试着自己抹了个小号雕花奶油蛋糕，配粗陶黑盘和亚麻桌布摆在窗边，黑白光影居然意外有复古电影感！周末午后配美式刚好吃完一小块。',
      topicTag: '#手感烘焙',
      explicitPhoto: FORUM_REAL_PHOTOS.laceCake,
      minutesAgo: 195,
      views: 37800,
      likes: 2120,
      shares: 167,
      comments: [
        { creatorIdx: 2, text: '奶油花边裱得太工整了，完全不像第一次做！', minutesAgo: 180, likes: 84 },
        { creatorIdx: 7, text: '粗陶黑盘托着白蛋糕放在亚麻布上光影好好看', minutesAgo: 165, likes: 45 },
        { creatorIdx: 16, text: '手工粗陶盘跟窗边自然光也太配了吧', minutesAgo: 132, likes: 39 },
        { creatorIdx: 15, text: '求一个奶油打发比例和抹面小工具推荐', minutesAgo: 88, likes: 62 },
        { creatorIdx: 5, text: '看完已经被这条种草到周末想逛烘焙材料店了', minutesAgo: 56, likes: 27 },
        { creatorIdx: 1, text: '窗边侧逆光把蕾丝花边打出了雕塑感，好看！', minutesAgo: 39, likes: 91 },
        { creatorIdx: 13, text: '小尺寸蛋糕配冰美式真的完全不会腻', minutesAgo: 24, likes: 44 },
        { creatorIdx: 8, text: '仪式感满分，周末下午茶就差这一盘了', minutesAgo: 11, likes: 31 },
      ],
    },
    {
      creatorIdx: 15,
      content: '刚合上一本三百多页的密室推理。作者前期铺了整整七章天气变化和老座钟走时误差，最后十页把所有看似碎片的日期收束到同一分钟，起了一身鸡皮疙瘩。',
      topicTag: '#读书笔记',
      minutesAgo: 230,
      views: 28900,
      likes: 1642,
      shares: 284,
      comments: [
        { creatorIdx: 9, text: '求书名！周末坐火车正需要这种慢热强收尾的推理', minutesAgo: 210, likes: 99 },
        { creatorIdx: 0, text: '时间误差类伏笔写得顺畅真的特别过瘾', minutesAgo: 190, likes: 211 },
        { creatorIdx: 14, text: '这种结构拆出来拿来做长篇剧情脚本也超合适', minutesAgo: 145, likes: 67 },
        { creatorIdx: 13, text: '草蛇灰线伏脉千里，读到最后恍然大悟那一刻最爽', minutesAgo: 105, likes: 43 },
        { creatorIdx: 12, text: '晚上开盏小台灯安静翻完一本书真是奢侈的享受', minutesAgo: 78, likes: 35 },
        { creatorIdx: 4, text: '推理小说最怕前松后紧，收束得干脆太难得了', minutesAgo: 52, likes: 58 },
        { creatorIdx: 17, text: '记进本月书单了，准备找个雨天一口气读完', minutesAgo: 30, likes: 41 },
        { creatorIdx: 6, text: '每次读完这种神收尾都想立刻找人剧透又忍住', minutesAgo: 14, likes: 72 },
      ],
    },
    {
      creatorIdx: 12,
      content: '天黑前在山腰草坡搭好了轻量化天幕，山里风轻又没有手机消息提示音，看太阳慢慢落到山脊背后，感觉整周攒的疲惫一下散开了。',
      topicTag: '#周末露营',
      explicitPhoto: FORUM_REAL_PHOTOS.campingTarp,
      minutesAgo: 275,
      views: 49600,
      likes: 3480,
      shares: 302,
      comments: [
        { creatorIdx: 1, text: '山腰晚霞把天幕边角染成暖金色真的太美了', minutesAgo: 250, likes: 139 },
        { creatorIdx: 15, text: '没信号反而睡得最安稳，完全懂这种重启感', minutesAgo: 210, likes: 78 },
        { creatorIdx: 4, text: '风绳拉得笔直，强迫症看了极度舒适', minutesAgo: 170, likes: 56 },
        { creatorIdx: 6, text: '夜里山风吹过来裹着毯子喝热茶肯定超惬意', minutesAgo: 120, likes: 44 },
        { creatorIdx: 10, text: '下次带几个自己烤的司康上山配手冲咖啡！', minutesAgo: 88, likes: 61 },
        { creatorIdx: 2, text: '草坡视野好开阔啊，看着心胸都跟着敞亮起来', minutesAgo: 61, likes: 83 },
        { creatorIdx: 11, text: '天黑前点上暖光营灯的瞬间最幸福', minutesAgo: 38, likes: 49 },
        { creatorIdx: 16, text: '离城市半小时车程就能找到这种山坡太羡慕了', minutesAgo: 18, likes: 37 },
      ],
    },
    {
      creatorIdx: 13,
      content: '排练室录了一段只有木吉他和雨声采样的三分钟小样，没有加任何合成器，只留下琴弦滑音跟窗外微弱的潮湿空气感。',
      topicTag: '#独立音乐',
      minutesAgo: 315,
      views: 31200,
      likes: 1890,
      shares: 215,
      comments: [
        { creatorIdx: 8, text: '雨声配木吉他是永远的温柔杀手，循环一晚上了', minutesAgo: 290, likes: 91 },
        { creatorIdx: 17, text: '保留指板滑音呼吸感反而比修音版更打动人', minutesAgo: 245, likes: 64 },
        { creatorIdx: 5, text: '听着这段走夜路拍照片简直太配了', minutesAgo: 200, likes: 48 },
        { creatorIdx: 0, text: '很适合放在画深夜分镜时候当背景音', minutesAgo: 150, likes: 135 },
        { creatorIdx: 11, text: '希望之后能发在歌单里单曲循环！', minutesAgo: 110, likes: 37 },
        { creatorIdx: 15, text: '原声吉他不加过多效果器反而最能听出情绪起伏', minutesAgo: 78, likes: 54 },
        { creatorIdx: 12, text: '带去露营夜晚放感觉能立刻睡个好觉', minutesAgo: 46, likes: 42 },
        { creatorIdx: 3, text: '湿润天气配木吉他声场真的很有画面感', minutesAgo: 21, likes: 29 },
      ],
    },
    {
      creatorIdx: 16,
      content: '今天刚开窑拿到烧成的小灰釉茶杯，手工捏出的微不规则杯口贴合嘴唇特别顺滑，杯底落了一点自然的窑变蓝灰斑。',
      topicTag: '#手作陶艺',
      explicitPhoto: FORUM_REAL_PHOTOS.ceramicTeacup,
      minutesAgo: 350,
      views: 26700,
      likes: 1730,
      shares: 128,
      comments: [
        { creatorIdx: 7, text: '这个哑光灰釉色泽真的太安静温柔了', minutesAgo: 320, likes: 76 },
        { creatorIdx: 4, text: '微不规则的手感才是手作器物最迷人的地方', minutesAgo: 270, likes: 53 },
        { creatorIdx: 2, text: '好想用它装热乌龙茶捧在手心暖手', minutesAgo: 220, likes: 41 },
        { creatorIdx: 10, text: '拿来摆在甜品碟旁边拍照肯定超级出片', minutesAgo: 170, likes: 29 },
        { creatorIdx: 1, text: '质感像被海风磨圆的鹅卵石，光影表现太棒了', minutesAgo: 130, likes: 104 },
        { creatorIdx: 15, text: '窑变蓝灰斑就像开盲盒，每一只都是独一无二', minutesAgo: 92, likes: 67 },
        { creatorIdx: 9, text: '杯壁厚度看着拿捏得正好，冬天捧着不烫也不凉', minutesAgo: 54, likes: 38 },
        { creatorIdx: 13, text: '手作器皿用久了还会有润物细无声的包浆感', minutesAgo: 25, likes: 46 },
      ],
    },
  ],
  [
    {
      creatorIdx: 0,
      content: '新刊封面打样刚送到工作室，主色压成了冷蓝配银灰烫印字，在窗边侧光底下能看出极细的纸纹颗粒感。',
      topicTag: '#原画设定',
      explicitPhoto: FORUM_REAL_PHOTOS.artbookProof,
      minutesAgo: 19,
      views: 341200,
      likes: 21900,
      shares: 1820,
      comments: [
        { creatorIdx: 3, text: '冷调纸纹配哑光银烫印简直写满了高级两个字', minutesAgo: 16, likes: 380 },
        { creatorIdx: 6, text: '实体画集还是得靠特种纸触感才过瘾！', minutesAgo: 13, likes: 192 },
        { creatorIdx: 10, text: '小猫监工没有一屁股坐在新样书上吗哈哈', minutesAgo: 10, likes: 244 },
        { creatorIdx: 4, text: '这组色板拿来配桌面壁纸也会很舒服', minutesAgo: 7, likes: 88 },
        { creatorIdx: 12, text: '已设开售提醒，必须收一本实体收藏', minutesAgo: 5, likes: 61 },
        { creatorIdx: 1, text: '银灰烫印在自然侧光下的反光细节抓拍得太好了', minutesAgo: 4, likes: 129 },
        { creatorIdx: 8, text: '每次看到样书出炉都比作者还激动是怎么回事', minutesAgo: 2, likes: 74 },
        { creatorIdx: 13, text: '特种纸纹理配冷色调封面完全就是艺术品级别', minutesAgo: 1, likes: 53 },
      ],
    },
    {
      creatorIdx: 1,
      content: '傍晚外景收工拍到的一束斜阳穿过旧楼走廊，灰尘和光柱都清清楚楚悬在半空中，赶在太阳落下前三分钟按了这组底片。',
      topicTag: '#光影抓拍',
      explicitPhoto: FORUM_REAL_PHOTOS.sunbeamCorridor,
      minutesAgo: 42,
      views: 267800,
      likes: 24400,
      shares: 1105,
      comments: [
        { creatorIdx: 9, text: '斜阳丁达尔效应只在黄昏短短那五分钟里出现', minutesAgo: 38, likes: 615 },
        { creatorIdx: 0, text: '这组光比太扎实了，直接借走做明暗参考', minutesAgo: 31, likes: 1240 },
        { creatorIdx: 11, text: '老建筑走廊配上晚风光柱莫名有种电影停格感', minutesAgo: 24, likes: 218 },
        { creatorIdx: 7, text: '胶片感在高光过渡处真的不可替代', minutesAgo: 16, likes: 97 },
        { creatorIdx: 2, text: '下班途中能看到这样的黄昏一天疲惫都值了', minutesAgo: 12, likes: 74 },
        { creatorIdx: 5, text: '空气里悬浮颗粒都照得一清二楚，太神了', minutesAgo: 8, likes: 163 },
        { creatorIdx: 12, text: '金色光束切开阴影的一瞬间简直凝固了时间', minutesAgo: 5, likes: 89 },
        { creatorIdx: 4, text: '构图对称又克制，看一眼心就静下来了', minutesAgo: 2, likes: 62 },
      ],
    },
    {
      creatorIdx: 2,
      content: '下雨天最省心的快手夜宵：一锅菌菇番茄小酥肉汤面，汤底酸甜浓郁不腻口，煮完直接端着小砂锅上桌连碗都少洗一个。',
      topicTag: '#深夜厨房',
      explicitPhoto: FORUM_REAL_PHOTOS.tomatoClaypot,
      minutesAgo: 78,
      views: 84100,
      likes: 4610,
      shares: 394,
      comments: [
        { creatorIdx: 10, text: '直接连小砂锅上桌少洗一个碗，这就是生活智慧', minutesAgo: 70, likes: 278 },
        { creatorIdx: 8, text: '番茄汤底配菌菇鲜味叠加，看一眼都要流口水了', minutesAgo: 58, likes: 116 },
        { creatorIdx: 13, text: '加两根青菜和溏心蛋更是完美晚饭', minutesAgo: 44, likes: 73 },
        { creatorIdx: 5, text: '雨夜喝一碗滚烫番茄汤浑身立刻回暖', minutesAgo: 31, likes: 59 },
        { creatorIdx: 11, text: '收藏食谱了，明晚下班就去买番茄', minutesAgo: 24, likes: 38 },
        { creatorIdx: 6, text: '小酥肉浸在番茄浓汤里半脆半软的时候最好吃！', minutesAgo: 16, likes: 94 },
        { creatorIdx: 3, text: '砂锅保温久，吃到最后一口面汤还是热的', minutesAgo: 9, likes: 47 },
        { creatorIdx: 9, text: '颜色鲜亮得像开了胃口滤镜，半夜看太罪恶了', minutesAgo: 4, likes: 65 },
      ],
    },
    {
      creatorIdx: 5,
      content: '实测换了一套静音线性轴后，半夜两点写长文再也不怕敲键盘吵醒家人了，回弹很跟手而且声音沉闷像雨滴落在木桌上。',
      topicTag: '#外设心得',
      minutesAgo: 115,
      views: 118500,
      likes: 5290,
      shares: 540,
      comments: [
        { creatorIdx: 7, text: '静音线性轴+垫底消音棉真是深夜党终极归宿', minutesAgo: 102, likes: 219 },
        { creatorIdx: 11, text: '以前用清脆青轴开会，麦里全是我咔哒咔哒声', minutesAgo: 88, likes: 347 },
        { creatorIdx: 3, text: '描述成“雨滴落在木桌上”瞬间被种草了声学手感', minutesAgo: 66, likes: 129 },
        { creatorIdx: 13, text: '省心又不扰民，打字码字效率都提升了不少', minutesAgo: 45, likes: 82 },
        { creatorIdx: 1, text: '浅灰渐变键帽配线性轴最稳妥不过了', minutesAgo: 32, likes: 94 },
        { creatorIdx: 4, text: '自己润一下卫星轴，大键杂音也能一起消得干干净净', minutesAgo: 21, likes: 77 },
        { creatorIdx: 8, text: '求一个平价静音轴体型号推荐，室友已经抗议三天了', minutesAgo: 12, likes: 112 },
        { creatorIdx: 0, text: '深夜赶分镜脚本我也只敢用静音轴了哈哈', minutesAgo: 6, likes: 63 },
      ],
    },
    {
      creatorIdx: 11,
      content: '家里的七斤小橘今天又准时踩在我的笔记本草稿上当镇纸，只要我手一动笔它就拿毛尾巴扫我的笔尖。',
      topicTag: '#猫猫日常',
      explicitPhoto: FORUM_REAL_PHOTOS.gingerCat,
      minutesAgo: 152,
      views: 134900,
      likes: 11800,
      shares: 910,
      comments: [
        { creatorIdx: 2, text: '毛茸茸的物理防摸鱼监督员上线了', minutesAgo: 139, likes: 410 },
        { creatorIdx: 13, text: '日光打在猫耳朵绒毛上软乎乎的，看化了', minutesAgo: 118, likes: 282 },
        { creatorIdx: 4, text: '我家的也是，越重要的纸张越要一屁股坐上去', minutesAgo: 94, likes: 156 },
        { creatorIdx: 6, text: '这种时候根本舍不得赶走，只能停下来先摸五分钟头', minutesAgo: 62, likes: 121 },
        { creatorIdx: 0, text: '太可爱了，借你家橘座当个Q版摸鱼贴纸灵感！', minutesAgo: 44, likes: 305 },
        { creatorIdx: 9, text: '七斤还算苗条的橘猫，一看平时伙食控制得不错', minutesAgo: 29, likes: 87 },
        { creatorIdx: 10, text: '拿毛尾巴扫笔尖这谁顶得住啊，工期立刻延后两小时', minutesAgo: 15, likes: 149 },
        { creatorIdx: 7, text: '太阳晒过的橘猫背闻起来一定是暖烘烘的小面包味', minutesAgo: 5, likes: 98 },
      ],
    },
    {
      creatorIdx: 13,
      content: '清晨五点半花市抱回一大把带露水的白色洋桔梗和尤加利叶，修好枝插入玻璃瓶放在餐桌边，整个客厅瞬间像换了季。',
      topicTag: '#早起买花记',
      explicitPhoto: FORUM_REAL_PHOTOS.morningFlowers,
      minutesAgo: 210,
      views: 61700,
      likes: 4640,
      shares: 384,
      comments: [
        { creatorIdx: 6, text: '白桔梗配尤加利绿叶真的太干净清爽了', minutesAgo: 195, likes: 143 },
        { creatorIdx: 1, text: '早晨透光玻璃瓶拍出来的折光感真清透', minutesAgo: 165, likes: 198 },
        { creatorIdx: 8, text: '早起去花市感觉能收获一整天的好心情', minutesAgo: 128, likes: 87 },
        { creatorIdx: 10, text: '瓶口修剪叶子的细节讲究，看起来非常利落', minutesAgo: 90, likes: 54 },
        { creatorIdx: 3, text: '白色系花束放在浅灰墙面旁边最绝配', minutesAgo: 64, likes: 71 },
        { creatorIdx: 12, text: '尤加利淡淡的清凉草木香特别适合放客厅', minutesAgo: 42, likes: 48 },
        { creatorIdx: 4, text: '洋桔梗花期很长，养得好两周都还是精神的', minutesAgo: 23, likes: 62 },
        { creatorIdx: 2, text: '下周末定好闹钟也去早市抱一把回来插瓶！', minutesAgo: 10, likes: 55 },
      ],
    },
  ],
];

function buildExtraCommentsToTarget(
  existing: XForumComment[],
  targetCount: number,
  postId: string,
  postAuthorHandle: string,
  creators: XForumCreator[],
  now: number,
  seedOffset: number
): XForumComment[] {
  const result = [...existing];
  const usedTexts = new Set(result.map((c) => c.text));
  const poolTexts = shuffleWithSeed(EXTRA_FORUM_COMMENTS_POOL, seedOffset + 19);
  const candidateCreators = creators.filter((c) => c.handle !== postAuthorHandle);
  let idx = 0;
  while (result.length < targetCount) {
    const commenter =
      candidateCreators[(seedOffset + idx * 3) % Math.max(1, candidateCreators.length)] ||
      creators[idx % creators.length];
    const rawText = poolTexts[idx % poolTexts.length];
    const text = usedTexts.has(rawText) ? `${rawText} (${idx + 1})` : rawText;
    usedTexts.add(text);
    result.push({
      id: `xf_cx_${postId}_${result.length}_${Math.floor(Math.random() * 10000)}`,
      authorName: commenter.name,
      authorHandle: commenter.handle,
      authorAvatar: commenter.avatar,
      isVerified: commenter.isVerified,
      text,
      createdAt: now - (result.length + 1) * 3 * 60 * 1000,
      likes: randomInt(12, 180),
    });
    idx += 1;
  }
  return result;
}

/**
 * Guarantees every community post in the feed has > 5 comments (6+) AND strictly
 * distinct views, likes, shares, and comment counts across every post.
 */
export function ensureUniqueXForumMetrics(
  posts: XForumPostWithHint[],
  cycle = 0
): XForumPostWithHint[] {
  const safeCycle = Math.max(0, Math.floor(cycle));
  const creators = CREATOR_POOLS[safeCycle % CREATOR_POOLS.length];
  const now = Date.now();
  const usedViews = new Set<number>();
  const usedLikes = new Set<number>();
  const usedShares = new Set<number>();
  const usedCommentCounts = new Set<number>();

  return posts.map((post, idx) => {
    if (post.creatorId === 'user_self') {
      // Reserve user's self post metrics if positive so community posts won't collide with it
      if (post.views > 0) usedViews.add(post.views);
      if (post.likes > 0) usedLikes.add(post.likes);
      if (post.shares > 0) usedShares.add(post.shares);
      if (post.comments.length > 5) usedCommentCounts.add(post.comments.length);
      return post;
    }

    let nextViews = post.views;
    if (!Number.isFinite(nextViews) || nextViews <= 0 || usedViews.has(nextViews)) {
      nextViews = pickUniqueInt(22000, 390000, usedViews);
    } else {
      usedViews.add(nextViews);
    }

    let nextLikes = post.likes;
    const maxLikes = Math.max(800, Math.floor(nextViews * 0.22));
    if (
      !Number.isFinite(nextLikes) ||
      nextLikes <= 0 ||
      nextLikes >= nextViews ||
      usedLikes.has(nextLikes)
    ) {
      nextLikes = pickUniqueInt(950, Math.min(28500, maxLikes), usedLikes);
    } else {
      usedLikes.add(nextLikes);
    }

    let nextShares = post.shares;
    const maxShares = Math.max(180, Math.floor(nextLikes * 0.45));
    if (
      !Number.isFinite(nextShares) ||
      nextShares <= 0 ||
      nextShares >= nextLikes ||
      usedShares.has(nextShares)
    ) {
      nextShares = pickUniqueInt(95, Math.min(2400, maxShares), usedShares);
    } else {
      usedShares.add(nextShares);
    }

    let nextComments = Array.isArray(post.comments) ? [...post.comments] : [];
    const currentLen = nextComments.length;
    if (currentLen <= 5 || usedCommentCounts.has(currentLen)) {
      const targetCount = pickUniqueInt(6, 6 + Math.max(12, posts.length + 3), usedCommentCounts);
      if (nextComments.length > targetCount) {
        nextComments = nextComments.slice(0, targetCount);
      } else if (nextComments.length < targetCount) {
        nextComments = buildExtraCommentsToTarget(
          nextComments,
          targetCount,
          post.id,
          post.authorHandle,
          creators,
          now,
          idx * 17 + safeCycle * 31
        );
      }
    } else {
      usedCommentCounts.add(currentLen);
    }

    return {
      ...post,
      views: nextViews,
      likes: nextLikes,
      shares: nextShares,
      comments: nextComments,
    };
  });
}

export function generateXForumDataForCycle(cycle = 0): {
  creators: XForumCreator[];
  posts: XForumPostWithHint[];
} {
  const safeCycle = Math.max(0, Math.floor(cycle));
  const creators = CREATOR_POOLS[safeCycle % CREATOR_POOLS.length];
  const rawPosts = POST_POOLS[safeCycle % POST_POOLS.length];
  const now = Date.now();

  const usedViews = new Set<number>();
  const usedLikes = new Set<number>();
  const usedShares = new Set<number>();
  const usedCommentCounts = new Set<number>();

  // Randomized distinct comment counts > 5 (between 6 and 6 + rawPosts.length + 4)
  const possibleCounts = shuffleWithSeed(
    Array.from({ length: rawPosts.length + 5 }, (_, i) => 6 + i),
    now + safeCycle * 97 + Math.floor(Math.random() * 10000)
  );

  const posts: XForumPostWithHint[] = rawPosts.map((rp, idx) => {
    const creator = creators[rp.creatorIdx % creators.length];
    const desiredCommentsCount =
      possibleCounts.find((n) => n > 5 && !usedCommentCounts.has(n)) ??
      pickUniqueInt(6, 6 + rawPosts.length + 6, usedCommentCounts);
    usedCommentCounts.add(desiredCommentsCount);

    let comments: XForumComment[] = rp.comments.map((cm, cIdx) => {
      const commenter = creators[cm.creatorIdx % creators.length];
      return {
        id: `xf_c_${safeCycle}_${idx}_${cIdx}`,
        authorName: commenter.name,
        authorHandle: commenter.handle,
        authorAvatar: commenter.avatar,
        isVerified: commenter.isVerified,
        text: cm.text,
        createdAt: now - cm.minutesAgo * 60 * 1000,
        likes: cm.likes,
      };
    });

    if (comments.length > desiredCommentsCount) {
      comments = comments.slice(0, desiredCommentsCount);
    } else if (comments.length < desiredCommentsCount) {
      comments = buildExtraCommentsToTarget(
        comments,
        desiredCommentsCount,
        `xf_p_${safeCycle}_${idx}`,
        creator.handle,
        creators,
        now,
        idx * 23 + safeCycle * 41 + Math.floor(Math.random() * 997)
      );
    }

    const views = pickUniqueInt(22000, 395000, usedViews);
    const likes = pickUniqueInt(980, Math.min(28500, Math.floor(views * 0.2)), usedLikes);
    const shares = pickUniqueInt(95, Math.min(2350, Math.floor(likes * 0.42)), usedShares);

    const initialPhoto = rp.explicitPhoto
      ? rp.explicitPhoto
      : rp.photoPrompt
      ? pickRealForumPhoto(`${rp.topicTag} ${rp.photoPrompt}`, `xf_p_${safeCycle}_${idx}`)
      : undefined;

    return {
      id: `xf_p_${safeCycle}_${idx}`,
      creatorId: creator.id,
      authorName: creator.name,
      authorHandle: creator.handle,
      authorAvatar: creator.avatar,
      authorRole: creator.role,
      authorBio: creator.bio,
      authorVerified: creator.isVerified,
      content: rp.content,
      topicTag: rp.topicTag,
      photoPromptHint: rp.photoPrompt,
      images: initialPhoto ? [initialPhoto] : undefined,
      createdAt: now - rp.minutesAgo * 60 * 1000,
      views,
      likes,
      shares,
      comments,
    };
  });

  return { creators, posts };
}

export interface UserPostReactionStep {
  delayMs: number;
  kind: 'like' | 'share' | 'comment';
  actor: XForumCreator;
  commentText?: string;
  likeBoost?: number;
  shareBoost?: number;
  viewBoost?: number;
}

export function buildUserPostEngagementSteps(
  post: XForumPost,
  cycle = 0,
  companionAuthor?: { id: string; name: string; avatar: string; bio?: string }
): UserPostReactionStep[] {
  const pool = CREATOR_POOLS[Math.max(0, Math.floor(cycle)) % CREATOR_POOLS.length];
  const text = `${post.topicTag || ''} ${post.content || ''}`;
  const hasImage = Boolean(post.images && post.images.length > 0);

  let comment1 = '刚刷到这条，日常感抓得好好，越看越舒服。';
  let comment2 = hasImage
    ? '构图和光线都好自然，存下来当今天的灵感卡片了！'
    : '同感同感，读完莫名有种被治愈到的松弛感。';
  const comment3 = '蹲一个后续分享，已点喜欢支持～';
  const comment4 = '看了心情跟着轻快起来，生活里就需要这种小碎片！';
  const comment5 = '质感好干净，每次点进广场都能刷到宝藏日常。';
  const comment6 = '先收藏啦，欢迎多发一点这种松弛感分享！';

  if (/猫|狗|宠|毛|咪/.test(text)) {
    comment1 = '毛茸茸的小家伙太犯规了，屏幕都要融化了！';
    comment2 = '隔着屏幕都想伸手顺两下毛～';
  } else if (/面|饭|吃|烤|茶|咖|糕|厨|饼|蛋/.test(text)) {
    comment1 = '深夜刷到这个真的顶不住，香味都要飘出屏幕了！';
    comment2 = '看起来超有食欲，今天晚饭也跟着嘴馋了。';
  } else if (/雨|夜|灯|散步|晚|海|摄影|光|风景|拍/.test(text)) {
    comment1 = '这个光影氛围拿捏得太稳了，质感好干净。';
    comment2 = '光线和空气感都好温柔，很适合循环播放慢歌的时候看。';
  } else if (/画|写|工作|代码|开发|桌|书|买花|日常/.test(text)) {
    comment1 = '好喜欢这种专注做自己喜欢事情的记录，特别踏实！';
    comment2 = '桌面和心情一起被整理好的感觉真棒。';
  }

  const pickCreator = (idx: number) => pool[idx % pool.length];
  const c1 = pickCreator(1);
  const c2 = pickCreator(0);
  const c3 = pickCreator(2);
  const c4 = pickCreator(5);

  const companionActor: XForumCreator | null = companionAuthor
    ? {
        id: companionAuthor.id,
        name: companionAuthor.name,
        handle: `@${companionAuthor.name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'companion'}`,
        avatar: companionAuthor.avatar,
        role: '特别关注',
        bio: companionAuthor.bio || '',
        isVerified: true,
        followersCount: 1,
      }
    : null;

  const firstCommentActor = companionActor || c1;
  const companionComment = companionAuthor
    ? hasImage
      ? '刚发就刷到了，这张拍得不错，等会儿记得别忘了休息。'
      : '刚好看见你发动态了，有什么想聊的随时叫我。'
    : comment1;

  return [
    {
      delayMs: 1800,
      kind: 'like',
      actor: c2,
      likeBoost: randomInt(2, 7),
      viewBoost: randomInt(31, 67),
    },
    {
      delayMs: 3600,
      kind: 'comment',
      actor: firstCommentActor,
      commentText: companionComment,
      likeBoost: randomInt(3, 9),
      viewBoost: randomInt(45, 89),
    },
    {
      delayMs: 6200,
      kind: 'share',
      actor: c3,
      shareBoost: randomInt(1, 4),
      likeBoost: randomInt(4, 11),
      viewBoost: randomInt(72, 134),
    },
    {
      delayMs: 8800,
      kind: 'comment',
      actor: c4,
      commentText: companionActor ? comment1 : comment2,
      likeBoost: randomInt(5, 12),
      viewBoost: randomInt(90, 155),
    },
    {
      delayMs: 11200,
      kind: 'comment',
      actor: pickCreator(7),
      commentText: comment3,
      likeBoost: randomInt(3, 8),
      viewBoost: randomInt(64, 118),
    },
    {
      delayMs: 13800,
      kind: 'comment',
      actor: pickCreator(9),
      commentText: comment4,
      likeBoost: randomInt(2, 6),
      viewBoost: randomInt(53, 99),
    },
    {
      delayMs: 16400,
      kind: 'comment',
      actor: pickCreator(11),
      commentText: comment5,
      likeBoost: randomInt(3, 7),
      viewBoost: randomInt(60, 112),
    },
    {
      delayMs: 18800,
      kind: 'comment',
      actor: pickCreator(4),
      commentText: comment6,
      likeBoost: randomInt(2, 5),
      viewBoost: randomInt(48, 92),
    },
  ];
}
