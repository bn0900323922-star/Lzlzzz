import { TAKEOUT_MASCOT_AVATARS, TAKEOUT_MASCOT_POOL } from './takeoutMascotAvatars';

export type TakeoutCuisineVisual =
  | 'noodle'
  | 'bento'
  | 'hotpot'
  | 'korean'
  | 'dimsum'
  | 'izakaya'
  | 'bakery'
  | 'drink'
  | 'coffee'
  | 'sushi'
  | 'pasta'
  | 'rice_bowl';

/**
 * 53 strictly verified real food & drink photographs.
 * Every visible ingredient in each file matches its assigned catalog item 1-to-1.
 */
export const TAKEOUT_FOOD_PHOTOS = {
  beefRadishNoodle: '/assets/takeout_candid/tk_01.jpg',
  beefShrimpNoodle: '/src/assets/images/tk_beef_shrimp_noodles_1797010890545.jpg',
  beefCarrotNoodle: '/src/assets/images/casual_beef_noodles_1796890478235.jpg',
  dryGarlicBeefEggNoodle: '/src/assets/images/tk_dry_banmian_1796997308355.jpg',
  tigerSkinBraisedEgg: '/src/assets/images/tk_tiger_skin_braised_egg_1797010892870.jpg',
  katsuCurryOmurice: '/assets/takeout_candid/tk_02.jpg',
  omuriceTamagoBento: '/assets/shop/shop_omurice_bento.jpg',
  negimaSkewerBento: '/assets/shop/shop_teriyaki_bento.jpg',
  garlicSteakOnsenRice: '/assets/images/tk_grilled_steak_bowl_1796997311077.jpg',
  appleStrawberryCup: '/assets/shop/shop_fruit_cup.jpg',
  shrimpMushroomPasta: '/src/assets/images/tk_garlic_chili_shrimp_pasta_1797010892249.jpg',
  creamBaconPasta: '/assets/takeout_candid/tk_03.jpg',
  doubleBeefBurgerFries: '/assets/takeout_candid/tk_10.jpg',
  chickenAvocadoEggSalad: '/assets/takeout_candid/tk_12.jpg',
  peachOolongSoda: '/assets/shop/shop_peach_soda.jpg',
  shrimpBeefEggRice: '/src/assets/images/tk_shrimp_beef_rice_bowl_1797010892601.jpg',
  braisedPorkEggBento: '/assets/takeout_candid/tk_14.jpg',
  tomYumPrawnSoup: '/assets/takeout_candid/tk_11.jpg',
  basilPopcornChicken: '/assets/takeout_candid/tk_20.jpg',
  mangoPomeloSago: '/assets/takeout_candid/tk_25.jpg',
  odenDaikonEggBowl: '/assets/shop/shop_oden_bowl.jpg',
  tonkotsuChashuRamen: '/assets/takeout_candid/tk_21.jpg',
  negimaChickenSkewers: '/assets/takeout_candid/tk_08.jpg',
  takoyakiSkewersPlate: '/src/assets/images/food_takoyaki_skewers_1796897868335.jpg',
  cuminLambSkewers: '/assets/takeout_candid/tk_15.jpg',
  umePlumBottle: '/assets/shop/shop_plum_wine.jpg',
  spicyBeefLotusMaocai: '/assets/takeout_candid/tk_05.jpg',
  beefMushroomGlassNoodleMaocai: '/src/assets/images/food_maocai_bowl_1796897866837.jpg',
  suancaiPepperFishPot: '/assets/images/tk_suancai_fish_soup_1796997312188.jpg',
  mapoTofuPorkRice: '/assets/takeout_candid/tk_26.jpg',
  amberCraftBeer: '/assets/shop/shop_amber_beer.jpg',
  beefEggBibimbap: '/assets/takeout_candid/tk_06.jpg',
  kimchiBeefBibimbap: '/src/assets/images/food_korean_bibimbap_1796897868722.jpg',
  honeySesameWings: '/assets/takeout_candid/tk_24.jpg',
  panFriedGyozaChili: '/assets/takeout_candid/tk_23.jpg',
  shrimpHarGowSiuMai: '/assets/takeout_candid/tk_07.jpg',
  dimsumCongeeSpread: '/src/assets/images/food_cantonese_dimsum_1796897867995.jpg',
  porkYoutiaoCongee: '/assets/takeout_candid/tk_13.jpg',
  yunnanQuailEggMixian: '/assets/takeout_candid/tk_16.jpg',
  bobaFruitTeaDuo: '/assets/takeout_candid/tk_04.jpg',
  salmonSashimiBox: '/assets/images/tk_salmon_sashimi_1796997310070.jpg',
  shrimpSalmonNigiriBox: '/assets/takeout_candid/tk_09.jpg',
  salmonAvocadoMangoPoke: '/assets/takeout_candid/tk_17.jpg',
  matchaMintCheesecake: '/assets/shop/shop_matcha_cake.jpg',
  croissantRollSandoBox: '/assets/takeout_candid/tk_18.jpg',
  burntBasqueCheesecake: '/assets/images/tk_basque_cake_1796997310134.jpg',
  matchaBasqueSlice: '/assets/takeout_candid/tk_22.jpg',
  caramelMilleCrepe: '/assets/images/shop_caramel_crepe_cake_1796701219011.jpg',
  lemonTeaTaroMilkDuo: '/assets/takeout_candid/tk_27.jpg',
  icedAmericanoLatteDuo: '/assets/takeout_candid/tk_19.jpg',
  layeredMatchaEspresso: '/src/assets/images/casual_matcha_latte_1796890477441.jpg',
  icedWhitePeachOolong: '/src/assets/images/tk_iced_peach_tea_1796997311088.jpg',
  nitroColdBrewBottle: '/assets/shop/shop_coldbrew_coffee.jpg',
} as const;

