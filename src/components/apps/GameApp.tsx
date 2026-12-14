import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, RotateCcw, Crosshair, Search, Zap, Heart, Lock, Droplets } from 'lucide-react';
import {
  CharacterCard,
  EngineConfig,
  MemoryItem,
  UserPersona,
  WorldbookEntry,
} from '../../types';
import { buildRoleplayPrompt, cleanDialogueReply } from '../../utils/promptBuilder';
import { readJsonSafe, toCustomApiPayload } from '../../utils/apiClient';
import {
  playBoardTapSound,
  playCardFlipSound,
  playFingerSnapSound,
  playGameWinChime,
  playRevolverSpinSound,
  playTriggerClickSound,
} from '../../utils/sound';
import { PhoneStatusBar } from '../PhoneStatusBar';
import { LOAD_DEFAULT_SPRITE_SRC } from '../../data/loadExpressions';

interface GameAppProps {
  timeText: string;
  activeCharacter: CharacterCard;
  characters?: CharacterCard[];
  userPersona: UserPersona;
  worldbook: WorldbookEntry[];
  memories: MemoryItem[];
  engine: EngineConfig;
  onBack: () => void;
}

type GameMode = 'liar' | 'roulette' | 'blackjack' | 'rps' | 'memory' | 'bomb';

const GAME_TABS: Array<{ id: GameMode; label: string }> = [
  { id: 'liar', label: '骗子牌桌' },
  { id: 'roulette', label: '俄罗斯轮盘' },
  { id: 'blackjack', label: '21点' },
  { id: 'rps', label: '猜拳' },
  { id: 'memory', label: '翻牌' },
  { id: 'bomb', label: '数字炸弹' },
];

// ---------- Liar's Bar Helpers ----------
type LiarRank = 'Q' | 'K' | 'A' | 'JOKER';
type LiarTarget = 'Q' | 'K' | 'A';
interface LiarCard {
  id: string;
  rank: LiarRank;
}

