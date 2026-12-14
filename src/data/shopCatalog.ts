import { ShopAddress, WeatherSnapshot } from '../types';

export type ShopCategory =
  | '生鲜食材'
  | '日用必需'
  | '生活杂物'
  | '烟酒饮品'
  | '小家电'
  | '网络游戏'
  | '游戏公仔'
  | '家具家居'
  | '美妆服饰'
  | '数码轻奢';

export type ProductShape =
  | 'watch'
  | 'bag'
  | 'perfume'
  | 'ring'
  | 'cigarette'
  | 'beer'
  | 'wine'
  | 'coffee'
  | 'tissue'
  | 'umbrella'
  | 'bottle'
  | 'lipstick'
  | 'cream'
  | 'headphone'
  | 'camera'
  | 'lamp'
  | 'snack'
  | 'bento'
  | 'jacket'
  | 'shoe'
  | 'mug'
  | 'pillow';

export interface ShopProduct {
  id: string;
  name: string;
  category: ShopCategory;
  shopName: string;
  price: number;
  soldCount: number;
  description: string;
  shape: ProductShape;
  imageUrl: string;
  accentColor: string;
  bgTint: string;
  tagLabel?: string;
  featured?: boolean;
  hot?: boolean;
}

export const SHOP_CATEGORIES: Array<'全部' | ShopCategory> = [
  '全部',
  '生鲜食材',
  '日用必需',
  '生活杂物',
  '烟酒饮品',
  '小家电',
  '网络游戏',
  '游戏公仔',
  '家具家居',
  '美妆服饰',
  '数码轻奢',
];

interface RawProductSeed {
  name: string;
  category: ShopCategory;
  shopName: string;
  price: number;
  soldCount: number;
  description: string;
  shape: ProductShape;
  imageUrl: string;
  accentColor: string;
  bgTint: string;
  tagLabel?: string;
  featured?: boolean;
  hot?: boolean;
}

