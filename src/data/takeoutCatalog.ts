import {
  buildTakeoutDishPhoto,
  buildTakeoutShopCover,
  TAKEOUT_FOOD_PHOTOS,
  TakeoutCuisineVisual,
} from '../utils/takeoutVisuals';

export interface TakeoutDiscountTier {
  threshold: number;
  cut: number;
}

export interface TakeoutMenuDish {
  id: string;
  shopId: string;
  shopName: string;
  title: string;
  category: string;
  price: number;
  deliveryFee: number;
  prepHint: string;
  photo: string;
}

export interface TakeoutShopAddon {
  id: string;
  title: string;
  price: number;
  photo: string;
}

export interface TakeoutShop {
  id: string;
  name: string;
  cuisine: string;
  visual: TakeoutCuisineVisual;
  rating: string;
  etaMinutes: number;
  deliveryFee: number;
  minOrder: number;
  tagline: string;
  coverPhoto: string;
  discountTiers: TakeoutDiscountTier[] | null;
  dishes: TakeoutMenuDish[];
  addons: TakeoutShopAddon[];
}

interface RawDishSeed {
  title: string;
  category: string;
  price: number;
  prepHint: string;
  photo: string;
}

interface RawShopSeed {
  id: string;
  name: string;
  cuisine: string;
  visual: TakeoutCuisineVisual;
  rating: string;
  etaMinutes: number;
  deliveryFee: number;
  minOrder: number;
  tagline: string;
  discountTiers: TakeoutDiscountTier[] | null;
  dishes: RawDishSeed[];
  addons: Array<{ title: string; price: number; photo: string }>;
}

