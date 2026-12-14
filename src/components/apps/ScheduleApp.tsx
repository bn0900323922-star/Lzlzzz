import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Calendar,
  Clock,
  MapPin,
  Plus,
  Pencil,
  Trash2,
  Sparkles,
  Moon,
  BookOpen,
  Utensils,
  Coffee,
  Briefcase,
  Star,
  Loader2,
  Check,
  Lock,
  CalendarDays,
  UserCheck,
} from 'lucide-react';
import {
  CharacterCard,
  EngineConfig,
  FixedRoutineItem,
  MemoryItem,
  ScheduleItem,
  UserPersona,
  UserScheduleItem,
  WeatherSnapshot,
  WorldbookEntry,
} from '../../types';
import { readJsonSafe, toCustomApiPayload } from '../../utils/apiClient';
import { PhoneStatusBar } from '../PhoneStatusBar';

interface ScheduleAppProps {
  timeText: string;
  activeCharacter: CharacterCard;
  userPersona: UserPersona;
  worldbook: WorldbookEntry[];
  memories: MemoryItem[];
  engine: EngineConfig;
  weatherSnapshot?: WeatherSnapshot;
  schedules: ScheduleItem[];
  fixedRoutines: FixedRoutineItem[];
  userSchedules?: UserScheduleItem[];
  onBack: () => void;
  onSaveSchedules: (next: ScheduleItem[]) => void;
  onSaveFixedRoutines: (next: FixedRoutineItem[]) => void;
  onSaveUserSchedules?: (next: UserScheduleItem[]) => void;
}