const PHOTO_PRODUCTS: RawProductSeed[] = [
  // 生鲜食材（2件，无熟食，无重样）
  {
    name: '冷链鲜采红富士苹果与新鲜草莓原料组 380g',
    category: '生鲜食材',
    shopName: '鲜果小站',
    price: 18.0,
    soldCount: 3180,
    description: '当季冷链直采未加工鲜红富士与甜草莓原料，适合榨汁、自制水果茶或洗净鲜食。',
    shape: 'snack',
    imageUrl: '/assets/shop/shop_fruit_cup.jpg',
    accentColor: '#dc2626',
    bgTint: '#fff1f2',
    tagLabel: '生鲜果料',
    featured: true,
    hot: true,
  },
  {
    name: '无糖冰爽薄荷糖铁盒（密封原盒 45g）',
    category: '生鲜食材',
    shopName: '24h 便利店',
    price: 12.5,
    soldCount: 6420,
    description: '鼠尾草绿哑光圆形铁盒密封原装薄荷糖，清凉双重薄荷脑便携放口袋随时取用提神。',
    shape: 'snack',
    imageUrl: '/src/assets/images/shop_clean_mints_1797059522168.jpg',
    accentColor: '#0f766e',
    bgTint: '#f0fdfa',
    tagLabel: '密封薄荷糖',
  },

  // 日用必需（4件，单件完整主体）
  {
    name: '云感原生木浆立式圆筒抽纸',
    category: '日用必需',
    shopName: '生活家严选',
    price: 22.9,
    soldCount: 8920,
    description: '哑光奶白圆柱桌面纸巾筒配四层柔韧原生木浆卷纸，沾水擦脸也不掉屑。',
    shape: 'tissue',
    imageUrl: '/src/assets/images/shop_clean_tissues_1797059524175.jpg',
    accentColor: '#0369a1',
    bgTint: '#f8fafc',
    tagLabel: '家庭日用',
  },
  {
    name: '长绒纯棉华夫格厚实毛巾',
    category: '日用必需',
    shopName: '生活家严选',
    price: 36.0,
    soldCount: 3190,
    description: '新疆长绒棉立体华夫格织造，吸水性强透气速干，久洗依然蓬松柔软。',
    shape: 'tissue',
    imageUrl: '/src/assets/images/shop_clean_towel_1797059522027.jpg',
    accentColor: '#52525b',
    bgTint: '#f4f4f5',
    tagLabel: '居家棉织',
  },
  {
    name: '304不锈钢雾蓝磨砂保温随行杯',
    category: '日用必需',
    shopName: '日常杂货铺',
    price: 68.0,
    soldCount: 3890,
    description: '哑光雾蓝磨砂瓶身防漏硅胶圈，装热水或冰美式都能稳稳保温12小时。',
    shape: 'bottle',
    imageUrl: '/src/assets/images/shop_clean_thermos_1797059521840.jpg',
    accentColor: '#1d4ed8',
    bgTint: '#eff6ff',
    tagLabel: '提醒喝水',
    featured: true,
  },
  {
    name: '手工斑点粗陶线香插槽摆件',
    category: '日用必需',
    shopName: '澄澈护理社',
    price: 48.0,
    soldCount: 3810,
    description: '天然粗陶手工拉坯烧制，自带接灰弧槽，点一支沉香或雪松让房间瞬间安静下来。',
    shape: 'cream',
    imageUrl: '/assets/shop_extra/item_01.jpg',
    accentColor: '#78716c',
    bgTint: '#f5f5f4',
    tagLabel: '手作香插',
  },

  // 生活杂物（6件，各自独立造型）
  {
    name: '压花四叶草亚麻布精装空白日记本',
    category: '生活杂物',
    shopName: '旧街文具室',
    price: 42.0,
    soldCount: 2340,
    description: '手工毛边道林纸配丝带书签，摊平书写顺滑不洇墨，适合随手记事拼贴。',
    shape: 'bento',
    imageUrl: '/src/assets/images/icon_still_clover_book_1796446949643.jpg',
    accentColor: '#52525b',
    bgTint: '#f5f5f4',
    tagLabel: '亚麻手账',
    featured: true,
  },
  {
    name: '橄榄绿帆布便携折叠露营椅',
    category: '生活杂物',
    shopName: '山野露营生活馆',
    price: 129.0,
    soldCount: 2410,
    description: '加厚抗撕裂帆布配扶手网袋杯架，一秒折叠拎走，郊游草坪或天台吹风都很稳当。',
    shape: 'pillow',
    imageUrl: '/assets/shop_extra/item_02.jpg',
    accentColor: '#3f6212',
    bgTint: '#ecfccb',
    tagLabel: '户外折椅',
  },
  {
    name: '手工编织海草藤编居家收纳篮',
    category: '生活杂物',
    shopName: '山野露营生活馆',
    price: 68.0,
    soldCount: 1980,
    description: '天然海草密实手编双耳圆篮，随手放进针织毛毯、杂志或玩偶立刻整洁温馨。',
    shape: 'bag',
    imageUrl: '/assets/shop_extra/item_06.jpg',
    accentColor: '#92400e',
    bgTint: '#fef3c7',
    tagLabel: '藤编收纳',
  },
  {
    name: '透明抗风长柄自动雨伞',
    category: '生活杂物',
    shopName: '日常杂货铺',
    price: 39.0,
    soldCount: 3540,
    description: '高透伞面搭配弧形弯柄，雨夜走在路灯下不遮视线，一甩即干。',
    shape: 'umbrella',
    imageUrl: '/src/assets/images/shop_clear_long_umbrella_1796701217484.jpg',
    accentColor: '#475569',
    bgTint: '#f1f5f9',
    tagLabel: '高透长伞',
    hot: true,
  },
  {
    name: '手钩青苔绿青蛙抽绳耳机小袋',
    category: '生活杂物',
    shopName: '日常杂货铺',
    price: 29.0,
    soldCount: 2890,
    description: '软绵绵毛线手工钩织的大眼小青蛙，装蓝牙耳机、零钱或润唇膏刚刚好。',
    shape: 'bag',
    imageUrl: '/assets/shop_extra/item_09.jpg',
    accentColor: '#3f6212',
    bgTint: '#f7fee7',
    tagLabel: '手作钩织',
  },
  {
    name: '胡桃木复古翻页桌面万年历',
    category: '生活杂物',
    shopName: '旧街文具室',
    price: 56.0,
    soldCount: 2540,
    description: '黑胡桃实木底座搭配哑光翻页日期牌，每天亲手翻过一页很有生活仪式感。',
    shape: 'bento',
    imageUrl: '/assets/shop_extra/item_03.jpg',
    accentColor: '#78350f',
    bgTint: '#fffbeb',
    tagLabel: '木质日历',
  },

  // 烟酒饮品（5件，各自独立品类与包装）
  {
    name: '耶加雪菲低温冷萃咖啡玻璃瓶 500ml',
    category: '烟酒饮品',
    shopName: '气泡微醺铺',
    price: 42.0,
    soldCount: 3910,
    description: '琥珀药剂玻璃瓶密封灌装12小时冷萃黑咖，0糖0脂买回家倒杯加冰即饮。',
    shape: 'coffee',
    imageUrl: '/src/assets/images/shop_clean_coldbrew_1797059523787.jpg',
    accentColor: '#451a03',
    bgTint: '#fef3c7',
    tagLabel: '冷萃基液',
    featured: true,
  },
  {
    name: '乌龙白桃零糖气泡水 6罐整箱装',
    category: '烟酒饮品',
    shopName: '24h 便利店',
    price: 26.0,
    soldCount: 6200,
    description: '充沛绵密气泡裹住淡淡白桃茶香，整箱未拆封易拉罐装随时冰镇饮用。',
    shape: 'beer',
    imageUrl: '/assets/shop/shop_peach_soda.jpg',
    accentColor: '#e11d48',
    bgTint: '#ffe4e6',
    tagLabel: '箱装气泡水',
    hot: true,
  },
  {
    name: '京都青梅低度微醺果酒 500ml',
    category: '烟酒饮品',
    shopName: '气泡微醺铺',
    price: 78.0,
    soldCount: 2140,
    description: '磨砂淡绿玻璃瓶装8度清甜梅酒，晚饭后倒一小杯加冰刚好解乏。',
    shape: 'wine',
    imageUrl: '/src/assets/images/shop_clean_plum_wine_1797059522745.jpg',
    accentColor: '#15803d',
    bgTint: '#f0fdf4',
    tagLabel: '低度微醺',
  },
  {
    name: '哑光黑砂轮防风煤油打火机',
    category: '烟酒饮品',
    shopName: '北街便利店',
    price: 92.0,
    soldCount: 1580,
    description: '亲肤黑漆防刮不留指纹，开盖清脆鸣音防风稳燃。',
    shape: 'cigarette',
    imageUrl: '/src/assets/images/shop_matte_black_lighter_1796701216790.jpg',
    accentColor: '#18181b',
    bgTint: '#f4f4f5',
    tagLabel: '哑黑火机',
  },
  {
    name: '琥珀玻璃雪松助眠精油滴管瓶 30ml',
    category: '烟酒饮品',
    shopName: '北街便利店',
    price: 78.0,
    soldCount: 1340,
    description: '遮光茶色滴管玻璃瓶，滴两滴在扩香石或枕角，木质草本香气温和舒缓。',
    shape: 'perfume',
    imageUrl: '/assets/shop_extra/item_08.jpg',
    accentColor: '#92400e',
    bgTint: '#fef3c7',
    tagLabel: '木质精油',
  },

  // 小家电（3件，各不重样）
  {
    name: '暖黄柔光无线充电床头台灯',
    category: '小家电',
    shopName: '栖云家居馆',
    price: 129.0,
    soldCount: 2430,
    description: '三档触摸调光不刺眼，底座自带手机无线充电位，夜读刚好。',
    shape: 'lamp',
    imageUrl: '/src/assets/images/shop_warm_bedside_lamp_1796701217247.jpg',
    accentColor: '#b45309',
    bgTint: '#fef3c7',
    tagLabel: '柔光伴读',
    hot: true,
  },
  {
    name: '奶油手冲细嘴恒温电热水壶',
    category: '小家电',
    shopName: '极简小家电馆',
    price: 158.0,
    soldCount: 2340,
    description: '800ml 304不锈钢内胆配45℃-100℃精准控温底座，早起泡手冲咖啡或热茶顺手好用。',
    shape: 'lamp',
    imageUrl: '/src/assets/images/shop_clean_kettle_1797059523990.jpg',
    accentColor: '#78350f',
    bgTint: '#fffbeb',
    tagLabel: '控温水壶',
    featured: true,
  },
  {
    name: '豆沙绿静音桌面迷你充电小风扇',
    category: '小家电',
    shopName: '山野露营生活馆',
    price: 78.0,
    soldCount: 1570,
    description: '三档柔风无刷静音电机，Type-C 快充便携小巧，书桌办公或露营乘凉都顺手。',
    shape: 'lamp',
    imageUrl: '/assets/shop_extra/item_04.jpg',
    accentColor: '#4d7c5b',
    bgTint: '#ecfdf5',
    tagLabel: '静音小扇',
  },

  // 网络游戏（3件，各不重样）
  {
    name: '雾面棱镜彩虹折射亚克力镇纸块',
    category: '网络游戏',
    shopName: '极简数码屋',
    price: 68.0,
    soldCount: 2840,
    description: '高透光学亚克力切角打磨，阳光与桌搭灯带穿过时会在桌面落下一道柔和彩虹。',
    shape: 'camera',
    imageUrl: '/assets/shop_extra/item_05.jpg',
    accentColor: '#334155',
    bgTint: '#f1f5f9',
    tagLabel: '桌搭光影',
    hot: true,
  },
  {
    name: '双模无线震动体感游戏手柄',
    category: '网络游戏',
    shopName: '星轨电玩社',
    price: 189.0,
    soldCount: 3420,
    description: '霍尔线性扳机配细腻双马达震动，连PC、Switch和手机开黑超顺手。',
    shape: 'camera',
    imageUrl: '/src/assets/images/shop_clean_controller_1797059538466.jpg',
    accentColor: '#1e293b',
    bgTint: '#f1f5f9',
    tagLabel: '游戏手柄',
    featured: true,
    hot: true,
  },
  {
    name: '75配列铝合金热插拔机械键盘',
    category: '网络游戏',
    shopName: '星轨电玩社',
    price: 259.0,
    soldCount: 2230,
    description: 'Gasket结构吸音棉配线雕银轴与PBT双色键帽，打字连招手感扎实又安静。',
    shape: 'camera',
    imageUrl: '/src/assets/images/shop_clean_keyboard_1797059539199.jpg',
    accentColor: '#334155',
    bgTint: '#f1f5f9',
    tagLabel: 'Gasket键盘',
  },

  // 游戏公仔（2件，无重叠物品）
  {
    name: '星际小猫宇航员桌面潮玩手办',
    category: '游戏公仔',
    shopName: '软糖玩偶屋',
    price: 118.0,
    soldCount: 2890,
    description: '哑光乙烯基质感Q版宇航服小猫摆件，摆在显示器底座或书架旁很有陪伴感。',
    shape: 'pillow',
    imageUrl: '/src/assets/images/shop_clean_figure_1797059539630.jpg',
    accentColor: '#334155',
    bgTint: '#f1f5f9',
    tagLabel: '潮流手办',
    featured: true,
  },
  {
    name: '奶油垂耳安抚兔毛绒抱偶 42cm',
    category: '游戏公仔',
    shopName: '软糖玩偶屋',
    price: 92.0,
    soldCount: 3420,
    description: '超软米白獭兔毛长垂耳抱偶，填充云朵PP棉不掉毛，陪伴睡前好梦。',
    shape: 'pillow',
    imageUrl: '/src/assets/images/icon_ins_bunny_plush_1796634932864.jpg',
    accentColor: '#92400e',
    bgTint: '#fef3c7',
    tagLabel: '垂耳安抚兔',
  },

  // 家具家居（3件，各不重样）
  {
    name: '精梳纯棉抱枕靠垫（灰蓝格）',
    category: '家具家居',
    shopName: '栖云家居馆',
    price: 49.0,
    soldCount: 3110,
    description: '水洗棉外套可拆洗，抱在怀里看手机或垫在腰后软绵绵的。',
    shape: 'pillow',
    imageUrl: '/assets/shop/shop_linen_pillow.jpg',
    accentColor: '#475569',
    bgTint: '#f1f5f9',
    tagLabel: '软糯靠枕',
  },
  {
    name: '竖纹骨瓷银边下午茶咖啡杯碟',
    category: '家具家居',
    shopName: '栖云家居馆',
    price: 72.0,
    soldCount: 4280,
    description: '细腻高透白瓷釉下竖棱纹理搭配银边描线，配同款小托碟泡红茶或美式极有格调。',
    shape: 'mug',
    imageUrl: '/src/assets/images/icon_still_porcelain_cup_1796446951279.jpg',
    accentColor: '#52525b',
    bgTint: '#f5f5f4',
    tagLabel: '骨瓷杯碟',
    featured: true,
  },
  {
    name: '珊瑚绒防滑加厚居家拖鞋',
    category: '家具家居',
    shopName: '暖阳织物家居社',
    price: 34.0,
    soldCount: 3740,
    description: '柔软长绒包裹双脚，回弹EVA静音鞋底踩木地板不打扰人。',
    shape: 'shoe',
    imageUrl: '/assets/shop/shop_plush_slippers.jpg',
    accentColor: '#57534e',
    bgTint: '#f5f5f4',
    tagLabel: '室内保暖',
  },

  // 美妆服饰（7件，严格不重款不重色）
  {
    name: '乳木果保湿修护润手霜 50g',
    category: '美妆服饰',
    shopName: '澄澈护理社',
    price: 38.0,
    soldCount: 5490,
    description: '金属软管一抹化水快速吸收不粘手机屏幕，冬天预防指缘倒刺起皮。',
    shape: 'cream',
    imageUrl: '/src/assets/images/shop_clean_handcream_1797059538868.jpg',
    accentColor: '#52525b',
    bgTint: '#f4f4f5',
    tagLabel: '随身护手',
    hot: true,
  },
  {
    name: '乌龙桃杏丝绒哑光唇膏 #04',
    category: '美妆服饰',
    shopName: '素色美妆屋',
    price: 79.0,
    soldCount: 3320,
    description: '磨砂黑管配温柔低饱和肉桂豆沙色调，素颜薄涂显气色不拔干。',
    shape: 'lipstick',
    imageUrl: '/src/assets/images/shop_clean_lipstick_1797059538512.jpg',
    accentColor: '#991b1b',
    bgTint: '#fff1f2',
    tagLabel: '显白豆沙',
  },
  {
    name: '立领防风垂感黑色短外套',
    category: '美妆服饰',
    shopName: '梧桐衣橱店',
    price: 219.0,
    soldCount: 1890,
    description: '挺括抗皱西装混纺面料，内搭白T利落显肩线，春秋换季刚好穿。',
    shape: 'jacket',
    imageUrl: '/assets/shop/shop_dark_coat.jpg',
    accentColor: '#18181b',
    bgTint: '#f4f4f5',
    tagLabel: '百搭外套',
    featured: true,
  },
  {
    name: '软牛皮极简通勤单肩托特包',
    category: '美妆服饰',
    shopName: '素皮手工社',
    price: 258.0,
    soldCount: 1420,
    description: '包身轻盈不勒肩，装得下折叠伞、水杯与充电宝。',
    shape: 'bag',
    imageUrl: '/assets/shop/shop_leather_tote.jpg',
    accentColor: '#78350f',
    bgTint: '#fef3c7',
    tagLabel: '通勤百搭',
  },
  {
    name: '双面羊羔绒保暖围巾（燕麦色）',
    category: '美妆服饰',
    shopName: '梧桐衣橱店',
    price: 68.0,
    soldCount: 4120,
    description: '软糯不掉毛，冷风天绕脖子上像埋进云朵里，配大衣很温柔。',
    shape: 'pillow',
    imageUrl: '/assets/shop/shop_oatmeal_scarf.jpg',
    accentColor: '#92400e',
    bgTint: '#fffbeb',
    tagLabel: '围巾保暖',
    hot: true,
  },
  {
    name: '重磅纯棉宽松居家睡衣两件套',
    category: '美妆服饰',
    shopName: '暖阳织物家居社',
    price: 118.0,
    soldCount: 3580,
    description: '100%水洗精梳棉透气吸汗，藏青条纹在家懒散穿着最舒服。',
    shape: 'jacket',
    imageUrl: '/assets/shop/shop_navy_pajamas.jpg',
    accentColor: '#312e81',
    bgTint: '#eef2ff',
    tagLabel: '软棉家居',
  },
  {
    name: '复古哑光小牛皮乐福鞋',
    category: '美妆服饰',
    shopName: '素皮手工社',
    price: 249.0,
    soldCount: 1640,
    description: '柔韧头层牛皮鞋面搭配防滑橡胶跟底，久走不磨脚。',
    shape: 'shoe',
    imageUrl: '/src/assets/images/shop_clean_loafers_1797059540275.jpg',
    accentColor: '#27272a',
    bgTint: '#f4f4f5',
    tagLabel: '经典皮鞋',
  },

  // 数码轻奢（6件，各自独立品类）
  {
    name: '10000mAh 自带线轻薄充电宝',
    category: '数码轻奢',
    shopName: '极简数码屋',
    price: 119.0,
    soldCount: 5230,
    description: '22.5W快充自带Type-C线，放进小包里出门再也不焦虑电量。',
    shape: 'headphone',
    imageUrl: '/assets/shop/shop_powerbank.jpg',
    accentColor: '#1e293b',
    bgTint: '#e2e8f0',
    tagLabel: '快充必备',
    hot: true,
  },
  {
    name: '主动降噪头戴式蓝牙耳机（炭黑）',
    category: '数码轻奢',
    shopName: '极简数码屋',
    price: 259.0,
    soldCount: 3180,
    description: '哑光蛋白皮耳罩久戴不夹耳，通话抗风噪清晰，连麦听歌都很沉浸。',
    shape: 'headphone',
    imageUrl: '/src/assets/images/shop_clean_headphones_1797059539254.jpg',
    accentColor: '#0f172a',
    bgTint: '#f1f5f9',
    tagLabel: '降噪连麦',
    hot: true,
  },
  {
    name: '复古一次性胶片相机（含底片）',
    category: '数码轻奢',
    shopName: '复古暗房冲印社',
    price: 89.0,
    soldCount: 2640,
    description: '内置闪光灯随手按快门即可，适合一起出门散步定格胶片感瞬间。',
    shape: 'camera',
    imageUrl: '/src/assets/images/shop_film_camera_alone_1796701219103.jpg',
    accentColor: '#3f3f46',
    bgTint: '#f4f4f5',
    tagLabel: '纪念胶片',
  },
  {
    name: '冷杉薄荷木质中性香水 50ml',
    category: '数码轻奢',
    shopName: 'Atelier 银匠铺',
    price: 560.0,
    soldCount: 840,
    description: '前调微凉碎冰薄荷，中后调缓缓散开沉静冷杉雪松，像他衣领的气息。',
    shape: 'perfume',
    imageUrl: '/src/assets/images/shop_cedar_perfume_alone_1796701218735.jpg',
    accentColor: '#1e1b4b',
    bgTint: '#eef2ff',
    tagLabel: '定制香调',
  },
  {
    name: '罗马刻度镀银复古机械怀表',
    category: '数码轻奢',
    shopName: 'Chrono 时计馆',
    price: 680.0,
    soldCount: 360,
    description: '做旧镀银表壳配经典小三针罗马刻度盘与黑色绸缎系带，收藏与送礼皆具仪式感。',
    shape: 'watch',
    imageUrl: '/src/assets/images/icon_still_watch_cross_1796446949631.jpg',
    accentColor: '#27272a',
    bgTint: '#e4e4e7',
    tagLabel: '复古怀表',
  },
  {
    name: '925银细链锁骨吊坠礼盒',
    category: '数码轻奢',
    shopName: 'Atelier 银匠铺',
    price: 420.0,
    soldCount: 530,
    description: '低敏纯银极简几何吊坠，配黑色丝绒盒与手写心意小卡。',
    shape: 'ring',
    imageUrl: '/src/assets/images/icon_photo_silver_jewelry_1796446274988.jpg',
    accentColor: '#3f3f46',
    bgTint: '#f4f4f5',
    tagLabel: '纪念礼物',
  },
];