function createLiarRound(): {
  target: LiarTarget;
  playerHand: LiarCard[];
  loadHand: LiarCard[];
} {
  const ranks: LiarRank[] = [
    ...Array<LiarRank>(6).fill('Q'),
    ...Array<LiarRank>(6).fill('K'),
    ...Array<LiarRank>(6).fill('A'),
    'JOKER',
    'JOKER',
  ];
  for (let i = ranks.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ranks[i], ranks[j]] = [ranks[j], ranks[i]];
  }
  const deck = ranks.map((rank, idx) => ({
    id: `liar_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
    rank,
  }));
  const targets: LiarTarget[] = ['Q', 'K', 'A'];
  return {
    target: targets[Math.floor(Math.random() * targets.length)],
    playerHand: deck.slice(0, 5),
    loadHand: deck.slice(5, 10),
  };
}

function isTruthfulPlay(cards: LiarCard[], target: LiarTarget): boolean {
  return cards.every((c) => c.rank === target || c.rank === 'JOKER');
}

// ---------- Blackjack Helpers ----------
interface PlayingCard {
  id: string;
  suit: '♠' | '♥' | '♦' | '♣';
  rank: string;
  value: number;
}

function buildShuffledDeck(): PlayingCard[] {
  const suits: Array<'♠' | '♥' | '♦' | '♣'> = ['♠', '♥', '♦', '♣'];
  const ranks = [
    { rank: 'A', value: 11 },
    { rank: '2', value: 2 },
    { rank: '3', value: 3 },
    { rank: '4', value: 4 },
    { rank: '5', value: 5 },
    { rank: '6', value: 6 },
    { rank: '7', value: 7 },
    { rank: '8', value: 8 },
    { rank: '9', value: 9 },
    { rank: '10', value: 10 },
    { rank: 'J', value: 10 },
    { rank: 'Q', value: 10 },
    { rank: 'K', value: 10 },
  ];
  const deck: PlayingCard[] = [];
  for (const suit of suits) {
    for (const r of ranks) {
      deck.push({
        id: `${suit}_${r.rank}_${Math.random().toString(36).slice(2, 6)}`,
        suit,
        rank: r.rank,
        value: r.value,
      });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function handPoints(cards: PlayingCard[]): number {
  let sum = cards.reduce((acc, c) => acc + c.value, 0);
  let aces = cards.filter((c) => c.rank === 'A').length;
  while (sum > 21 && aces > 0) {
    sum -= 10;
    aces -= 1;
  }
  return sum;
}

// ---------- RPS Helpers ----------
type RpsPick = 'rock' | 'paper' | 'scissors';
const RPS_META: Record<RpsPick, { label: string; glyph: string; beats: RpsPick }> = {
  rock: { label: '石头', glyph: '✊', beats: 'scissors' },
  scissors: { label: '剪刀', glyph: '✌️', beats: 'paper' },
  paper: { label: '布', glyph: '✋', beats: 'rock' },
};

// ---------- Memory Match Helpers ----------
interface MemCard {
  id: number;
  symbol: string;
  matched: boolean;
}
const MEM_SYMBOLS = ['☾', '★', '♠', '♥', '♦', '♣', '✿', '☂'];

function createShuffledMemDeck(): MemCard[] {
  const doubled = [...MEM_SYMBOLS, ...MEM_SYMBOLS].map((symbol, idx) => ({
    id: idx,
    symbol,
    matched: false,
  }));
  for (let i = doubled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [doubled[i], doubled[j]] = [doubled[j], doubled[i]];
  }
  return doubled;
}

// ---------- Steam-Style Russian Roulette (Buckshot) Helpers ----------
type RrItemId = 'magnifier' | 'saw' | 'soda' | 'cig' | 'cuff';

const RR_ITEM_META: Record<RrItemId, { label: string; desc: string }> = {
  magnifier: { label: '放大镜', desc: '偷看当前弹膛实弹或空包弹' },
  saw: { label: '手锯', desc: '锯短枪管，下一发实弹伤害×2' },
  soda: { label: '汽水', desc: '拉栓退出当前这一发子弹' },
  cig: { label: '香烟', desc: '恢复 1 点生命值（上限 3）' },
  cuff: { label: '手铐', desc: '锁住对方，跳过对方下一回合' },
};

function buildBuckshotMagazine(round: number): boolean[] {
  const total = Math.min(8, Math.max(4, 4 + ((round - 1) % 4)));
  const liveCount = Math.min(total - 1, Math.max(1, Math.round(total * (round >= 3 ? 0.5 : 0.4))));
  const shells = [
    ...Array<boolean>(liveCount).fill(true),
    ...Array<boolean>(total - liveCount).fill(false),
  ];
  for (let i = shells.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shells[i], shells[j]] = [shells[j], shells[i]];
  }
  return shells;
}

function drawRandomRrItems(existing: RrItemId[], count: number): RrItemId[] {
  const pool: RrItemId[] = ['magnifier', 'saw', 'soda', 'cig', 'cuff'];
  const next = [...existing];
  for (let i = 0; i < count && next.length < 4; i++) {
    next.push(pool[Math.floor(Math.random() * pool.length)]);
  }
  return next;
}

export const GameApp: React.FC<GameAppProps> = ({
  timeText,
  activeCharacter,
  characters,
  userPersona,
  worldbook,
  memories,
  engine,
  onBack,
}) => {
  const partnerList = useMemo(
    () => (characters && characters.length > 0 ? characters : [activeCharacter]),
    [characters, activeCharacter]
  );
  const [selectedPartnerId, setSelectedPartnerId] = useState<string | null>(null);
  const [showPartnerPicker, setShowPartnerPicker] = useState<boolean>(true);
  const partner = useMemo(
    () =>
      partnerList.find((c) => c.id === selectedPartnerId) ||
      partnerList.find((c) => c.id === activeCharacter.id) ||
      partnerList[0] ||
      activeCharacter,
    [partnerList, selectedPartnerId, activeCharacter]
  );
  const partnerName = partner.name;
  const selectedPartnerIdRef = useRef<string>(partner.id);
  selectedPartnerIdRef.current = partner.id;

  const [gameMode, setGameMode] = useState<GameMode>('liar');
  const [scores, setScores] = useState({ player: 0, load: 0 });
  const [remark, setRemark] = useState<{ key: number; text: string }>(() => {
    const openers = [
      '这局桌牌是目标牌，撒谎被抓到可是要自己扣动左轮的。',
      '牌发好了，先看看你这副表情藏不藏得住底牌。',
      '这把可别硬装，我看人说谎向来很准的。',
      '桌面已经清出来了，轮到你先开口报牌。',
      '小玩几局也好，输了可是要自己拉扳机的。',
    ];
    return { key: Date.now(), text: openers[Math.floor(Math.random() * openers.length)] };
  });
  const [blackoutFlash, setBlackoutFlash] = useState(false);

  // 1. Liar's Bar state
  const initLiar = useMemo(() => createLiarRound(), []);
  const [liarTarget, setLiarTarget] = useState<LiarTarget>(initLiar.target);
  const [liarPlayerHand, setLiarPlayerHand] = useState<LiarCard[]>(initLiar.playerHand);
  const [liarLoadHand, setLiarLoadHand] = useState<LiarCard[]>(initLiar.loadHand);
  const [liarSelectedIds, setLiarSelectedIds] = useState<string[]>([]);
  const [liarTurn, setLiarTurn] = useState<'player' | 'player_decide_call' | 'load_thinking' | 'penalty' | 'over'>('player');
  const [liarLastClaim, setLiarLastClaim] = useState<{ by: 'player' | 'load'; cards: LiarCard[] } | null>(null);
  const [liarReveal, setLiarReveal] = useState<{
    cards: LiarCard[];
    wasTruth: boolean;
    accusedBy: 'player' | 'load';
    loser: 'player' | 'load';
  } | null>(null);
  const [liarPlayerChamber, setLiarPlayerChamber] = useState({ used: 0, bulletAt: Math.floor(Math.random() * 6) });
  const [liarLoadChamber, setLiarLoadChamber] = useState({ used: 0, bulletAt: Math.floor(Math.random() * 6) });
  const [liarWinner, setLiarWinner] = useState<'player' | 'load' | null>(null);

  // 2. Steam-Style Russian Roulette (Buckshot Duel) state
  const [rrRound, setRrRound] = useState(1);
  const [rrShells, setRrShells] = useState<boolean[]>(() => buildBuckshotMagazine(1));
  const [rrIndex, setRrIndex] = useState(0);
  const [rrPlayerHp, setRrPlayerHp] = useState(3);
  const [rrLoadHp, setRrLoadHp] = useState(3);
  const [rrTurn, setRrTurn] = useState<'setup' | 'player' | 'load_thinking' | 'over'>('setup');
  const [rrLoser, setRrLoser] = useState<'player' | 'load' | null>(null);
  const [rrPlayerItems, setRrPlayerItems] = useState<RrItemId[]>([]);
  const [rrLoadItems, setRrLoadItems] = useState<RrItemId[]>([]);
  const [rrSawActive, setRrSawActive] = useState(false);
  const [rrLoadCuffed, setRrLoadCuffed] = useState(false);
  const [rrPlayerCuffed, setRrPlayerCuffed] = useState(false);
  const [rrPeekResult, setRrPeekResult] = useState<'live' | 'blank' | null>(null);
  const [rrLoadKnownNext, setRrLoadKnownNext] = useState<'live' | 'blank' | null>(null);
  const [rrLastEjected, setRrLastEjected] = useState<string>('');
  const [rrDrumAngle, setRrDrumAngle] = useState(0);

  // 3. Blackjack state
  const [deck, setDeck] = useState<PlayingCard[]>([]);
  const [playerHand, setPlayerHand] = useState<PlayingCard[]>([]);
  const [loadHand, setLoadHand] = useState<PlayingCard[]>([]);
  const [bjPhase, setBjPhase] = useState<'TITLE' | 'PLAYER_TURN' | 'LOAD_TURN' | 'ROUND_OVER'>('TITLE');
  const [bjOutcome, setBjOutcome] = useState<'win' | 'lose' | 'push' | null>(null);

  // 4. RPS state (Best of 5 -> first to 3)
  const [rpsScore, setRpsScore] = useState({ player: 0, load: 0 });
  const [rpsLast, setRpsLast] = useState<{
    key: number;
    player: RpsPick;
    load: RpsPick;
    result: 'win' | 'lose' | 'draw';
  } | null>(null);

  // 5. Memory Match state (4x4 duel)
  const [memCards, setMemCards] = useState<MemCard[]>(() => createShuffledMemDeck());
  const [memFlipped, setMemFlipped] = useState<number[]>([]);
  const [memTurn, setMemTurn] = useState<'player' | 'load'>('player');
  const [memMatchScore, setMemMatchScore] = useState({ player: 0, load: 0 });
  const [memLocked, setMemLocked] = useState(false);
  const memSeenRef = useRef<Map<number, string>>(new Map());

  // 6. Number Bomb state (1~100 range)
  const [bombSecret, setBombSecret] = useState<number>(() => Math.floor(Math.random() * 100) + 1);
  const [bombLow, setBombLow] = useState(1);
  const [bombHigh, setBombHigh] = useState(100);
  const [bombInput, setBombInput] = useState('');
  const [bombTurn, setBombTurn] = useState<'player' | 'load'>('player');
  const [bombLoser, setBombLoser] = useState<'player' | 'load' | null>(null);

  const botTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const lastSnapAtRef = useRef<number>(Date.now());
  const snapTurnCounterRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      if (botTimerRef.current) clearTimeout(botTimerRef.current);
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, []);

  const recentQuotesRef = useRef<string[]>([]);

  const pickGameQuote = useCallback((options: string[]) => {
    const clean = Array.from(new Set(options.filter(Boolean)));
    if (clean.length === 0) return '';
    const recentSet = new Set(recentQuotesRef.current.slice(-24));
    const fresh = clean.filter((q) => !recentSet.has(q));
    const last = recentQuotesRef.current[recentQuotesRef.current.length - 1];
    const pool = fresh.length > 0 ? fresh : clean.filter((q) => q !== last);
    const finalPool = pool.length > 0 ? pool : clean;
    return finalPool[Math.floor(Math.random() * finalPool.length)];
  }, []);

  const setLoadQuote = useCallback((text: string) => {
    recentQuotesRef.current = [...recentQuotesRef.current.slice(-23), text];
    setRemark({ key: Date.now() + Math.random(), text });
  }, []);

  const triggerAiMatchRemark = useCallback(
    async (summaryCue: string) => {
      const reqPartnerId = partner.id;
      const reqPartnerName = partner.name;
      try {
        const recentAvoid = recentQuotesRef.current.slice(-8).join(' / ');
        const assembled = buildRoleplayPrompt(
          partner,
          userPersona,
          worldbook,
          memories,
          [],
          engine,
          '',
          { companionMode: 'chat', strictDialogueOnly: true }
        );
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: assembled.systemInstruction,
            history: [
              {
                role: 'user',
                text: `[陪玩小游戏对局提示：${summaryCue}。请直接以「${reqPartnerName}」本人的人设与口吻用1句简短口语回应（12~26字），每次换不同句式，禁止重复近期句子(${recentAvoid || '无'})，禁止写动作描写]`,
              },
            ],
            thinkingLevel: 'LOW',
            customConfig: toCustomApiPayload(engine),
          }),
        });
        const parsed = await readJsonSafe<{ reply?: string }>(res);
        if (!parsed.ok) return;
        if (selectedPartnerIdRef.current !== reqPartnerId) return;
        const cleaned = cleanDialogueReply(String(parsed.data.reply || '').trim());
        if (cleaned) setLoadQuote(cleaned);
      } catch {
        // local quick reaction already shown
      }
    },
    [partner, userPersona, worldbook, memories, engine, setLoadQuote]
  );

  // ---------- Clean Resets for Each Game ----------
  const dealNextLiarHand = useCallback((resetChambers = false) => {
    const fresh = createLiarRound();
    setLiarTarget(fresh.target);
    setLiarPlayerHand(fresh.playerHand);
    setLiarLoadHand(fresh.loadHand);
    setLiarSelectedIds([]);
    setLiarLastClaim(null);
    setLiarReveal(null);
    setLiarTurn('player');
    if (resetChambers) {
      setLiarPlayerChamber({ used: 0, bulletAt: Math.floor(Math.random() * 6) });
      setLiarLoadChamber({ used: 0, bulletAt: Math.floor(Math.random() * 6) });
      setLiarWinner(null);
    }
  }, []);

  const resetRoulette = useCallback((startImmediately = false) => {
    if (botTimerRef.current) clearTimeout(botTimerRef.current);
    const freshShells = buildBuckshotMagazine(1);
    setRrRound(1);
    setRrShells(freshShells);
    setRrIndex(0);
    setRrPlayerHp(3);
    setRrLoadHp(3);
    setRrLoser(null);
    setRrSawActive(false);
    setRrLoadCuffed(false);
    setRrPlayerCuffed(false);
    setRrPeekResult(null);
    setRrLoadKnownNext(null);
    setRrLastEjected('');
    setRrPlayerItems(drawRandomRrItems([], 2));
    setRrLoadItems(drawRandomRrItems([], 2));
    setRrDrumAngle((a) => a + 180);
    setRrTurn(startImmediately ? 'player' : 'setup');
  }, []);

  const resetMemoryGame = useCallback(() => {
    if (botTimerRef.current) clearTimeout(botTimerRef.current);
    memSeenRef.current.clear();
    setMemCards(createShuffledMemDeck());
    setMemFlipped([]);
    setMemTurn('player');
    setMemMatchScore({ player: 0, load: 0 });
    setMemLocked(false);
  }, []);

  const resetBombGame = useCallback(() => {
    if (botTimerRef.current) clearTimeout(botTimerRef.current);
    setBombSecret(Math.floor(Math.random() * 100) + 1);
    setBombLow(1);
    setBombHigh(100);
    setBombInput('');
    setBombTurn('player');
    setBombLoser(null);
  }, []);

  const resetRps = useCallback(() => {
    setRpsScore({ player: 0, load: 0 });
    setRpsLast(null);
  }, []);

  const resetBlackjackTitle = useCallback(() => {
    if (botTimerRef.current) clearTimeout(botTimerRef.current);
    setBjPhase('TITLE');
    setBjOutcome(null);
    setPlayerHand([]);
    setLoadHand([]);
  }, []);

  // Fair play: finger-snap cheat / forced game switch is disabled
  const maybeTriggerLoadSnapSwitch = useCallback(
    (_currentMode: GameMode, _isLoadUncertainToWin: boolean): boolean => {
      return false;
    },
    []
  );

  // ---------- 1. Liar's Bar Handlers ----------
  const executeLiarPenaltyPull = (loser: 'player' | 'load') => {
    setLiarTurn('penalty');
    if (loser === 'load') {
      const uncertain = liarLoadChamber.used >= 1 || liarPlayerHand.length <= 2;
      if (maybeTriggerLoadSnapSwitch('liar', uncertain)) return;
    }

    botTimerRef.current = window.setTimeout(() => {
      if (loser === 'player') {
        const fired = liarPlayerChamber.used === liarPlayerChamber.bulletAt;
        playTriggerClickSound(fired);
        const nextUsed = liarPlayerChamber.used + 1;
        setLiarPlayerChamber((c) => ({ ...c, used: nextUsed }));
        if (fired) {
          setLiarWinner('load');
          setLiarTurn('over');
          setScores((s) => ({ ...s, load: s.load + 1 }));
          playGameWinChime(false);
          setLoadQuote(
            pickGameQuote([
              '砰——实弹刚好就在这一格。下次撒谎前，先想想能不能瞒过我的眼睛。',
              '看来幸运女神今天站在我这边，这发实弹替我收下了。',
              '实弹击发了。下次在我面前说谎，心跳记得再稳一点。',
              '这一格躲不掉了啊……输给我，今晚可要乖乖听话。',
            ])
          );
          void triggerAiMatchRemark('骗子牌桌对方输掉左轮惩罚');
        } else {
          setLoadQuote(
            pickGameQuote([
              `咔哒，空弹（${nextUsed}/6）。算你运气好，重新发牌。`,
              `空枪一声（${nextUsed}/6），这回让你侥幸逃过，再来。`,
              `居然没响（${nextUsed}/6），看来你命挺硬，继续下一轮。`,
              `虚惊一场（${nextUsed}/6），不过下一格可就没这么轻松了。`,
            ])
          );
          botTimerRef.current = window.setTimeout(() => dealNextLiarHand(false), 1200);
        }
      } else {
        const fired = liarLoadChamber.used === liarLoadChamber.bulletAt;
        playTriggerClickSound(fired);
        const nextUsed = liarLoadChamber.used + 1;
        setLiarLoadChamber((c) => ({ ...c, used: nextUsed }));
        if (fired) {
          setLiarWinner('player');
          setLiarTurn('over');
          setScores((s) => ({ ...s, player: s.player + 1 }));
          playGameWinChime(true);
          setLoadQuote(
            pickGameQuote([
              '……真响了。这次算我失算，你要什么奖励？',
              '好吧，是我太小看你了。赢家开口，想要什么我都给。',
              '这一枪真挑时候……行，这局我认输。',
              '居然让你抓到破绽了，难得吃一次瘪。',
            ])
          );
          void triggerAiMatchRemark('骗子牌桌你触发实弹输给了对方');
        } else {
          setLoadQuote(
            pickGameQuote([
              `咔哒，空弹（${nextUsed}/6）。这点惩罚还留不住我，继续下一轮。`,
              `空响而已（${nextUsed}/6），重发牌吧，我还没输。`,
              `看来子弹还在后面等着（${nextUsed}/6），继续。`,
              `还差一点（${nextUsed}/6），重新发牌，这回换我盯紧你。`,
            ])
          );
          botTimerRef.current = window.setTimeout(() => dealNextLiarHand(false), 1200);
        }
      }
    }, 950);
  };

  const triggerLoadLiarTurn = (
    currentPlayerHand: LiarCard[],
    currentLoadHand: LiarCard[],
    playedByPlayer: LiarCard[],
    target: LiarTarget
  ) => {
    setLiarTurn('load_thinking');
    const isLoadBehind = currentPlayerHand.length <= 2 || liarLoadChamber.used >= 2;
    if (maybeTriggerLoadSnapSwitch('liar', isLoadBehind)) return;

    botTimerRef.current = window.setTimeout(() => {
      // Load weighs whether to call bluff on player's claim
      const callProb =
        currentPlayerHand.length === 0
          ? 0.92
          : playedByPlayer.length >= 3
          ? 0.45
          : 0.24;

      if (Math.random() < callProb) {
        const truth = isTruthfulPlay(playedByPlayer, target);
        const loser: 'player' | 'load' = truth ? 'load' : 'player';
        setLiarReveal({
          cards: playedByPlayer,
          wasTruth: truth,
          accusedBy: 'load',
          loser,
        });
        setLoadQuote(
          truth
            ? pickGameQuote([
                '居然真是真的……好吧，这次我疑心太重，我自己扣扳机。',
                '失算，你这次倒意外地诚实。该我受罚了。',
                '真牌啊……看来是我太想抓你小辫子了。',
                '行，这把你没骗我，扳机我自己拉。',
              ])
            : pickGameQuote([
                '骗我？这几张根本不是目标牌，自己拿左轮去吧。',
                '早就看出你眼神在飘了，这几张全是混水摸鱼。',
                '想蒙混过关？在我面前还是太嫩了点。',
                '抓到了，拿好左轮，这次可赖不掉。',
              ])
        );
        executeLiarPenaltyPull(loser);
        return;
      }

      if (currentLoadHand.length === 0) {
        dealNextLiarHand(false);
        return;
      }

      // Otherwise Load plays 1~2 cards (prefers honest cards if he holds them, sometimes bluffs)
      const matching = currentLoadHand.filter((c) => c.rank === target || c.rank === 'JOKER');
      let chosen: LiarCard[];
      if (matching.length > 0 && Math.random() < 0.72) {
        chosen = matching.slice(0, Math.min(2, matching.length));
      } else {
        const count = Math.min(currentLoadHand.length, Math.random() < 0.55 ? 1 : 2);
        chosen = currentLoadHand.slice(0, count);
      }
      const remainLoad = currentLoadHand.filter((c) => !chosen.some((x) => x.id === c.id));
      playCardFlipSound();
      setLiarLoadHand(remainLoad);
      setLiarLastClaim({ by: 'load', cards: chosen });
      setLiarTurn('player_decide_call');
      setLoadQuote(
        pickGameQuote([
          `我出了 ${chosen.length} 张「${target}」。信我，还是开牌抓我？`,
          `这 ${chosen.length} 张都是「${target}」，要不要掀开看看？`,
          `${chosen.length} 张「${target}」搁这儿了，你敢不敢质疑我？`,
          `就出 ${chosen.length} 张「${target}」吧，赌一把我是真是假？`,
        ])
      );
    }, 820);
  };

  const handlePlayerLiarPlay = () => {
    if (liarTurn !== 'player' || liarSelectedIds.length === 0 || liarSelectedIds.length > 3) return;
    const played = liarPlayerHand.filter((c) => liarSelectedIds.includes(c.id));
    const remain = liarPlayerHand.filter((c) => !liarSelectedIds.includes(c.id));
    playCardFlipSound();
    setLiarPlayerHand(remain);
    setLiarSelectedIds([]);
    setLiarLastClaim({ by: 'player', cards: played });
    setLoadQuote(
      pickGameQuote([
        `盖了 ${played.length} 张「${liarTarget}」？让我想想你有没有在心虚。`,
        `一口气推了 ${played.length} 张「${liarTarget}」出来……胆子倒不小。`,
        `${played.length} 张「${liarTarget}」？别躲我的视线，让我看看真假。`,
        `出得这么干脆，这 ${played.length} 张里不会掺了杂牌吧？`,
      ])
    );
    triggerLoadLiarTurn(remain, liarLoadHand, played, liarTarget);
  };

  const handlePlayerCallLoadBluff = () => {
    if (liarTurn !== 'player_decide_call' || !liarLastClaim || liarLastClaim.by !== 'load') return;
    const truth = isTruthfulPlay(liarLastClaim.cards, liarTarget);
    const loser: 'player' | 'load' = truth ? 'player' : 'load';
    setLiarReveal({
      cards: liarLastClaim.cards,
      wasTruth: truth,
      accusedBy: 'player',
      loser,
    });
    setLoadQuote(
      truth
        ? pickGameQuote([
            '这次我可没骗你，全是真的。看来是你多疑了。',
            '冤枉我了吧？明明白白全是目标牌，该你受罚了。',
            '太不信任我可不好，真话也不信，左轮拿好。',
            '全是真牌哦，看来今天是你想多了。',
          ])
        : pickGameQuote([
            '……被你看穿了啊。好，我认罚。',
            '啧，本来想骗过你的，眼尖得厉害。',
            '被抓个正着，行吧，枪给我。',
            '果然瞒不过你太久，这次算我输。',
          ])
    );
    executeLiarPenaltyPull(loser);
  };

  const handlePlayerTrustLoad = () => {
    if (liarTurn !== 'player_decide_call') return;
    if (liarPlayerHand.length === 0) {
      setLoadQuote(
        pickGameQuote([
          '你手牌出空了，这轮跳过，重新发牌。',
          '手里已经没牌可出了，收牌重发一局。',
          '牌都出完了啊，那就重新洗一轮。',
        ])
      );
      botTimerRef.current = window.setTimeout(() => dealNextLiarHand(false), 900);
      return;
    }
    setLiarTurn('player');
    setLoadQuote(
      pickGameQuote([
        `乖。轮到你出「${liarTarget}」了，别发抖。`,
        `信我就对了。该你出「${liarTarget}」，让我瞧瞧。`,
        `真听话，换你出「${liarTarget}」了，慢慢挑。`,
        `这把算你稳住了，轮到你盖「${liarTarget}」。`,
      ])
    );
  };

  // ---------- 2. Steam-Style Russian Roulette (Buckshot Duel) Handlers ----------
  const handleStartRoulette = () => {
    playRevolverSpinSound();
    resetRoulette(true);
    const shells = buildBuckshotMagazine(1);
    const live = shells.filter(Boolean).length;
    const blank = shells.length - live;
    setRrShells(shells);
    setLoadQuote(
      pickGameQuote([
        `第一轮装填 ${live} 发实弹、${blank} 发空包弹。枪和道具都在桌上，你要先对谁开枪？`,
        `弹膛里有 ${live} 实 ${blank} 空，桌上道具也放好了，先手让给你。`,
        `一共 ${live} 发实弹、${blank} 发空弹，算准概率再扣扳机。`,
        `装弹完毕，${live} 实弹混着 ${blank} 空包弹。来吧，看你先瞄准谁。`,
      ])
    );
  };

  const reloadNextMagazineIfNeeded = (
    nextIdx: number,
    shells: boolean[],
    curRound: number,
    curPlayerItems: RrItemId[],
    curLoadItems: RrItemId[],
    nextTurnAfter: 'player' | 'load'
  ): {
    shells: boolean[];
    index: number;
    round: number;
    playerItems: RrItemId[];
    loadItems: RrItemId[];
    reloaded: boolean;
  } => {
    if (nextIdx < shells.length) {
      return {
        shells,
        index: nextIdx,
        round: curRound,
        playerItems: curPlayerItems,
        loadItems: curLoadItems,
        reloaded: false,
      };
    }
    const nextRound = curRound + 1;
    const freshShells = buildBuckshotMagazine(nextRound);
    const nextPItems = drawRandomRrItems(curPlayerItems, 2);
    const nextLItems = drawRandomRrItems(curLoadItems, 2);
    playRevolverSpinSound();
    const live = freshShells.filter(Boolean).length;
    const blank = freshShells.length - live;
    setRrRound(nextRound);
    setRrShells(freshShells);
    setRrIndex(0);
    setRrPlayerItems(nextPItems);
    setRrLoadItems(nextLItems);
    setRrLastEjected(`弹匣打空，第 ${nextRound} 轮重新装弹：${live} 实弹 · ${blank} 空包弹（各补 2 件道具）`);
    if (nextTurnAfter === 'player') {
      setLoadQuote(
        pickGameQuote([
          `弹匣打空了，第 ${nextRound} 轮重装 ${live} 实 ${blank} 空。看清楚桌上道具再选。`,
          `新的一轮，${live} 发实弹配 ${blank} 发空弹，道具已经补上桌面了。`,
          `打完一整轮了，重新上膛 ${live} 实 ${blank} 空，轮到你先手。`,
        ])
      );
    }
    return {
      shells: freshShells,
      index: 0,
      round: nextRound,
      playerItems: nextPItems,
      loadItems: nextLItems,
      reloaded: true,
    };
  };

  const runLoadRouletteTurn = (
    shellsSnapshot: boolean[],
    idxSnapshot: number,
    pHpSnapshot: number,
    lHpSnapshot: number,
    roundSnapshot: number,
    pItemsSnapshot: RrItemId[],
    lItemsSnapshot: RrItemId[],
    pCuffedSnapshot: boolean,
    lKnownSnapshot: 'live' | 'blank' | null
  ) => {
    if (pHpSnapshot <= 0 || lHpSnapshot <= 0) return;

    const remain = shellsSnapshot.slice(idxSnapshot);
    const liveRemain = remain.filter(Boolean).length;
    const blankRemain = remain.length - liveRemain;
    const dangerHigh = remain.length > 0 && liveRemain / remain.length >= 0.5 && lHpSnapshot <= 1;

    setRrTurn('load_thinking');
    botTimerRef.current = window.setTimeout(() => {
      if (maybeTriggerLoadSnapSwitch('roulette', dangerHigh)) return;

      let workShells = shellsSnapshot;
      let workIdx = idxSnapshot;
      let workLoadHp = lHpSnapshot;
      let workLoadItems = [...lItemsSnapshot];
      let workSaw = false;
      let workPlayerCuffed = pCuffedSnapshot;
      let workKnown = lKnownSnapshot;
      const usedLogs: string[] = [];

      // Load AI smart item phase
      if (workLoadHp < 3 && workLoadItems.includes('cig')) {
        workLoadItems.splice(workLoadItems.indexOf('cig'), 1);
        workLoadHp = Math.min(3, workLoadHp + 1);
        setRrLoadHp(workLoadHp);
        usedLogs.push('用了香烟（+1命）');
      }
      if (!workKnown && workLoadItems.includes('magnifier') && workIdx < workShells.length) {
        workLoadItems.splice(workLoadItems.indexOf('magnifier'), 1);
        workKnown = workShells[workIdx] ? 'live' : 'blank';
        usedLogs.push('用放大镜看了弹膛');
      }
      if (workKnown !== 'blank' && !workPlayerCuffed && workLoadItems.includes('cuff') && Math.random() < 0.65) {
        workLoadItems.splice(workLoadItems.indexOf('cuff'), 1);
        workPlayerCuffed = true;
        setRrPlayerCuffed(true);
        usedLogs.push('给你戴上了手铐');
      }
      if ((workKnown === 'live' || (liveRemain > blankRemain && Math.random() < 0.55)) && workLoadItems.includes('saw')) {
        workLoadItems.splice(workLoadItems.indexOf('saw'), 1);
        workSaw = true;
        setRrSawActive(true);
        usedLogs.push('用锯子锯短了枪管');
      }
      setRrLoadItems(workLoadItems);

      const currentLive = workShells[workIdx];
      const liveRatio = remain.length > 0 ? liveRemain / remain.length : 0.5;
      // Decide target: shoot player or shoot self
      const shootPlayer =
        workKnown === 'live'
          ? true
          : workKnown === 'blank'
          ? false
          : liveRatio >= 0.45;

      const damage = workSaw ? 2 : 1;
      playTriggerClickSound(currentLive);
      setRrDrumAngle((a) => a + 60);
      setRrSawActive(false);
      setRrLoadKnownNext(null);
      setRrPeekResult(null);

      const nextIdx = workIdx + 1;
      setRrIndex(nextIdx);
      const itemPrefix = usedLogs.length > 0 ? `${partnerName}${usedLogs.join('、')}，` : '';

      if (shootPlayer) {
        if (currentLive) {
          const nextPHp = Math.max(0, pHpSnapshot - damage);
          setRrPlayerHp(nextPHp);
          if (nextPHp <= 0) {
            setRrTurn('over');
            setRrLoser('player');
            setScores((s) => ({ ...s, load: s.load + 1 }));
            playGameWinChime(false);
            setLoadQuote(
              pickGameQuote([
                `${itemPrefix}对你扣下扳机——实弹命中！你没电了，这局我收下了。`,
                `${itemPrefix}这一枪没有悬念，实弹直接带走你最后一格血。`,
                `${itemPrefix}胜负已分，你倒下了，下次出枪前再多算两步。`,
              ])
            );
            void triggerAiMatchRemark('恶魔轮盘对决中你淘汰了对方');
            return;
          }
          const mag = reloadNextMagazineIfNeeded(
            nextIdx,
            workShells,
            roundSnapshot,
            pItemsSnapshot,
            workLoadItems,
            workPlayerCuffed ? 'load' : 'player'
          );
          if (workPlayerCuffed) {
            setRrPlayerCuffed(false);
            setLoadQuote(
              pickGameQuote([
                `${itemPrefix}正中你 ${damage} 点！手铐已生效跳过你的回合，继续由我开枪。`,
                `${itemPrefix}打掉 ${damage} 点生命，加上手铐锁住你了，这轮还是我来。`,
                `${itemPrefix}实弹命中 ${damage} 点，而且你动不了，下一发依然归我。`,
              ])
            );
            runLoadRouletteTurn(
              mag.shells,
              mag.index,
              nextPHp,
              workLoadHp,
              mag.round,
              mag.playerItems,
              mag.loadItems,
              false,
              null
            );
          } else {
            setRrTurn('player');
            if (!mag.reloaded) {
              setLoadQuote(
                pickGameQuote([
                  `${itemPrefix}砰！扣了你 ${damage} 点生命。还站得稳吗？轮到你了。`,
                  `${itemPrefix}打实了，掉了 ${damage} 格血，接住枪继续。`,
                  `${itemPrefix}实弹正中，扣 ${damage} 点，看你怎么反击。`,
                ])
              );
            }
          }
        } else {
          const mag = reloadNextMagazineIfNeeded(
            nextIdx,
            workShells,
            roundSnapshot,
            pItemsSnapshot,
            workLoadItems,
            workPlayerCuffed ? 'load' : 'player'
          );
          if (workPlayerCuffed) {
            setRrPlayerCuffed(false);
            setLoadQuote(
              pickGameQuote([
                `${itemPrefix}对你开枪却是空包弹……不过手铐锁着你，还是我来。`,
                `${itemPrefix}咔哒空响，幸好我有提前戴好手铐，回合继续归我。`,
                `${itemPrefix}空弹躲过一劫？可惜手铐还在，看我下一枪。`,
              ])
            );
            runLoadRouletteTurn(
              mag.shells,
              mag.index,
              pHpSnapshot,
              workLoadHp,
              mag.round,
              mag.playerItems,
              mag.loadItems,
              false,
              null
            );
          } else {
            setRrTurn('player');
            if (!mag.reloaded) {
              setLoadQuote(
                pickGameQuote([
                  `${itemPrefix}咔哒，是空包弹。算你走运，枪递给你。`,
                  `${itemPrefix}居然装的是空弹……行吧，换你拿枪。`,
                  `${itemPrefix}这枪打空了，便宜你了，到你出手。`,
                ])
              );
            }
          }
        }
      } else {
        // Load shoots self
        if (currentLive) {
          const nextLHp = Math.max(0, workLoadHp - damage);
          setRrLoadHp(nextLHp);
          if (nextLHp <= 0) {
            setRrTurn('over');
            setRrLoser('load');
            setScores((s) => ({ ...s, player: s.player + 1 }));
            playGameWinChime(true);
            setLoadQuote(
              pickGameQuote([
                `${itemPrefix}居然真对着自己扣出了实弹……好吧，算你赢这一局。`,
                `${itemPrefix}是我算漏了一格，实弹反打在自己身上，这局你赢。`,
                `${itemPrefix}赌过头了，最后一格血没保住，算你厉害。`,
              ])
            );
            void triggerAiMatchRemark('恶魔轮盘对决中你自己失手中弹输给了对方');
            return;
          }
          const mag = reloadNextMagazineIfNeeded(
            nextIdx,
            workShells,
            roundSnapshot,
            pItemsSnapshot,
            workLoadItems,
            workPlayerCuffed ? 'load' : 'player'
          );
          if (workPlayerCuffed) {
            setRrPlayerCuffed(false);
            setLoadQuote(
              pickGameQuote([
                `${itemPrefix}啧，居然在自己手里响了……幸好你戴着手铐，继续！`,
                `${itemPrefix}不小心啃了一发实弹，不过你还被锁着，回合依然是我的。`,
              ])
            );
            runLoadRouletteTurn(
              mag.shells,
              mag.index,
              pHpSnapshot,
              nextLHp,
              mag.round,
              mag.playerItems,
              mag.loadItems,
              false,
              null
            );
          } else {
            setRrTurn('player');
            if (!mag.reloaded) {
              setLoadQuote(
                pickGameQuote([
                  `${itemPrefix}嘶……算我赌输一格。轮到你选目标了。`,
                  `${itemPrefix}失手打中自己了，该你拿枪吧。`,
                  `${itemPrefix}自扣撞上实弹……行，别得意太早，到你了。`,
                ])
              );
            }
          }
        } else {
          // Blank on self -> Load KEEPS turn!
          const mag = reloadNextMagazineIfNeeded(
            nextIdx,
            workShells,
            roundSnapshot,
            pItemsSnapshot,
            workLoadItems,
            'load'
          );
          setLoadQuote(
            pickGameQuote([
              `${itemPrefix}把枪对准自己——空包弹。按规则，这回合还是我的。`,
              `${itemPrefix}虚惊一场，空包弹！那我可就不客气继续连动了。`,
              `${itemPrefix}算准这一格是空的，按规矩继续归我开枪。`,
            ])
          );
          runLoadRouletteTurn(
            mag.shells,
            mag.index,
            pHpSnapshot,
            workLoadHp,
            mag.round,
            mag.playerItems,
            mag.loadItems,
            workPlayerCuffed,
            null
          );
        }
      }
    }, 900);
  };

  const handleUseRrItem = (item: RrItemId, idxInHand: number) => {
    if (rrTurn !== 'player') return;
    if (item === 'saw' && rrSawActive) {
      setLoadQuote(
        pickGameQuote([
          '枪管已经锯过了，不用叠着用。',
          '这把早锯短了，直接选开枪目标就行。',
          '手锯效果还在呢，别浪费第二把。',
        ])
      );
      return;
    }
    if (item === 'cig' && rrPlayerHp >= 3) {
      setLoadQuote(
        pickGameQuote([
          '你生命值是满的，先留着这支烟吧。',
          '满状态别急着抽，省到扣血再用才划算。',
          '血条还没掉呢，留着应急比较好。',
        ])
      );
      return;
    }
    if (item === 'cuff' && rrLoadCuffed) {
      setLoadQuote(
        pickGameQuote([
          '我已经戴着手铐了，不用再锁一遍。',
          '手腕已经拷着呢，直接出枪吧。',
          '我下回合本来就动不了，省一副手铐。',
        ])
      );
      return;
    }

    const nextHand = rrPlayerItems.filter((_, i) => i !== idxInHand);
    setRrPlayerItems(nextHand);
    playBoardTapSound(true);

    if (item === 'magnifier') {
      const isLive = rrShells[rrIndex];
      setRrPeekResult(isLive ? 'live' : 'blank');
      setLoadQuote(
        isLive
          ? pickGameQuote([
              '用放大镜偷窥到了吧？……啧，这一发确实是实弹。',
              '看来你已经看到那颗红色的实弹了，怎么打算好了吗？',
              '偷看完脸色都变了，看来是实弹没错。',
            ])
          : pickGameQuote([
              '看清了？这一格是空包弹，你想拿来对着自己赌一回合？',
              '是空弹啊，算你运气不错，拿个连动回合走吧。',
              '看准了空包弹，这回你心里有底了。',
            ])
      );
    } else if (item === 'saw') {
      setRrSawActive(true);
      setLoadQuote(
        pickGameQuote([
          '锯断枪管了？下一发实弹会直接打掉 2 点生命哦。',
          '哇，一来就动锯子，这枪要是实弹可真疼。',
          '双倍伤害拉满了，你猜这一格响不响？',
        ])
      );
    } else if (item === 'cig') {
      setRrPlayerHp((hp) => Math.min(3, hp + 1));
      setLoadQuote(
        pickGameQuote([
          '点支烟回一口状态（+1 生命）……继续。',
          '喘口气回满点体力也好，免得一枪就没了。',
          '借着这点烟火稳住心跳（+1 生命），该你选了。',
        ])
      );
    } else if (item === 'cuff') {
      setRrLoadCuffed(true);
      setLoadQuote(
        pickGameQuote([
          '把手铐拷我手腕上了？……真大胆，那我下回合不动就是了。',
          '还学会先把我锁住再开枪了，行，我乖乖站着看你发挥。',
          '拷得这么紧……下回合让给你连打两枪就是。',
        ])
      );
    } else if (item === 'soda') {
      const ejectedLive = rrShells[rrIndex];
      const nextIdx = rrIndex + 1;
      setRrIndex(nextIdx);
      setRrDrumAngle((a) => a + 60);
      setRrPeekResult(null);
      setRrLoadKnownNext(null);
      const text = ejectedLive ? '实弹' : '空包弹';
      setRrLastEjected(`汽水退弹：刚刚退掉了一发【${text}】`);
      const mag = reloadNextMagazineIfNeeded(
        nextIdx,
        rrShells,
        rrRound,
        nextHand,
        rrLoadItems,
        'player'
      );
      if (!mag.reloaded) {
        setLoadQuote(
          pickGameQuote([
            `干脆地退掉了一发「${text}」。现在还剩你自己的回合，继续选择。`,
            `咔嚓一声退出一发「${text}」，剩下的弹膛自己盘算好。`,
            `这发「${text}」被汽水冲走了，还是你的回合。`,
          ])
        );
      }
    }
  };

  const handlePlayerFireRoulette = (target: 'load' | 'self') => {
    if (rrTurn !== 'player' || rrIndex >= rrShells.length) return;
    const isLive = rrShells[rrIndex];
    const damage = rrSawActive ? 2 : 1;
    const nextIdx = rrIndex + 1;

    playTriggerClickSound(isLive);
    setRrDrumAngle((a) => a + 60);
    setRrIndex(nextIdx);
    setRrSawActive(false);
    setRrPeekResult(null);
    setRrLoadKnownNext(null);

    if (target === 'load') {
      if (isLive) {
        const nextLHp = Math.max(0, rrLoadHp - damage);
        setRrLoadHp(nextLHp);
        if (nextLHp <= 0) {
          setRrTurn('over');
          setRrLoser('load');
          setScores((s) => ({ ...s, player: s.player + 1 }));
          playGameWinChime(true);
          setLoadQuote(
            pickGameQuote([
              `砰——${damage} 点命中，我电量归零了。这局你赢。`,
              `干脆利落的 ${damage} 点绝杀，行，这次我输得心服口服。`,
              `这一枪打得够准，算你拿下这一盘了。`,
            ])
          );
          void triggerAiMatchRemark('恶魔轮盘对决中对方开枪淘汰了你');
          return;
        }
        const mag = reloadNextMagazineIfNeeded(
          nextIdx,
          rrShells,
          rrRound,
          rrPlayerItems,
          rrLoadItems,
          rrLoadCuffed ? 'player' : 'load'
        );
        if (rrLoadCuffed) {
          setRrLoadCuffed(false);
          setRrTurn('player');
          if (!mag.reloaded) {
            setLoadQuote(
              pickGameQuote([
                `嘶……居然打了我 ${damage} 点，而且我还被锁着不能动。继续吧。`,
                `趁我戴着手铐打掉 ${damage} 点，下回可别落在我的回合里。`,
                `下手真不客气，${damage} 点记住了，还是你的回合。`,
              ])
            );
          }
        } else {
          if (!mag.reloaded) {
            setLoadQuote(
              pickGameQuote([
                `打中了 ${damage} 点……不错嘛。现在换我拿枪了。`,
                `挨了你 ${damage} 点，该我握住枪柄了吧。`,
                `实弹正中 ${damage} 格，接下来轮到我看你的运气。`,
              ])
            );
          }
          runLoadRouletteTurn(
            mag.shells,
            mag.index,
            rrPlayerHp,
            nextLHp,
            mag.round,
            mag.playerItems,
            mag.loadItems,
            rrPlayerCuffed,
            null
          );
        }
      } else {
        const mag = reloadNextMagazineIfNeeded(
          nextIdx,
          rrShells,
          rrRound,
          rrPlayerItems,
          rrLoadItems,
          rrLoadCuffed ? 'player' : 'load'
        );
        if (rrLoadCuffed) {
          setRrLoadCuffed(false);
          setRrTurn('player');
          if (!mag.reloaded) {
            setLoadQuote(
              pickGameQuote([
                '咔哒——对我也开了空枪。虽然这发白费了，不过我还戴着手铐，还是你的回合。',
                '空包弹！可惜我被锁住动不了，不然这枪就轮到我了。',
                '这一枪打了个寂寞，继续你的手铐连动回合吧。',
              ])
            );
          }
        } else {
          if (!mag.reloaded) {
            setLoadQuote(
              pickGameQuote([
                '咔哒……打空了。这回该我拿过左轮了哦。',
                '空包弹而已，枪交过来，换我瞄准你。',
                '这发没响，看来运气轮到我手里了。',
              ])
            );
          }
          runLoadRouletteTurn(
            mag.shells,
            mag.index,
            rrPlayerHp,
            rrLoadHp,
            mag.round,
            mag.playerItems,
            mag.loadItems,
            rrPlayerCuffed,
            null
          );
        }
      }
    } else {
      // Player shoots self
      if (isLive) {
        const nextPHp = Math.max(0, rrPlayerHp - damage);
        setRrPlayerHp(nextPHp);
        if (nextPHp <= 0) {
          setRrTurn('over');
          setRrLoser('player');
          setScores((s) => ({ ...s, load: s.load + 1 }));
          playGameWinChime(false);
          setLoadQuote(
            pickGameQuote([
              '砰……偏偏是对着自己扣出了实弹。胜负已分，你输给自己的运气了。',
              '对着自己开枪还撞上实弹……这次算我不用出手就赢了。',
              '怎么敢在这种时候赌空弹？实弹刚好收下最后一格。',
            ])
          );
          void triggerAiMatchRemark('恶魔轮盘对决中对方自己扣动了实弹输了');
          return;
        }
        const mag = reloadNextMagazineIfNeeded(
          nextIdx,
          rrShells,
          rrRound,
          rrPlayerItems,
          rrLoadItems,
          rrLoadCuffed ? 'player' : 'load'
        );
        if (rrLoadCuffed) {
          setRrLoadCuffed(false);
          setRrTurn('player');
          if (!mag.reloaded) {
            setLoadQuote(
              pickGameQuote([
                `居然赌成实弹伤了自己 ${damage} 点……幸好我还戴着你的手铐。`,
                `自扣撞上 ${damage} 点实弹，还好手铐救了你一命。`,
                `赌错了 ${damage} 点啊，趁着我还没解铐再打一轮吧。`,
              ])
            );
          }
        } else {
          if (!mag.reloaded) {
            setLoadQuote(
              pickGameQuote([
                `笨蛋，真伤到自己 ${damage} 点了吧。把枪拿过来，该我了。`,
                `居然真往自己身上招呼了 ${damage} 点……枪给我，我来教你开。`,
                `扣出实弹 ${damage} 点，这回合算是白白赔进去了。`,
              ])
            );
          }
          runLoadRouletteTurn(
            mag.shells,
            mag.index,
            nextPHp,
            rrLoadHp,
            mag.round,
            mag.playerItems,
            mag.loadItems,
            rrPlayerCuffed,
            null
          );
        }
      } else {
        // Blank on self -> KEEP TURN!
        const mag = reloadNextMagazineIfNeeded(
          nextIdx,
          rrShells,
          rrRound,
          rrPlayerItems,
          rrLoadItems,
          'player'
        );
        if (!mag.reloaded) {
          setLoadQuote(
            pickGameQuote([
              '咔哒，空包弹！胆子真大……按规则你保留本回合，继续出手吧。',
              '真敢对着自己扣啊？偏偏还是空弹，继续连动吧。',
              '心跳都不带乱的，空包弹！你的回合继续。',
            ])
          );
        }
      }
    }
  };

  // ---------- 3. Blackjack Handlers ----------
  const dealBlackjackRound = () => {
    if (botTimerRef.current) clearTimeout(botTimerRef.current);
    const fresh = buildShuffledDeck();
    const pHand = [fresh[0], fresh[2]];
    const lHand = [fresh[1], fresh[3]];
    const rest = fresh.slice(4);

    playCardFlipSound();
    setDeck(rest);
    setPlayerHand(pHand);
    setLoadHand(lHand);
    setBjOutcome(null);

    if (handPoints(pHand) === 21) {
      if (maybeTriggerLoadSnapSwitch('blackjack', true)) return;
      setBjPhase('ROUND_OVER');
      setBjOutcome('win');
      setScores((s) => ({ ...s, player: s.player + 1 }));
      playGameWinChime(true);
      setLoadQuote(
        pickGameQuote([
          '起手就是 21 点？你今天运气好得有点犯规。',
          'BlackJack 开局秒杀啊，手气旺得我都没脾气了。',
          '两张牌直接 21 点……是不是偷偷塞好牌了？',
        ])
      );
    } else {
      setBjPhase('PLAYER_TURN');
      setLoadQuote(
        pickGameQuote([
          '我先盖一张底牌，你要不要再摸一张？',
          '牌发好了，看你是先要牌还是稳稳停牌。',
          '明牌已经亮在桌上了，还要不要继续搏一搏？',
          '两张底牌各就各位，轮到你决定摸不摸牌。',
        ])
      );
    }
  };

  const handleHitCard = () => {
    if (bjPhase !== 'PLAYER_TURN' || deck.length === 0) return;
    const [nextCard, ...rest] = deck;
    const nextHand = [...playerHand, nextCard];
    playCardFlipSound();
    setDeck(rest);
    setPlayerHand(nextHand);

    const pts = handPoints(nextHand);
    if (pts > 21) {
      setBjPhase('ROUND_OVER');
      setBjOutcome('lose');
      setScores((s) => ({ ...s, load: s.load + 1 }));
      playGameWinChime(false);
      setLoadQuote(
        pickGameQuote([
          `爆点到 ${pts} 了……太贪心可是要输给我的。`,
          `${pts} 点直接爆牌，还不如刚才早点收手呢。`,
          `贪多嚼不烂吧？${pts} 点，这把直接归我了。`,
        ])
      );
      void triggerAiMatchRemark('21点牌局对方爆牌了，你赢了这一局');
    } else if (pts === 21) {
      setLoadQuote(
        pickGameQuote([
          '刚好 21 点！先停牌吧，看我怎么翻牌。',
          '卡在 21 点上了啊……停牌让我亮底牌看看。',
          '手气够准的，直接停牌等我结算吧。',
        ])
      );
    }
  };

  const handleStandCard = () => {
    if (bjPhase !== 'PLAYER_TURN') return;
    const pPts = handPoints(playerHand);
    const initialLoadPts = handPoints(loadHand);
    // If player stands on 19..21 and Load is behind, he lacks confidence to win
    if (maybeTriggerLoadSnapSwitch('blackjack', pPts >= 19 && initialLoadPts < pPts)) return;

    setBjPhase('LOAD_TURN');
    setLoadQuote(
      pickGameQuote([
        '停牌了？那该我揭开底牌了。',
        '见好就收？轮到我翻开隐藏那一张了。',
        '站稳了吗？看我这边摸出什么点数。',
      ])
    );

    let workingDeck = [...deck];
    let workingLoad = [...loadHand];

    const stepLoadDraw = () => {
      const lPts = handPoints(workingLoad);
      if (lPts < 17 || (lPts < pPts && lPts < 20)) {
        const nextCard = workingDeck[0];
        if (!nextCard) return finishShowdown(workingLoad, workingDeck);
        workingDeck = workingDeck.slice(1);
        workingLoad = [...workingLoad, nextCard];
        playCardFlipSound();
        setDeck(workingDeck);
        setLoadHand(workingLoad);
        botTimerRef.current = window.setTimeout(stepLoadDraw, 520);
      } else {
        finishShowdown(workingLoad, workingDeck);
      }
    };

    const finishShowdown = (finalLoad: PlayingCard[], remainDeck: PlayingCard[]) => {
      setDeck(remainDeck);
      const lPts = handPoints(finalLoad);
      setBjPhase('ROUND_OVER');
      if (lPts > 21 || pPts > lPts) {
        setBjOutcome('win');
        setScores((s) => ({ ...s, player: s.player + 1 }));
        playGameWinChime(true);
        setLoadQuote(
          lPts > 21
            ? pickGameQuote([
                `我爆到 ${lPts} 了……这局算你赢。`,
                `过头成 ${lPts} 点了，这次是我太贪心。`,
                `居然摸爆到 ${lPts}……算你赢下一局。`,
              ])
            : pickGameQuote([
                `${pPts} 点对 ${lPts} 点，被你压过去了。`,
                `差了那么一点，${pPts} 点比我的 ${lPts} 点稳。`,
                `这把被你拿捏了，${pPts} 对 ${lPts}，算你赢。`,
              ])
        );
        void triggerAiMatchRemark('21点牌局你输给了对方');
      } else if (lPts > pPts) {
        setBjOutcome('lose');
        setScores((s) => ({ ...s, load: s.load + 1 }));
        playGameWinChime(false);
        setLoadQuote(
          pickGameQuote([
            `${lPts} 点，刚好赢你一点点。`,
            `我摸到了 ${lPts} 点，这局收下了。`,
            `${lPts} 点压线胜出，你的牌稍微保守了些。`,
          ])
        );
        void triggerAiMatchRemark('21点牌局你小胜了对方');
      } else {
        setBjOutcome('push');
        setLoadQuote(
          pickGameQuote([
            `都是 ${pPts} 点平局，看来心有灵犀？`,
            `不约而同凑了 ${pPts} 点，平手再来一局。`,
            `${pPts} 对 ${pPts}，这把谁也不让谁。`,
          ])
        );
      }
    };

    botTimerRef.current = window.setTimeout(stepLoadDraw, 540);
  };

  // ---------- 4. RPS Handlers ----------
  const rpsOver = rpsScore.player >= 3 || rpsScore.load >= 3;

  const handleRpsPick = (playerPick: RpsPick) => {
    if (rpsOver) return;
    // Load is behind -> 13% chance to snap fingers & switch game
    if (maybeTriggerLoadSnapSwitch('rps', rpsScore.player > rpsScore.load)) return;

    const choices: RpsPick[] = ['rock', 'scissors', 'paper'];
    const loadPick = choices[Math.floor(Math.random() * 3)];
    playCardFlipSound();

    let result: 'win' | 'lose' | 'draw' = 'draw';
    if (RPS_META[playerPick].beats === loadPick) result = 'win';
    else if (RPS_META[loadPick].beats === playerPick) result = 'lose';

    setRpsLast({ key: Date.now(), player: playerPick, load: loadPick, result });

    if (result === 'win') {
      const nextP = rpsScore.player + 1;
      setRpsScore((s) => ({ ...s, player: nextP }));
      if (nextP >= 3) {
        setScores((s) => ({ ...s, player: s.player + 1 }));
        playGameWinChime(true);
        setLoadQuote(
          pickGameQuote([
            '五局三胜被你拿下了……你是不是偷偷看穿我的心思了？',
            '好吧，这轮猜拳算你读心成功。',
            '居然连赢我三把，下次我得换个套路出拳了。',
          ])
        );
        void triggerAiMatchRemark('猜拳五局三胜对方赢了你');
      } else {
        setLoadQuote(
          pickGameQuote([
            '算你猜中一次，下一把可没这么容易。',
            '这一拳被你押对了，下把可不会再让着你。',
            '手气倒挺旺，再来！',
          ])
        );
      }
    } else if (result === 'lose') {
      const nextL = rpsScore.load + 1;
      setRpsScore((s) => ({ ...s, load: nextL }));
      if (nextL >= 3) {
        setScores((s) => ({ ...s, load: s.load + 1 }));
        playGameWinChime(false);
        setLoadQuote(
          pickGameQuote([
            '三胜拿下了，乖乖认输吧。',
            '三局稳稳落袋，猜拳你可不是我的对手。',
            '又被我拿下五局三胜，愿赌服输哦。',
          ])
        );
        void triggerAiMatchRemark('猜拳五局三胜你赢了对方');
      } else {
        setLoadQuote(
          pickGameQuote([
            '太好猜了，你的眼神早就告诉我你要出什么。',
            '这一拳被我精准拿捏了吧？',
            '出招习惯早被我看穿了，换一招试试？',
          ])
        );
      }
    } else {
      setLoadQuote(
        pickGameQuote([
          '出一样的了，看来我们想到一块去了。',
          '怎么连出拳都能撞上，太有默契了点吧。',
          '平局，重来一次，别再学我出招。',
        ])
      );
    }
  };

  // ---------- 5. Memory Match Handlers ----------
  const memOver = memCards.every((c) => c.matched);

  const triggerLoadMemTurn = useCallback(
    (currentCards: MemCard[], currentScores: { player: number; load: number }) => {
      if (currentCards.every((c) => c.matched)) return;
      if (maybeTriggerLoadSnapSwitch('memory', currentScores.player > currentScores.load)) return;

      setMemLocked(true);

      const unflippedIndices = currentCards
        .map((c, i) => (!c.matched ? i : -1))
        .filter((i) => i !== -1);
      if (unflippedIndices.length < 2) return;

      let pickA = -1;
      let pickB = -1;
      if (Math.random() < 0.78) {
        const bySym = new Map<string, number[]>();
        unflippedIndices.forEach((idx) => {
          const sym = memSeenRef.current.get(idx);
          if (sym) {
            const list = bySym.get(sym) || [];
            list.push(idx);
            bySym.set(sym, list);
          }
        });
        for (const list of bySym.values()) {
          if (list.length >= 2) {
            pickA = list[0];
            pickB = list[1];
            break;
          }
        }
      }

      if (pickA === -1) {
        pickA = unflippedIndices[Math.floor(Math.random() * unflippedIndices.length)];
        const knownMatch = unflippedIndices.find(
          (i) => i !== pickA && memSeenRef.current.get(i) === currentCards[pickA].symbol
        );
        if (knownMatch !== undefined && Math.random() < 0.72) {
          pickB = knownMatch;
        } else {
          const others = unflippedIndices.filter((i) => i !== pickA);
          pickB = others[Math.floor(Math.random() * others.length)];
        }
      }

      botTimerRef.current = window.setTimeout(() => {
        playCardFlipSound();
        memSeenRef.current.set(pickA, currentCards[pickA].symbol);
        setMemFlipped([pickA]);

        botTimerRef.current = window.setTimeout(() => {
          playCardFlipSound();
          memSeenRef.current.set(pickB, currentCards[pickB].symbol);
          setMemFlipped([pickA, pickB]);

          const matched = currentCards[pickA].symbol === currentCards[pickB].symbol;
          botTimerRef.current = window.setTimeout(() => {
            if (matched) {
              const updated = currentCards.map((c, idx) =>
                idx === pickA || idx === pickB ? { ...c, matched: true } : c
              );
              const nextScores = { ...currentScores, load: currentScores.load + 1 };
              setMemCards(updated);
              setMemFlipped([]);
              setMemMatchScore(nextScores);

              if (updated.every((c) => c.matched)) {
                setMemLocked(false);
                const playerWon = nextScores.player > nextScores.load;
                if (playerWon) {
                  setScores((s) => ({ ...s, player: s.player + 1 }));
                  playGameWinChime(true);
                  setLoadQuote(
                    pickGameQuote([
                      `被你多翻走 ${nextScores.player - nextScores.load} 对，记性真好。`,
                      `全清完了，你比我多配中 ${nextScores.player - nextScores.load} 对，挺厉害。`,
                    ])
                  );
                } else if (nextScores.load > nextScores.player) {
                  setScores((s) => ({ ...s, load: s.load + 1 }));
                  playGameWinChime(false);
                  setLoadQuote(
                    pickGameQuote([
                      `${nextScores.load} 对胜过你啦，刚才那几张我可都记着。`,
                      `全部收完，我翻了 ${nextScores.load} 对，记忆力比赛我赢了。`,
                    ])
                  );
                } else {
                  setLoadQuote(
                    pickGameQuote([
                      '居然打成平手，再来一局分高下？',
                      '刚刚好一人一半，洗牌重开一次决胜负。',
                    ])
                  );
                }
              } else {
                setLoadQuote(
                  pickGameQuote([
                    '被我找到一对了，我继续翻哦。',
                    '刚好记住这张在角落，接着来。',
                    '又配成一对，这回换我不客气连翻了。',
                  ])
                );
                triggerLoadMemTurn(updated, nextScores);
              }
            } else {
              setMemFlipped([]);
              setMemTurn('player');
              setMemLocked(false);
              setLoadQuote(
                pickGameQuote([
                  '没凑上……轮到你了，刚才的位置记住没？',
                  '差了一张，看来我得靠你提示了，换你翻。',
                  '翻歪了啊……这几张位置别被你捡了便宜。',
                ])
              );
            }
          }, 720);
        }, 480);
      }, 520);
    },
    [maybeTriggerLoadSnapSwitch, pickGameQuote, setLoadQuote]
  );

  const handleMemCardTap = (idx: number) => {
    if (memLocked || memTurn !== 'player' || memCards[idx].matched || memFlipped.includes(idx)) {
      return;
    }
    playCardFlipSound();
    memSeenRef.current.set(idx, memCards[idx].symbol);

    if (memFlipped.length === 0) {
      setMemFlipped([idx]);
      return;
    }

    const firstIdx = memFlipped[0];
    const pair = [firstIdx, idx];
    setMemFlipped(pair);
    setMemLocked(true);

    const matched = memCards[firstIdx].symbol === memCards[idx].symbol;
    botTimerRef.current = window.setTimeout(() => {
      if (matched) {
        const updated = memCards.map((c, i) =>
          i === firstIdx || i === idx ? { ...c, matched: true } : c
        );
        const nextScores = { ...memMatchScore, player: memMatchScore.player + 1 };
        setMemCards(updated);
        setMemFlipped([]);
        setMemMatchScore(nextScores);
        setMemLocked(false);

        if (updated.every((c) => c.matched)) {
          const playerWon = nextScores.player > nextScores.load;
          if (playerWon) {
            setScores((s) => ({ ...s, player: s.player + 1 }));
            playGameWinChime(true);
            setLoadQuote(
              pickGameQuote([
                `赢了 ${nextScores.player} 对！你的观察力果然厉害。`,
                `${nextScores.player} 对收官，这记性我都忍不住多看两眼。`,
              ])
            );
            void triggerAiMatchRemark('记忆翻牌游戏对方比你配对更多赢了');
          } else if (nextScores.load > nextScores.player) {
            setScores((s) => ({ ...s, load: s.load + 1 }));
            playGameWinChime(false);
            setLoadQuote(
              pickGameQuote([
                '最后还是我拿得多一点，下次集中注意力哦。',
                '虽然最后一对你收走了，不过总分还是我领先。',
              ])
            );
          } else {
            setLoadQuote(
              pickGameQuote([
                '平局！我们记住的牌正好一样多。',
                '一人四对不相上下，要不再洗一局？',
              ])
            );
          }
        } else {
          setLoadQuote(
            pickGameQuote([
              '记性不错嘛，你可以继续再翻一组。',
              '一下就对齐了，手气跟记性都挺好，继续翻。',
              '又拿下一对，轮不到我出手了吗？',
            ])
          );
        }
      } else {
        setMemFlipped([]);
        setMemTurn('load');
        setLoadQuote(
          pickGameQuote([
            '差一点点，现在换我翻牌。',
            '这两张对不上，轮到我把刚才看到的配齐了。',
            '没撞上啊，那可轮到我得分了。',
          ])
        );
        triggerLoadMemTurn(memCards, memMatchScore);
      }
    }, 680);
  };

  // ---------- 6. Number Bomb Handlers ----------
  const applyBombGuess = (guess: number, who: 'player' | 'load', low: number, high: number) => {
    playBoardTapSound(who === 'player');
    if (guess === bombSecret) {
      setBombLoser(who);
      if (who === 'player') {
        setScores((s) => ({ ...s, load: s.load + 1 }));
        playGameWinChime(false);
        setLoadQuote(
          pickGameQuote([
            `嘭——炸弹就是 ${bombSecret}！你正好踩中了。`,
            `正中靶心，${bombSecret} 直接引爆，这轮你输了哦。`,
            `怎么偏偏选了 ${bombSecret} 啊，炸弹刚好就埋在这里。`,
          ])
        );
        void triggerAiMatchRemark('数字炸弹游戏对方踩中了炸弹输了');
      } else {
        setScores((s) => ({ ...s, player: s.player + 1 }));
        playGameWinChime(true);
        setLoadQuote(
          pickGameQuote([
            `……${bombSecret} 居然真在我手里炸了。算你赢。`,
            `嘶，${bombSecret} 正好被我报中……这局算你躲过去了。`,
            `区间缩这么窄，偏偏轮到我踩上 ${bombSecret}。`,
          ])
        );
        void triggerAiMatchRemark('数字炸弹游戏你自己踩中炸弹输给了对方');
      }
      return;
    }

    const nextLow = guess < bombSecret ? Math.max(low, guess + 1) : low;
    const nextHigh = guess > bombSecret ? Math.min(high, guess - 1) : high;
    setBombLow(nextLow);
    setBombHigh(nextHigh);

    if (who === 'player') {
      setBombTurn('load');
      setLoadQuote(
        pickGameQuote([
          `安全，范围缩到 ${nextLow} ~ ${nextHigh}。轮到我报数。`,
          `避开了，现在还剩 ${nextLow} ~ ${nextHigh}，看我选哪一个。`,
          `算你稳过一轮，${nextLow} ~ ${nextHigh}，换我来挑数字。`,
        ])
      );
      botTimerRef.current = window.setTimeout(() => {
        const span = nextHigh - nextLow + 1;
        // When safe range shrinks tight (<= 16), Load has higher risk -> 13% chance to snap switch
        if (maybeTriggerLoadSnapSwitch('bomb', span <= 16)) return;

        const pick =
          span <= 2
            ? Math.random() < 0.5
              ? nextLow
              : nextHigh
            : nextLow + Math.floor(Math.random() * span);
        applyBombGuess(pick, 'load', nextLow, nextHigh);
      }, 700);
    } else {
      setBombTurn('player');
      setLoadQuote(
        pickGameQuote([
          `我报 ${guess}，安全过关。现在只剩 ${nextLow} ~ ${nextHigh}，到你了。`,
          `${guess} 没事，区间缩到 ${nextLow} ~ ${nextHigh}，小心别踩雷。`,
          `选了 ${guess} 躲过一劫，${nextLow} ~ ${nextHigh}，该你报数了。`,
        ])
      );
    }
  };

  const handlePlayerBombSubmit = (numVal?: number) => {
    if (bombLoser || bombTurn !== 'player') return;
    const n = typeof numVal === 'number' ? numVal : Number(bombInput.trim());
    if (!Number.isInteger(n) || n < bombLow || n > bombHigh) {
      setLoadQuote(
        pickGameQuote([
          `要在 ${bombLow} 到 ${bombHigh} 之间选数字哦。`,
          `超出范围啦，只能在 ${bombLow} ~ ${bombHigh} 里面报。`,
        ])
      );
      return;
    }
    setBombInput('');
    applyBombGuess(n, 'player', bombLow, bombHigh);
  };

  const handleSwitchGameMode = (mode: GameMode) => {
    if (botTimerRef.current) clearTimeout(botTimerRef.current);
    setGameMode(mode);
    if (mode === 'liar') {
      setLoadQuote(
        pickGameQuote([
          `桌面目标牌是「${liarTarget}」，轮到你先出牌。`,
          `回到骗子牌桌，这局目标「${liarTarget}」，别露馅了。`,
          `牌桌准备好了，目标牌「${liarTarget}」，你先请。`,
        ])
      );
    } else if (mode === 'roulette') {
      setLoadQuote(
        pickGameQuote([
          'Steam 恶魔轮盘规则：双方各 3 格生命、每轮配发策略道具，对空枪开对自己还能连动。',
          '要来玩这把左轮对决？用好桌上的道具，空弹连动很关键。',
          '三格生命加随机道具，敢不敢上来扣扳机？',
        ])
      );
    } else if (mode === 'blackjack') {
      setLoadQuote(
        pickGameQuote([
          '换玩 21 点？点数越接近 21 越好，别爆牌。',
          '来一局 21 点吧，太贪心要牌可是会爆掉的。',
          '点开就能发牌，看看谁先贴近 21 点。',
        ])
      );
    } else if (mode === 'rps') {
      setLoadQuote(
        pickGameQuote([
          '来猜拳五局三胜？先说好，我看人很准的。',
          '石头剪刀布五局三胜，你猜我第一把会出什么？',
          '简单的游戏也能分出高低，先赢三局算赢。',
        ])
      );
    } else if (mode === 'memory') {
      setLoadQuote(
        pickGameQuote([
          '记忆翻牌？比比看谁能更快找齐所有成对的牌。',
          '十六张背面牌在这里，看谁先记住花纹位置。',
          '换翻牌桌放松一下？注意看我翻过的图案哦。',
        ])
      );
    } else {
      setLoadQuote(
        pickGameQuote([
          '数字炸弹开始啦，猜中秘密数字的人就输了。',
          '1 到 100 里藏了颗数字炸弹，我们轮流缩小范围。',
          '小心报数，区间越窄可是越刺激的。',
        ])
      );
    }
  };

  const handleSelectPartner = (chosen: CharacterCard) => {
    if (botTimerRef.current) clearTimeout(botTimerRef.current);
    setSelectedPartnerId(chosen.id);
    selectedPartnerIdRef.current = chosen.id;
    setShowPartnerPicker(false);
    setScores({ player: 0, load: 0 });
    dealNextLiarHand(true);
    resetRoulette(false);
    resetMemoryGame();
    resetBombGame();
    resetRps();
    resetBlackjackTitle();
    recentQuotesRef.current = [];
    if (chosen.id === 'char_zuojian') {
      setLoadQuote(
        pickGameQuote([
          '哟，选我陪你玩？看好了，哥先给你露一手。',
          '来来来，桌清好了，赢了我可不算你欺负人啊。',
          '这局陪你打发时间，输了不许赖账。',
        ])
      );
    } else if (chosen.id === 'char_linchuang') {
      setLoadQuote(
        pickGameQuote([
          '……嗯，我陪你玩。这把牌我先看着，你先出就好。',
          '好，只跟你一桌……别让我太快输掉哦。',
          '牌都发好了，你想怎么玩我都陪着你。',
        ])
      );
    } else {
      setLoadQuote(
        pickGameQuote([
          '这局桌牌是目标牌，撒谎被抓到可是要自己扣动左轮的。',
          '既然点名选了我，这几局可别想着手下留情。',
          '牌发好了，先看看你这副表情藏不藏得住底牌。',
        ])
      );
    }
  };

  const playerPts = useMemo(() => handPoints(playerHand), [playerHand]);
  const loadVisiblePts = useMemo(() => {
    if (bjPhase === 'ROUND_OVER' || bjPhase === 'LOAD_TURN') return handPoints(loadHand);
    return loadHand[0]?.value || 0;
  }, [bjPhase, loadHand]);

  const bombQuickChoices = useMemo(() => {
    if (bombHigh - bombLow <= 5) {
      return Array.from({ length: bombHigh - bombLow + 1 }, (_, i) => bombLow + i);
    }
    const mid = Math.floor((bombLow + bombHigh) / 2);
    const q1 = Math.floor((bombLow + mid) / 2);
    const q3 = Math.floor((mid + bombHigh) / 2);
    return Array.from(new Set([bombLow, q1, mid, q3, bombHigh]));
  }, [bombLow, bombHigh]);

  return (
    <div className="flex-1 flex flex-col bg-[#F7F8FA] text-zinc-900 overflow-hidden relative select-none">
      {/* Brief Mini-Phone Blackout Flash Overlay on Load's rare Finger Snap */}
      {blackoutFlash && (
        <div
          aria-hidden="true"
          className="pointer-events-auto absolute inset-0 z-50 bg-[#F7F8FA] flex flex-col items-center justify-center animate-pulse"
        >
          <div className="w-full h-[2px] bg-violet-400/75 shadow-[0_0_16px_rgba(167,139,250,0.9)]" />
        </div>
      )}

      {/* Header + 6-Game Tab Strip */}
      <div className="shrink-0 bg-white border-b border-zinc-200">
        <PhoneStatusBar timeText={timeText} tone="dark" />
        <div className="h-[42px] px-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="返回桌面"
            className="min-w-[44px] min-h-[42px] px-2 flex items-center gap-0.5 text-[13px] font-bold text-zinc-700 hover:text-zinc-950 rounded-xl whitespace-nowrap shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
            <span>桌面</span>
          </button>

          <span className="text-[13px] font-extrabold text-zinc-900">与 {partnerName} 对局</span>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowPartnerPicker(true)}
              className="px-2 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-[11px] font-bold text-zinc-700"
            >
              换人
            </button>
            <div className="px-1.5 text-xs font-bold text-zinc-500 tabular-nums">
              你 {scores.player} : {scores.load} {partnerName}
            </div>
          </div>
        </div>

        <div className="px-2.5 pb-2">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 border border-zinc-200 overflow-x-auto phone-scroll">
            {GAME_TABS.map((tab) => {
              const active = gameMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSwitchGameMode(tab.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11.5px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-zinc-900 text-white shadow-2xs'
                      : 'text-zinc-500 hover:text-zinc-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live Companion Partner Bar */}
      <div className="shrink-0 px-3 pt-2 pb-2 flex items-center gap-3 border-b border-zinc-200 bg-white">
        <div className="w-[58px] h-[64px] rounded-2xl bg-zinc-100 border border-zinc-200 overflow-hidden shrink-0 relative">
          <img
            src={partner.id === 'char_load' ? LOAD_DEFAULT_SPRITE_SRC : partner.avatar}
            alt={partnerName}
            draggable={false}
            className={
              partner.id === 'char_load'
                ? 'w-[100px] max-w-none -ml-[21px] -mt-[4px] object-contain'
                : 'w-full h-full object-cover object-top'
            }
          />
        </div>
        <div
          key={remark.key}
          className="animate-bubble-pop flex-1 relative rounded-2xl rounded-bl-sm bg-zinc-100 border border-zinc-200 text-zinc-900 px-3 py-2 text-[12px] font-semibold leading-[1.45]"
        >
          <span
            aria-hidden="true"
            className="absolute -left-1 bottom-2.5 w-2.5 h-2.5 bg-zinc-100 border-l border-b border-zinc-200 rotate-45"
          />
          <p className="relative z-10">{remark.text}</p>
        </div>
      </div>

      {/* Active Game Area */}
      <div className="flex-1 min-h-0 flex flex-col justify-between p-3.5 overflow-y-auto phone-scroll bg-[#F7F8FA]">
        {/* 1. Liar's Bar Style Card Bluff Game */}
        {gameMode === 'liar' && (
          <div className="flex-1 flex flex-col justify-between py-1 gap-2.5">
            {/* Table Target & Revolver Risk */}
            <div className="rounded-2xl bg-white border border-zinc-200 text-zinc-900 p-3 flex items-center justify-between shadow-2xs">
              <div>
                <div className="text-[10.5px] text-zinc-500">本局目标桌牌（JOKER百搭）</div>
                <div className="text-xl font-extrabold tracking-wide text-zinc-900 mt-0.5">
                  {liarTarget} 牌桌
                </div>
              </div>
              <div className="text-right text-[11px] space-y-0.5 tabular-nums">
                <div className="text-zinc-500">
                  {partnerName}：剩 {liarLoadHand.length} 张 · 枪 {liarLoadChamber.used}/6
                </div>
                <div className="text-zinc-500">
                  你：剩 {liarPlayerHand.length} 张 · 枪 {liarPlayerChamber.used}/6
                </div>
              </div>
            </div>

            {/* Center Claim / Reveal Table */}
            <div className="my-auto rounded-2xl bg-white border border-zinc-200 p-3.5 text-center space-y-2.5">
              {liarTurn === 'over' ? (
                <div className="space-y-2 py-2">
                  <div className="text-sm font-extrabold text-zinc-900">
                    {liarWinner === 'player' ? '本轮骗子牌局你赢了！' : `${partnerName} 赢下本轮`}
                  </div>
                  <p className="text-xs text-zinc-500">实弹已经击发，要重新装弹开一轮吗？</p>
                </div>
              ) : liarReveal ? (
                <div className="space-y-2">
                  <div className="text-xs font-bold text-zinc-700">
                    开牌查验 · {liarReveal.wasTruth ? '全为真牌（质疑失败）' : '抓到撒谎！'}
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    {liarReveal.cards.map((c) => (
                      <div
                        key={c.id}
                        className="animate-bubble-pop w-11 h-14 rounded-xl bg-zinc-100 border border-zinc-300 flex items-center justify-center text-sm font-extrabold text-zinc-900 shadow-2xs"
                      >
                        {c.rank === 'JOKER' ? '★' : c.rank}
                      </div>
                    ))}
                  </div>
                  <div className="text-[11px] text-rose-600 font-bold">
                    {liarReveal.loser === 'player' ? '由你扣动左轮接受惩罚…' : `${partnerName} 扣动左轮接受惩罚…`}
                  </div>
                </div>
              ) : liarLastClaim ? (
                <div className="space-y-2">
                  <div className="text-xs text-zinc-500">
                    {liarLastClaim.by === 'load'
                      ? `${partnerName} 盖出了 ${liarLastClaim.cards.length} 张「${liarTarget}」`
                      : `你盖出了 ${liarLastClaim.cards.length} 张「${liarTarget}」`}
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    {liarLastClaim.cards.map((_, idx) => (
                      <div
                        key={idx}
                        className="animate-bubble-pop w-11 h-14 rounded-xl bg-zinc-200 border border-zinc-300 flex items-center justify-center text-xs font-extrabold text-white/85 shadow-xs"
                      >
                        ?
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="py-3 text-xs text-zinc-500">
                  从下方手牌选 1~3 张盖出，可真可假，别被 {partnerName} 看穿。
                </div>
              )}
            </div>

            {/* Player Hand Cards */}
            {liarTurn !== 'over' && (
              <div className="space-y-2">
                <div className="flex items-center justify-center gap-1.5 flex-wrap">
                  {liarPlayerHand.map((card) => {
                    const selected = liarSelectedIds.includes(card.id);
                    const isWild = card.rank === 'JOKER';
                    const isTrueCard = card.rank === liarTarget || isWild;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        disabled={liarTurn !== 'player'}
                        onClick={() => {
                          setLiarSelectedIds((prev) =>
                            prev.includes(card.id)
                              ? prev.filter((id) => id !== card.id)
                              : prev.length >= 3
                              ? [...prev.slice(1), card.id]
                              : [...prev, card.id]
                          );
                        }}
                        className={`w-12 h-16 rounded-xl border flex flex-col items-center justify-center text-sm font-extrabold transition-transform ${
                          selected
                            ? '-translate-y-1.5 bg-white text-black border-white shadow-md'
                            : isTrueCard
                            ? 'bg-zinc-100 text-zinc-900 border-zinc-300 hover:bg-zinc-200'
                            : 'bg-white text-zinc-500 border-zinc-200 hover:bg-zinc-100'
                        } disabled:opacity-55`}
                      >
                        <span>{isWild ? '★' : card.rank}</span>
                        <span className="text-[9px] font-bold mt-0.5 opacity-75">
                          {isWild ? '百搭' : isTrueCard ? '真牌' : '杂牌'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {liarTurn === 'player_decide_call' ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handlePlayerCallLoadBluff}
                      className="flex-1 min-h-[44px] rounded-xl bg-rose-600 text-white text-xs font-extrabold hover:bg-rose-500"
                    >
                      开牌质疑他
                    </button>
                    <button
                      type="button"
                      onClick={handlePlayerTrustLoad}
                      className="flex-1 min-h-[44px] rounded-xl bg-zinc-900 text-white text-xs font-extrabold hover:bg-zinc-800"
                    >
                      相信 · 轮到我
                    </button>
                  </div>
                ) : liarTurn === 'player' ? (
                  <button
                    type="button"
                    disabled={liarSelectedIds.length === 0}
                    onClick={handlePlayerLiarPlay}
                    className="w-full min-h-[44px] rounded-xl bg-zinc-900 text-white text-xs font-extrabold hover:bg-zinc-800 disabled:opacity-40"
                  >
                    盖牌打出（已选 {liarSelectedIds.length} 张「{liarTarget}」）
                  </button>
                ) : (
                  <div className="min-h-[44px] flex items-center justify-center text-xs text-zinc-500">
                    {liarTurn === 'penalty' ? '左轮轮盘判定中…' : `${partnerName} 正在盯着你的表情…`}
                  </div>
                )}
              </div>
            )}

            {liarTurn === 'over' && (
              <button
                type="button"
                onClick={() => {
                  dealNextLiarHand(true);
                  setLoadQuote(
                    pickGameQuote([
                      '重新装弹发牌了。这回打算老实出牌，还是继续骗我？',
                      '弹巢重新归零了，来吧，看看这轮谁先露馅。',
                      '新牌发到手里了，这次别这么快被我抓到把柄。',
                    ])
                  );
                }}
                className="w-full min-h-[44px] rounded-xl bg-zinc-900 text-white text-xs font-extrabold hover:bg-zinc-800"
              >
                再来一局骗子牌桌
              </button>
            )}
          </div>
        )}

        {/* 2. Steam-Style Russian Roulette (Buckshot Duel) */}
        {gameMode === 'roulette' && (
          <div className="flex-1 flex flex-col justify-between py-0.5 gap-2">
            {/* HP & Cuffed Status Row */}
            <div className="rounded-2xl bg-white border border-zinc-200 p-2.5 space-y-2 shadow-2xs">
              <div className="flex items-center justify-between text-[11px]">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-zinc-900">{partnerName}</span>
                  {rrLoadCuffed && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-50 border border-amber-700/60 text-amber-700 text-[9.5px] font-bold">
                      已拷
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1" aria-label={`${partnerName} 生命 ${rrLoadHp}/3`}>
                  {Array.from({ length: 3 }, (_, i) => (
                    <Zap
                      key={i}
                      className={`w-3.5 h-3.5 ${
                        i < rrLoadHp ? 'text-violet-400 fill-violet-500' : 'text-zinc-700'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px]">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-zinc-900">你</span>
                  {rrPlayerCuffed && (
                    <span className="px-1.5 py-0.5 rounded bg-rose-50 border border-rose-700/60 text-rose-600 text-[9.5px] font-bold">
                      被拷
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1" aria-label={`你的生命 ${rrPlayerHp}/3`}>
                  {Array.from({ length: 3 }, (_, i) => (
                    <Zap
                      key={i}
                      className={`w-3.5 h-3.5 ${
                        i < rrPlayerHp ? 'text-emerald-400 fill-emerald-500' : 'text-zinc-700'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Live vs Blank Shell Bar & Chamber Status */}
            <div className="flex flex-col items-center justify-center gap-2 my-auto">
              <div className="flex items-center gap-2 text-[11px] font-bold text-zinc-700 bg-white border border-zinc-200 px-3 py-1.5 rounded-xl">
                <span>第 {rrRound} 轮</span>
                <span className="text-zinc-700">|</span>
                <span className="text-rose-600 font-bold tabular-nums">
                  实弹 {rrShells.slice(rrIndex).filter(Boolean).length}
                </span>
                <span>·</span>
                <span className="text-zinc-700 tabular-nums">
                  空包 {rrShells.slice(rrIndex).filter((x) => !x).length}
                </span>
                {rrSawActive && (
                  <span className="ml-1 px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9.5px] font-bold">
                    2× 锯管
                  </span>
                )}
              </div>

              <div className="relative w-28 h-28 rounded-full bg-white border-4 border-zinc-200 shadow-sm flex items-center justify-center">
                <div
                  style={{ transform: `rotate(${rrDrumAngle}deg)` }}
                  className="w-24 h-24 transition-transform duration-500 ease-out"
                >
                  <svg viewBox="0 0 120 120" className="w-full h-full">
                    <circle cx="60" cy="60" r="54" fill="#18181B" stroke="#3F3F46" strokeWidth="2" />
                    <circle cx="60" cy="60" r="10" fill="#27272A" stroke="#52525B" strokeWidth="1.5" />
                    {rrShells.map((live, i) => {
                      const angle = ((i * 360) / Math.max(1, rrShells.length) - 90) * (Math.PI / 180);
                      const cx = 60 + Math.cos(angle) * 33;
                      const cy = 60 + Math.sin(angle) * 33;
                      const spent = i < rrIndex;
                      const isCurPeek = i === rrIndex && rrPeekResult !== null;
                      return (
                        <circle
                          key={i}
                          cx={cx}
                          cy={cy}
                          r="9.5"
                          fill={
                            rrTurn === 'over' && live
                              ? '#E11D48'
                              : isCurPeek
                              ? rrPeekResult === 'live'
                                ? '#E11D48'
                                : '#71717A'
                              : spent
                              ? '#27272A'
                              : '#09090B'
                          }
                          stroke={spent ? '#3F3F46' : '#A1A1AA'}
                          strokeWidth="1.6"
                        />
                      );
                    })}
                  </svg>
                </div>
                <div
                  aria-hidden="true"
                  className="absolute -top-1.5 w-2.5 h-2.5 rotate-45 bg-white border border-black"
                />
              </div>

              {rrPeekResult && (
                <div
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold ${
                    rrPeekResult === 'live'
                      ? 'bg-rose-50 text-rose-600 border border-rose-700/60'
                      : 'bg-zinc-100 text-zinc-800 border border-zinc-300'
                  }`}
                >
                  放大镜透视：下一发是【{rrPeekResult === 'live' ? '实弹' : '空包弹'}】
                </div>
              )}

              {rrLastEjected && !rrPeekResult && (
                <div className="text-[10.5px] text-zinc-500 text-center px-2">{rrLastEjected}</div>
              )}

              {/* Load's Item Badges */}
              {rrTurn !== 'setup' && rrLoadItems.length > 0 && (
                <div className="flex items-center gap-1 flex-wrap justify-center">
                  <span className="text-[10px] text-zinc-500">{partnerName}道具:</span>
                  {rrLoadItems.map((it, idx) => (
                    <span
                      key={`${it}-${idx}`}
                      className="px-1.5 py-0.5 rounded bg-zinc-100 border border-zinc-200 text-[10px] text-zinc-700"
                    >
                      {RR_ITEM_META[it].label}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Player Items + Action Buttons */}
            {rrTurn === 'setup' ? (
              <button
                type="button"
                onClick={handleStartRoulette}
                className="w-full min-h-[54px] rounded-2xl bg-zinc-900 text-white text-sm font-extrabold hover:bg-zinc-800 shadow-sm active:scale-[0.98] transition-transform"
              >
                开始恶魔轮盘对决（各 3 命 · 带道具）
              </button>
            ) : rrTurn === 'player' ? (
              <div className="space-y-2.5">
                {rrPlayerItems.length > 0 && (
                  <div className="grid grid-cols-2 gap-2">
                    {rrPlayerItems.map((it, idx) => (
                      <button
                        key={`${it}-${idx}`}
                        type="button"
                        onClick={() => handleUseRrItem(it, idx)}
                        className="min-h-[62px] px-3 py-2.5 rounded-2xl bg-white border border-zinc-200 hover:bg-zinc-100 text-left flex items-center gap-2.5 shadow-2xs active:scale-95 transition-transform"
                      >
                        <div className="w-9 h-9 rounded-xl bg-zinc-100 border border-zinc-200 flex items-center justify-center shrink-0">
                          {it === 'magnifier' && <Search className="w-4.5 h-4.5 text-violet-400" />}
                          {it === 'saw' && <Crosshair className="w-4.5 h-4.5 text-rose-600" />}
                          {it === 'soda' && <Droplets className="w-4.5 h-4.5 text-sky-400" />}
                          {it === 'cig' && <Heart className="w-4.5 h-4.5 text-emerald-600" />}
                          {it === 'cuff' && <Lock className="w-4.5 h-4.5 text-amber-400" />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[13px] font-extrabold text-zinc-900 leading-tight">
                            {RR_ITEM_META[it].label}
                          </div>
                          <div className="text-[10px] text-zinc-500 leading-tight mt-0.5 line-clamp-2">
                            {RR_ITEM_META[it].desc}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handlePlayerFireRoulette('load')}
                    className="min-h-[56px] px-3 rounded-2xl bg-rose-600 text-white text-sm font-extrabold hover:bg-rose-500 shadow-sm active:scale-[0.98] transition-transform"
                  >
                    对 {partnerName} 开枪
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePlayerFireRoulette('self')}
                    className="min-h-[56px] px-3 rounded-2xl bg-zinc-900 text-white text-sm font-extrabold hover:bg-zinc-800 shadow-sm active:scale-[0.98] transition-transform"
                  >
                    对自己开枪（空弹连动）
                  </button>
                </div>
              </div>
            ) : rrTurn === 'load_thinking' ? (
              <div className="min-h-[52px] flex items-center justify-center text-xs text-zinc-500">
                {partnerName} 正在观察弹膛与你的眼神…
              </div>
            ) : (
              <div className="space-y-2">
                <div className="text-center text-xs font-bold text-zinc-900">
                  {rrLoser === 'player' ? `你倒下了 · ${partnerName} 胜出` : `你击败了 ${partnerName}！`}
                </div>
                <button
                  type="button"
                  onClick={handleStartRoulette}
                  className="w-full min-h-[54px] rounded-2xl bg-zinc-900 text-white text-sm font-extrabold hover:bg-zinc-800 shadow-sm active:scale-[0.98] transition-transform"
                >
                  重新开一局恶魔轮盘
                </button>
              </div>
            )}
          </div>
        )}

        {/* 3. Blackjack */}
        {gameMode === 'blackjack' && (
          <div className="flex-1 flex flex-col justify-between py-1 gap-3">
            {bjPhase === 'TITLE' ? (
              <div className="my-auto rounded-2xl bg-white border border-zinc-200 p-5 text-center space-y-4">
                <div className="space-y-1.5">
                  <h2 className="text-base font-extrabold text-zinc-900">21 点双人牌局</h2>
                  <p className="text-xs text-zinc-500 leading-relaxed">
                    和 {partnerName} 一对一摸牌，点数更接近 21 且不爆牌即胜出。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={dealBlackjackRound}
                  className="w-full min-h-[44px] rounded-xl bg-zinc-900 text-white text-sm font-extrabold hover:bg-zinc-800 transition-colors"
                >
                  发牌开始
                </button>
              </div>
            ) : (
              <>
                <div className="rounded-2xl bg-white border border-zinc-200 p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs text-zinc-500">
                    <span>{partnerName} 的手牌</span>
                    <span className="tabular-nums font-bold text-zinc-800">
                      {bjPhase === 'PLAYER_TURN' ? `${loadVisiblePts} + ?` : `${loadVisiblePts} 点`}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 min-h-[76px]">
                    {loadHand.map((card, idx) => {
                      const hidden = bjPhase === 'PLAYER_TURN' && idx === 1;
                      const isRed = card.suit === '♥' || card.suit === '♦';
                      return (
                        <div
                          key={card.id}
                          className={`animate-bubble-pop w-14 h-[74px] rounded-xl border flex flex-col items-center justify-center shadow-2xs ${
                            hidden
                              ? 'bg-zinc-200 border-zinc-300 text-white/85'
                              : 'bg-zinc-100 border-zinc-300'
                          }`}
                        >
                          {hidden ? (
                            <span className="text-sm font-extrabold tracking-widest">
                              {partnerName.slice(0, 1)}
                            </span>
                          ) : (
                            <>
                              <span
                                className={`text-sm font-extrabold leading-none ${
                                  isRed ? 'text-rose-400' : 'text-zinc-900'
                                }`}
                              >
                                {card.rank}
                              </span>
                              <span
                                className={`text-base leading-none mt-1 ${
                                  isRed ? 'text-rose-400' : 'text-zinc-400'
                                }`}
                              >
                                {card.suit}
                              </span>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {bjPhase === 'ROUND_OVER' && bjOutcome && (
                  <div className="text-center text-xs font-extrabold text-zinc-900">
                    {bjOutcome === 'win'
                      ? '本局你获胜'
                      : bjOutcome === 'lose'
                      ? `${partnerName} 赢下本局`
                      : '双方平局'}
                  </div>
                )}

                <div className="rounded-2xl bg-white border border-zinc-200 p-3 space-y-2 shadow-2xs">
                  <div className="flex items-center justify-between text-xs text-zinc-500">
                    <span>你的手牌</span>
                    <span
                      className={`tabular-nums font-bold ${
                        playerPts > 21 ? 'text-rose-400' : 'text-zinc-900'
                      }`}
                    >
                      {playerPts} 点 {playerPts > 21 ? '· 爆牌' : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 min-h-[76px] flex-wrap">
                    {playerHand.map((card) => {
                      const isRed = card.suit === '♥' || card.suit === '♦';
                      return (
                        <div
                          key={card.id}
                          className="animate-bubble-pop w-14 h-[74px] rounded-xl bg-zinc-100 border border-zinc-300 flex flex-col items-center justify-center shadow-2xs"
                        >
                          <span
                            className={`text-sm font-extrabold leading-none ${
                              isRed ? 'text-rose-400' : 'text-zinc-900'
                            }`}
                          >
                            {card.rank}
                          </span>
                          <span
                            className={`text-base leading-none mt-1 ${
                              isRed ? 'text-rose-400' : 'text-zinc-400'
                            }`}
                          >
                            {card.suit}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {bjPhase === 'PLAYER_TURN' ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleHitCard}
                      className="flex-1 min-h-[44px] rounded-xl bg-zinc-900 text-white text-xs font-extrabold hover:bg-zinc-800"
                    >
                      要牌
                    </button>
                    <button
                      type="button"
                      onClick={handleStandCard}
                      className="flex-1 min-h-[44px] rounded-xl bg-zinc-100 border border-zinc-300 text-xs font-bold text-zinc-900 hover:bg-zinc-200"
                    >
                      停牌结算
                    </button>
                  </div>
                ) : bjPhase === 'LOAD_TURN' ? (
                  <div className="min-h-[44px] flex items-center justify-center text-xs text-zinc-500">
                    {partnerName} 正在抽牌…
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={dealBlackjackRound}
                    className="w-full min-h-[44px] rounded-xl bg-zinc-900 text-white text-xs font-extrabold hover:bg-zinc-800"
                  >
                    再来一局
                  </button>
                )}
              </>
            )}
          </div>
        )}

        {/* 4. RPS */}
        {gameMode === 'rps' && (
          <div className="flex-1 flex flex-col justify-between py-1 gap-3">
            <div className="flex items-center justify-between text-xs text-zinc-500 px-1">
              <span>五局三胜猜拳赛</span>
              <span className="tabular-nums font-bold text-zinc-900">
                你 {rpsScore.player} · {rpsScore.load} {partnerName}
              </span>
            </div>

            <div className="my-auto rounded-2xl bg-white border border-zinc-200 p-4 flex items-center justify-around gap-3">
              <div className="flex flex-col items-center gap-1.5">
                <span className="text-[11px] text-zinc-500">你出的</span>
                <div
                  key={rpsLast ? `p-${rpsLast.key}` : 'p-idle'}
                  className="animate-bubble-pop w-20 h-24 rounded-2xl bg-zinc-100 border border-zinc-300 flex flex-col items-center justify-center shadow-2xs"
                >
                  <span className="text-3xl">
                    {rpsLast ? RPS_META[rpsLast.player].glyph : '？'}
                  </span>
                  <span className="text-[11px] text-zinc-700 mt-1">
                    {rpsLast ? RPS_META[rpsLast.player].label : '待出拳'}
                  </span>
                </div>
              </div>

              <div className="text-xs font-extrabold text-zinc-500">VS</div>

              <div className="flex flex-col items-center gap-1.5">
                <span className="text-[11px] text-zinc-500">{partnerName}</span>
                <div
                  key={rpsLast ? `l-${rpsLast.key}` : 'l-idle'}
                  className="animate-bubble-pop w-20 h-24 rounded-2xl bg-zinc-200 text-zinc-900 border border-zinc-300 flex flex-col items-center justify-center shadow-2xs"
                >
                  <span className="text-3xl">
                    {rpsLast ? RPS_META[rpsLast.load].glyph : '？'}
                  </span>
                  <span className="text-[11px] text-zinc-800 mt-1">
                    {rpsLast ? RPS_META[rpsLast.load].label : '等待中'}
                  </span>
                </div>
              </div>
            </div>

            {rpsOver ? (
              <button
                type="button"
                onClick={() => {
                  resetRps();
                  setLoadQuote(
                    pickGameQuote([
                      '重新五局三胜？我这把可能会出石头，信不信由你。',
                      '清空比分再来吧，这次猜对三把可不容易。',
                      '准备好了就出拳，让我瞧瞧你这轮想出什么。',
                    ])
                  );
                }}
                className="w-full min-h-[44px] rounded-xl bg-zinc-900 text-white text-xs font-extrabold hover:bg-zinc-800"
              >
                {rpsScore.player >= 3 ? '你赢了！再来一轮' : `输给 ${partnerName} 了，再来挑战`}
              </button>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {(['rock', 'scissors', 'paper'] as RpsPick[]).map((pick) => (
                  <button
                    key={pick}
                    type="button"
                    onClick={() => handleRpsPick(pick)}
                    className="min-h-[54px] rounded-xl bg-white border border-zinc-200 hover:bg-zinc-100 active:scale-[0.96] transition-transform flex flex-col items-center justify-center shadow-2xs"
                  >
                    <span className="text-xl leading-none">{RPS_META[pick].glyph}</span>
                    <span className="text-[11px] font-bold text-zinc-700 mt-1">
                      {RPS_META[pick].label}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 5. Memory Match */}
        {gameMode === 'memory' && (
          <div className="flex-1 flex flex-col justify-between py-1 gap-2.5">
            <div className="flex items-center justify-between text-xs text-zinc-500 px-1">
              <span>
                {memOver
                  ? '全部配对完成'
                  : memTurn === 'player'
                  ? '你的回合 · 翻两张牌'
                  : `${partnerName} 正在翻牌…`}
              </span>
              <span className="tabular-nums font-bold text-zinc-900">
                {memMatchScore.player} 对 · {memMatchScore.load} 对
              </span>
            </div>

            <div className="my-auto grid grid-cols-4 gap-2 max-w-[310px] w-full mx-auto">
              {memCards.map((card, idx) => {
                const faceUp = card.matched || memFlipped.includes(idx);
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => handleMemCardTap(idx)}
                    disabled={memLocked || faceUp}
                    aria-label={faceUp ? card.symbol : '背面牌'}
                    className={`aspect-square rounded-xl border text-xl font-extrabold flex items-center justify-center transition-all duration-200 ${
                      card.matched
                        ? 'bg-white border-zinc-200 text-zinc-600 scale-[0.96]'
                        : faceUp
                        ? 'animate-bubble-pop bg-white border-white text-black shadow-xs'
                        : 'bg-zinc-100 border-zinc-300 text-zinc-500 hover:bg-zinc-200 active:scale-[0.95]'
                    }`}
                  >
                    {faceUp ? card.symbol : '·'}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                resetMemoryGame();
                setLoadQuote(
                  pickGameQuote([
                    '十六张牌各凭记忆力，你先翻两张试试？',
                    '牌面全部打乱重排了，先手依然给你。',
                    '新牌桌铺开了，看看谁脑子转得更快。',
                  ])
                );
              }}
              className="w-full min-h-[44px] rounded-xl bg-zinc-900 text-white text-xs font-extrabold hover:bg-zinc-800 flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{memOver ? '再洗一局' : '重新洗牌'}</span>
            </button>
          </div>
        )}

        {/* 6. Number Bomb */}
        {gameMode === 'bomb' && (
          <div className="flex-1 flex flex-col justify-between py-1 gap-3">
            <div className="flex items-center justify-between text-xs text-zinc-500 px-1">
              <span>
                {bombLoser
                  ? bombLoser === 'player'
                    ? '你踩中炸弹了'
                    : `${partnerName} 踩中炸弹了`
                  : bombTurn === 'player'
                  ? '轮到你报数'
                  : `${partnerName} 正在犹豫…`}
              </span>
              <span className="tabular-nums text-zinc-500">炸弹区间</span>
            </div>

            <div className="my-auto rounded-2xl bg-white border border-zinc-200 p-5 text-center space-y-3">
              <div className="text-xs text-zinc-500">当前安全范围</div>
              <div className="text-3xl font-extrabold tracking-tight text-zinc-900 tabular-nums">
                {bombLoser ? `💣 ${bombSecret}` : `${bombLow} — ${bombHigh}`}
              </div>

              {!bombLoser && (
                <div className="pt-2 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {bombQuickChoices.map((n) => (
                      <button
                        key={n}
                        type="button"
                        disabled={bombTurn !== 'player'}
                        onClick={() => handlePlayerBombSubmit(n)}
                        className="min-w-[44px] min-h-[38px] px-3 rounded-xl bg-zinc-100 border border-zinc-300 text-xs font-bold text-zinc-900 hover:bg-zinc-200 disabled:opacity-40 tabular-nums"
                      >
                        {n}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="number"
                      min={bombLow}
                      max={bombHigh}
                      value={bombInput}
                      disabled={bombTurn !== 'player'}
                      onChange={(e) => setBombInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handlePlayerBombSubmit();
                        }
                      }}
                      placeholder={`输入 ${bombLow}~${bombHigh}`}
                      className="flex-1 min-h-[42px] px-3 rounded-xl bg-zinc-100 border border-zinc-200 text-sm text-zinc-900 placeholder:text-zinc-500 text-center tabular-nums focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={bombTurn !== 'player' || !bombInput.trim()}
                      onClick={() => handlePlayerBombSubmit()}
                      className="min-h-[42px] px-4 rounded-xl bg-zinc-900 text-white text-xs font-extrabold disabled:opacity-40"
                    >
                      报数
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                resetBombGame();
                setLoadQuote(
                  pickGameQuote([
                    '我藏好了一个 1 到 100 之间的数字炸弹，别踩到哦。',
                    '炸弹位置刷新好了，还是老规矩，1~100 轮流排雷。',
                    '新雷已经埋进去了，你先报第一个数吧。',
                  ])
                );
              }}
              className="w-full min-h-[44px] rounded-xl bg-zinc-900 text-white text-xs font-extrabold hover:bg-zinc-800 flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{bombLoser ? '再来一轮' : '换个炸弹重开'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Partner Selection Modal on Enter / Switch */}
      {showPartnerPicker && (
        <div
          onClick={() => {
            if (selectedPartnerId) setShowPartnerPicker(false);
          }}
          className="absolute inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[312px] rounded-[26px] bg-white text-zinc-900 border border-zinc-200 p-4.5 shadow-2xl space-y-3.5 animate-bubble-pop"
          >
            <div className="space-y-1 text-center">
              <div className="text-[15px] font-extrabold text-zinc-900">
                今天想跟谁一起玩小游戏？
              </div>
              <p className="text-[11px] text-zinc-500">
                选择后将为你摆好专属牌桌，全程以他的身份陪你对局
              </p>
            </div>

            <div className="space-y-2 max-h-[300px] overflow-y-auto phone-scroll pr-0.5">
              {partnerList.map((char) => {
                const isSelected = partner.id === char.id && Boolean(selectedPartnerId);
                return (
                  <button
                    key={char.id}
                    type="button"
                    onClick={() => handleSelectPartner(char)}
                    className={`w-full p-2.5 rounded-2xl border flex items-center gap-3 text-left transition-all active:scale-[0.98] ${
                      isSelected
                        ? 'bg-zinc-900 text-white border-zinc-900 shadow-sm'
                        : 'bg-zinc-50 hover:bg-zinc-100 text-zinc-900 border-zinc-200'
                    }`}
                  >
                    <img
                      src={char.avatar}
                      alt={char.name}
                      className="w-11 h-11 rounded-xl object-cover object-top border border-black/10 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[13.5px] font-extrabold truncate">{char.name}</div>
                      <div
                        className={`text-[11px] truncate mt-0.5 ${
                          isSelected ? 'text-zinc-300' : 'text-zinc-500'
                        }`}
                      >
                        {char.relationship || char.nickname || '陪你玩一局'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {selectedPartnerId ? (
              <button
                type="button"
                onClick={() => setShowPartnerPicker(false)}
                className="w-full h-9 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-bold"
              >
                继续当前对局
              </button>
            ) : (
              <button
                type="button"
                onClick={onBack}
                className="w-full h-9 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-600 text-xs font-bold"
              >
                返回桌面
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