const RAW_SHOPS: RawShopSeed[] = [
  {
    id: 'shop_beef_noodle',
    name: '碳水不背锅牛肉面',
    cuisine: '面食汤粉',
    visual: 'noodle',
    rating: '4.9',
    etaMinutes: 24,
    deliveryFee: 2,
    minOrder: 18,
    tagline: '吃完这碗再减肥 · 大块牛腩现炖汤面',
    discountTiers: [
      { threshold: 28, cut: 3 },
      { threshold: 52, cut: 7 },
    ],
    addons: [
      {
        title: '五香酱汁虎皮溏心卤蛋（两颗）',
        price: 6,
        photo: TAKEOUT_FOOD_PHOTOS.tigerSkinBraisedEgg,
      },
    ],
    dishes: [
      {
        title: '秘制红烧大块牛肉白萝卜青菜面',
        category: '招牌汤面',
        price: 32,
        prepHint: '大块炖牛肉配白萝卜与青菜葱花',
        photo: TAKEOUT_FOOD_PHOTOS.beefRadishNoodle,
      },
      {
        title: '鲜虾大块牛肉青菜汤面',
        category: '招牌汤面',
        price: 38,
        prepHint: '大块卤牛肉配整只鲜虾与青菜面',
        photo: TAKEOUT_FOOD_PHOTOS.beefShrimpNoodle,
      },
      {
        title: '红烧牛肉胡萝卜青菜汤面',
        category: '招牌汤面',
        price: 33,
        prepHint: '慢炖牛肉块配胡萝卜青菜与蒜葱',
        photo: TAKEOUT_FOOD_PHOTOS.beefCarrotNoodle,
      },
      {
        title: '油泼蒜香牛腱溏心蛋干拌宽面',
        category: '香浓拌面',
        price: 30,
        prepHint: '厚切卤牛腱配溏心蛋、蒜末与宽面',
        photo: TAKEOUT_FOOD_PHOTOS.dryGarlicBeefEggNoodle,
      },
    ],
  },
  {
    id: 'shop_yoshoku',
    name: '干饭人滑蛋便当局',
    cuisine: '日式洋食',
    visual: 'bento',
    rating: '4.8',
    etaMinutes: 27,
    deliveryFee: 3,
    minOrder: 22,
    tagline: '猪排比脸大 · 滑蛋蛋包饭 · 骰子牛排',
    discountTiers: [
      { threshold: 38, cut: 4 },
      { threshold: 68, cut: 9 },
    ],
    addons: [
      {
        title: '鲜切草莓青红苹果轻食水果杯',
        price: 14,
        photo: TAKEOUT_FOOD_PHOTOS.appleStrawberryCup,
      },
    ],
    dishes: [
      {
        title: '厚切黄金炸猪排咖喱蛋包饭',
        category: '蛋包饭',
        price: 42,
        prepHint: '酥脆猪排配浓厚咖喱汁与嫩滑蛋包饭',
        photo: TAKEOUT_FOOD_PHOTOS.katsuCurryOmurice,
      },
      {
        title: '红酒肉汁滑蛋蛋包饭配玉子烧',
        category: '蛋包饭',
        price: 40,
        prepHint: '配厚切玉子烧、西兰花、小番茄与腌萝卜',
        photo: TAKEOUT_FOOD_PHOTOS.omuriceTamagoBento,
      },
      {
        title: '炭烤京葱鸡肉串玉子烧梅子饭便当',
        category: '日式便当',
        price: 38,
        prepHint: '烤京葱鸡串配玉子烧、西兰花与脆苹果片',
        photo: TAKEOUT_FOOD_PHOTOS.negimaSkewerBento,
      },
      {
        title: '蒜片安格斯骰子牛排温泉蛋饭',
        category: '洋食盖饭',
        price: 52,
        prepHint: '嫩煎牛肉粒配炸蒜片、流心蛋与烤西兰花',
        photo: TAKEOUT_FOOD_PHOTOS.garlicSteakOnsenRice,
      },
    ],
  },
  {
    id: 'shop_luna_bistro',
    name: '绝不敷衍意面研究所',
    cuisine: '西式简餐',
    visual: 'pasta',
    rating: '4.9',
    etaMinutes: 30,
    deliveryFee: 4,
    minOrder: 25,
    tagline: '大只鲜虾意面 · 手拍双层牛堡 · 轻食沙拉',
    discountTiers: null,
    addons: [
      {
        title: '白桃乌龙冰爽气泡苏打罐',
        price: 9,
        photo: TAKEOUT_FOOD_PHOTOS.peachOolongSoda,
      },
    ],
    dishes: [
      {
        title: '蒜香微辣鲜虾口蘑意面',
        category: '现煮意面',
        price: 44,
        prepHint: '整只鲜虾仁炒口蘑配欧芹碎与微辣直面',
        photo: TAKEOUT_FOOD_PHOTOS.shrimpMushroomPasta,
      },
      {
        title: '奶油培根口蘑帕玛森意面',
        category: '现煮意面',
        price: 39,
        prepHint: '白汁奶油拌烟熏培根与切片蘑菇意面',
        photo: TAKEOUT_FOOD_PHOTOS.creamBaconPasta,
      },
      {
        title: '双层手拍牛肉芝士汉堡配脆薯条',
        category: '美式汉堡',
        price: 45,
        prepHint: '双层纯牛肉饼配融化芝士片与黄金细薯条',
        photo: TAKEOUT_FOOD_PHOTOS.doubleBeefBurgerFries,
      },
      {
        title: '香煎鸡胸肉牛油果水波蛋玉米沙拉',
        category: '健康沙拉',
        price: 34,
        prepHint: '切片鸡胸配鲜牛油果、水波蛋、甜玉米与毛豆',
        photo: TAKEOUT_FOOD_PHOTOS.chickenAvocadoEggSalad,
      },
    ],
  },
  {
    id: 'shop_taiwan_nanyang',
    name: '加蛋不加价控肉食堂',
    cuisine: '台式南洋',
    visual: 'rice_bowl',
    rating: '4.9',
    etaMinutes: 25,
    deliveryFee: 2,
    minOrder: 18,
    tagline: '肥瘦相间卤控肉 · 黑椒大虾盖饭 · 酸辣海鲜汤',
    discountTiers: null,
    addons: [
      {
        title: '多肉芒果西柚西米杨枝甘露',
        price: 18,
        photo: TAKEOUT_FOOD_PHOTOS.mangoPomeloSago,
      },
    ],
    dishes: [
      {
        title: '鲜虾炙烤牛肉太阳蛋黑椒拌饭',
        category: '招牌饭食',
        price: 46,
        prepHint: '鲜嫩大虾拼黑椒牛肉条配太阳煎蛋',
        photo: TAKEOUT_FOOD_PHOTOS.shrimpBeefEggRice,
      },
      {
        title: '古早味控肉卤蛋油豆腐便当',
        category: '招牌便当',
        price: 34,
        prepHint: '软糯五花控肉配整颗老卤蛋、卤豆腐与脆卷心菜',
        photo: TAKEOUT_FOOD_PHOTOS.braisedPorkEggBento,
      },
      {
        title: '冬阴功大虾口蘑番茄酸辣汤',
        category: '南洋热汤',
        price: 44,
        prepHint: '带头大虾配草菇、小番茄与青柠香料汤底',
        photo: TAKEOUT_FOOD_PHOTOS.tomYumPrawnSoup,
      },
      {
        title: '九层塔香酥脆无骨盐酥鸡',
        category: '夜市炸物',
        price: 22,
        prepHint: '金黄盐酥鸡块配酥炸九层塔叶',
        photo: TAKEOUT_FOOD_PHOTOS.basilPopcornChicken,
      },
    ],
  },
  {
    id: 'shop_midnight_diner',
    name: '熬夜必须嗦串拉面铺',
    cuisine: '夜宵串烧',
    visual: 'izakaya',
    rating: '4.8',
    etaMinutes: 26,
    deliveryFee: 3,
    minOrder: 20,
    tagline: '凌晨两点炭火不断 · 豚骨拉面配关东煮',
    discountTiers: [
      { threshold: 30, cut: 4 },
      { threshold: 58, cut: 8 },
    ],
    addons: [
      {
        title: '日式冰酿青梅乌梅汁瓶装',
        price: 12,
        photo: TAKEOUT_FOOD_PHOTOS.umePlumBottle,
      },
    ],
    dishes: [
      {
        title: '昆布高汤白萝卜鸡蛋关东煮',
        category: '招牌热煮',
        price: 29,
        prepHint: '白萝卜、魔芋块、竹轮鱼饼与煮鸡蛋',
        photo: TAKEOUT_FOOD_PHOTOS.odenDaikonEggBowl,
      },
      {
        title: '猪软骨豚骨叉烧溏心蛋拉面',
        category: '深夜拉面',
        price: 36,
        prepHint: '厚片叉烧肉配溏心蛋、木耳丝与海苔',
        photo: TAKEOUT_FOOD_PHOTOS.tonkotsuChashuRamen,
      },
      {
        title: '备长炭烤京葱鸡腿肉串',
        category: '炭烤烧鸟',
        price: 22,
        prepHint: '大葱甜脆鸡腿肉现刷酱炭烤',
        photo: TAKEOUT_FOOD_PHOTOS.negimaChickenSkewers,
      },
      {
        title: '章鱼小丸子拼炭烤京葱鸡肉串',
        category: '深夜烧物',
        price: 32,
        prepHint: '木鱼花照烧章鱼丸子双拼炭烤鸡肉串',
        photo: TAKEOUT_FOOD_PHOTOS.takoyakiSkewersPlate,
      },
      {
        title: '草原孜然香辣烤羊肉串',
        category: '炭火烤串',
        price: 32,
        prepHint: '肥瘦相间烤羊肉串撒孜然辣椒粉锡纸装',
        photo: TAKEOUT_FOOD_PHOTOS.cuminLambSkewers,
      },
    ],
  },
  {
    id: 'shop_sichuan_maocai',
    name: '辣嘴不辣心冒菜局',
    cuisine: '川味冒菜',
    visual: 'hotpot',
    rating: '4.8',
    etaMinutes: 26,
    deliveryFee: 2,
    minOrder: 20,
    tagline: '微辣不伤胃 · 红油肥牛莲藕 · 藤椒酸菜鱼',
    discountTiers: [
      { threshold: 32, cut: 5 },
      { threshold: 56, cut: 10 },
    ],
    addons: [
      {
        title: '琥珀麦芽精酿无醇啤酒瓶装',
        price: 11,
        photo: TAKEOUT_FOOD_PHOTOS.amberCraftBeer,
      },
    ],
    dishes: [
      {
        title: '蜀香红油肥牛莲藕腐竹木耳冒菜',
        category: '经典冒菜',
        price: 38,
        prepHint: '卷切片肥牛配脆莲藕片、腐竹与木耳',
        photo: TAKEOUT_FOOD_PHOTOS.spicyBeefLotusMaocai,
      },
      {
        title: '麻辣肥牛香菇莲藕粉丝冒菜锅',
        category: '经典冒菜',
        price: 39,
        prepHint: '大片雪花肥牛配花菇、莲藕、滑粉丝与香菜',
        photo: TAKEOUT_FOOD_PHOTOS.beefMushroomGlassNoodleMaocai,
      },
      {
        title: '金汤藤椒老坛酸菜黑鱼片锅',
        category: '热辣酸菜',
        price: 44,
        prepHint: '无刺鱼片配老坛酸菜、鲜青花椒与蒜片',
        photo: TAKEOUT_FOOD_PHOTOS.suancaiPepperFishPot,
      },
      {
        title: '川味麻婆豆腐肉末香葱盖饭',
        category: '川味主食',
        price: 26,
        prepHint: '滑嫩豆腐裹红亮牛肉末酱汁配白米饭',
        photo: TAKEOUT_FOOD_PHOTOS.mapoTofuPorkRice,
      },
    ],
  },
  {
    id: 'shop_busan_bibimbap',
    name: '石锅滋啦拌饭俱乐部',
    cuisine: '韩式料理',
    visual: 'korean',
    rating: '4.8',
    etaMinutes: 28,
    deliveryFee: 3,
    minOrder: 22,
    tagline: '锅巴越嚼越香 · 牛肉太阳蛋 · 脆皮烤鸡翅',
    discountTiers: [
      { threshold: 36, cut: 4 },
      { threshold: 62, cut: 8 },
    ],
    addons: [
      {
        title: '脆底鲜肉煎饺配香辣蘸碟',
        price: 18,
        photo: TAKEOUT_FOOD_PHOTOS.panFriedGyozaChili,
      },
    ],
    dishes: [
      {
        title: '釜山雪花牛肉香菇太阳蛋石锅拌饭',
        category: '拌饭系列',
        price: 36,
        prepHint: '烤牛肉配太阳蛋、香菇、菠菜、豆芽、海苔丝与辣酱',
        photo: TAKEOUT_FOOD_PHOTOS.beefEggBibimbap,
      },
      {
        title: '首尔牛肉时蔬太阳蛋拌饭配泡菜',
        category: '拌饭系列',
        price: 38,
        prepHint: '热烫石锅牛肉时蔬太阳蛋另附小碗韩式辣白菜',
        photo: TAKEOUT_FOOD_PHOTOS.kimchiBeefBibimbap,
      },
      {
        title: '蜜汁蒜香白芝麻烤鸡翅',
        category: '韩式小吃',
        price: 28,
        prepHint: '油亮焦香烤鸡翅满撒熟白芝麻',
        photo: TAKEOUT_FOOD_PHOTOS.honeySesameWings,
      },
    ],
  },
  {
    id: 'shop_canton_dimsum',
    name: '早起只为这笼虾饺皇',
    cuisine: '广式早茶',
    visual: 'dimsum',
    rating: '4.9',
    etaMinutes: 27,
    deliveryFee: 3,
    minOrder: 22,
    tagline: '现包现蒸不开玩笑 · 虾饺烧卖 · 生滚油条粥',
    discountTiers: null,
    addons: [
      {
        title: '黑糖波波奶茶拼鲜果绿茶双杯',
        price: 24,
        photo: TAKEOUT_FOOD_PHOTOS.bobaFruitTeaDuo,
      },
    ],
    dishes: [
      {
        title: '晶莹水晶鲜虾饺拼蟹籽烧卖蒸笼',
        category: '现蒸点心',
        price: 28,
        prepHint: '现蒸虾饺皇双拼蟹籽猪肉烧卖',
        photo: TAKEOUT_FOOD_PHOTOS.shrimpHarGowSiuMai,
      },
      {
        title: '广式虾饺烧卖配脆油条瘦肉生滚粥',
        category: '早茶套餐',
        price: 42,
        prepHint: '竹笼虾饺烧卖双拼热滚油条瘦肉姜葱粥',
        photo: TAKEOUT_FOOD_PHOTOS.dimsumCongeeSpread,
      },
      {
        title: '老火脆油条瘦肉姜丝生滚绵粥',
        category: '广式绵粥',
        price: 22,
        prepHint: '绵滑瘦肉粥配金黄脆油条、姜丝与葱花',
        photo: TAKEOUT_FOOD_PHOTOS.porkYoutiaoCongee,
      },
      {
        title: '云南火腿鹌鹑蛋青菜过桥米线',
        category: '鲜汤米线',
        price: 32,
        prepHint: '滚烫鸡汤米线配两颗鹌鹑蛋、火腿片与豆芽时蔬',
        photo: TAKEOUT_FOOD_PHOTOS.yunnanQuailEggMixian,
      },
    ],
  },
  {
    id: 'shop_sushi_omakase',
    name: '真不摸鱼手作寿司屋',
    cuisine: '日料海鲜',
    visual: 'sushi',
    rating: '4.9',
    etaMinutes: 29,
    deliveryFee: 4,
    minOrder: 28,
    tagline: '鱼生比米饭厚 · 现切三文鱼 · 鲜果波奇碗',
    discountTiers: [{ threshold: 55, cut: 6 }],
    addons: [
      {
        title: '抹茶薄荷轻乳酪饼底芝士蛋糕',
        price: 26,
        photo: TAKEOUT_FOOD_PHOTOS.matchaMintCheesecake,
      },
    ],
    dishes: [
      {
        title: '极上厚切挪威三文鱼刺身拼盘',
        category: '冰鲜刺身',
        price: 54,
        prepHint: '厚切肥美三文鱼配紫苏叶、白萝卜丝、山葵与柠檬',
        photo: TAKEOUT_FOOD_PHOTOS.salmonSashimiBox,
      },
      {
        title: '鲜虾三文鱼鳗鱼握寿司拼盒',
        category: '经典握寿司',
        price: 48,
        prepHint: '含大虾、三文鱼、金枪鱼、鳗鱼与玉子手握寿司',
        photo: TAKEOUT_FOOD_PHOTOS.shrimpSalmonNigiriBox,
      },
      {
        title: '三文鱼牛油果芒果海鲜波奇碗',
        category: '鲜果波奇',
        price: 46,
        prepHint: '厚切三文鱼粒配芒果、牛油果、毛豆与海草沙拉',
        photo: TAKEOUT_FOOD_PHOTOS.salmonAvocadoMangoPoke,
      },
    ],
  },
  {
    id: 'shop_forest_bakery',
    name: '碳水救世主烘焙面包铺',
    cuisine: '蛋糕烘焙',
    visual: 'bakery',
    rating: '4.9',
    etaMinutes: 28,
    deliveryFee: 3,
    minOrder: 22,
    tagline: '不开心就吃块巴斯克 · 千层可丽 · 手作可颂',
    discountTiers: [{ threshold: 42, cut: 5 }],
    addons: [
      {
        title: '手打柠檬红茶拼芋泥波波牛乳双杯',
        price: 26,
        photo: TAKEOUT_FOOD_PHOTOS.lemonTeaTaroMilkDuo,
      },
    ],
    dishes: [
      {
        title: '黄油可颂肉桂卷草莓奶油三明治盒',
        category: '现烤烘焙',
        price: 34,
        prepHint: '起酥羊角包配糖霜肉桂卷与新鲜草莓奶油三明治',
        photo: TAKEOUT_FOOD_PHOTOS.croissantRollSandoBox,
      },
      {
        title: '原味流心焦香巴斯克芝士蛋糕',
        category: '招牌蛋糕',
        price: 32,
        prepHint: '内芯半熟湿润流心 · 表面微焦奶香浓郁',
        photo: TAKEOUT_FOOD_PHOTOS.burntBasqueCheesecake,
      },
      {
        title: '宇治抹茶巴斯克焦香芝士蛋糕',
        category: '招牌蛋糕',
        price: 30,
        prepHint: '宇治抹茶融合浓郁奶酪现烤切片',
        photo: TAKEOUT_FOOD_PHOTOS.matchaBasqueSlice,
      },
      {
        title: '海盐焦糖千层可丽蛋糕',
        category: '招牌蛋糕',
        price: 31,
        prepHint: '层层可丽饼皮抹奶油浇焦糖海盐碎',
        photo: TAKEOUT_FOOD_PHOTOS.caramelMilleCrepe,
      },
    ],
  },
  {
    id: 'shop_daylight_cafe',
    name: '早八续命冰咖补给站',
    cuisine: '咖啡果茶',
    visual: 'coffee',
    rating: '4.9',
    etaMinutes: 22,
    deliveryFee: 3,
    minOrder: 18,
    tagline: '一杯美式醒到晚上 · 宇治抹茶脏拿铁 · 鲜切果茶',
    discountTiers: null,
    addons: [
      {
        title: '低温慢萃氮气冷萃黑咖啡瓶装',
        price: 18,
        photo: TAKEOUT_FOOD_PHOTOS.nitroColdBrewBottle,
      },
    ],
    dishes: [
      {
        title: '冰镇鲜萃冰美式拼丝绒拿铁双杯',
        category: '双杯特惠',
        price: 28,
        prepHint: '一杯冰透美式黑咖配一杯顺滑冰牛乳拿铁',
        photo: TAKEOUT_FOOD_PHOTOS.icedAmericanoLatteDuo,
      },
      {
        title: '宇治抹茶分层冰脏拿铁',
        category: '特调奶咖',
        price: 25,
        prepHint: '抹茶基底融合冰鲜奶与现萃意式浓缩分层',
        photo: TAKEOUT_FOOD_PHOTOS.layeredMatchaEspresso,
      },
      {
        title: '鲜切水蜜桃乌龙冰果茶',
        category: '鲜果冷茶',
        price: 19,
        prepHint: '满杯鲜切脆甜水蜜桃果肉配清香冷乌龙茶',
        photo: TAKEOUT_FOOD_PHOTOS.icedWhitePeachOolong,
      },
    ],
  },
];