const RAW_CATALOG: RawProductSeed[] = [...PHOTO_PRODUCTS];

export const SHOP_CATALOG: ShopProduct[] = RAW_CATALOG.map((item, idx) => ({
  id: `prod_${idx + 1}`,
  name: item.name,
  category: item.category,
  shopName: item.shopName,
  price: item.price,
  soldCount: item.soldCount,
  description: item.description,
  shape: item.shape,
  imageUrl: item.imageUrl,
  accentColor: item.accentColor,
  bgTint: item.bgTint,
  tagLabel: item.tagLabel,
  featured: item.featured,
  hot: item.hot,
}));

const SHOP_CYCLE_SHOP_RENAMES: Array<Record<string, string>> = [
  {},
  {
    '鲜果小站': '晨雾果园直采社',
    '24h 便利店': '路口夜灯百货亭',
    '生活家严选': '素居织物研究所',
    '澄澈护理社': '林间草本护理坊',
    '墨迹手账文具社': '灰纸格书写商店',
    '山野露营生活馆': '松风户外装备铺',
    '日常杂货铺': '街角好物补给屋',
    '旧街文具室': '钢笔与木纹杂货铺',
    '气泡微醺铺': '苏打冰萃饮品局',
    '北街便利店': '晚归火机小卖部',
    '栖云家居馆': '窗台暖光家饰社',
    '极简小家电馆': '桌面白电设计室',
    '极简数码屋': '银灰外设实验室',
    '星轨电玩社': '手柄与轴体俱乐部',
    '软糖玩偶屋': '棉团毛绒抱偶店',
    '暖阳织物家居社': '被窝棉麻织造社',
    '素色美妆屋': '轻雾持妆买手店',
    '梧桐衣橱店': '灰调风衣裁剪室',
    '素皮手工社': '植鞣皮具工坊',
    '复古暗房冲印社': '银盐定格胶片社',
    '光影小站': '旁轴机械相机行',
    'Atelier 银匠铺': '冷银手作饰品室',
    'Chrono 时计馆': '古董表盘收藏馆',
  },
  {
    '鲜果小站': '冷链初熟水果行',
    '24h 便利店': '凌晨补给小商店',
    '生活家严选': '长绒绵软百货社',
    '澄澈护理社': '山泉保湿实验室',
    '墨迹手账文具社': '印章纸胶带集合店',
    '山野露营生活馆': '苔原露营行囊馆',
    '日常杂货铺': '慢生活日常用品社',
    '旧街文具室': '胡桃木桌面书房店',
    '气泡微醺铺': '微泡特调冰饮社',
    '北街便利店': '复古火石藏品铺',
    '栖云家居馆': '骨瓷暖灯居家店',
    '极简小家电馆': '静音家电优选馆',
    '极简数码屋': '快充线材数码坊',
    '星轨电玩社': '客制化键盘主机社',
    '软糖玩偶屋': '软绒安抚兔玩具店',
    '暖阳织物家居社': '晴天晾晒床品屋',
    '素色美妆屋': '低饱和彩妆选品店',
    '梧桐衣橱店': '羊毛围巾大衣橱',
    '素皮手工社': '手工托特皮包社',
    '复古暗房冲印社': '黑白相纸暗房铺',
    '光影小站': '定焦街头摄影站',
    'Atelier 银匠铺': '雪松香氛银饰社',
    'Chrono 时计馆': '机械怀表时计行',
  },
];