function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function parseMinutes(hhmm: string): number {
  const [h, m] = (hhmm || '00:00').split(':').map((n) => parseInt(n, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

function addMinutesToHHMM(hhmm: string, delta: number): string {
  const total = Math.max(0, Math.min(23 * 60 + 59, parseMinutes(hhmm) + delta));
  const hh = String(Math.floor(total / 60)).padStart(2, '0');
  const mm = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function isCharacterOnlineBySchedule(
  fixedRoutines: FixedRoutineItem[],
  characterId: string,
  now: Date = new Date()
): { online: boolean; activeActivity?: string } {
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const charRoutines = fixedRoutines.filter((r) => r.characterId === characterId);

  for (const r of charRoutines) {
    if (r.kind !== 'sleep') continue;
    const startMin = parseMinutes(r.startTime);
    const endMin = parseMinutes(r.endTime);
    const inSleep =
      startMin <= endMin
        ? nowMin >= startMin && nowMin < endMin
        : nowMin >= startMin || nowMin < endMin;
    if (inSleep) {
      return { online: false, activeActivity: r.title };
    }
  }
  return { online: true };
}

const WEEK_CHARS = ['日', '一', '二', '三', '四', '五', '六'];

export const ScheduleApp: React.FC<ScheduleAppProps> = ({
  timeText,
  activeCharacter,
  userPersona,
  worldbook,
  memories,
  engine,
  weatherSnapshot,
  schedules,
  fixedRoutines,
  userSchedules = [],
  onBack,
  onSaveSchedules,
  onSaveFixedRoutines,
  onSaveUserSchedules,
}) => {
  const [clockNow, setClockNow] = useState(() => new Date());
  useEffect(() => {
    const tid = window.setInterval(() => setClockNow(new Date()), 15_000);
    return () => window.clearInterval(tid);
  }, []);

  const todayKey = useMemo(() => toDateKey(clockNow), [clockNow]);
  const nowMinutes = clockNow.getHours() * 60 + clockNow.getMinutes();

  const [selectedDateKey, setSelectedDateKey] = useState(() => toDateKey(new Date()));
  const [viewMode, setViewMode] = useState<'month' | 'day' | 'routine'>('month');
  const [calYear, setCalYear] = useState(() => new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth());
  const [generating, setGenerating] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  const todayRowRef = useRef<HTMLButtonElement | null>(null);

  // Add / Edit Load Schedule Modal
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null);
  const [schTitle, setSchTitle] = useState('');
  const [schStartTime, setSchStartTime] = useState('10:00');
  const [schDuration, setSchDuration] = useState('60');
  const [schLocation, setSchLocation] = useState('');
  const [schImportance, setSchImportance] = useState<'normal' | 'important'>('normal');

  // Add My Schedule Modal
  const [showUserModal, setShowUserModal] = useState(false);
  const [myTitle, setMyTitle] = useState('');
  const [myLocation, setMyLocation] = useState('');
  const [myStartTime, setMyStartTime] = useState('14:00');
  const [myEndTime, setMyEndTime] = useState('15:30');
  const [myFormError, setMyFormError] = useState('');

  // Add / Edit Fixed Routine Modal
  const [showRoutineModal, setShowRoutineModal] = useState(false);
  const [editingRoutineId, setEditingRoutineId] = useState<string | null>(null);
  const [rtTitle, setRtTitle] = useState('');
  const [rtStartTime, setRtStartTime] = useState('23:30');
  const [rtEndTime, setRtEndTime] = useState('07:30');
  const [rtKind, setRtKind] = useState<'sleep' | 'activity'>('sleep');

  const selectedDateObj = useMemo(() => parseDateKey(selectedDateKey), [selectedDateKey]);
  const isPastDate = selectedDateKey < todayKey;
  const isTodayDate = selectedDateKey === todayKey;

  const charDisplayName = activeCharacter.remark || activeCharacter.nickname || activeCharacter.name;

  const flashToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(''), 2600);
  };

  // Date list embedded inside the Month view (all days of the displayed month)
  const monthDateRows = useMemo(() => {
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const todayObj = parseDateKey(todayKey);
    const list: Array<{
      key: string;
      month: number;
      day: number;
      weekLabel: string;
      isToday: boolean;
      isPast: boolean;
      diffDays: number;
    }> = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(calYear, calMonth, day);
      const key = toDateKey(d);
      const diffDays = Math.round((d.getTime() - todayObj.getTime()) / 86400000);
      list.push({
        key,
        month: calMonth + 1,
        day,
        weekLabel: `周${WEEK_CHARS[d.getDay()]}`,
        isToday: key === todayKey,
        isPast: key < todayKey,
        diffDays,
      });
    }
    return list;
  }, [calYear, calMonth, todayKey]);

  const monthCells = useMemo(() => {
    const firstDay = new Date(calYear, calMonth, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const cells: Array<{ key: string; day: number } | null> = [];
    for (let i = 0; i < startWeekday; i++) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(calYear, calMonth, day);
      cells.push({ key: toDateKey(d), day });
    }
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }
    return cells;
  }, [calYear, calMonth]);

  const loadSchedulesByDate = useMemo(() => {
    const map = new Map<string, ScheduleItem[]>();
    for (const s of schedules) {
      if (s.characterId !== activeCharacter.id) continue;
      const arr = map.get(s.dateStr) || [];
      arr.push(s);
      map.set(s.dateStr, arr);
    }
    map.forEach((arr) => arr.sort((a, b) => parseMinutes(a.startTime) - parseMinutes(b.startTime)));
    return map;
  }, [schedules, activeCharacter.id]);

  const userSchedulesByDate = useMemo(() => {
    const map = new Map<string, UserScheduleItem[]>();
    for (const u of userSchedules) {
      const arr = map.get(u.dateStr) || [];
      arr.push(u);
      map.set(u.dateStr, arr);
    }
    map.forEach((arr) => arr.sort((a, b) => parseMinutes(a.startTime) - parseMinutes(b.startTime)));
    return map;
  }, [userSchedules]);

  const dayLoadSchedules = loadSchedulesByDate.get(selectedDateKey) || [];
  const dayUserSchedules = userSchedulesByDate.get(selectedDateKey) || [];

  const charRoutines = useMemo(
    () =>
      fixedRoutines
        .filter((r) => r.characterId === activeCharacter.id)
        .sort((a, b) => parseMinutes(a.startTime) - parseMinutes(b.startTime)),
    [fixedRoutines, activeCharacter.id]
  );

  const openMonthViewSyncedToday = () => {
    const d = parseDateKey(todayKey);
    setCalYear(d.getFullYear());
    setCalMonth(d.getMonth());
    setViewMode('month');
    window.setTimeout(() => {
      todayRowRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, 60);
  };

  const shiftCalMonth = (delta: number) => {
    const d = new Date(calYear, calMonth + delta, 1);
    setCalYear(d.getFullYear());
    setCalMonth(d.getMonth());
  };

  const selectDateAndOpenDay = (dateKey: string) => {
    setSelectedDateKey(dateKey);
    setViewMode('day');
  };

  const recentScheduleTitles = useMemo(() => {
    return schedules
      .filter((s) => s.characterId === activeCharacter.id && s.dateStr !== selectedDateKey)
      .slice(-18)
      .map((s) => s.title)
      .filter(Boolean);
  }, [schedules, activeCharacter.id, selectedDateKey]);

  const autoGeneratedTodayRef = useRef<string>('');

  const handleGenerateAiSchedule = async (silent = false) => {
    if (generating || isPastDate) return;
    setGenerating(true);
    try {
      const routineHints = charRoutines
        .map((r) => `${r.startTime}-${r.endTime} ${r.title} (${r.kind === 'sleep' ? '睡眠' : '固定活动'})`)
        .join('；');
      const memoryHints = memories
        .filter((m) => m.enabled && m.characterId === activeCharacter.id)
        .slice(0, 4)
        .map((m) => m.content)
        .join('；');
      const wbHints = worldbook
        .filter((w) => w.enabled && w.characterId === activeCharacter.id)
        .slice(0, 2)
        .map((w) => w.title)
        .join('、');

      const dObj = parseDateKey(selectedDateKey);
      const weekdayLabel = `星期${WEEK_CHARS[dObj.getDay()]}`;

      const res = await fetch('/api/schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          characterName: activeCharacter.name,
          characterPersona: `${activeCharacter.relationship}。${activeCharacter.persona.slice(0, 240)}`,
          userName: userPersona.name,
          dateStr: selectedDateKey,
          weekdayLabel,
          fixedRoutines: charRoutines,
          routinesText: routineHints || '00:00-07:30 休息',
          recentContext: `${memoryHints} ${wbHints}`.trim(),
          existingTitles: recentScheduleTitles,
          weatherText: weatherSnapshot
            ? `${weatherSnapshot.conditionText} ${weatherSnapshot.tempC}°C`
            : '微凉晴天',
          customConfig: toCustomApiPayload(engine),
        }),
      });
      const parsed = await readJsonSafe<{
        items?: Array<{
          startTime?: string;
          durationMin?: number;
          title?: string;
          location?: string;
          importance?: 'normal' | 'important';
          iconKind?: 'sleep' | 'work' | 'meal' | 'leisure' | 'study';
        }>;
        error?: string;
      }>(res);
      if (!parsed.ok) {
        throw new Error(parsed.data?.error || parsed.parseError || '生成失败');
      }
      const data = parsed.data;
      const items = Array.isArray(data.items) ? data.items : [];
      if (items.length === 0) throw new Error('未能生成日程条目');

      const created: ScheduleItem[] = items.map(
        (
          it: {
            startTime?: string;
            durationMin?: number;
            title?: string;
            location?: string;
            importance?: 'normal' | 'important';
            iconKind?: 'sleep' | 'work' | 'meal' | 'leisure' | 'study';
          },
          idx: number
        ) => ({
          id: `sch_ai_${Date.now()}_${idx}`,
          characterId: activeCharacter.id,
          dateStr: selectedDateKey,
          startTime: String(it.startTime || '09:00').slice(0, 5),
          durationMin: Math.max(15, Number(it.durationMin) || 60),
          title: String(it.title || '日常安排'),
          location: it.location ? String(it.location) : undefined,
          importance: it.importance === 'important' ? 'important' : 'normal',
          iconKind: it.iconKind || 'work',
          source: 'ai',
        })
      );

      const others = schedules.filter(
        (s) => !(s.characterId === activeCharacter.id && s.dateStr === selectedDateKey)
      );
      onSaveSchedules([...others, ...created]);
      if (!silent) {
        flashToast(`已为 ${charDisplayName} 生成日程`);
      }
    } catch (err) {
      if (!silent) {
        flashToast(err instanceof Error ? err.message : '生成失败，请重试');
      }
    } finally {
      setGenerating(false);
    }
  };

  useEffect(() => {
    const key = `${activeCharacter.id}_${todayKey}`;
    if (autoGeneratedTodayRef.current === key) return;
    const todayItems = loadSchedulesByDate.get(todayKey) || [];
    const hasAiForToday = todayItems.some((item) => item.source === 'ai');
    if (!hasAiForToday && selectedDateKey === todayKey && !generating) {
      autoGeneratedTodayRef.current = key;
      void handleGenerateAiSchedule(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCharacter.id, todayKey, selectedDateKey, loadSchedulesByDate]);

  const openAddLoadSchedule = () => {
    if (isPastDate) return;
    setEditingScheduleId(null);
    setSchTitle('');
    setSchStartTime('10:00');
    setSchDuration('60');
    setSchLocation('');
    setSchImportance('normal');
    setShowScheduleModal(true);
  };

  const openEditLoadSchedule = (item: ScheduleItem) => {
    if (isPastDate) return;
    setEditingScheduleId(item.id);
    setSchTitle(item.title);
    setSchStartTime(item.startTime);
    setSchDuration(String(item.durationMin));
    setSchLocation(item.location || '');
    setSchImportance(item.importance || 'normal');
    setShowScheduleModal(true);
  };

  const handleSaveLoadScheduleModal = () => {
    if (!schTitle.trim()) return;
    const durationNum = Math.max(10, Math.min(720, parseInt(schDuration, 10) || 60));
    if (editingScheduleId) {
      onSaveSchedules(
        schedules.map((s) =>
          s.id === editingScheduleId
            ? {
                ...s,
                title: schTitle.trim(),
                startTime: schStartTime || '10:00',
                durationMin: durationNum,
                location: schLocation.trim() || undefined,
                monologue: undefined,
                importance: schImportance,
              }
            : s
        )
      );
    } else {
      const fresh: ScheduleItem = {
        id: `sch_${Date.now()}`,
        characterId: activeCharacter.id,
        dateStr: selectedDateKey,
        startTime: schStartTime || '10:00',
        durationMin: durationNum,
        title: schTitle.trim(),
        location: schLocation.trim() || undefined,
        importance: schImportance,
        iconKind: 'leisure',
        source: 'manual',
      };
      onSaveSchedules([...schedules, fresh]);
    }
    setShowScheduleModal(false);
    flashToast('日程已保存');
  };

  const openAddMySchedule = () => {
    if (isPastDate) {
      flashToast('过去的时间只能看，不能添加行程');
      return;
    }
    const defaultStart = isTodayDate
      ? `${String(Math.min(22, clockNow.getHours() + 1)).padStart(2, '0')}:00`
      : '10:00';
    setMyTitle('');
    setMyLocation('');
    setMyStartTime(defaultStart);
    setMyEndTime(addMinutesToHHMM(defaultStart, 60));
    setMyFormError('');
    setShowUserModal(true);
  };

  const handleSaveMySchedule = () => {
    if (isPastDate) {
      setMyFormError('过去的日期无法添加行程');
      return;
    }
    if (!myTitle.trim()) {
      setMyFormError('请填写要做的事');
      return;
    }
    if (!myLocation.trim()) {
      setMyFormError('请填写地点');
      return;
    }
    if (!myStartTime || !myEndTime) {
      setMyFormError('请填写开始时间和结束时间');
      return;
    }
    const startMin = parseMinutes(myStartTime);
    const endMin = parseMinutes(myEndTime);
    if (endMin <= startMin) {
      setMyFormError('结束时间必须晚于开始时间');
      return;
    }
    if (isTodayDate && endMin <= nowMinutes) {
      setMyFormError('过去的时间只能查看，请选择现在或之后的时段');
      return;
    }

    const fresh: UserScheduleItem = {
      id: `usch_${Date.now()}`,
      dateStr: selectedDateKey,
      startTime: myStartTime,
      endTime: myEndTime,
      location: myLocation.trim(),
      title: myTitle.trim(),
      createdAt: Date.now(),
    };
    onSaveUserSchedules?.([...userSchedules, fresh]);
    setShowUserModal(false);
    flashToast('已添加到我的行程');
  };

  const openAddRoutine = () => {
    setEditingRoutineId(null);
    setRtTitle('');
    setRtStartTime('23:00');
    setRtEndTime('07:00');
    setRtKind('sleep');
    setShowRoutineModal(true);
  };

  const openEditRoutine = (r: FixedRoutineItem) => {
    setEditingRoutineId(r.id);
    setRtTitle(r.title);
    setRtStartTime(r.startTime);
    setRtEndTime(r.endTime);
    setRtKind(r.kind);
    setShowRoutineModal(true);
  };

  const handleSaveRoutineModal = () => {
    if (!rtTitle.trim()) return;
    if (editingRoutineId) {
      onSaveFixedRoutines(
        fixedRoutines.map((r) =>
          r.id === editingRoutineId
            ? {
                ...r,
                title: rtTitle.trim(),
                startTime: rtStartTime || '00:00',
                endTime: rtEndTime || '07:00',
                kind: rtKind,
              }
            : r
        )
      );
    } else {
      const fresh: FixedRoutineItem = {
        id: `rt_${Date.now()}`,
        characterId: activeCharacter.id,
        title: rtTitle.trim(),
        startTime: rtStartTime || '00:00',
        endTime: rtEndTime || '07:00',
        kind: rtKind,
      };
      onSaveFixedRoutines([...fixedRoutines, fresh]);
    }
    setShowRoutineModal(false);
    flashToast('固定作息已更新');
  };

  const renderIconGlyph = (item: ScheduleItem) => {
    if (item.iconKind === 'sleep' || item.title.includes('睡') || item.title.includes('休息')) {
      return <Moon className="w-3.5 h-3.5 text-zinc-500" />;
    }
    if (item.iconKind === 'meal' || item.title.includes('餐') || item.title.includes('吃') || item.title.includes('茶')) {
      return <Utensils className="w-3.5 h-3.5 text-zinc-500" />;
    }
    if (item.iconKind === 'study' || item.title.includes('书') || item.title.includes('笔记')) {
      return <BookOpen className="w-3.5 h-3.5 text-zinc-500" />;
    }
    if (item.iconKind === 'leisure' || item.title.includes('散步') || item.title.includes('猫')) {
      return <Coffee className="w-3.5 h-3.5 text-zinc-500" />;
    }
    return <Briefcase className="w-3.5 h-3.5 text-zinc-500" />;
  };

  return (
    <div className="flex-1 flex flex-col bg-[#F7F8FA] text-zinc-900 overflow-hidden relative">
      {/* Clean White Header (无在线状态) */}
      <div className="bg-white border-b border-zinc-200 shrink-0">
        <PhoneStatusBar timeText={timeText} tone="dark" />
        <div className="h-[50px] px-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 min-w-0">
            <button
              type="button"
              onClick={viewMode === 'day' ? () => setViewMode('month') : onBack}
              aria-label="返回"
              className="h-9 px-2 flex items-center gap-0.5 text-zinc-700 hover:bg-zinc-100 rounded-full transition-colors shrink-0"
            >
              <ChevronLeft className="w-5 h-5" />
              <span className="text-xs font-bold">
                {viewMode === 'day' ? '月历' : '桌面'}
              </span>
            </button>
          </div>

          <h1 className="text-[16px] font-extrabold tracking-tight text-zinc-900 truncate">
            日历日程
          </h1>

          <button
            type="button"
            onClick={() => selectDateAndOpenDay(todayKey)}
            className="h-8 px-3 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[11px] font-bold text-rose-600 shrink-0"
          >
            今天
          </button>
        </div>

        {/* Mode Switch Bar (月历与日期列合并 | 当日 | 作息) */}
        <div className="px-3 pb-2.5 grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={openMonthViewSyncedToday}
            className={`h-8 rounded-xl text-[11.5px] font-bold flex items-center justify-center gap-1 border transition-colors ${
              viewMode === 'month'
                ? 'bg-zinc-900 text-white border-zinc-900'
                : 'bg-zinc-50 text-zinc-500 border-zinc-200 hover:text-zinc-900'
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5" />
            <span>月历</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('day')}
            className={`h-8 rounded-xl text-[11.5px] font-bold flex items-center justify-center gap-1 border transition-colors ${
              viewMode === 'day'
                ? 'bg-zinc-900 text-white border-zinc-900'
                : 'bg-zinc-50 text-zinc-500 border-zinc-200 hover:text-zinc-900'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>当日</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('routine')}
            className={`h-8 rounded-xl text-[11.5px] font-bold flex items-center justify-center gap-1 border transition-colors ${
              viewMode === 'routine'
                ? 'bg-zinc-900 text-white border-zinc-900'
                : 'bg-zinc-50 text-zinc-500 border-zinc-200 hover:text-zinc-900'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>作息</span>
          </button>
        </div>
      </div>

      {toastMsg && (
        <div className="mx-4 mt-2.5 px-3.5 py-2 rounded-2xl bg-zinc-100 border border-zinc-300 text-xs font-semibold text-zinc-800 flex items-center gap-1.5 shrink-0 shadow-sm">
          <Check className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* ==================== 1. MONTH CALENDAR + INTEGRATED DATE LIST ==================== */}
      {viewMode === 'month' && (
        <div className="flex-1 overflow-y-auto px-3.5 py-3.5 space-y-3.5 phone-scroll pb-8">
          <div className="rounded-3xl bg-white border border-zinc-200 p-4 space-y-3 shadow-xs">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[10.5px] font-bold text-zinc-400 tracking-widest">
                  CALENDAR
                </div>
                <h2 className="text-xl font-extrabold text-zinc-900 tracking-tight tabular-nums">
                  {calYear}年 {calMonth + 1}月
                </h2>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={openMonthViewSyncedToday}
                  className="h-8 px-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[11px] font-bold text-rose-600"
                >
                  本月
                </button>
                <button
                  type="button"
                  aria-label="上个月"
                  onClick={() => shiftCalMonth(-1)}
                  className="w-8 h-8 rounded-xl bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 text-zinc-700 flex items-center justify-center"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="下个月"
                  onClick={() => shiftCalMonth(1)}
                  className="w-8 h-8 rounded-xl bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 text-zinc-700 flex items-center justify-center"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center">
              {WEEK_CHARS.map((w) => (
                <div key={w} className="text-[11px] font-bold text-zinc-400 py-1">
                  {w}
                </div>
              ))}
              {monthCells.map((cell, idx) => {
                if (!cell) {
                  return <div key={`empty_${idx}`} className="h-11" />;
                }
                const isToday = cell.key === todayKey;
                const isSelected = cell.key === selectedDateKey;
                const isPast = cell.key < todayKey;
                const hasLoad = (loadSchedulesByDate.get(cell.key) || []).length > 0;
                const hasUser = (userSchedulesByDate.get(cell.key) || []).length > 0;

                return (
                  <button
                    key={cell.key}
                    type="button"
                    onClick={() => selectDateAndOpenDay(cell.key)}
                    className={`h-11 rounded-2xl flex flex-col items-center justify-center gap-1 transition-all ${
                      isToday
                        ? 'bg-rose-500 text-white font-extrabold shadow-sm'
                        : isSelected
                        ? 'bg-zinc-900 text-white font-extrabold'
                        : isPast
                        ? 'text-zinc-400 hover:bg-zinc-100'
                        : 'text-zinc-800 hover:bg-zinc-100'
                    }`}
                  >
                    <span className="text-[12.5px] font-bold tabular-nums leading-none">
                      {cell.day}
                    </span>
                    <div className="flex items-center gap-1 h-1.5">
                      {hasLoad && (
                        <span
                          className={`w-1 h-1 rounded-full ${
                            isToday || isSelected ? 'bg-white' : 'bg-zinc-500'
                          }`}
                        />
                      )}
                      {hasUser && (
                        <span
                          className={`w-1 h-1 rounded-full ${
                            isToday ? 'bg-emerald-200' : 'bg-emerald-500'
                          }`}
                        />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-zinc-100 text-[11px] text-zinc-500 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-zinc-500" />
                  {charDisplayName} 行程
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  我的行程
                </span>
              </div>
              <span className="text-[10.5px] text-zinc-400">点击日期查看详情</span>
            </div>
          </div>

          {/* Embedded Date List (日期列移入月历下方) */}
          <div className="space-y-2">
            <div className="px-1 flex items-center justify-between text-[11px] text-zinc-500 font-semibold">
              <span>{calYear}年{calMonth + 1}月 日期列</span>
              <span className="tabular-nums text-zinc-400">今日 {todayKey}</span>
            </div>

            {monthDateRows.map((row) => {
              const loadItems = loadSchedulesByDate.get(row.key) || [];
              const myItems = userSchedulesByDate.get(row.key) || [];
              const isSelected = row.key === selectedDateKey;

              return (
                <button
                  key={row.key}
                  ref={row.isToday ? todayRowRef : undefined}
                  type="button"
                  onClick={() => selectDateAndOpenDay(row.key)}
                  className={`w-full rounded-2xl p-3 text-left border transition-all active:scale-[0.99] ${
                    row.isToday
                      ? 'bg-white border-rose-400 ring-1 ring-rose-200 shadow-xs'
                      : isSelected
                      ? 'bg-white border-zinc-900 shadow-xs'
                      : row.isPast
                      ? 'bg-white/70 border-zinc-200/70 opacity-75 hover:opacity-100'
                      : 'bg-white border-zinc-200 hover:border-zinc-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-baseline gap-2">
                      <span
                        className={`text-[15px] font-extrabold tabular-nums tracking-tight ${
                          row.isToday ? 'text-rose-600' : row.isPast ? 'text-zinc-400' : 'text-zinc-900'
                        }`}
                      >
                        {row.month}月{row.day}日
                      </span>
                      <span className="text-xs font-semibold text-zinc-400">{row.weekLabel}</span>
                      {row.isToday && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold">
                          今天
                        </span>
                      )}
                      {row.diffDays === 1 && (
                        <span className="px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-600 text-[10px] font-bold">
                          明天
                        </span>
                      )}
                      {row.isPast && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] text-zinc-400 font-medium">
                          <Lock className="w-2.5 h-2.5" />
                          仅查看
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 text-[10.5px] font-semibold tabular-nums shrink-0">
                      {loadItems.length > 0 && (
                        <span className="px-2 py-0.5 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-700">
                          {charDisplayName} {loadItems.length}
                        </span>
                      )}
                      {myItems.length > 0 && (
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700">
                          我 {myItems.length}
                        </span>
                      )}
                      <ChevronRight className="w-4 h-4 text-zinc-300" />
                    </div>
                  </div>

                  {(loadItems.length > 0 || myItems.length > 0) && (
                    <div className="mt-2 pt-2 border-t border-zinc-100 space-y-1">
                      {loadItems.slice(0, 2).map((item) => {
                        const arrived =
                          row.isPast || (row.isToday && nowMinutes >= parseMinutes(item.startTime));
                        return (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-2 text-[11.5px] text-zinc-700"
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-zinc-400 tabular-nums shrink-0">
                                {item.startTime}
                              </span>
                              <span className="truncate font-medium">
                                {charDisplayName} · {item.title}
                              </span>
                            </div>
                            {arrived && (
                              <span
                                title="已到时间"
                                className="w-4 h-4 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-600 flex items-center justify-center shrink-0"
                              >
                                <Check className="w-2.5 h-2.5 stroke-[3]" />
                              </span>
                            )}
                          </div>
                        );
                      })}
                      {myItems.slice(0, 2).map((u) => (
                        <div
                          key={u.id}
                          className="flex items-center gap-1.5 text-[11.5px] text-emerald-700"
                        >
                          <span className="text-emerald-600 tabular-nums shrink-0">
                            {u.startTime}-{u.endTime}
                          </span>
                          <span className="truncate font-medium">我的行程 · {u.title}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== 2. SELECTED DAY DETAIL (无内心独白) ==================== */}
      {viewMode === 'day' && (
        <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-4 phone-scroll pb-8">
          <div className="rounded-3xl bg-white border border-zinc-200 p-4 flex items-center justify-between gap-2 shadow-xs">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[22px] font-extrabold text-zinc-900 tracking-tight tabular-nums">
                  {selectedDateObj.getFullYear()}.{selectedDateObj.getMonth() + 1}.
                  {String(selectedDateObj.getDate()).padStart(2, '0')}
                </span>
                <span className="text-xs font-bold text-zinc-500">
                  星期{WEEK_CHARS[selectedDateObj.getDay()]}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-1.5">
                {isTodayDate && (
                  <span className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-600 text-[10.5px] font-bold">
                    今日 · 当前时间 {timeText}
                  </span>
                )}
                {isPastDate && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-100 border border-zinc-200 text-zinc-500 text-[10.5px] font-bold">
                    <Lock className="w-3 h-3" />
                    过去的时间 · 仅可查看
                  </span>
                )}
                {!isPastDate && !isTodayDate && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10.5px] font-bold">
                    未来日期 · 可自由规划
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                aria-label="前一天"
                onClick={() => {
                  const d = parseDateKey(selectedDateKey);
                  d.setDate(d.getDate() - 1);
                  setSelectedDateKey(toDateKey(d));
                }}
                className="w-8 h-8 rounded-full bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 text-zinc-700 flex items-center justify-center"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="后一天"
                onClick={() => {
                  const d = parseDateKey(selectedDateKey);
                  d.setDate(d.getDate() + 1);
                  setSelectedDateKey(toDateKey(d));
                }}
                className="w-8 h-8 rounded-full bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 text-zinc-700 flex items-center justify-center"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* SECTION A: Load 的行程 */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-zinc-900" />
                <h2 className="text-[14px] font-extrabold text-zinc-900">
                  {isTodayDate ? `今日 ${charDisplayName} 的行程` : `${charDisplayName} 的行程`}
                </h2>
              </div>

              {!isPastDate && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={generating}
                    onClick={() => void handleGenerateAiSchedule(false)}
                    className="h-7 px-2.5 rounded-full bg-white hover:bg-zinc-50 border border-zinc-300 text-[11px] font-bold text-zinc-800 flex items-center gap-1 disabled:opacity-50"
                  >
                    {generating ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Sparkles className="w-3 h-3" />
                    )}
                    <span>{generating ? '生成中' : '生成'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={openAddLoadSchedule}
                    className="h-7 px-2.5 rounded-full bg-white hover:bg-zinc-50 border border-zinc-300 text-[11px] font-bold text-zinc-800 flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    <span>新增</span>
                  </button>
                </div>
              )}
            </div>

            {dayLoadSchedules.length === 0 ? (
              <div className="rounded-2xl bg-white border border-zinc-200 p-5 text-center space-y-1.5">
                <div className="text-xs font-semibold text-zinc-500">
                  {charDisplayName} 这一天暂无日程安排
                </div>
                {!isPastDate && (
                  <p className="text-[11px] text-zinc-400">
                    点击右上角「生成」可自动安排 {charDisplayName} 的这一天
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                {dayLoadSchedules.map((item) => {
                  const arrived =
                    isPastDate || (isTodayDate && nowMinutes >= parseMinutes(item.startTime));
                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl bg-white border border-zinc-200 p-3.5 space-y-2 shadow-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            {item.importance === 'important' && (
                              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400 shrink-0" />
                            )}
                            <h3 className="text-[13.5px] font-bold text-zinc-900 leading-snug">
                              {item.title}
                            </h3>
                            {arrived && (
                              <span
                                title="已到时间"
                                className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-600 shrink-0"
                              >
                                <Check className="w-2.5 h-2.5 stroke-[3]" />
                              </span>
                            )}
                          </div>

                          {item.location && (
                            <div className="flex items-center gap-1 text-[11px] text-zinc-500 mt-1">
                              <MapPin className="w-3 h-3 shrink-0" />
                              <span className="truncate">{item.location}</span>
                            </div>
                          )}
                        </div>

                        <div className="w-7 h-7 rounded-full bg-zinc-50 border border-zinc-200 flex items-center justify-center shrink-0">
                          {renderIconGlyph(item)}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1.5 border-t border-zinc-100">
                        <div className="text-[11px] text-zinc-500 tabular-nums flex items-center gap-2 font-semibold">
                          <span>
                            {item.startTime} - {addMinutesToHHMM(item.startTime, item.durationMin)}
                          </span>
                          <span className="text-zinc-400">{item.durationMin}min</span>
                        </div>
                        {!isPastDate && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              aria-label="编辑日程"
                              onClick={() => openEditLoadSchedule(item)}
                              className="p-1 text-zinc-400 hover:text-zinc-900 rounded-lg"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="删除日程"
                              onClick={() =>
                                onSaveSchedules(schedules.filter((s) => s.id !== item.id))
                              }
                              className="p-1 text-zinc-400 hover:text-rose-500 rounded-lg"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* SECTION B: 我的行程 */}
          <section className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <div className="flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                <h2 className="text-[14px] font-extrabold text-zinc-900">我的行程</h2>
              </div>

              {isPastDate ? (
                <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-zinc-400">
                  <Lock className="w-3 h-3" />
                  过去时间只读
                </span>
              ) : (
                <button
                  type="button"
                  onClick={openAddMySchedule}
                  className="h-7 px-3 rounded-full bg-zinc-900 hover:bg-zinc-800 text-white text-[11px] font-extrabold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>添加我的行程</span>
                </button>
              )}
            </div>

            {dayUserSchedules.length === 0 ? (
              <div className="rounded-2xl bg-white border border-dashed border-zinc-300 p-5 text-center space-y-1.5">
                <div className="text-xs font-semibold text-zinc-500">
                  {isPastDate ? '这一天没有记录你的行程' : '你的行程目前是空的'}
                </div>
                {!isPastDate && (
                  <p className="text-[11px] text-zinc-400">
                    点击「添加我的行程」，填写时间段、地点和要做的事
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                {dayUserSchedules.map((u) => (
                  <div
                    key={u.id}
                    className="rounded-2xl bg-white border border-emerald-200 p-3.5 space-y-2 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="text-[13.5px] font-bold text-zinc-900 leading-snug">
                          {u.title}
                        </div>
                        <div className="flex items-center gap-1 text-[11.5px] text-zinc-500">
                          <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span className="truncate">{u.location}</span>
                        </div>
                      </div>
                      {!isPastDate && (
                        <button
                          type="button"
                          aria-label="删除我的行程"
                          onClick={() =>
                            onSaveUserSchedules?.(userSchedules.filter((x) => x.id !== u.id))
                          }
                          className="p-1 text-zinc-400 hover:text-rose-500 rounded-lg shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="text-[11.5px] font-bold text-emerald-700 tabular-nums pt-1 border-t border-zinc-100">
                      {u.startTime} — {u.endTime}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ==================== 3. FIXED ROUTINES TAB ==================== */}
      {viewMode === 'routine' && (
        <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-2.5 phone-scroll pb-8">
          {charRoutines.map((rt) => (
            <div
              key={rt.id}
              className="rounded-2xl bg-white border border-zinc-200 px-4 py-3.5 flex items-center justify-between gap-2 shadow-xs"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <span className="text-xs font-bold text-zinc-500 tabular-nums shrink-0">
                  {rt.startTime} - {rt.endTime}
                </span>
                <span className="text-[13px] font-bold text-zinc-900 truncate">{rt.title}</span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="px-2 py-0.5 rounded-lg bg-zinc-100 border border-zinc-200 text-[10px] font-bold tracking-wider text-zinc-500">
                  {rt.kind === 'sleep' ? '休息' : '活动'}
                </span>
                <button
                  type="button"
                  aria-label="编辑作息"
                  onClick={() => openEditRoutine(rt)}
                  className="p-1.5 text-zinc-400 hover:text-zinc-900"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="删除作息"
                  onClick={() =>
                    onSaveFixedRoutines(fixedRoutines.filter((x) => x.id !== rt.id))
                  }
                  className="p-1.5 text-zinc-400 hover:text-rose-500"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={openAddRoutine}
            className="w-full h-12 rounded-2xl bg-white hover:bg-zinc-50 border border-zinc-300 text-xs font-bold text-zinc-800 flex items-center justify-center gap-1.5 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>添加固定作息</span>
          </button>

          <div className="rounded-2xl bg-white border border-zinc-200 px-4 py-3 text-[11px] leading-relaxed text-zinc-500">
            <span className="text-zinc-800 font-bold">优先级 — </span>
            生成日程 &gt; 固定作息
          </div>
        </div>
      )}

      {/* ==================== MODAL: ADD MY SCHEDULE ==================== */}
      {showUserModal && (
        <div
          className="absolute inset-0 z-40 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowUserModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-[28px] bg-white p-5 shadow-2xl border border-zinc-200 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setShowUserModal(false)}
                className="text-xs font-semibold text-zinc-500 hover:text-zinc-900 px-1 py-1"
              >
                取消
              </button>
              <div className="text-center">
                <div className="text-[14px] font-extrabold text-zinc-900">添加我的行程</div>
                <div className="text-[10.5px] text-zinc-400 tabular-nums">{selectedDateKey}</div>
              </div>
              <button
                type="button"
                onClick={handleSaveMySchedule}
                className="text-xs font-extrabold text-emerald-600 hover:text-emerald-700 px-1 py-1"
              >
                确定
              </button>
            </div>

            {myFormError && (
              <div className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-[11px] font-semibold text-rose-600">
                {myFormError}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                  要做的事 <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={myTitle}
                  onChange={(e) => setMyTitle(e.target.value)}
                  placeholder="例如：去画室写生、和朋友吃饭、整理作业…"
                  className="w-full h-10 px-3.5 rounded-2xl bg-zinc-50 border border-zinc-300 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                  地点 <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={myLocation}
                  onChange={(e) => setMyLocation(e.target.value)}
                  placeholder="例如：校门口咖啡馆 / 美术楼二楼"
                  className="w-full h-10 px-3.5 rounded-2xl bg-zinc-50 border border-zinc-300 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                    开始时间 <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="time"
                    value={myStartTime}
                    onChange={(e) => setMyStartTime(e.target.value)}
                    className="w-full h-10 px-3 rounded-2xl bg-zinc-50 border border-zinc-300 text-xs text-zinc-900 tabular-nums focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                    结束时间 <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="time"
                    value={myEndTime}
                    onChange={(e) => setMyEndTime(e.target.value)}
                    className="w-full h-10 px-3 rounded-2xl bg-zinc-50 border border-zinc-300 text-xs text-zinc-900 tabular-nums focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: ADD/EDIT LOAD SCHEDULE (在做什么 -> 要做的事, 删除内心独白) ==================== */}
      {showScheduleModal && (
        <div
          className="absolute inset-0 z-40 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowScheduleModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-[28px] bg-white p-5 shadow-2xl border border-zinc-200 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setShowScheduleModal(false)}
                className="text-xs font-semibold text-zinc-500 hover:text-zinc-900 px-1 py-1"
              >
                取消
              </button>
              <div className="text-center">
                <div className="text-[14px] font-extrabold text-zinc-900">
                  {editingScheduleId ? '编辑行程' : `添加 ${charDisplayName} 的行程`}
                </div>
                <div className="text-[10.5px] text-zinc-400 tabular-nums">{selectedDateKey}</div>
              </div>
              <button
                type="button"
                onClick={handleSaveLoadScheduleModal}
                className="text-xs font-extrabold text-zinc-900 px-1 py-1"
              >
                确定
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-zinc-600 mb-1">要做的事</label>
                <input
                  type="text"
                  value={schTitle}
                  onChange={(e) => setSchTitle(e.target.value)}
                  placeholder="整理资料、听歌、看书…"
                  className="w-full h-10 px-3.5 rounded-2xl bg-zinc-50 border border-zinc-300 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">开始时间</label>
                  <input
                    type="time"
                    value={schStartTime}
                    onChange={(e) => setSchStartTime(e.target.value)}
                    className="w-full h-10 px-3 rounded-2xl bg-zinc-50 border border-zinc-300 text-xs text-zinc-900 tabular-nums focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">时长(分钟)</label>
                  <input
                    type="number"
                    min={10}
                    max={720}
                    value={schDuration}
                    onChange={(e) => setSchDuration(e.target.value)}
                    className="w-full h-10 px-3 rounded-2xl bg-zinc-50 border border-zinc-300 text-xs text-zinc-900 tabular-nums focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-zinc-600 mb-1">地点</label>
                <input
                  type="text"
                  value={schLocation}
                  onChange={(e) => setSchLocation(e.target.value)}
                  placeholder="选填"
                  className="w-full h-10 px-3.5 rounded-2xl bg-zinc-50 border border-zinc-300 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSchImportance('normal')}
                  className={`h-8 px-4 rounded-full text-xs font-bold transition-colors ${
                    schImportance === 'normal'
                      ? 'bg-zinc-900 text-white'
                      : 'bg-zinc-100 text-zinc-500 border border-zinc-200'
                  }`}
                >
                  普通
                </button>
                <button
                  type="button"
                  onClick={() => setSchImportance('important')}
                  className={`h-8 px-4 rounded-full text-xs font-bold flex items-center gap-1 transition-colors ${
                    schImportance === 'important'
                      ? 'bg-zinc-900 text-white'
                      : 'bg-zinc-100 text-zinc-500 border border-zinc-200'
                  }`}
                >
                  <Star className="w-3 h-3" />
                  <span>重要</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: ADD/EDIT FIXED ROUTINE ==================== */}
      {showRoutineModal && (
        <div
          className="absolute inset-0 z-40 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowRoutineModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-[28px] bg-white p-5 shadow-2xl border border-zinc-200 space-y-4"
          >
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setShowRoutineModal(false)}
                className="text-xs font-semibold text-zinc-500 hover:text-zinc-900 px-1 py-1"
              >
                取消
              </button>
              <div className="text-[14px] font-extrabold text-zinc-900">
                {editingRoutineId ? '编辑固定作息' : '添加固定作息'}
              </div>
              <button
                type="button"
                onClick={handleSaveRoutineModal}
                className="text-xs font-extrabold text-zinc-900 px-1 py-1"
              >
                确定
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-zinc-600 mb-1">事项名称</label>
                <input
                  type="text"
                  value={rtTitle}
                  onChange={(e) => setRtTitle(e.target.value)}
                  placeholder="睡觉、工作、阅读、散步…"
                  className="w-full h-10 px-3.5 rounded-2xl bg-zinc-50 border border-zinc-300 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">开始</label>
                  <input
                    type="time"
                    value={rtStartTime}
                    onChange={(e) => setRtStartTime(e.target.value)}
                    className="w-full h-10 px-3 rounded-2xl bg-zinc-50 border border-zinc-300 text-xs text-zinc-900 tabular-nums focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">结束</label>
                  <input
                    type="time"
                    value={rtEndTime}
                    onChange={(e) => setRtEndTime(e.target.value)}
                    className="w-full h-10 px-3 rounded-2xl bg-zinc-50 border border-zinc-300 text-xs text-zinc-900 tabular-nums focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRtKind('sleep')}
                  className={`h-8 px-4 rounded-full text-xs font-bold flex items-center gap-1.5 transition-colors ${
                    rtKind === 'sleep'
                      ? 'bg-zinc-900 text-white'
                      : 'bg-zinc-100 text-zinc-500 border border-zinc-200'
                  }`}
                >
                  <Moon className="w-3 h-3" />
                  <span>睡觉</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRtKind('activity')}
                  className={`h-8 px-4 rounded-full text-xs font-bold flex items-center gap-1.5 transition-colors ${
                    rtKind === 'activity'
                      ? 'bg-zinc-900 text-white'
                      : 'bg-zinc-100 text-zinc-500 border border-zinc-200'
                  }`}
                >
                  <Calendar className="w-3 h-3" />
                  <span>活动</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
