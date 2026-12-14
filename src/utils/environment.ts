import { NearbyPlaceItem, UserLocationSnapshot, WeatherSnapshot } from '../types';

export interface LocalTimeContext {
  timeText: string;
  dateText: string;
  hour: number;
  periodLabel: string;
  summary: string;
}

export function getLocalTimeContext(now = new Date()): LocalTimeContext {
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const weeks = ['日', '一', '二', '三', '四', '五', '六'];
  const weekday = `星期${weeks[now.getDay()]}`;
  const hour = now.getHours();

  let periodLabel = '白天';
  if (hour >= 0 && hour < 5) periodLabel = '凌晨深夜';
  else if (hour >= 5 && hour < 8) periodLabel = '清晨';
  else if (hour >= 8 && hour < 11) periodLabel = '上午';
  else if (hour >= 11 && hour < 14) periodLabel = '中午';
  else if (hour >= 14 && hour < 17) periodLabel = '下午';
  else if (hour >= 17 && hour < 19) periodLabel = '傍晚';
  else periodLabel = '夜晚';

  const timeText = `${hh}:${mm}`;
  const dateText = `${now.getMonth() + 1}月${now.getDate()}日 ${weekday}`;

  return {
    timeText,
    dateText,
    hour,
    periodLabel,
    summary: `现在用户那边的真实时间是 ${dateText} ${timeText}（${periodLabel}）`,
  };
}

function mapWmoWeatherCode(code: number): { text: string; isRainy: boolean } {
  if (code === 0) return { text: '晴朗', isRainy: false };
  if (code <= 2) return { text: '晴间多云', isRainy: false };
  if (code === 3) return { text: '阴天多云', isRainy: false };
  if (code === 45 || code === 48) return { text: '有薄雾', isRainy: false };
  if (code >= 51 && code <= 57) return { text: '飘着细毛雨', isRainy: true };
  if (code >= 61 && code <= 65) return { text: '正在下雨', isRainy: true };
  if (code >= 66 && code <= 67) return { text: '雨夹冷风', isRainy: true };
  if (code >= 71 && code <= 77) return { text: '下雪', isRainy: false };
  if (code >= 80 && code <= 82) return { text: '阵雨', isRainy: true };
  if (code >= 85 && code <= 86) return { text: '阵雪', isRainy: false };
  if (code >= 95) return { text: '雷阵雨', isRainy: true };
  return { text: '微风多云', isRainy: false };
}

function getFallbackWeatherByTime(): WeatherSnapshot {
  const hour = new Date().getHours();
  const isDay = hour >= 6 && hour < 19;
  return {
    tempC: isDay ? 22 : 17,
    conditionText: isDay ? '微风多云' : '微凉夜色',
    isRainy: false,
    isCold: !isDay,
    isDay,
    source: 'fallback',
    fetchedAt: Date.now(),
  };
}

export async function getBrowserCoords(
  timeoutMs = 5000
): Promise<{ lat: number; lon: number } | null> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return null;
  }

  // Fast-skip waiting if geolocation permission is already explicitly denied (common inside iframes)
  try {
    if (navigator.permissions?.query) {
      const perm = await Promise.race([
        navigator.permissions.query({ name: 'geolocation' }),
        new Promise<null>((r) => window.setTimeout(() => r(null), 250)),
      ]);
      if (perm && perm.state === 'denied') {
        return null;
      }
    }
  } catch {
    // ignore permissions query errors
  }

  const requestOnce = (highAccuracy: boolean, waitMs: number) =>
    new Promise<{ lat: number; lon: number } | null>((resolve) => {
      let settled = false;
      const timer = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve(null);
        }
      }, waitMs);

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude });
        },
        () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve(null);
        },
        {
          enableHighAccuracy: highAccuracy,
          maximumAge: highAccuracy ? 0 : 60_000,
          timeout: Math.max(1200, waitMs - 250),
        }
      );
    });

  const exact = await requestOnce(true, Math.max(3600, timeoutMs));
  if (exact) return exact;
  return await requestOnce(false, 2500);
}