// Non-similar daily rotation variants per cycle so 24-hour refresh presents genuinely new shop identities & offers
const CYCLE_SHOP_VARIANTS: Array<
  Record<
    string,
    {
      name: string;
      tagline: string;
      etaOffset: number;
      feeOffset: number;
      dishPrefix: string;
    }
  >
> = [
  {},
  {
    shop_beef_noodle: {
      name: '半夜吸溜手擀牛肉面馆',
      tagline: '高汤熬足六小时 · 筋头巴脑不柴不塞牙',
      etaOffset: 2,
      feeOffset: 0,
      dishPrefix: '夜宵加料版·',
    },
    shop_yoshoku: {
      name: '鸡蛋盖被子洋食便当铺',
      tagline: '流心嫩滑蛋被子 · 现炸酥脆猪排配饭',
      etaOffset: -2,
      feeOffset: 1,
      dishPrefix: '主厨现炒·',
    },
    shop_luna_bistro: {
      name: '卷面卷到怀疑人生西餐社',
      tagline: 'Q弹进口直面 · 黑胡椒牛排与海鲜双拼',
      etaOffset: 1,
      feeOffset: -1,
      dishPrefix: '特浓酱汁·',
    },
    shop_taiwan_nanyang: {
      name: '五花肉晃晃晃南洋饭局',
      tagline: '入口即化老卤肉 · 酸辣青柠醒胃鲜汤',
      etaOffset: 3,
      feeOffset: 0,
      dishPrefix: '古法现卤·',
    },
    shop_midnight_diner: {
      name: '串串冒油深夜烧鸟摊',
      tagline: '刷完照烧酱再来一碗热汤叉烧面',
      etaOffset: -1,
      feeOffset: 0,
      dishPrefix: '炭烤热出·',
    },
    shop_sichuan_maocai: {
      name: '麻到舌尖跳踢踏舞冒菜馆',
      tagline: '牛油干碟双配 · 连藕片都挂满红汤香',
      etaOffset: 2,
      feeOffset: 1,
      dishPrefix: '红油升级·',
    },
    shop_busan_bibimbap: {
      name: '锅巴脆出声韩式石锅屋',
      tagline: '特调甜辣拌饭酱 · 芝麻烤翅一口爆汁',
      etaOffset: -2,
      feeOffset: 0,
      dishPrefix: '釜山风味·',
    },
    shop_canton_dimsum: {
      name: '掀开竹笼吓一跳茶点社',
      tagline: '整颗虾仁包进水晶皮 · 绵粥配酥油条',
      etaOffset: 1,
      feeOffset: -1,
      dishPrefix: '手工现蒸·',
    },
    shop_sushi_omakase: {
      name: '老板切鱼从不手抖寿司店',
      tagline: '冷链直达厚切刺身 · 芒果牛油果波奇',
      etaOffset: -3,
      feeOffset: 0,
      dishPrefix: '冰鲜直送·',
    },
    shop_forest_bakery: {
      name: '黄油香味飘两条街面包房',
      tagline: '半熟流心芝士 · 层层可丽奶油刚刚好',
      etaOffset: 2,
      feeOffset: 0,
      dishPrefix: '早炉现烤·',
    },
    shop_daylight_cafe: {
      name: '困到睁不开眼咖啡救星',
      tagline: '双倍浓缩配冰奶 · 鲜果冷泡一口清醒',
      etaOffset: -1,
      feeOffset: -1,
      dishPrefix: '现萃特调·',
    },
  },
  {
    shop_beef_noodle: {
      name: '碗比脸盘还大炖肉面铺',
      tagline: '汤鲜面劲道 · 葱花香菜任你挑',
      etaOffset: -1,
      feeOffset: 1,
      dishPrefix: '大碗足料·',
    },
    shop_yoshoku: {
      name: '咖喱挂满勺日式厨房',
      tagline: '24小时熬煮果蔬咖喱 · 鸡肉串配玉子烧',
      etaOffset: 2,
      feeOffset: 0,
      dishPrefix: '特盛份·',
    },
    shop_luna_bistro: {
      name: '芝士拉丝能绕桌两圈汉堡屋',
      tagline: '现煎纯牛肉饼 · 奶油口蘑拌热意面',
      etaOffset: -2,
      feeOffset: 0,
      dishPrefix: '现煎现烤·',
    },
    shop_taiwan_nanyang: {
      name: '酸辣唤醒打工人南洋小铺',
      tagline: '青柠草菇大虾汤 · 九层塔香炸鸡块',
      etaOffset: 1,
      feeOffset: 1,
      dishPrefix: '街头风味·',
    },
    shop_midnight_diner: {
      name: '烤炉火苗舔串儿居酒铺',
      tagline: '昆布萝卜热煮 · 炭烤羊肉串配乌梅汁',
      etaOffset: 3,
      feeOffset: -1,
      dishPrefix: '夜宵限定·',
    },
    shop_sichuan_maocai: {
      name: '汤汁拌米饭能吃三碗冒菜',
      tagline: '花椒麻香四溢 · 老坛酸菜嫩黑鱼片',
      etaOffset: -2,
      feeOffset: 0,
      dishPrefix: '双倍配菜·',
    },
    shop_busan_bibimbap: {
      name: '蛋黄戳破就开吃石锅馆',
      tagline: '五彩时蔬牛肉 · 脆底煎饺蘸辣椒油',
      etaOffset: 2,
      feeOffset: 0,
      dishPrefix: '韩屋招牌·',
    },
    shop_canton_dimsum: {
      name: '姜丝瘦肉熬出绵滑粥摊',
      tagline: '蟹籽烧卖弹牙 · 过桥米线汤底滚烫',
      etaOffset: -1,
      feeOffset: 0,
      dishPrefix: '老火现熬·',
    },
    shop_sushi_omakase: {
      name: '现握醋饭不散架鲜鱼店',
      tagline: '甜虾鳗鱼拼盒 · 山葵紫苏配冰鲜三文鱼',
      etaOffset: 2,
      feeOffset: -1,
      dishPrefix: '严选鲜切·',
    },
    shop_forest_bakery: {
      name: '糖分到位立马开心蛋糕房',
      tagline: '海盐焦糖千层 · 酥脆羊角配草莓奶油',
      etaOffset: -2,
      feeOffset: 0,
      dishPrefix: '限炉出盘·',
    },
    shop_daylight_cafe: {
      name: '冰块哗啦响果茶咖啡亭',
      tagline: '脆甜白桃果肉 · 低温氮气冷萃随时喝',
      etaOffset: 1,
      feeOffset: 0,
      dishPrefix: '冰透直出·',
    },
  },
];