/**
 * Humorous food-themed mascot shop avatars.
 */
const FOOD_SHOP_COVER_POOL: string[] = TAKEOUT_MASCOT_POOL;

const SHOP_COVER_BY_ID: Record<string, string> = TAKEOUT_MASCOT_AVATARS;

const ALL_FOOD_PHOTOS: string[] = Array.from(new Set(Object.values(TAKEOUT_FOOD_PHOTOS)));

const EXACT_PHOTO_RULES: Array<{ test: RegExp; photos: string[] }> = [
  { test: /(?:鲜虾|虾).*(?:牛肉|牛腩|牛).*(?:面|粉)|(?:牛肉|牛腩|牛).*(?:鲜虾|虾).*(?:面|粉)/, photos: [TAKEOUT_FOOD_PHOTOS.beefShrimpNoodle] },
  { test: /(?:鲜虾|虾).*(?:牛肉|牛).*(?:饭|拌饭|盖饭)|(?:牛肉|牛).*(?:鲜虾|虾).*(?:饭|拌饭|盖饭)/, photos: [TAKEOUT_FOOD_PHOTOS.shrimpBeefEggRice] },
  { test: /(?:鲜虾|虾).*(?:意面|pasta)|(?:意面).*(?:鲜虾|虾)/i, photos: [TAKEOUT_FOOD_PHOTOS.shrimpMushroomPasta] },
  { test: /关东煮|萝卜|魔芋|鱼饼|竹轮|昆布/, photos: [TAKEOUT_FOOD_PHOTOS.odenDaikonEggBowl] },
  { test: /章鱼烧|丸子/, photos: [TAKEOUT_FOOD_PHOTOS.takoyakiSkewersPlate] },
  { test: /抹茶.*(?:巴斯克|乳酪|蛋糕|芝士)/, photos: [TAKEOUT_FOOD_PHOTOS.matchaBasqueSlice, TAKEOUT_FOOD_PHOTOS.matchaMintCheesecake] },
  { test: /巴斯克|流心芝士|芝士蛋糕/, photos: [TAKEOUT_FOOD_PHOTOS.burntBasqueCheesecake] },
  { test: /焦糖.*可丽|可丽蛋糕|焦糖千层|千层/, photos: [TAKEOUT_FOOD_PHOTOS.caramelMilleCrepe] },
  { test: /抹茶.*(?:拿铁|脏咖啡|牛乳|咖啡)/, photos: [TAKEOUT_FOOD_PHOTOS.layeredMatchaEspresso] },
  { test: /三文鱼刺身|刺身/, photos: [TAKEOUT_FOOD_PHOTOS.salmonSashimiBox] },
  { test: /寿司|握寿司/, photos: [TAKEOUT_FOOD_PHOTOS.shrimpSalmonNigiriBox] },
  { test: /波奇/, photos: [TAKEOUT_FOOD_PHOTOS.salmonAvocadoMangoPoke] },
  { test: /冬阴功|虾汤|酸辣汤/, photos: [TAKEOUT_FOOD_PHOTOS.tomYumPrawnSoup] },
  { test: /酸菜鱼|藤椒.*鱼|鱼片/, photos: [TAKEOUT_FOOD_PHOTOS.suancaiPepperFishPot] },
  { test: /石锅拌饭|拌饭|泡菜/, photos: [TAKEOUT_FOOD_PHOTOS.beefEggBibimbap, TAKEOUT_FOOD_PHOTOS.kimchiBeefBibimbap] },
  { test: /冒菜|麻辣烫|莲藕|火锅/, photos: [TAKEOUT_FOOD_PHOTOS.spicyBeefLotusMaocai, TAKEOUT_FOOD_PHOTOS.beefMushroomGlassNoodleMaocai] },
  { test: /虾饺|烧卖|早茶/, photos: [TAKEOUT_FOOD_PHOTOS.shrimpHarGowSiuMai, TAKEOUT_FOOD_PHOTOS.dimsumCongeeSpread] },
  { test: /煎饺|锅贴|水饺/, photos: [TAKEOUT_FOOD_PHOTOS.panFriedGyozaChili] },
  { test: /猪排.*蛋包饭|咖喱.*蛋包饭/, photos: [TAKEOUT_FOOD_PHOTOS.katsuCurryOmurice] },
  { test: /蛋包饭|滑蛋/, photos: [TAKEOUT_FOOD_PHOTOS.omuriceTamagoBento] },
  { test: /牛排|骰子牛/, photos: [TAKEOUT_FOOD_PHOTOS.garlicSteakOnsenRice] },
  { test: /卤肉|控肉|台铁|便当/, photos: [TAKEOUT_FOOD_PHOTOS.braisedPorkEggBento, TAKEOUT_FOOD_PHOTOS.negimaSkewerBento] },
  { test: /麻婆豆腐|豆腐/, photos: [TAKEOUT_FOOD_PHOTOS.mapoTofuPorkRice] },
  { test: /拌面|油泼|牛腱/, photos: [TAKEOUT_FOOD_PHOTOS.dryGarlicBeefEggNoodle] },
  { test: /牛肉面|汤面/, photos: [TAKEOUT_FOOD_PHOTOS.beefRadishNoodle, TAKEOUT_FOOD_PHOTOS.beefCarrotNoodle] },
  { test: /米线|过桥/, photos: [TAKEOUT_FOOD_PHOTOS.yunnanQuailEggMixian] },
  { test: /拉面|豚骨|叉烧/, photos: [TAKEOUT_FOOD_PHOTOS.tonkotsuChashuRamen] },
  { test: /意面/, photos: [TAKEOUT_FOOD_PHOTOS.creamBaconPasta] },
  { test: /羊肉串|烤羊/, photos: [TAKEOUT_FOOD_PHOTOS.cuminLambSkewers] },
  { test: /鸡肉串|京葱|烧鸟/, photos: [TAKEOUT_FOOD_PHOTOS.negimaChickenSkewers] },
  { test: /鸡翅/, photos: [TAKEOUT_FOOD_PHOTOS.honeySesameWings] },
  { test: /盐酥鸡|炸鸡|九层塔/, photos: [TAKEOUT_FOOD_PHOTOS.basilPopcornChicken] },
  { test: /汉堡|薯条/, photos: [TAKEOUT_FOOD_PHOTOS.doubleBeefBurgerFries] },
  { test: /沙拉|牛油果|鸡胸/, photos: [TAKEOUT_FOOD_PHOTOS.chickenAvocadoEggSalad] },
  { test: /粥|油条/, photos: [TAKEOUT_FOOD_PHOTOS.porkYoutiaoCongee] },
  { test: /卤蛋|虎皮蛋|鸡蛋/, photos: [TAKEOUT_FOOD_PHOTOS.tigerSkinBraisedEgg] },
  { test: /气泡|苏打/, photos: [TAKEOUT_FOOD_PHOTOS.peachOolongSoda] },
  { test: /水蜜桃|白桃|桃/, photos: [TAKEOUT_FOOD_PHOTOS.icedWhitePeachOolong] },
  { test: /杨枝甘露|芒果/, photos: [TAKEOUT_FOOD_PHOTOS.mangoPomeloSago] },
  { test: /水果|草莓|苹果/, photos: [TAKEOUT_FOOD_PHOTOS.appleStrawberryCup] },
  { test: /柠檬|芋泥/, photos: [TAKEOUT_FOOD_PHOTOS.lemonTeaTaroMilkDuo] },
  { test: /波波|珍珠|奶茶|果茶/, photos: [TAKEOUT_FOOD_PHOTOS.bobaFruitTeaDuo] },
  { test: /冷萃/, photos: [TAKEOUT_FOOD_PHOTOS.nitroColdBrewBottle] },
  { test: /咖啡|美式|拿铁/, photos: [TAKEOUT_FOOD_PHOTOS.icedAmericanoLatteDuo] },
  { test: /啤酒|精酿/, photos: [TAKEOUT_FOOD_PHOTOS.amberCraftBeer] },
  { test: /青梅|乌梅|梅子/, photos: [TAKEOUT_FOOD_PHOTOS.umePlumBottle] },
  { test: /可颂|肉桂|三明治|面包/, photos: [TAKEOUT_FOOD_PHOTOS.croissantRollSandoBox] },
];