export async function getIpApproxCoords(
  timeoutMs = 3200
): Promise<{ lat: number; lon: number } | null> {
  const tryFetchJson = async (url: string) => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) return null;
      return (await res.json().catch(() => null)) as Record<string, unknown> | null;
    } catch {
      clearTimeout(timer);
      return null;
    }
  };

  // Prefer same-origin keyless IP locator first (reliable & avoids browser third-party IP blocks)
  const sameOriginIp = await tryFetchJson('/api/ip-location');
  if (sameOriginIp) {
    const lat = Number(sameOriginIp.lat);
    const lon = Number(sameOriginIp.lon);
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      return { lat, lon };
    }
  }

  const geojs = await tryFetchJson('https://get.geojs.io/v1/ip/geo.json');
  if (geojs) {
    const lat = Number(geojs.latitude);
    const lon = Number(geojs.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      return { lat, lon };
    }
  }

  const ipwho = await tryFetchJson('https://ipwho.is/');
  if (ipwho && ipwho.success !== false) {
    const lat = Number(ipwho.latitude);
    const lon = Number(ipwho.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      return { lat, lon };
    }
  }

  const ipapi = await tryFetchJson('https://ipapi.co/json/');
  if (ipapi && !ipapi.error) {
    const lat = Number(ipapi.latitude);
    const lon = Number(ipapi.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      return { lat, lon };
    }
  }

  return null;
}

export interface PlaceSearchResult {
  id: string;
  title: string;
  addressLabel: string;
  lat: number;
  lon: number;
}

export async function searchLocationByQuery(query: string): Promise<PlaceSearchResult[]> {
  const q = query.trim();
  if (!q) return [];
  try {
    const res = await fetch(`/api/search-place?q=${encodeURIComponent(q)}`);
    if (!res.ok) return [];
    const data = (await res.json().catch(() => ({}))) as { results?: PlaceSearchResult[] };
    return Array.isArray(data.results) ? data.results : [];
  } catch {
    return [];
  }
}

export async function fetchUserLocalWeather(
  cached?: WeatherSnapshot,
  knownCoords?: { lat: number; lon: number } | null,
  forceRefresh = false
): Promise<WeatherSnapshot> {
  if (
    !forceRefresh &&
    !knownCoords &&
    cached &&
    cached.source === 'gps' &&
    Date.now() - cached.fetchedAt < 5 * 60 * 1000
  ) {
    return cached;
  }

  const fallback = cached || getFallbackWeatherByTime();

  try {
    const coords = knownCoords || (await getBrowserCoords(5500)) || (await getIpApproxCoords());
    if (!coords) return fallback;

    // Try server weather proxy first (handles Open-Meteo + wttr.in without mobile CORS/blocking),
    // then fall back to direct browser Open-Meteo request.
    try {
      const serverRes = await fetch(
        `/api/weather?lat=${coords.lat.toFixed(4)}&lon=${coords.lon.toFixed(4)}`
      );
      if (serverRes.ok) {
        const sData = (await serverRes.json().catch(() => null)) as {
          ok?: boolean;
          tempC?: number;
          conditionText?: string;
          isRainy?: boolean;
          isCold?: boolean;
          isDay?: boolean;
        } | null;
        if (sData?.ok && typeof sData.tempC === 'number' && sData.conditionText) {
          return {
            tempC: sData.tempC,
            conditionText: sData.conditionText,
            isRainy: Boolean(sData.isRainy),
            isCold: Boolean(sData.isCold),
            isDay: Boolean(sData.isDay),
            source: 'gps',
            fetchedAt: Date.now(),
          };
        }
      }
    } catch {
      // ignore and fall back to direct Open-Meteo
    }

    const url = `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat.toFixed(
      4
    )}&longitude=${coords.lon.toFixed(
      4
    )}&current=temperature_2m,weather_code,is_day&timezone=auto`;

    const res = await fetch(url);
    if (!res.ok) return fallback;
    const data = await res.json();
    const cur = data?.current;
    if (!cur || typeof cur.temperature_2m !== 'number') return fallback;

    const tempC = Math.round(cur.temperature_2m);
    const mapped = mapWmoWeatherCode(Number(cur.weather_code ?? 0));
    return {
      tempC,
      conditionText: mapped.text,
      isRainy: mapped.isRainy,
      isCold: tempC <= 16,
      isDay: cur.is_day === 1,
      source: 'gps',
      fetchedAt: Date.now(),
    };
  } catch {
    return fallback;
  }
}