export function buildTakeoutShopsForCycle(cycle = 0): TakeoutShop[] {
  const safeCycle = Math.max(0, Math.floor(cycle));
  const variantSet = CYCLE_SHOP_VARIANTS[safeCycle % CYCLE_SHOP_VARIANTS.length] || {};
  const shopShift = safeCycle === 0 ? 0 : (safeCycle * 3) % RAW_SHOPS.length;
  const orderedRaw =
    shopShift === 0
      ? RAW_SHOPS
      : [...RAW_SHOPS.slice(shopShift), ...RAW_SHOPS.slice(0, shopShift)];

  return orderedRaw.map((shop, shopIdx) => {
    const v = variantSet[shop.id];
    const shopName = v?.name || shop.name;
    const deliveryFee = Math.max(0, shop.deliveryFee + (v?.feeOffset || 0));
    const etaMinutes = Math.max(18, shop.etaMinutes + (v?.etaOffset || 0));

    const coverPhoto = buildTakeoutShopCover({
      id: shop.id,
      name: shopName,
      cuisine: shop.cuisine,
      visual: shop.visual,
      index: shopIdx,
    });

    const usedPhotosInShop = new Set<string>();
    const dishRotation = safeCycle === 0 ? 0 : safeCycle % shop.dishes.length;
    const rotatedDishes =
      dishRotation === 0
        ? shop.dishes
        : [...shop.dishes.slice(dishRotation), ...shop.dishes.slice(0, dishRotation)];

    const dishes: TakeoutMenuDish[] = rotatedDishes.map((d, dishIdx) => {
      const id = `${shop.id}_d_${dishIdx + 1}`;
      const priceAdjust = safeCycle === 0 ? 0 : ((safeCycle + dishIdx) % 3) - 1;
      const dishTitle = v?.dishPrefix && dishIdx % 2 === 0 ? `${v.dishPrefix}${d.title}` : d.title;
      return {
        id,
        shopId: shop.id,
        shopName,
        title: dishTitle,
        category: d.category,
        price: Math.max(12, d.price + priceAdjust),
        deliveryFee,
        prepHint: d.prepHint,
        photo: buildTakeoutDishPhoto({
          id,
          title: d.title,
          visual: shop.visual,
          shopIndex: shopIdx,
          dishIndex: dishIdx,
          usedPhotosInShop,
          explicitPhoto: d.photo,
        }),
      };
    });

    const addons: TakeoutShopAddon[] = shop.addons.map((a, aIdx) => {
      const id = `${shop.id}_ad_${aIdx + 1}`;
      return {
        id,
        title: a.title,
        price: a.price,
        photo: buildTakeoutDishPhoto({
          id,
          title: a.title,
          visual: shop.visual,
          shopIndex: shopIdx,
          dishIndex: 100 + aIdx,
          usedPhotosInShop,
          explicitPhoto: a.photo,
        }),
      };
    });

    return {
      id: shop.id,
      name: shopName,
      cuisine: shop.cuisine,
      visual: shop.visual,
      rating: shop.rating,
      etaMinutes,
      deliveryFee,
      minOrder: shop.minOrder,
      tagline: v?.tagline || shop.tagline,
      coverPhoto,
      discountTiers: shop.discountTiers,
      dishes,
      addons,
    };
  });
}