const VISUAL_PHOTO_POOLS: Record<TakeoutCuisineVisual, string[]> = {
  noodle: [
    TAKEOUT_FOOD_PHOTOS.beefRadishNoodle,
    TAKEOUT_FOOD_PHOTOS.beefShrimpNoodle,
    TAKEOUT_FOOD_PHOTOS.beefCarrotNoodle,
    TAKEOUT_FOOD_PHOTOS.dryGarlicBeefEggNoodle,
    TAKEOUT_FOOD_PHOTOS.yunnanQuailEggMixian,
  ],
  bento: [
    TAKEOUT_FOOD_PHOTOS.katsuCurryOmurice,
    TAKEOUT_FOOD_PHOTOS.omuriceTamagoBento,
    TAKEOUT_FOOD_PHOTOS.negimaSkewerBento,
    TAKEOUT_FOOD_PHOTOS.garlicSteakOnsenRice,
    TAKEOUT_FOOD_PHOTOS.braisedPorkEggBento,
  ],
  hotpot: [
    TAKEOUT_FOOD_PHOTOS.spicyBeefLotusMaocai,
    TAKEOUT_FOOD_PHOTOS.beefMushroomGlassNoodleMaocai,
    TAKEOUT_FOOD_PHOTOS.suancaiPepperFishPot,
    TAKEOUT_FOOD_PHOTOS.odenDaikonEggBowl,
    TAKEOUT_FOOD_PHOTOS.tomYumPrawnSoup,
  ],
  korean: [
    TAKEOUT_FOOD_PHOTOS.beefEggBibimbap,
    TAKEOUT_FOOD_PHOTOS.kimchiBeefBibimbap,
    TAKEOUT_FOOD_PHOTOS.honeySesameWings,
    TAKEOUT_FOOD_PHOTOS.panFriedGyozaChili,
  ],
  dimsum: [
    TAKEOUT_FOOD_PHOTOS.shrimpHarGowSiuMai,
    TAKEOUT_FOOD_PHOTOS.dimsumCongeeSpread,
    TAKEOUT_FOOD_PHOTOS.porkYoutiaoCongee,
  ],
  izakaya: [
    TAKEOUT_FOOD_PHOTOS.negimaChickenSkewers,
    TAKEOUT_FOOD_PHOTOS.takoyakiSkewersPlate,
    TAKEOUT_FOOD_PHOTOS.cuminLambSkewers,
    TAKEOUT_FOOD_PHOTOS.tonkotsuChashuRamen,
    TAKEOUT_FOOD_PHOTOS.odenDaikonEggBowl,
  ],
  bakery: [
    TAKEOUT_FOOD_PHOTOS.croissantRollSandoBox,
    TAKEOUT_FOOD_PHOTOS.burntBasqueCheesecake,
    TAKEOUT_FOOD_PHOTOS.matchaBasqueSlice,
    TAKEOUT_FOOD_PHOTOS.caramelMilleCrepe,
    TAKEOUT_FOOD_PHOTOS.matchaMintCheesecake,
  ],
  drink: [
    TAKEOUT_FOOD_PHOTOS.bobaFruitTeaDuo,
    TAKEOUT_FOOD_PHOTOS.lemonTeaTaroMilkDuo,
    TAKEOUT_FOOD_PHOTOS.icedWhitePeachOolong,
    TAKEOUT_FOOD_PHOTOS.peachOolongSoda,
    TAKEOUT_FOOD_PHOTOS.mangoPomeloSago,
  ],
  coffee: [
    TAKEOUT_FOOD_PHOTOS.icedAmericanoLatteDuo,
    TAKEOUT_FOOD_PHOTOS.layeredMatchaEspresso,
    TAKEOUT_FOOD_PHOTOS.nitroColdBrewBottle,
  ],
  sushi: [
    TAKEOUT_FOOD_PHOTOS.salmonSashimiBox,
    TAKEOUT_FOOD_PHOTOS.shrimpSalmonNigiriBox,
    TAKEOUT_FOOD_PHOTOS.salmonAvocadoMangoPoke,
  ],
  pasta: [
    TAKEOUT_FOOD_PHOTOS.shrimpMushroomPasta,
    TAKEOUT_FOOD_PHOTOS.creamBaconPasta,
    TAKEOUT_FOOD_PHOTOS.doubleBeefBurgerFries,
    TAKEOUT_FOOD_PHOTOS.chickenAvocadoEggSalad,
  ],
  rice_bowl: [
    TAKEOUT_FOOD_PHOTOS.shrimpBeefEggRice,
    TAKEOUT_FOOD_PHOTOS.braisedPorkEggBento,
    TAKEOUT_FOOD_PHOTOS.mapoTofuPorkRice,
  ],
};