export async function resolveLocationFromCoords(
  lat: number,
  lon: number,
  source: 'gps' | 'manual' | 'fallback' = 'gps'
): Promise<UserLocationSnapshot> {
  const coordLabel = `纬度 ${lat.toFixed(4)}, 经度 ${lon.toFixed(4)}`;
  let city = '';
  let district = '';
  let street = '';
  let addressLabel = coordLabel;

  const [geoResult, placesResult] = await Promise.allSettled([
    fetch(`/api/reverse-geocode?lat=${lat}&lon=${lon}`),
    fetch(`/api/nearby-places?lat=${lat}&lon=${lon}`),
  ]);

  if (geoResult.status === 'fulfilled') {
    const geoRes = geoResult.value;
    const geoData = (await geoRes.json().catch(() => ({}))) as {
      city?: string;
      district?: string;
      street?: string;
      addressLabel?: string;
      formattedAddress?: string;
    };
    if (geoRes.ok) {
      city = (geoData.city || '').trim();
      district = (geoData.district || '').trim();
      street = (geoData.street || '').trim();
      addressLabel =
        (geoData.addressLabel || geoData.formattedAddress || '').trim() ||
        [city, district, street].filter(Boolean).join(' · ') ||
        coordLabel;
    }
  }

  let nearbyPlaces: NearbyPlaceItem[] = [];
  if (placesResult.status === 'fulfilled') {
    const placesRes = placesResult.value;
    const pData = (await placesRes.json().catch(() => ({}))) as {
      places?: NearbyPlaceItem[];
    };
    if (placesRes.ok && Array.isArray(pData.places)) {
      nearbyPlaces = pData.places;
    }
  }

  return {
    lat: Number(lat.toFixed(6)),
    lon: Number(lon.toFixed(6)),
    city: city || '当前区域',
    district: district || street || '实时定位点',
    street: street || addressLabel,
    addressLabel,
    source,
    nearbyPlaces,
    updatedAt: Date.now(),
  };
}

export async function fetchUserGpsLocationAndPlaces(
  cached?: UserLocationSnapshot
): Promise<UserLocationSnapshot | null> {
  const needsEnrichment =
    cached &&
    (!Array.isArray(cached.nearbyPlaces) ||
      cached.nearbyPlaces.length === 0 ||
      cached.addressLabel.startsWith('纬度 '));

  if (
    cached &&
    !needsEnrichment &&
    (cached.source === 'gps' || cached.source === 'manual') &&
    Date.now() - cached.updatedAt < 20 * 60 * 1000
  ) {
    return cached;
  }
  const gpsCoords = await getBrowserCoords();
  if (gpsCoords) {
    return await resolveLocationFromCoords(gpsCoords.lat, gpsCoords.lon, 'gps');
  }
  if (cached) {
    if (needsEnrichment) {
      return await resolveLocationFromCoords(cached.lat, cached.lon, cached.source);
    }
    return cached;
  }
  const ipCoords = await getIpApproxCoords();
  if (ipCoords) {
    return await resolveLocationFromCoords(ipCoords.lat, ipCoords.lon, 'fallback');
  }
  return null;
}

export function formatEnvironmentContextForPrompt(
  weather?: WeatherSnapshot,
  gpsLocation?: UserLocationSnapshot
): string {
  const clock = getLocalTimeContext();
  const w = weather || getFallbackWeatherByTime();
  const cityHint =
    gpsLocation?.city && gpsLocation.city !== '当前区域' ? `${gpsLocation.city} ` : '';
  const weatherDesc =
    w.source === 'gps'
      ? `用户手机同步的真实天气：${cityHint}${w.conditionText}，气温 ${w.tempC}°C`
      : `当前时段体感参考：${w.conditionText}，约 ${w.tempC}°C`;
  const weatherRule = w.isRainy
    ? '【天气表达铁律】当前手机同步天气确实偏雨天，但也绝不要每次说话都机械说“要下雨了、出门记得带伞”这种重复套话，平时正常聊眼前话题即可。'
    : '【天气表达铁律】当前手机同步天气并不是雨天！绝对禁止无端说“要下雨了”“是不是快下雨了”“出门记得带伞”这类话；聊到天气必须严格与这里的真实天气状况一致，不要莫名其妙扯到下雨或带伞。';
  return `【现实时间与手机同步天气感知】${clock.summary}；${weatherDesc}。${weatherRule}【严禁反复提地标或地址】说话时不要一直提到对方的具体地址、路名、商圈或附近地标店铺，也严禁输出任何经纬度数字或坐标。`;
}