export const TAKEOUT_SHOPS: TakeoutShop[] = buildTakeoutShopsForCycle(0);

export function getTakeoutShopById(shopId: string, shops: TakeoutShop[] = TAKEOUT_SHOPS): TakeoutShop | undefined {
  return shops.find((s) => s.id === shopId);
}

export function getTakeoutShopByName(shopName: string, shops: TakeoutShop[] = TAKEOUT_SHOPS): TakeoutShop | undefined {
  return shops.find((s) => s.name === shopName);
}

export function getShopDiscountSummaryBadge(shopName: string, shops: TakeoutShop[] = TAKEOUT_SHOPS): string | null {
  const shop = getTakeoutShopByName(shopName, shops);
  const tiers = shop?.discountTiers;
  if (!tiers || tiers.length === 0) return null;
  return tiers.map((t) => `满${t.threshold}减${t.cut}`).join(' · ');
}

export function computeThresholdDiscount(
  shopName: string,
  goodsSubtotal: number,
  shops: TakeoutShop[] = TAKEOUT_SHOPS
): {
  hasPromo: boolean;
  discount: number;
  tierLabel: string;
  nextHint: string;
} {
  const shop = getTakeoutShopByName(shopName, shops);
  const tiers = shop?.discountTiers || null;
  if (!tiers || tiers.length === 0) {
    return {
      hasPromo: false,
      discount: 0,
      tierLabel: '本店暂无满减活动',
      nextHint: '支持单点直配',
    };
  }
  const sorted = [...tiers].sort((a, b) => a.threshold - b.threshold);
  let matched: TakeoutDiscountTier | null = null;
  let nextTier: TakeoutDiscountTier | null = null;
  for (const tier of sorted) {
    if (goodsSubtotal >= tier.threshold) {
      matched = tier;
    } else if (!nextTier) {
      nextTier = tier;
    }
  }
  if (!matched) {
    const first = sorted[0];
    const gap = Number(Math.max(0.1, first.threshold - goodsSubtotal).toFixed(2));
    return {
      hasPromo: true,
      discount: 0,
      tierLabel: `满 ¥${first.threshold} 可减 ¥${first.cut}`,
      nextHint: `再加购 ¥${gap} 减 ¥${first.cut}`,
    };
  }
  if (!nextTier) {
    return {
      hasPromo: true,
      discount: matched.cut,
      tierLabel: `已享满 ¥${matched.threshold} 减 ¥${matched.cut}`,
      nextHint: '已达最高优惠档位',
    };
  }
  const gap = Number(Math.max(0.1, nextTier.threshold - goodsSubtotal).toFixed(2));
  return {
    hasPromo: true,
    discount: matched.cut,
    tierLabel: `已享满 ¥${matched.threshold} 减 ¥${matched.cut}`,
    nextHint: `再加购 ¥${gap} 享满 ¥${nextTier.threshold} 减 ¥${nextTier.cut}`,
  };
}

