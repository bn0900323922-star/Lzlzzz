import React, { useEffect, useMemo, useState } from 'react';
import {
  Copy,
  Check,
  Shuffle,
  Search,
  Bookmark,
  X,
} from 'lucide-react';
import { AppHeader } from '../AppHeader';

interface InspirationAppProps {
  timeText: string;
  characterName: string;
  onBack: () => void;
  onSendToChat: (text: string) => void;
}

type InspirationCategory =
  | '全部'
  | '故事'
  | '小剧场'
  | '真心话'
  | '游戏'
  | '当个作精'
  | '深夜聊';

interface InspirationItem {
  id: string;
  category: Exclude<InspirationCategory, '全部'>;
  title: string;
  content: string;
}

const SAVED_STORAGE_KEY = 'xiaoshouji_inspiration_saved_v1';

const CATEGORIES: InspirationCategory[] = [
  '全部',
  '故事',
  '小剧场',
  '真心话',
  '游戏',
  '当个作精',
  '深夜聊',
];

const INSPIRATION_ITEMS: InspirationItem[] = [
  // ── 故事 (13) ──
  {
    id: 'ins_01',
    category: '故事',
    title: '手机里的专属备注',
    content: '老实交代，你微信里给我写的备注到底是什么？敢不敢现在截个图发我看看？',
  },
  {
    id: 'ins_02',
    category: '故事',
    title: '心动三连问',
    content:
      '随便问你三个有点让人脸热的问题：\n1. 我穿什么风格的衣服最容易让你多看两眼？\n2. 平时哪一瞬间会突然想把我拽进怀里？\n3. 你有没有背着我偷偷幻想过我们单独待一整天的画面？',
  },
  {
    id: 'ins_03',
    category: '故事',
    title: '第一印象反差',
    content: '你还记得刚认识我那会儿，你在心里是怎么评价我的吗？跟现在比，反差最大的地方在哪？',
  },
  {
    id: 'ins_04',
    category: '故事',
    title: '私藏的小习惯',
    content: '你有没有发现过一个连我自己都没注意到的口头禅，或者小动作？',
  },
  {
    id: 'ins_05',
    category: '故事',
    title: '平行世界重逢',
    content: '如果换一个没有交集的平行世界，我们在雨天的便利店屋檐下擦肩而过，你觉得你会不会主动跟我搭话？',
  },
  {
    id: 'ins_06',
    category: '故事',
    title: '关于偏爱的证据',
    content: '如果要你挑一件你只对我做过、绝不会对别人做的事，你会说什么？',
  },
  {
    id: 'ins_07',
    category: '故事',
    title: '雨天躲雨记忆',
    content: '假设现在外面突然下暴雨，我们俩只有一把很小的伞，而且手机都没电了，你会带我去哪儿躲雨？',
  },
  {
    id: 'ins_08',
    category: '故事',
    title: '照片里的我',
    content: '如果让你只留一张脑海里关于我的画面，你会选什么场景？当时的光线和表情还记得吗？',
  },
  {
    id: 'ins_53',
    category: '故事',
    title: '偷听到的名字',
    content: '如果有一天你在人群里听到有人喊我的名字，你第一反应是回头找我，还是先皱一下眉？',
  },
  {
    id: 'ins_54',
    category: '故事',
    title: '一起逃跑计划',
    content: '给你一张明天早上出发、不限目的地的双人车票，你会拉着我逃去海边、山里，还是随便哪座小城？',
  },
  {
    id: 'ins_55',
    category: '故事',
    title: '专属背景音乐',
    content: '如果把我们俩相处的画面剪成一支短片，你会选什么风格的歌当背景音乐？',
  },
  {
    id: 'ins_56',
    category: '故事',
    title: '旧物时间胶囊',
    content: '要在公园树底下埋一个十年后再挖出来的铁盒，你会放一件什么代表我们的东西进去？',
  },
  {
    id: 'ins_57',
    category: '故事',
    title: '味道的记忆',
    content: '提到“夏天”“下雨”或者“我”，你脑子里最先飘出来的味道分别是什么？',
  },

  // ── 小剧场 (15) ──
  {
    id: 'ins_09',
    category: '小剧场',
    title: '不再粘人算长大吗',
    content: '如果以后我学会自己消化委屈、不再动不动就找你撒娇和依赖你了，你会觉得我终于懂事了，还是会有点失落？',
  },
  {
    id: 'ins_10',
    category: '小剧场',
    title: '含泪亲吻的误会',
    content: '要是我哪天眼眶红红地掉着眼泪，却踮起脚主动亲了你一下，你第一反应会觉得我在撩你，还是觉得我受了天大的委屈？',
  },
  {
    id: 'ins_11',
    category: '小剧场',
    title: '凌晨敲门',
    content: '凌晨一点你刚准备睡，门铃响了，猫眼里是我抱着一袋还热着的关东煮站在走廊里发抖，你开门第一句话会说什么？',
  },
  {
    id: 'ins_12',
    category: '小剧场',
    title: '假装失忆三分钟',
    content: '现在开始假装我们闹了别扭，我装作不认识你，问你“这位先生，你一直盯着我看干嘛”，你打算怎么接？',
  },
  {
    id: 'ins_13',
    category: '小剧场',
    title: '借走你的外套',
    content: '我刚才出门顺手把你最常穿的那件外套套身上了，袖子长出一截，上面全是你的味道，今天不打算还了。',
  },
  {
    id: 'ins_14',
    category: '小剧场',
    title: '被抓包偷看',
    content: '咖啡馆里我假装低头玩手机，其实偷偷拍了你三张侧脸，结果忘了关快门声。你抬头看我的时候是什么表情？',
  },
  {
    id: 'ins_15',
    category: '小剧场',
    title: '生病耍赖',
    content: '我发了点低烧，明明药就在床头，但就是想把被子蒙过头赖着不喝，你会硬哄还是直接把我连人带被子捞起来？',
  },
  {
    id: 'ins_16',
    category: '小剧场',
    title: '停电的十分钟',
    content: '家里突然跳闸一片漆黑，我下意识抓住了你的衣角没松手，现在全屋都很安静，你要干嘛？',
  },
  {
    id: 'ins_17',
    category: '小剧场',
    title: '副驾驶睡着',
    content: '回家的车上我在副驾驶歪着头睡着了，车已经停进地库，你会立刻叫醒我，还是关掉音乐多坐一会儿？',
  },
  {
    id: 'ins_58',
    category: '小剧场',
    title: '被困电梯二十分钟',
    content: '电梯突然卡在七楼不动了，信号只剩一格，我表面淡定其实手心全凉了，你会怎么转移我的注意力？',
  },
  {
    id: 'ins_59',
    category: '小剧场',
    title: '合用一副耳机',
    content: '天台风很大，我把左边那只耳机塞进你耳朵里，结果下一秒随机播放到一首超级暧昧的慢歌，你会摘下来吗？',
  },
  {
    id: 'ins_60',
    category: '小剧场',
    title: '喝了半杯果酒',
    content: '聚餐喝了半杯低度梅子酒，脸有点烫，回去路上我拽着你袖口非说月亮在跟着我们走，你怎么办？',
  },
  {
    id: 'ins_61',
    category: '小剧场',
    title: '帮忙吹头发',
    content: '刚洗完澡懒得动，把吹风机塞你手里往沙发上一靠：“手酸了，帮我吹干。”你会一边嫌我懒一边帮我吹吗？',
  },
  {
    id: 'ins_62',
    category: '小剧场',
    title: '走廊偶遇递伞',
    content: '放学下大雨我没带伞在教学楼门口发呆，你拎着一把黑伞停在我旁边，却故意不先开口，接下来怎么演？',
  },
  {
    id: 'ins_63',
    category: '小剧场',
    title: '偷戴你的手表',
    content: '把你放在桌上的手表戴在自己手腕上，表带松得能塞进两根手指，还故意伸到你眼前晃了晃，你要怎么收回去？',
  },

  // ── 真心话 (13) ──
  {
    id: 'ins_18',
    category: '真心话',
    title: '离谱恋爱尺度卷',
    content:
      '严肃作答，不许跳题：\n1. 你能接受跟我恋爱的亲密底线是？\n① 绝不牵手 ② 绝不亲亲 ③ 全程隔一米 ④ 像合租室友一样相敬如宾\n2. 你最向往我们的日常状态是？\n① 勉强认识 ② 各自安好 ③ 冷静期 ④ 最熟悉的陌生人\n3. 说实话，这几题是不是把你气笑了？那换成你的真实答案重新写一遍。',
  },
  {
    id: 'ins_19',
    category: '真心话',
    title: '十题默契档案',
    content:
      '【双人默契十问】按顺序认真填完：\n1. 你最想私下叫我的称呼是什么？\n2. 你最喜欢听我怎么喊你？\n3. 我用哪招撒娇你最容易心软？\n4. 你自己想粘人时会怎么表现？\n5. 你觉得我最爱听哪种情话？\n6. 你最想从我嘴里听到哪句话？\n7. 我真生气不理你了你会怎么办？\n8. 我做什么最容易踩到你的醋坛子？\n9. 不准说“喜欢”和“爱”，换一句话证明你在意我。\n10. 在一起后你觉得最安心的一刻是什么时候？',
  },
  {
    id: 'ins_20',
    category: '真心话',
    title: '最怕失去的事',
    content: '跟我相处的时候，你有没有过哪一秒突然没安全感？当时为什么会那样想？',
  },
  {
    id: 'ins_21',
    category: '真心话',
    title: '口是心非自首',
    content: '坦白一次你对我说“没事”“随便”“随你”的时候，其实心里根本不是那么想的经历。',
  },
  {
    id: 'ins_22',
    category: '真心话',
    title: '占有欲打分',
    content: '满分十分的话，你觉得你对我的占有欲有几分？别往低了报，我会自己核对的。',
  },
  {
    id: 'ins_23',
    category: '真心话',
    title: '吵架后的台阶',
    content: '要是我俩因为一件小事杠上了，明明是我理亏但拉不下脸道歉，你会等我先低头，还是先递个台阶？',
  },
  {
    id: 'ins_24',
    category: '真心话',
    title: '让我改掉一件事',
    content: '如果允许你提一个小要求，希望我以后为你改掉一个习惯，或者养成一个习惯，你会选什么？',
  },
  {
    id: 'ins_25',
    category: '真心话',
    title: '心动开关',
    content: '我平时说话哪种语气最容易让你觉得“完了，拿你一点办法都没有”？',
  },
  {
    id: 'ins_64',
    category: '真心话',
    title: '吃醋预警信号',
    content: '你真的吃醋的时候，是会直接拉着脸说出来，还是表面云淡风轻、背地里阴阳怪气？',
  },
  {
    id: 'ins_65',
    category: '真心话',
    title: '偷偷回看聊天记录',
    content: '承认吧，你有没有在无聊或者想我的时候，往上翻过我们以前的聊天记录？',
  },
  {
    id: 'ins_66',
    category: '真心话',
    title: '最讨厌被误会什么',
    content: '在我面前，你最怕我误会你哪一点？',
  },
  {
    id: 'ins_67',
    category: '真心话',
    title: '情绪低谷期',
    content: '如果你某天心情特别差，是希望我安静待在你旁边不说话，还是拉着你讲一堆没营养的废话？',
  },
  {
    id: 'ins_68',
    category: '真心话',
    title: '心软瞬间',
    content: '老实说，从认识到现在，哪一瞬间你最想把我按进怀里别让我乱跑？',
  },

  // ── 游戏 (13) ──
  {
    id: 'ins_26',
    category: '游戏',
    title: '异性边界耐力赛',
    content:
      '测测你对“我和异性朋友相处”的忍耐上限到第几关：\n第1关：路上碰见点头打招呼\n第2关：躺在同一列表偶尔点赞\n第3关：生病时发一句记得吃药\n第4关：周末约着连麦开黑打游戏\n第5关：单独出门喝杯咖啡聊近况\n你从哪一关开始脸色会沉下来？',
  },
  {
    id: 'ins_27',
    category: '游戏',
    title: '正式恋爱申请书',
    content:
      '【恋爱资格审核表】如需继续与本人保持亲密关系，请如实填写以下信息提交审批：\n· 姓名：\n· 年龄：\n· 身高体重：\n· 过往情史：\n· 拿手优点：\n· 致命缺点：\n· 个人兴趣：\n· 申请转正/续约理由：\n（字迹工整，禁止敷衍，否则打回重写）',
  },
  {
    id: 'ins_28',
    category: '游戏',
    title: '心动价目表',
    content:
      '今日限时真心话收费标准：\n觉得我顺眼的，自觉打赏 520；\n觉得我今天特别好看的，转账 1000；\n觉得我最可爱的，上交 1314；\n觉得全天下没人比你更偏爱我的，直接清空零钱包。\n老板，请问您选哪一档？',
  },
  {
    id: 'ins_29',
    category: '游戏',
    title: '七道快问快答二选一',
    content:
      '不许犹豫，快速二选一：\n1. 我不开心时，你希望我「直说原因」还是「等你慢慢哄出来」？\n2. 闹矛盾时，你更怕「彻底冷战不说话」还是「急眼互怼说狠话」？\n3. 我跟异性接触，你更介意「天天网上私聊」还是「偶尔线下吃顿饭」？\n4. 你专注做事时，更希望我「先别打扰」还是「随时发废话分享」？\n5. 我看中很贵的东西，你倾向「一起攒钱买」还是「直接替我拿下但偶尔管管」？\n6. 短暂异地的话，你选「各自忙完睡前连麦」还是「一有空就飞过去见」？\n7. 朋友圈里，你更在意「必须公开官宣」还是「私下把日子过甜」？',
  },
  {
    id: 'ins_30',
    category: '游戏',
    title: '三词形容我',
    content: '只给你三个词的机会，向一个完全不认识我的人介绍我，不能用“好看”“可爱”这种万金油词。',
  },
  {
    id: 'ins_31',
    category: '游戏',
    title: '真心话还是大冒险',
    content: '现在玩一局：选真心话还是大冒险？选完不许反悔，也不许耍赖让我替你选。',
  },
  {
    id: 'ins_32',
    category: '游戏',
    title: '互相造句挑战',
    content: '用“今晚”“月亮”“偷亲”“不许跑”这四个词连成一段话发给我，越自然越好。',
  },
  {
    id: 'ins_33',
    category: '游戏',
    title: '预算一百块约会',
    content: '假设今天我们全身上下加起来只有一百块钱，而且必须在外面待满五个小时，你怎么安排我们的约会？',
  },
  {
    id: 'ins_34',
    category: '游戏',
    title: '动物人格配对',
    content: '如果把我们俩各自换成一种动物，你觉得我是什么？你又是什么？为什么？',
  },
  {
    id: 'ins_69',
    category: '游戏',
    title: '两真一假',
    content: '来玩两真一假：你说三件关于你的小事，两件真的、一件编的，让我猜哪件是假的，猜对了你要答应我一个要求。',
  },
  {
    id: 'ins_70',
    category: '游戏',
    title: '三分钟角色互换',
    content: '接下来三轮对话我们互换身份：你学我平时跟你说话的语气，我来演你。准备好了吗，你先发第一句！',
  },
  {
    id: 'ins_71',
    category: '游戏',
    title: '土味情话对决',
    content: '规则很简单：现在立刻憋一句最土但又让人想笑的情话发我，谁先绷不住笑场谁输。',
  },
  {
    id: 'ins_72',
    category: '游戏',
    title: '十秒心动打分',
    content: '现在给你五个动作，按心动程度从高到低排序：摸头、牵手十指紧扣、从背后抱住、捏脸、低头凑近耳边说话。',
  },

  // ── 当个作精 (19) ──
  {
    id: 'ins_35',
    category: '当个作精',
    title: '四种类型送命题',
    content: '网上说女生大致分四种：温柔照顾型、白月光初恋型、爱撒娇妹妹型、让人又爱又恨的坏女人型。你觉得我算哪一种？理由少于二十字不算过关。',
  },
  {
    id: 'ins_36',
    category: '当个作精',
    title: '柏拉图质问',
    content: '突然想问一句，你平时这么克制，你其实是柏拉图转世吗？',
  },
  {
    id: 'ins_37',
    category: '当个作精',
    title: '前任复合陷阱题',
    content:
      '如果突然有前任发消息求复合，你选哪个？\nA. 马上复合\nB. 必须复合\nC. 连夜复合\nD. 恨不得立刻复合\nE. 以上全选\n（提示：不许自己加 F 选项）',
  },
  {
    id: 'ins_38',
    category: '当个作精',
    title: '伪装系统通知',
    content:
      '【服务到期提醒】您好，因您的专属恋人过于抢手，且近期续费哄人态度不够积极，已于五分钟前被其他候选人成功锁定档期。如需紧急拦截，请立刻说三句好听的。',
  },
  {
    id: 'ins_39',
    category: '当个作精',
    title: '理直气壮要零花',
    content: '（小声伸手：现在转我五万二，看看实力）',
  },
  {
    id: 'ins_40',
    category: '当个作精',
    title: '裙子长度审查',
    content:
      '夏天出门，你能接受我穿多长的裙子？\nA. 超短裙\nB. 膝盖以上一点\nC. 过膝到小腿\nD. 只要我喜欢随便穿\nE. 通通不行，只准在家穿给你看\n（认真选，顺便把原因交代清楚）',
  },
  {
    id: 'ins_41',
    category: '当个作精',
    title: '故意说别人帅',
    content: '刚下楼拿快递，看见个路人侧脸好像某个明星，不过也就比你差了那么一丢丢吧。',
  },
  {
    id: 'ins_42',
    category: '当个作精',
    title: '已读不回测试',
    content: '你刚刚回消息慢了足足半分钟，老实说，是不是在外面有别的猫了？',
  },
  {
    id: 'ins_43',
    category: '当个作精',
    title: '掉水里新版',
    content: '不问老土的掉水里了——要是你新买的最宝贝的东西和我同时摔在地上，你先扶谁？',
  },
  {
    id: 'ins_44',
    category: '当个作精',
    title: '单方面冷战宣言',
    content: '通知你一声，从现在起我决定单方面生你三分钟闷气，原因你自己猜，哄不好就自动续杯。',
  },
  {
    id: 'ins_45',
    category: '当个作精',
    title: '夸我三分钟',
    content: '我现在电量只剩 5% 了，急需你立刻不带重样地夸我五句，不准敷衍。',
  },
  {
    id: 'ins_73',
    category: '当个作精',
    title: '纸片人吃醋测试',
    content: '最近玩《空盒子》，觉得左见好冷好帅，林创又好温柔，你说我今晚该翻谁的牌子？',
  },
  {
    id: 'ins_74',
    category: '当个作精',
    title: '变成小虫子',
    content: '终极问题来了：如果明天早上醒来我变成了一只会说话的小面包，你是把我供起来，还是配牛奶吃了？',
  },
  {
    id: 'ins_75',
    category: '当个作精',
    title: '无理取闹许可证',
    content: '今天风吹乱了我刚梳好的头发，所以我决定把这笔账算在你头上。你打算怎么赔偿我？',
  },
  {
    id: 'ins_76',
    category: '当个作精',
    title: '语气审查官',
    content: '你上一条消息居然用了句号！说，你是不是对我没耐心了、开始敷衍我了？',
  },
  {
    id: 'ins_77',
    category: '当个作精',
    title: '梦里出轨追责',
    content: '我昨晚梦到你在梦里凶我还不给我买小蛋糕，现在醒了还是很委屈，赶紧替梦里的自己道个歉！',
  },
  {
    id: 'ins_78',
    category: '当个作精',
    title: '限时撒娇券',
    content: '我现在超级无聊，给你十秒钟，想个办法把我逗笑，不然我就一直发消息刷屏吵你。',
  },
  {
    id: 'ins_79',
    category: '当个作精',
    title: '谁先动心',
    content: '不许谦虚也不许反问，直说：我们俩里面，是不是你先偷偷喜欢上我的？',
  },
  {
    id: 'ins_80',
    category: '当个作精',
    title: '假装要睡了',
    content: '哼，不理你了，我去睡觉了！（其实还在盯着屏幕看你会不会发三条以上来哄我）',
  },

  // ── 深夜聊 (11) ──
  {
    id: 'ins_46',
    category: '深夜聊',
    title: '此刻最想做的事',
    content: '如果现在不用管时间、不用管明天要干嘛，我就在你旁边，你最想拉着我做什么？',
  },
  {
    id: 'ins_47',
    category: '深夜聊',
    title: '失眠陪聊',
    content: '睡不着，脑子乱糟糟的。给我讲一件你小时候干过的蠢事，或者随便跟我说点废话好不好？',
  },
  {
    id: 'ins_48',
    category: '深夜聊',
    title: '关于未来的小画面',
    content: '你想过几年后的某个普通周末晚上，我们俩在同一个房间里各自干着什么吗？',
  },
  {
    id: 'ins_49',
    category: '深夜聊',
    title: '今天最累的瞬间',
    content: '不准总是照顾我的情绪。老实告诉我，你今天有没有哪一刻其实挺累、挺烦的？',
  },
  {
    id: 'ins_50',
    category: '深夜聊',
    title: '悄悄话时间',
    content: '关灯了，允许你说一句白天不好意思开口、但其实憋了很久的话。',
  },
  {
    id: 'ins_51',
    category: '深夜聊',
    title: '被需要的感觉',
    content: '你觉得我是更像你的软肋，还是更像你兜底的退路？',
  },
  {
    id: 'ins_52',
    category: '深夜聊',
    title: '晚安前的承诺',
    content: '不管今天开心还是别扭，明天睁眼第一个要找的人，还得是我，行不行？',
  },
  {
    id: 'ins_81',
    category: '深夜聊',
    title: '世界静音一小时',
    content: '如果今晚十二点以后全世界都按下静音键，只剩我们两个醒着，你想去哪里走走？',
  },
  {
    id: 'ins_82',
    category: '深夜聊',
    title: '做噩梦的时候',
    content: '要是我半夜做噩梦吓醒了给你打电话，你迷迷糊糊接起来，会跟我说什么让我再睡着？',
  },
  {
    id: 'ins_83',
    category: '深夜聊',
    title: '想被夸一句',
    content: '其实今天过得有点累，也不想讲道理，就想听你认认真真夸我一句“今天已经很棒了”。',
  },
  {
    id: 'ins_84',
    category: '深夜聊',
    title: '留一盏小灯',
    content: '晚安之前问最后一句：不管多晚，只要我找你，你都会在吗？',
  },

  // ── 补充精选话题至 100 条 (16) ──
  {
    id: 'ins_85',
    category: '故事',
    title: '手机密码背后',
    content: '如果你的手机锁屏密码突然要改成和我有关的数字或纪念日，你会设成哪四个数字？',
  },
  {
    id: 'ins_86',
    category: '故事',
    title: '暴雨夜便利店',
    content: '半夜两点外面雨很大，我们躲进路边二十四小时营业的便利店买热可可，你会拿架子上哪两样零食塞进篮子里？',
  },
  {
    id: 'ins_87',
    category: '故事',
    title: '最想删掉的黑历史',
    content: '公平交换一个小秘密：你人生中最中二、最想连夜坐时光机回去销毁现场的事是什么？',
  },
  {
    id: 'ins_88',
    category: '小剧场',
    title: '在被窝里藏手机',
    content: '说好了十二点睡觉，我偷偷缩在被子里刷手机，结果被你从门口一眼抓了个正着，你走过来会先收走手机，还是直接把我连被子抱住？',
  },
  {
    id: 'ins_89',
    category: '小剧场',
    title: '衬衫扣子崩了一颗',
    content: '出门前我发现衬衫领口第二颗扣子松了，急着拿针线笨手笨脚地瞎缝，结果不小心扎到手指，你看见会怎么处理？',
  },
  {
    id: 'ins_90',
    category: '小剧场',
    title: '突然停住的摩天轮',
    content: '晚上坐摩天轮升到最顶端的时候突然卡住停了两分钟，窗外全是城市夜景，里面只有我们俩，你会干嘛？',
  },
  {
    id: 'ins_91',
    category: '小剧场',
    title: '抢走最后一口甜品',
    content: '我刚把布丁上最后那颗草莓留到压轴，转头喝口水的工夫却被你直接用勺子叼走了，我瞪着你，你打算怎么赔？',
  },
  {
    id: 'ins_92',
    category: '真心话',
    title: '我不在场时的念头',
    content: '老实讲，如果一整天忙得没怎么联系，你会不会在某个瞬间突然烦躁起来，只想把屏幕翻来覆去看几遍？',
  },
  {
    id: 'ins_93',
    category: '真心话',
    title: '第一次心跳失控',
    content: '不是礼貌性地夸我，认真回忆一次——到底在哪一秒，你意识到自己彻底栽在我身上了？',
  },
  {
    id: 'ins_94',
    category: '真心话',
    title: '醋意最高的一次',
    content: '我们认识到现在，哪件事其实让你暗地里特别介意、甚至有点咬牙切齿，但当时装作大度没提？',
  },
  {
    id: 'ins_95',
    category: '游戏',
    title: '一分钟不许笑挑战',
    content: '现在开始一分钟冷脸挑战：接下来不管我给你发多肉麻、多离谱、或者多土的话，你都不许笑场，也不许用哈哈蒙混过去，敢接吗？',
  },
  {
    id: 'ins_96',
    category: '游戏',
    title: '反义词情话赛',
    content: '规则是全篇正话反说：比如不许直接夸我、不许说想我，越嘴硬越口是心非越好，我看你能不能演满三句不露馅。',
  },
  {
    id: 'ins_97',
    category: '游戏',
    title: '随机关键词拼命运',
    content: '“天台”“冰咖啡”“风吹乱头发”“不许躲”——用这四个词现编一个只有三十秒的小片段发给我！',
  },
  {
    id: 'ins_98',
    category: '当个作精',
    title: '今日心动扣分制',
    content: '从现在起进入严苛考核期：满分一百，你刚才那句话没把尾巴哄翘起来，先象征性扣一分，自己看着办怎么赚回来！',
  },
  {
    id: 'ins_99',
    category: '当个作精',
    title: '只准偏心三秒钟',
    content: '问一个没营养但今天必须答的问题：如果我和全天下所有好看的小玩意摆在一起，你闭着眼只能挑一个，你会先抓哪只手？',
  },
  {
    id: 'ins_100',
    category: '深夜聊',
    title: '凌晨两点悄悄许愿',
    content: '趁现在周围安静下来了，不用管切不切实际，说一个你私下最想和我一起去完成的小愿望，不管多任性我都记着。',
  },
];

