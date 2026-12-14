export interface LoadCheckinPhoto {
  key: string;
  label: string;
  sceneAliases: string[];
  imageUrl: string;
  defaultCaption: string;
  locationTag: string;
}

/**
 * Freshly regenerated unique check-in POV & scene snapshots under 《Empty Box：空盒子》 aesthetic.
 * Zero duplicate URLs across the catalog.
 */
export const LOAD_CHECKIN_PHOTOS: LoadCheckinPhoto[] = [
  {
    key: 'vn_park_afternoon',
    label: '社区公园长椅',
    sceneAliases: ['公园', '长椅', '树荫', '客厅', '外出', '散步', '下午', '天气', '看你'],
    imageUrl: '/src/assets/images/checkin_vn_park_bench_1796817836759.jpg',
    defaultCaption: '顺路在社区公园的长椅这边停了一会，阳光透过树叶挺亮堂的，先拍给你看看。',
    locationTag: '住宅区公园 · 木长椅旁',
  },
  {
    key: 'vn_arcade_morning',
    label: '车站商店街步道',
    sceneAliases: ['街道', '车站', '买东西', '便利店', '出门', '上课', '工作', '雨伞', '早上'],
    imageUrl: '/src/assets/images/checkin_vn_arcade_alley_1796817837588.jpg',
    defaultCaption: '刚沿着站前砖道出来办点事，光影挺清爽的，没乱跑。',
    locationTag: '站前街角步道 · 上午晴光',
  },
];

/**
 * Resolves a check-in photo based on scene query while strictly excluding previously sent photo keys
 * until the full catalog has been rotated through.
 */
export function resolveLoadCheckinPhoto(
  query: string,
  alreadySentKeys: string[] = []
): LoadCheckinPhoto {
  const unused = LOAD_CHECKIN_PHOTOS.filter((p) => !alreadySentKeys.includes(p.key));
  const pool = unused.length > 0 ? unused : LOAD_CHECKIN_PHOTOS;

  const q = query.trim().toLowerCase();
  if (q) {
    const exact = pool.find(
      (p) => p.label.toLowerCase() === q || p.key.toLowerCase() === q
    );
    if (exact) return exact;

    const fuzzy = pool.find(
      (p) =>
        p.label.toLowerCase().includes(q) ||
        q.includes(p.label.toLowerCase()) ||
        p.sceneAliases.some((alias) => q.includes(alias))
    );
    if (fuzzy) return fuzzy;
  }

  // Time-aware pick within unused pool
  const hour = new Date().getHours();
  if (hour >= 22 || hour < 6) {
    const nightPick = pool.find((p) => ['pov_night_tea', 'pov_desk'].includes(p.key));
    if (nightPick) return nightPick;
  }
  if (hour >= 17 && hour < 21) {
    const eveningPick = pool.find((p) =>
      ['pov_rain_umbrella', 'pov_desk', 'checkin_sky'].includes(p.key)
    );
    if (eveningPick) return eveningPick;
  }

  return pool[Math.floor(Math.random() * pool.length)];
}