export function inferTakeoutCustomDishPhoto(foodTitle: string): string {
  const t = foodTitle.trim();
  let visual: TakeoutCuisineVisual = 'bento';
  if (/面|粉|米线|牛肉面/.test(t)) visual = 'noodle';
  else if (/冒菜|麻辣|红油|火锅|酸菜鱼/.test(t)) visual = 'hotpot';
  else if (/拌饭|韩式|石锅|炸鸡翅/.test(t)) visual = 'korean';
  else if (/虾饺|烧卖|早茶|粥/.test(t)) visual = 'dimsum';
  else if (/烤串|烧烤|居酒屋|章鱼|拉面/.test(t)) visual = 'izakaya';
  else if (/咖啡|拿铁|美式/.test(t)) visual = 'coffee';
  else if (/茶|苏打|果汁|杨枝甘露|饮/.test(t)) visual = 'drink';
  else if (/蛋糕|面包|可颂|巴斯克/.test(t)) visual = 'bakery';
  else if (/寿司|刺身|波奇/.test(t)) visual = 'sushi';
  else if (/意面|汉堡|沙拉/.test(t)) visual = 'pasta';

  return buildTakeoutDishPhoto({
    id: `custom_${t}`,
    title: t || '特选餐点',
    visual,
    shopIndex: 10,
    dishIndex: 200,
  });
}