const SHOP_CYCLE_PRODUCT_PREFIXES = ['', '严选·', '当季·', '人气·'];

export function getShopCatalogForCycle(cycle = 0): ShopProduct[] {
  const safeCycle = Math.max(0, Math.floor(cycle));
  if (safeCycle === 0) return SHOP_CATALOG;
  const renameMap = SHOP_CYCLE_SHOP_RENAMES[safeCycle % SHOP_CYCLE_SHOP_RENAMES.length] || {};
  const shift = (safeCycle * 7) % SHOP_CATALOG.length;
  const rotated = [...SHOP_CATALOG.slice(shift), ...SHOP_CATALOG.slice(0, shift)];
  const prefix = SHOP_CYCLE_PRODUCT_PREFIXES[safeCycle % SHOP_CYCLE_PRODUCT_PREFIXES.length];

  return rotated.map((item, idx) => ({
    ...item,
    shopName: renameMap[item.shopName] || item.shopName,
    name: idx % 3 === 0 && prefix ? `${prefix}${item.name}` : item.name,
    price: Number(Math.max(5, item.price + (((safeCycle + idx) % 5) - 2)).toFixed(2)),
    soldCount: Math.max(120, item.soldCount + ((safeCycle * 137 + idx * 43) % 900)),
  }));
}