function hashStr(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Every Takeout shop avatar uses a food-related shop illustration or dish photograph.
 */
export function buildTakeoutShopCover(opts: {
  id: string;
  name: string;
  cuisine: string;
  visual: TakeoutCuisineVisual;
  index: number;
}): string {
  if (SHOP_COVER_BY_ID[opts.id]) {
    return SHOP_COVER_BY_ID[opts.id];
  }
  return FOOD_SHOP_COVER_POOL[opts.index % FOOD_SHOP_COVER_POOL.length];
}

export function buildTakeoutDishPhoto(opts: {
  id: string;
  title: string;
  visual: TakeoutCuisineVisual;
  shopIndex: number;
  dishIndex: number;
  usedPhotosInShop?: Set<string>;
  explicitPhoto?: string;
}): string {
  if (opts.explicitPhoto) {
    opts.usedPhotosInShop?.add(opts.explicitPhoto);
    return opts.explicitPhoto;
  }

  const t = (opts.title || '').trim();
  const used = opts.usedPhotosInShop;
  const seed = hashStr(`${opts.id}|${t}|${opts.shopIndex}|${opts.dishIndex}`);

  for (const rule of EXACT_PHOTO_RULES) {
    if (!rule.test.test(t)) continue;
    for (const candidate of rule.photos) {
      if (!used || !used.has(candidate)) {
        used?.add(candidate);
        return candidate;
      }
    }
    return rule.photos[seed % rule.photos.length];
  }

  const visualPool = VISUAL_PHOTO_POOLS[opts.visual] || ALL_FOOD_PHOTOS;
  for (let i = 0; i < visualPool.length; i += 1) {
    const candidate = visualPool[(seed + i) % visualPool.length];
    if (!used || !used.has(candidate)) {
      used?.add(candidate);
      return candidate;
    }
  }
  return visualPool[seed % visualPool.length] || ALL_FOOD_PHOTOS[seed % ALL_FOOD_PHOTOS.length];
}