export const TAKEOUT_RIDER_POOL = [
  { name: '林家豪', phone: '136-8419-2074', rating: '4.9分 · 专送蓝骑士' },
  { name: '陈志远', phone: '139-5204-8831', rating: '4.8分 · 准时达骑士' },
  { name: '周宇航', phone: '137-9120-6645', rating: '5.0分 · 城市专送员' },
  { name: '许哲铭', phone: '135-6632-4918', rating: '4.9分 · 夜间专送员' },
  { name: '沈泊言', phone: '138-4012-7763', rating: '4.9分 · 急速专送员' },
  { name: '顾知行', phone: '133-9821-5402', rating: '5.0分 · 金牌专送员' },
];

export interface TakeoutRoutePoint {
  x: number;
  y: number;
  turnType: 'start' | 'straight' | 'right' | 'left' | 'arrive';
  instruction: string;
}

export const TAKEOUT_ROUTE_TEMPLATES: TakeoutRoutePoint[][] = [
  [
    { x: 26, y: 122, turnType: 'start', instruction: '骑手已从商家取餐 · 沿林荫西路向北直行' },
    { x: 26, y: 88, turnType: 'right', instruction: '前方十字路口 右转 进入樱花大道直行' },
    { x: 110, y: 88, turnType: 'left', instruction: '在樱花广场路口 左转 沿学府北街直行' },
    { x: 110, y: 48, turnType: 'right', instruction: '经天桥路口 右转 进入南风街直行' },
    { x: 196, y: 48, turnType: 'left', instruction: '前方路口 左转 靠近半山林荫道' },
    { x: 196, y: 30, turnType: 'right', instruction: '右转 进入林荫道支路直行' },
    { x: 238, y: 30, turnType: 'arrive', instruction: '已抵达买家地址附近 · 正在交接餐品' },
  ],
  [
    { x: 24, y: 28, turnType: 'start', instruction: '骑手已取餐出发 · 沿北门大街向东直行' },
    { x: 96, y: 28, turnType: 'right', instruction: '前方路口 右转 沿银杏中路直行' },
    { x: 96, y: 98, turnType: 'left', instruction: '过人行横道后 左转 进入长街直行' },
    { x: 176, y: 98, turnType: 'left', instruction: '在中心环岛 左转 沿明月街直行' },
    { x: 176, y: 54, turnType: 'right', instruction: '前方路口 右转 拐入半山林荫道' },
    { x: 236, y: 54, turnType: 'arrive', instruction: '骑手已到达门口买家地址' },
  ],
  [
    { x: 42, y: 124, turnType: 'start', instruction: '商家打包完成交接 · 沿梧桐南街向东直行' },
    { x: 146, y: 124, turnType: 'left', instruction: '十字路口 左转 驶入东湖路北行' },
    { x: 146, y: 66, turnType: 'left', instruction: '湖滨花坛旁 左转 走青石路直行' },
    { x: 74, y: 66, turnType: 'right', instruction: '过小桥后 右转 沿着林荫支路向北' },
    { x: 74, y: 26, turnType: 'right', instruction: '前方路口 右转 沿半山林荫道直行' },
    { x: 236, y: 26, turnType: 'arrive', instruction: '已到达目标门牌号旁' },
  ],
  [
    { x: 18, y: 66, turnType: 'start', instruction: '骑手从出餐口出发 · 沿静谧西街直行' },
    { x: 72, y: 66, turnType: 'left', instruction: '街角咖啡店旁 左转 北上至星砂路' },
    { x: 72, y: 22, turnType: 'right', instruction: '星砂路口 右转 一直向东直行' },
    { x: 158, y: 22, turnType: 'right', instruction: '邮局路口 右转 进入花苑街' },
    { x: 158, y: 82, turnType: 'left', instruction: '南侧路口 左转 后一路直行' },
    { x: 222, y: 82, turnType: 'left', instruction: '左转 进入半山林荫道配送段' },
    { x: 222, y: 42, turnType: 'arrive', instruction: '已抵达买家地址附近' },
  ],
  [
    { x: 110, y: 126, turnType: 'start', instruction: '骑手已取好保温餐箱 · 沿南巷向北直行' },
    { x: 110, y: 74, turnType: 'right', instruction: '公园东门 右转 沿春风道行驶' },
    { x: 204, y: 74, turnType: 'left', instruction: '路口红绿灯 左转 向北行驶' },
    { x: 204, y: 36, turnType: 'right', instruction: '前方岔口 右转 驶入林荫道主路' },
    { x: 240, y: 36, turnType: 'arrive', instruction: '已停靠在买家地址门牌位置' },
  ],
];