export function pickMallGiftForUser(
  queryOrReason?: string,
  _weather?: WeatherSnapshot,
  excludeProductIds: string[] = []
): ShopProduct {
  const excludeSet = new Set(excludeProductIds.filter(Boolean));
  const giftablePool = SHOP_CATALOG.filter((p) => p.category !== '生鲜食材');
  const unboughtPool = giftablePool.filter((p) => !excludeSet.has(p.id));
  const candidateBase = unboughtPool.length > 0 ? unboughtPool : giftablePool;

  const q = (queryOrReason || '').trim().toLowerCase();
  if (q) {
    const matchFromBase = candidateBase.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.tagLabel && p.tagLabel.toLowerCase().includes(q)) ||
        q.includes(p.name.toLowerCase())
    );
    if (matchFromBase.length > 0) {
      return matchFromBase[Math.floor(Math.random() * matchFromBase.length)];
    }

    // If the user explicitly asked for a specific item that was bought very recently, check full non-ingredient pool
    const matchFromAll = giftablePool.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.tagLabel && p.tagLabel.toLowerCase().includes(q)) ||
        q.includes(p.name.toLowerCase())
    );
    if (matchFromAll.length > 0 && excludeSet.size < 4) {
      return matchFromAll[Math.floor(Math.random() * matchFromAll.length)];
    }
  }

  // Pick diversely across categories so Load does not repeatedly buy the exact same few items
  const recentCategories = new Set(
    SHOP_CATALOG.filter((p) => excludeProductIds.slice(0, 3).includes(p.id)).map((p) => p.category)
  );
  const freshCategoryPool = candidateBase.filter((p) => !recentCategories.has(p.category));
  const finalPool = freshCategoryPool.length > 0 ? freshCategoryPool : candidateBase;
  return finalPool[Math.floor(Math.random() * finalPool.length)] || SHOP_CATALOG[0];
}