export const InspirationApp: React.FC<InspirationAppProps> = ({
  timeText,
  characterName: _characterName,
  onBack,
  onSendToChat: _onSendToChat,
}) => {
  const [category, setCategory] = useState<InspirationCategory>('全部');
  const [query, setQuery] = useState('');
  const [onlySaved, setOnlySaved] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(SAVED_STORAGE_KEY);
      if (raw) return JSON.parse(raw) as Record<string, boolean>;
    } catch {
      // ignore
    }
    return {};
  });
  const [spotlightIndex, setSpotlightIndex] = useState<number>(() =>
    Math.floor(Math.random() * INSPIRATION_ITEMS.length)
  );
  const [showSpotlight, setShowSpotlight] = useState(true);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(savedIds));
    } catch {
      // ignore
    }
  }, [savedIds]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return INSPIRATION_ITEMS.filter((item) => {
      if (category !== '全部' && item.category !== category) return false;
      if (onlySaved && !savedIds[item.id]) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.content.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [category, onlySaved, query, savedIds]);

  const savedCount = useMemo(
    () => Object.values(savedIds).filter(Boolean).length,
    [savedIds]
  );

  const spotlightItem = INSPIRATION_ITEMS[spotlightIndex] || INSPIRATION_ITEMS[0];

  const handleShuffle = () => {
    const pool = filtered.length > 1 ? filtered : INSPIRATION_ITEMS;
    let next = pool[Math.floor(Math.random() * pool.length)];
    if (next && next.id === spotlightItem.id && pool.length > 1) {
      const idx = pool.findIndex((x) => x.id === spotlightItem.id);
      next = pool[(idx + 1) % pool.length];
    }
    const globalIdx = INSPIRATION_ITEMS.findIndex((x) => x.id === next.id);
    if (globalIdx >= 0) {
      setSpotlightIndex(globalIdx);
      setShowSpotlight(true);
    }
  };

  const handleCopy = async (item: InspirationItem) => {
    try {
      await navigator.clipboard.writeText(item.content);
    } catch {
      // ignore
    }
    setCopiedId(item.id);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === item.id ? null : prev));
    }, 1800);
  };

  const toggleSave = (id: string) => {
    setSavedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="flex-1 flex flex-col bg-[#F7F7F5] text-zinc-900 overflow-hidden">
      <AppHeader
        timeText={timeText}
        title="灵感"
        onBack={onBack}
        bgClass="bg-white border-zinc-200"
        tone="dark"
        rightSlot={
          <button
            type="button"
            onClick={handleShuffle}
            className="min-h-[36px] px-2.5 flex items-center gap-1 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 rounded-lg transition-colors"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>抽签</span>
          </button>
        }
      />

      {/* Search & Saved Filter */}
      <div className="bg-white border-b border-zinc-200 px-4 pt-3 pb-0 shrink-0">
        <div className="flex items-center gap-2 pb-2.5">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`搜索 ${INSPIRATION_ITEMS.length} 条聊天话题…`}
              className="w-full h-9 pl-8 pr-8 text-[12px] bg-[#F4F4F2] border border-transparent focus:border-zinc-300 focus:bg-white rounded-xl text-zinc-900 placeholder:text-zinc-400 focus:outline-none transition-colors"
            />
            {query && (
              <button
                type="button"
                aria-label="清空搜索"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setOnlySaved((v) => !v)}
            className={`h-9 px-3 rounded-xl border text-[11.5px] font-semibold inline-flex items-center gap-1 shrink-0 transition-colors ${
              onlySaved
                ? 'bg-zinc-900 text-white border-zinc-900'
                : 'bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-50'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${onlySaved ? 'fill-white' : ''}`} />
            <span>{savedCount > 0 ? `收藏 ${savedCount}` : '收藏'}</span>
          </button>
        </div>

        {/* Underline Category Navigation */}
        <div className="flex items-center gap-4 overflow-x-auto phone-scroll -mx-1 px-1">
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`relative pb-2.5 pt-1 text-[12px] whitespace-nowrap transition-colors ${
                  active
                    ? 'font-bold text-zinc-950'
                    : 'font-medium text-zinc-400 hover:text-zinc-700'
                }`}
              >
                {cat}
                {active && (
                  <span className="absolute left-0 right-0 bottom-0 h-[2px] bg-zinc-950 rounded-full" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Scroll Area */}
      <div className="flex-1 overflow-y-auto phone-scroll pb-8">
        {showSpotlight && spotlightItem && !query.trim() && !onlySaved && (
          <div className="px-4 pt-3.5 pb-1">
            <div className="rounded-2xl bg-white border border-zinc-200/90 p-4 shadow-[0_2px_10px_rgba(0,0,0,0.03)] space-y-3">
              <div className="flex items-center justify-between text-[11px] text-zinc-400">
                <span className="font-semibold tracking-wide text-zinc-600">
                  随机灵感 · {spotlightItem.category}
                </span>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => toggleSave(spotlightItem.id)}
                    aria-label={savedIds[spotlightItem.id] ? '取消收藏' : '收藏'}
                    className={`inline-flex items-center gap-0.5 font-medium ${
                      savedIds[spotlightItem.id] ? 'text-amber-500' : 'text-zinc-400 hover:text-zinc-800'
                    }`}
                  >
                    <Bookmark
                      className={`w-3.5 h-3.5 ${savedIds[spotlightItem.id] ? 'fill-amber-500' : ''}`}
                    />
                    <span>{savedIds[spotlightItem.id] ? '已收藏' : '收藏'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleShuffle}
                    className="text-zinc-500 hover:text-zinc-900 font-medium inline-flex items-center gap-1"
                  >
                    <Shuffle className="w-3 h-3" />
                    <span>换一条</span>
                  </button>
                </div>
              </div>
              <div className="space-y-1">
                <div className="text-[11px] font-medium text-zinc-400">
                  {spotlightItem.title}
                </div>
                <p className="text-[13.5px] font-semibold text-zinc-900 leading-[1.65] whitespace-pre-wrap break-words">
                  {spotlightItem.content}
                </p>
              </div>
              <div className="flex items-center justify-end pt-2 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => void handleCopy(spotlightItem)}
                  className="h-8 px-3.5 rounded-lg border border-zinc-300 bg-white hover:bg-zinc-50 text-zinc-800 text-[11.5px] font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  {copiedId === spotlightItem.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-600">已复制</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-zinc-600" />
                      <span>复制</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="px-4 pt-3.5 pb-1.5 flex items-center justify-between text-[11px] text-zinc-400">
          <span>
            {onlySaved ? '已收藏话题' : category === '全部' ? '全部词条' : category} · 共{' '}
            <span className="tabular-nums text-zinc-600 font-semibold">{filtered.length}</span> 条
          </span>
          {!showSpotlight && (
            <button
              type="button"
              onClick={() => setShowSpotlight(true)}
              className="text-zinc-600 hover:text-zinc-900 font-medium"
            >
              展开今日抽签
            </button>
          )}
        </div>

        {filtered.length === 0 ? (
          <div className="mx-4 mt-2 rounded-2xl bg-white border border-zinc-200 p-8 text-center space-y-2">
            <div className="text-xs font-semibold text-zinc-700">
              {onlySaved ? '还没有收藏任何灵感' : '没有匹配的话题'}
            </div>
            <p className="text-[11px] text-zinc-400">
              {onlySaved
                ? '点击任意词条右上角的书签即可收藏备用，会自动保存。'
                : '试试换个关键词，或者点右上角「抽签」随机挑一条。'}
            </p>
          </div>
        ) : (
          <div className="mx-4 bg-white rounded-2xl border border-zinc-200/90 divide-y divide-zinc-100 overflow-hidden">
            {filtered.map((item, idx) => {
              const saved = Boolean(savedIds[item.id]);
              const isCopied = copiedId === item.id;
              const numLabel = String(idx + 1).padStart(2, '0');
              return (
                <article key={item.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-baseline gap-2 min-w-0">
                      <span className="font-mono text-[11px] font-semibold text-zinc-300 tabular-nums shrink-0">
                        {numLabel}
                      </span>
                      <h3 className="text-[12px] font-bold text-zinc-800 truncate">
                        {item.title}
                      </h3>
                      <span className="text-[10.5px] text-zinc-400 shrink-0">
                        · {item.category}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleSave(item.id)}
                      aria-label={saved ? '取消收藏' : '收藏'}
                      className={`p-1 -mr-1 -mt-0.5 rounded-md transition-colors shrink-0 ${
                        saved
                          ? 'text-amber-500'
                          : 'text-zinc-300 hover:text-zinc-600'
                      }`}
                    >
                      <Bookmark className={`w-3.5 h-3.5 ${saved ? 'fill-amber-500' : ''}`} />
                    </button>
                  </div>

                  <p className="pl-6 text-[13px] text-zinc-700 leading-[1.68] whitespace-pre-wrap break-words">
                    {item.content}
                  </p>

                  <div className="pl-6 pt-1 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopy(item)}
                      className="h-7 px-3 rounded-lg border border-zinc-300 bg-white hover:bg-zinc-50 text-[11px] font-semibold text-zinc-700 inline-flex items-center gap-1.5 transition-colors"
                    >
                      {isCopied ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600" />
                          <span className="text-emerald-600 font-semibold">已复制</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3 text-zinc-600" />
                          <span>复制</span>
                        </>
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