export function pickTakeoutGiftForUser(
  queryOrReason?: string,
  excludeFoodTitles: string[] = [],
  cycle = 0
): TakeoutMenuDish {
  const shops = cycle === 0 ? TAKEOUT_SHOPS : buildTakeoutShopsForCycle(cycle);
  const allDishes = shops.flatMap((s) => s.dishes);
  const excludeSet = new Set(excludeFoodTitles.map((t) => t.trim()).filter(Boolean));
  const freshPool = allDishes.filter((d) => !excludeSet.has(d.title));
  const candidateBase = freshPool.length > 0 ? freshPool : allDishes;

  const q = (queryOrReason || '').trim().toLowerCase();
  if (q) {
    const matchFromBase = candidateBase.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        d.shopName.toLowerCase().includes(q) ||
        d.prepHint.toLowerCase().includes(q) ||
        q.includes(d.title.toLowerCase())
    );
    if (matchFromBase.length > 0) {
      return matchFromBase[Math.floor(Math.random() * matchFromBase.length)];
    }

    const matchFromAll = allDishes.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        d.shopName.toLowerCase().includes(q) ||
        d.prepHint.toLowerCase().includes(q) ||
        q.includes(d.title.toLowerCase())
    );
    if (matchFromAll.length > 0 && excludeSet.size < 4) {
      return matchFromAll[Math.floor(Math.random() * matchFromAll.length)];
    }
  }

  // Pick diversely across shops/cuisines so Load varies what takeout he orders
  const recentShops = new Set(
    allDishes.filter((d) => excludeFoodTitles.slice(0, 3).includes(d.title)).map((d) => d.shopId)
  );
  const freshShopPool = candidateBase.filter((d) => !recentShops.has(d.shopId));
  const finalPool = freshShopPool.length > 0 ? freshShopPool : candidateBase;
  return finalPool[Math.floor(Math.random() * finalPool.length)] || allDishes[0];
}