export const FICTIONAL_DISTRICT_POOL = [
  '雾港北区梧桐旧街17号',
  '南城银杏区静谧路402号',
  '圣安德鲁学园东侧3号',
  '半山林荫道19号',
  '钟楼广场暮光巷8号',
  '汐风海湾3号',
  '白昼车站星砂商业街88号',
];

export const DEFAULT_SHOP_ADDRESSES: ShopAddress[] = [
  {
    id: 'addr_default_1',
    recipient: '用户',
    phone: '138****0419',
    districtName: '半山林荫道19号',
    streetDetail: '',
    mapSeed: 104,
    isDefault: true,
  },
  {
    id: 'addr_default_2',
    recipient: 'Load',
    phone: '139****0001',
    districtName: '圣安德鲁学园1号',
    streetDetail: '',
    mapSeed: 207,
  },
];

export interface ShopFunAvatarMeta {
  avatarUrl: string;
  moodTag: string;
  bgTint: string;
}

const makeEmblemAvatar = (svgBody: string) =>
  `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">${svgBody}</svg>`
  )}`;

const BAUHAUS_DIAL_AVATAR = makeEmblemAvatar(
  `<rect width="120" height="120" fill="#F4F1EA"/><circle cx="60" cy="60" r="44" fill="#1D4ED8"/><circle cx="60" cy="60" r="28" fill="#F4F1EA"/><path d="M60 16 A44 44 0 0 1 104 60 L60 60 Z" fill="#F59E0B"/><circle cx="60" cy="60" r="10" fill="#18181B"/><line x1="60" y1="60" x2="84" y2="36" stroke="#18181B" stroke-width="4" stroke-linecap="round"/>`
);

const ATELIER_SEAL_AVATAR = makeEmblemAvatar(
  `<rect width="120" height="120" fill="#141417"/><circle cx="60" cy="60" r="46" fill="none" stroke="#E4E4E7" stroke-width="1.4" stroke-dasharray="3 3"/><text x="53" y="75" font-family="Georgia, serif" font-size="48" font-style="italic" fill="#FAFAFA" text-anchor="middle">A</text><path d="M84 32 L86.8 40.2 L95 43 L86.8 45.8 L84 54 L81.2 45.8 L73 43 L81.2 40.2 Z" fill="#E4E4E7"/>`
);

const SHOP_FUN_AVATAR_POOL: string[] = [
  '/src/assets/images/shop_riso_sunface_1796996775307.jpg',
  '/src/assets/images/shop_neon_moon_sign_1796996778563.jpg',
  '/src/assets/images/shop_film_daisy_portrait_1796996777631.jpg',
  '/src/assets/images/icon_ins_white_window_1796634932582.jpg',
  '/src/assets/images/shop_ink_doodle_sketch_1796996775839.jpg',
  '/src/assets/images/checkin_vn_park_bench_1796817836759.jpg',
  '/src/assets/images/shop_y2k_mini_tv_1796996778235.jpg',
  '/assets/shop_avatars/avatar_04.jpg',
  '/src/assets/images/moment_vn_seaside_pier_1796817837665.jpg',
  '/assets/shop_avatars/avatar_01.jpg',
  '/src/assets/images/painterly_living_room_1796838321842.jpg',
  BAUHAUS_DIAL_AVATAR,
  '/src/assets/images/checkin_vn_arcade_alley_1796817837588.jpg',
  '/src/assets/images/shop_pixel_arcade_bot_1796996776107.jpg',
  '/assets/shop_avatars/avatar_09.jpg',
  '/src/assets/images/watercolor_bedroom_daylight_1796826401521.jpg',
  '/src/assets/images/icon_still_eye_polaroid_1796446950239.jpg',
  '/src/assets/images/secret_bg_slope_vn_1796817835892.jpg',
  '/assets/shop_avatars/avatar_07.jpg',
  '/src/assets/images/manga_checkin_rain_1796545414876.jpg',
  '/src/assets/images/emptybox_checkin_sky_1796631041346.jpg',
  ATELIER_SEAL_AVATAR,
  '/src/assets/images/icon_photo_night_sky_1796446275993.jpg',
];

const SHOP_FUN_AVATAR_MAP: Record<string, ShopFunAvatarMeta> = {
  '鲜果小站': { avatarUrl: SHOP_FUN_AVATAR_POOL[0], moodTag: '孔版眨眼日', bgTint: '#fef3c7' },
  '24h 便利店': { avatarUrl: SHOP_FUN_AVATAR_POOL[1], moodTag: '巷口弯月灯', bgTint: '#1f2937' },
  '生活家严选': { avatarUrl: SHOP_FUN_AVATAR_POOL[2], moodTag: '雏菊胶片君', bgTint: '#dbeafe' },
  '澄澈护理社': { avatarUrl: SHOP_FUN_AVATAR_POOL[3], moodTag: '晨光白窗', bgTint: '#f4f4f5' },
  '墨迹手账文具社': { avatarUrl: SHOP_FUN_AVATAR_POOL[4], moodTag: '墨水涂鸦人', bgTint: '#fef9c3' },
  '山野露营生活馆': { avatarUrl: SHOP_FUN_AVATAR_POOL[5], moodTag: '林荫长椅', bgTint: '#dcfce7' },
  '日常杂货铺': { avatarUrl: SHOP_FUN_AVATAR_POOL[6], moodTag: '迷你信号机', bgTint: '#ede9fe' },
  '旧街文具室': { avatarUrl: SHOP_FUN_AVATAR_POOL[7], moodTag: '羊毛毡幽灵', bgTint: '#f5f5f4' },
  '气泡微醺铺': { avatarUrl: SHOP_FUN_AVATAR_POOL[8], moodTag: '栈桥日落', bgTint: '#ffedd5' },
  '北街便利店': { avatarUrl: SHOP_FUN_AVATAR_POOL[9], moodTag: '墨镜酷橘', bgTint: '#fde68a' },
  '栖云家居馆': { avatarUrl: SHOP_FUN_AVATAR_POOL[10], moodTag: '油画午后', bgTint: '#e7e5e4' },
  '极简小家电馆': { avatarUrl: SHOP_FUN_AVATAR_POOL[11], moodTag: '包豪斯旋钮', bgTint: '#e0e7ff' },
  '极简数码屋': { avatarUrl: SHOP_FUN_AVATAR_POOL[12], moodTag: '霓虹街角', bgTint: '#cffafe' },
  '星轨电玩社': { avatarUrl: SHOP_FUN_AVATAR_POOL[13], moodTag: '像素街机仔', bgTint: '#e0e7ff' },
  '软糖玩偶屋': { avatarUrl: SHOP_FUN_AVATAR_POOL[14], moodTag: '玻璃笑脸花', bgTint: '#e0f2fe' },
  '暖阳织物家居社': { avatarUrl: SHOP_FUN_AVATAR_POOL[15], moodTag: '水彩日光房', bgTint: '#fef3c7' },
  '素色美妆屋': { avatarUrl: SHOP_FUN_AVATAR_POOL[16], moodTag: '复古拍立得', bgTint: '#e4e4e7' },
  '梧桐衣橱店': { avatarUrl: SHOP_FUN_AVATAR_POOL[17], moodTag: '暮色坡道', bgTint: '#fed7aa' },
  '素皮手工社': { avatarUrl: SHOP_FUN_AVATAR_POOL[18], moodTag: '青苔小陶蛙', bgTint: '#d1fae5' },
  '复古暗房冲印社': { avatarUrl: SHOP_FUN_AVATAR_POOL[19], moodTag: '黑白雨夜格', bgTint: '#d4d4d8' },
  '光影小站': { avatarUrl: SHOP_FUN_AVATAR_POOL[20], moodTag: '晴空云海', bgTint: '#bae6fd' },
  'Atelier 银匠铺': { avatarUrl: SHOP_FUN_AVATAR_POOL[21], moodTag: '暗银印章', bgTint: '#27272a' },
  'Chrono 时计馆': { avatarUrl: SHOP_FUN_AVATAR_POOL[22], moodTag: '深空星幕', bgTint: '#cbd5e1' },
};

export function getShopFunAvatar(shopName: string): ShopFunAvatarMeta {
  const direct = SHOP_FUN_AVATAR_MAP[shopName];
  if (direct) return direct;
  const hash = Array.from(shopName || 'shop').reduce((acc, ch) => acc + ch.charCodeAt(0) * 17, 0);
  return {
    avatarUrl: SHOP_FUN_AVATAR_POOL[hash % SHOP_FUN_AVATAR_POOL.length],
    moodTag: '趣味店长',
    bgTint: '#f4f4f5',
  };
}

