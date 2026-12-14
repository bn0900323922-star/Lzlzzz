import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  MapPin,
  RefreshCw,
  Utensils,
  Store,
  Coffee,
  Trees,
  ShoppingBag,
  Navigation,
  CloudRain,
  Sun,
  Check,
  ExternalLink,
  Search,
  Trash2,
  Pencil,
} from 'lucide-react';
import { NearbyPlaceItem, ShopAddress, UserLocationSnapshot, WeatherSnapshot } from '../../types';
import { PlaceSearchResult, searchLocationByQuery } from '../../utils/environment';
import { AppHeader } from '../AppHeader';

interface LocationAppProps {
  timeText: string;
  characterName: string;
  gpsLocation?: UserLocationSnapshot;
  weatherSnapshot?: WeatherSnapshot;
  isRefreshing?: boolean;
  hasDeletedLocation?: boolean;
  presetAddress?: ShopAddress;
  onBack: () => void;
  onRefreshLocation: () => Promise<void>;
  onSetManualLocation?: (lat: number, lon: number) => Promise<void>;
  onDeleteCurrentLocation?: () => void;
  onUpdatePresetAddress?: (districtName: string, streetDetail: string) => void;
  onSyncShopAddress: (loc: UserLocationSnapshot) => void;
}

type FilterCategory = 'all' | NearbyPlaceItem['category'];

const CATEGORY_META: Record<
  NearbyPlaceItem['category'],
  { label: string; badgeClass: string; pinBg: string; pinBorder: string }
> = {
  restaurant: {
    label: '餐厅',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    pinBg: '#F59E0B',
    pinBorder: '#B45309',
  },
  convenience: {
    label: '便利店',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    pinBg: '#059669',
    pinBorder: '#047857',
  },
  cafe: {
    label: '咖啡馆',
    badgeClass: 'bg-stone-100 text-stone-700 border-stone-300',
    pinBg: '#57534E',
    pinBorder: '#292524',
  },
  park: {
    label: '公园',
    badgeClass: 'bg-teal-50 text-teal-700 border-teal-200',
    pinBg: '#0D9488',
    pinBorder: '#0F766E',
  },
};

function CategoryIcon({
  category,
  className = 'w-3.5 h-3.5',
}: {
  category: NearbyPlaceItem['category'];
  className?: string;
}) {
  switch (category) {
    case 'restaurant':
      return <Utensils className={className} />;
    case 'convenience':
      return <Store className={className} />;
    case 'cafe':
      return <Coffee className={className} />;
    case 'park':
      return <Trees className={className} />;
  }
}

type MapStyleMode = 'street' | 'osm' | 'sat';

interface OsmMapViewportProps {
  gpsLocation: UserLocationSnapshot;
  characterName: string;
  places: NearbyPlaceItem[];
  selectedPlace: NearbyPlaceItem | null;
  onSelectPlace: (place: NearbyPlaceItem) => void;
}

const OsmMapViewport: React.FC<OsmMapViewportProps> = ({
  gpsLocation,
  characterName,
  places,
  selectedPlace,
  onSelectPlace,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const labelLayerRef = useRef<L.TileLayer | null>(null);
  const fallbackLayerRef = useRef<L.TileLayer | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const placesLayerRef = useRef<L.LayerGroup | null>(null);
  const [mapStyle, setMapStyle] = useState<MapStyleMode>('street');
  const onSelectPlaceRef = useRef(onSelectPlace);
  onSelectPlaceRef.current = onSelectPlace;

  // Initialize Leaflet map once when container mounts
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [gpsLocation.lat, gpsLocation.lon],
      zoom: 15,
      zoomControl: false,
      attributionControl: false,
    });

    userLayerRef.current = L.layerGroup().addTo(map);
    placesLayerRef.current = L.layerGroup().addTo(map);

    mapRef.current = map;

    const refreshSize = () => {
      if (mapRef.current) {
        mapRef.current.invalidateSize({ pan: false });
      }
    };
    const t1 = window.setTimeout(refreshSize, 60);
    const t2 = window.setTimeout(refreshSize, 260);
    const t3 = window.setTimeout(refreshSize, 680);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      observer = new ResizeObserver(() => {
        refreshSize();
      });
      observer.observe(containerRef.current);
    }

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      if (observer) observer.disconnect();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      labelLayerRef.current = null;
      fallbackLayerRef.current = null;
      userLayerRef.current = null;
      placesLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Attach/swap same-origin keyless map tile layer (minimalist light-gray standard style + ref labels)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }
    if (labelLayerRef.current) {
      map.removeLayer(labelLayerRef.current);
      labelLayerRef.current = null;
    }
    if (fallbackLayerRef.current) {
      map.removeLayer(fallbackLayerRef.current);
      fallbackLayerRef.current = null;
    }

    const isMinimal = mapStyle === 'street';
    const primaryLayer = L.tileLayer(
      `/api/map-tile/{z}/{x}/{y}?style=${mapStyle}`,
      {
        maxZoom: 19,
        maxNativeZoom: 18,
        minZoom: 3,
      }
    );

    let errCount = 0;
    primaryLayer.on('tileerror', () => {
      errCount += 1;
      if (errCount < 3 || fallbackLayerRef.current || !mapRef.current) return;
      const directUrl =
        mapStyle === 'sat'
          ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
          : mapStyle === 'osm'
          ? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
          : 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}';
      const backup = L.tileLayer(directUrl, {
        maxZoom: 19,
        maxNativeZoom: 18,
      });
      backup.addTo(map);
      fallbackLayerRef.current = backup;
    });

    primaryLayer.addTo(map);
    primaryLayer.bringToBack();
    tileLayerRef.current = primaryLayer;

    const tilePane = map.getPane('tilePane');
    if (tilePane) {
      tilePane.style.filter = isMinimal
        ? 'saturate(1.42) brightness(1.07) contrast(0.94) hue-rotate(-6deg)'
        : mapStyle === 'osm'
        ? 'saturate(1.18) brightness(1.05) contrast(0.96)'
        : 'none';
    }
  }, [mapStyle]);

  // Re-center map & draw user marker when gpsLocation updates
  useEffect(() => {
    const map = mapRef.current;
    const layer = userLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const userIcon = L.divIcon({
      className: '',
      iconSize: [28, 28],
      iconAnchor: [14, 14],
      html: `<div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
        <span style="position:absolute;inset:0;border-radius:9999px;background:rgba(16,185,129,0.32);animation:ping 1.8s cubic-bezier(0,0,0.2,1) infinite;"></span>
        <span style="position:relative;width:14px;height:14px;border-radius:9999px;background:#18181b;border:2.5px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.38);"></span>
      </div>`,
    });

    const marker = L.marker([gpsLocation.lat, gpsLocation.lon], {
      icon: userIcon,
      zIndexOffset: 500,
      title: `我在这（${characterName} 实时同步中）`,
    });
    marker.bindTooltip('我在这里', {
      direction: 'top',
      offset: [0, -10],
    });
    marker.addTo(layer);

    map.setView([gpsLocation.lat, gpsLocation.lon], Math.max(map.getZoom(), 15), {
      animate: true,
    });
  }, [gpsLocation.lat, gpsLocation.lon, characterName]);

  // Render nearby POI markers
  useEffect(() => {
    const layer = placesLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    places.forEach((p) => {
      const meta = CATEGORY_META[p.category];
      const isSelected = selectedPlace?.id === p.id;
      const size = isSelected ? 22 : 16;
      const icon = L.divIcon({
        className: '',
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${meta.pinBg};border:${
          isSelected ? '2.5px solid #18181b' : '2px solid #ffffff'
        };box-shadow:0 2px 6px rgba(0,0,0,0.28);transition:transform 0.15s ease;"></div>`,
      });

      const marker = L.marker([p.lat, p.lon], {
        icon,
        zIndexOffset: isSelected ? 400 : 100,
        title: p.name,
      });
      marker.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        onSelectPlaceRef.current(p);
      });
      marker.addTo(layer);
    });
  }, [places, selectedPlace?.id]);

  // Smooth pan to selected place
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedPlace) return;
    map.setView([selectedPlace.lat, selectedPlace.lon], Math.max(map.getZoom(), 16), {
      animate: true,
    });
  }, [selectedPlace]);

  return (
    <div
      className="relative h-[282px] w-full bg-[#F3F7F2]"
      style={{
        backgroundImage:
          'linear-gradient(to right, rgba(167,201,182,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(167,201,182,0.18) 1px, transparent 1px)',
        backgroundSize: '26px 26px',
      }}
    >
      <div ref={containerRef} className="w-full h-full z-0" />

      {/* Map Layer Switcher */}
      <div className="absolute left-2.5 top-2.5 z-[400] flex items-center gap-0.5 p-0.5 rounded-xl bg-white/92 backdrop-blur-sm border border-zinc-200/90 shadow-xs">
        {(
          [
            { id: 'street', label: '标准' },
            { id: 'osm', label: '详图' },
            { id: 'sat', label: '卫星' },
          ] as Array<{ id: MapStyleMode; label: string }>
        ).map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMapStyle(m.id)}
            className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-colors ${
              mapStyle === m.id
                ? 'bg-zinc-900 text-white'
                : 'text-zinc-600 hover:bg-zinc-100'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>
    </div>
  );
};

const DEFAULT_FALLBACK_LOCATION: UserLocationSnapshot = {
  lat: 25.033964,
  lon: 121.564468,
  city: '台北市',
  district: '信义区',
  street: '市政路周边',
  addressLabel: '台北市信义区（参考视角，点击定位或搜地点同步）',
  source: 'fallback',
  nearbyPlaces: [],
  updatedAt: 0,
};

export const LocationApp: React.FC<LocationAppProps> = ({
  timeText,
  characterName,
  gpsLocation,
  weatherSnapshot,
  isRefreshing = false,
  hasDeletedLocation = false,
  presetAddress,
  onBack,
  onRefreshLocation,
  onSetManualLocation,
  onDeleteCurrentLocation,
  onUpdatePresetAddress,
  onSyncShopAddress,
}) => {
  const [filterCat, setFilterCat] = useState<FilterCategory>('all');
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [syncedNotice, setSyncedNotice] = useState(false);
  const [deletedNotice, setDeletedNotice] = useState(false);
  const [editingPreset, setEditingPreset] = useState(false);
  const [presetDistrictDraft, setPresetDistrictDraft] = useState(presetAddress?.districtName || '');
  const [presetStreetDraft, setPresetStreetDraft] = useState(presetAddress?.streetDetail || '');
  const [presetSavedNotice, setPresetSavedNotice] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<PlaceSearchResult[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const autoTriedRef = useRef(false);

  useEffect(() => {
    setPresetDistrictDraft(presetAddress?.districtName || '');
    setPresetStreetDraft(presetAddress?.streetDetail || '');
  }, [presetAddress?.districtName, presetAddress?.streetDetail]);

  useEffect(() => {
    if (hasDeletedLocation) return;
    const needsSync =
      !gpsLocation ||
      !Array.isArray(gpsLocation.nearbyPlaces) ||
      gpsLocation.nearbyPlaces.length === 0;
    if (needsSync && !isRefreshing && !autoTriedRef.current) {
      autoTriedRef.current = true;
      void onRefreshLocation();
    }
  }, [gpsLocation, isRefreshing, hasDeletedLocation, onRefreshLocation]);

  const places = gpsLocation?.nearbyPlaces || [];
  const filteredPlaces = useMemo(
    () => (filterCat === 'all' ? places : places.filter((p) => p.category === filterCat)),
    [places, filterCat]
  );

  const selectedPlace = places.find((p) => p.id === selectedPlaceId) || null;

  const handlePlaceSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q || isSearching) return;
    setIsSearching(true);
    setHasSearched(true);
    try {
      const results = await searchLocationByQuery(q);
      setSearchResults(results);
    } finally {
      setIsSearching(false);
    }
  };

  const handlePickSearchResult = async (item: PlaceSearchResult) => {
    setSearchResults([]);
    setHasSearched(false);
    setSearchQuery('');
    setSelectedPlaceId(null);
    setDeletedNotice(false);
    if (onSetManualLocation) {
      await onSetManualLocation(item.lat, item.lon);
    }
  };

  const statusText = hasDeletedLocation && !gpsLocation
    ? '当前定位已删除'
    : gpsLocation?.source === 'gps'
    ? '高精度实时定位已同步'
    : gpsLocation?.source === 'manual'
    ? '已定位至自选位置'
    : gpsLocation
    ? '网络定位已同步'
    : isRefreshing
    ? '正在高精度自动定位'
    : '等待获取定位';

  return (
    <div className="flex-1 flex flex-col bg-[#F7F8FA] text-zinc-900 overflow-hidden">
      <AppHeader
        timeText={timeText}
        title="我的位置"
        onBack={onBack}
        rightSlot={
          <button
            type="button"
            disabled={isRefreshing}
            onClick={() => void onRefreshLocation()}
            aria-label="刷新免API定位"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-zinc-700 hover:bg-zinc-100 disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
        }
      />

      <div className="flex-1 overflow-y-auto px-3.5 py-2.5 space-y-2.5 phone-scroll pb-6">
        {/* Manual / Search Location Bar */}
        <div className="space-y-1.5">
          <form onSubmit={handlePlaceSearch} className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (!e.target.value.trim()) {
                    setSearchResults([]);
                    setHasSearched(false);
                  }
                }}
                placeholder="搜城市 / 街道快速定位（无需API）"
                className="w-full h-9 pl-8 pr-3 rounded-xl bg-white border border-zinc-200 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400"
              />
            </div>
            <button
              type="submit"
              disabled={!searchQuery.trim() || isSearching}
              className="h-9 px-3.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-45 text-white text-xs font-bold shrink-0"
            >
              {isSearching ? '搜索中' : '定位'}
            </button>
          </form>

          {hasSearched && searchResults.length === 0 && !isSearching && (
            <div className="rounded-xl bg-white border border-zinc-200 px-3 py-2 text-[11px] text-zinc-500">
              未找到匹配地点，试试换个城市或地标关键词。
            </div>
          )}

          {searchResults.length > 0 && (
            <div className="rounded-xl bg-white border border-zinc-200 divide-y divide-zinc-100 overflow-hidden shadow-xs">
              {searchResults.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void handlePickSearchResult(item)}
                  className="w-full px-3 py-2 text-left hover:bg-zinc-50 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-zinc-900 truncate">{item.title}</div>
                    <div className="text-[10.5px] text-zinc-500 truncate">{item.addressLabel}</div>
                  </div>
                  <span className="text-[10.5px] font-bold text-zinc-700 shrink-0">选这里</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Keyless Interactive Map (Front-and-center above the fold) */}
        <div className="rounded-2xl bg-white border border-zinc-200 overflow-hidden relative shadow-xs">
          <OsmMapViewport
            gpsLocation={gpsLocation || DEFAULT_FALLBACK_LOCATION}
            characterName={characterName}
            places={filteredPlaces}
            selectedPlace={selectedPlace}
            onSelectPlace={(p) => setSelectedPlaceId(p.id)}
          />
          {!gpsLocation && (
            <div className="absolute top-2.5 right-2.5 z-[410] flex items-center gap-1.5">
              <button
                type="button"
                disabled={isRefreshing}
                onClick={() => void onRefreshLocation()}
                className="px-2.5 py-1 rounded-xl bg-zinc-900/90 hover:bg-zinc-800 disabled:opacity-50 text-white text-[10.5px] font-bold shadow-sm"
              >
                {isRefreshing ? '定位中…' : '自动定位'}
              </button>
            </div>
          )}

          {/* Selected Pin Summary Bar */}
          {selectedPlace && (
            <div className="px-3.5 py-2.5 bg-white border-t border-zinc-200 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold border ${
                      CATEGORY_META[selectedPlace.category].badgeClass
                    }`}
                  >
                    {CATEGORY_META[selectedPlace.category].label}
                  </span>
                  <span className="text-xs font-extrabold text-zinc-900 truncate">
                    {selectedPlace.name}
                  </span>
                </div>
                <div className="text-[11px] text-zinc-500 mt-0.5 truncate">
                  {selectedPlace.formattedAddress || selectedPlace.street
                    ? `${selectedPlace.formattedAddress || selectedPlace.street} · `
                    : ''}
                  距离你约 {selectedPlace.distanceM} 米
                </div>
              </div>
              {selectedPlace.googleMapsUri && /^https?:\/\//i.test(selectedPlace.googleMapsUri.trim()) ? (
                <a
                  href={selectedPlace.googleMapsUri.trim()}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="在地图中查看"
                  className="w-8 h-8 rounded-xl bg-zinc-100 hover:bg-zinc-200 flex items-center justify-center text-zinc-800 shrink-0"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              ) : (
                <Navigation className="w-4 h-4 text-zinc-500 shrink-0" />
              )}
            </div>
          )}
        </div>

        {/* Live Location & Load Tracking Card */}
        <div className="rounded-2xl bg-white border border-zinc-200 p-3 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div
                className={`flex items-center gap-1.5 text-[11px] font-bold ${
                  hasDeletedLocation && !gpsLocation ? 'text-zinc-500' : 'text-emerald-700'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    hasDeletedLocation && !gpsLocation
                      ? 'bg-zinc-400'
                      : 'bg-emerald-500 animate-pulse'
                  }`}
                />
                <span>
                  {hasDeletedLocation && !gpsLocation
                    ? `${statusText} · ${characterName} 暂无法读取实时位置`
                    : `${statusText} · ${characterName} 可见你的行踪`}
                </span>
              </div>
              <div className="text-[14px] font-extrabold text-zinc-950 mt-1 leading-snug break-words">
                {gpsLocation
                  ? gpsLocation.addressLabel
                  : hasDeletedLocation
                  ? '当前定位已删除，可随时点击下方重新定位'
                  : '正在高精度自动获取位置'}
              </div>
              {weatherSnapshot && (
                <div className="text-[11.5px] font-semibold text-zinc-600 mt-0.5">
                  当地天气：{weatherSnapshot.conditionText} {weatherSnapshot.tempC}°C
                </div>
              )}
            </div>
            <div className="w-9 h-9 rounded-xl bg-zinc-100 border border-zinc-200 text-zinc-700 flex items-center justify-center shrink-0">
              {weatherSnapshot?.isRainy ? (
                <CloudRain className="w-4.5 h-4.5 text-sky-400" />
              ) : (
                <Sun className="w-4.5 h-4.5 text-amber-400" />
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              disabled={isRefreshing}
              onClick={() => {
                setDeletedNotice(false);
                void onRefreshLocation();
              }}
              className="flex-1 min-w-[96px] h-8.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-50 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>{isRefreshing ? '定位中…' : '高精度定位'}</span>
            </button>

            {gpsLocation && (
              <button
                type="button"
                onClick={() => {
                  onSyncShopAddress(gpsLocation);
                  setSyncedNotice(true);
                  window.setTimeout(() => setSyncedNotice(false), 2200);
                }}
                className="flex-1 min-w-[96px] h-8.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-zinc-800 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors"
              >
                {syncedNotice ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-zinc-600" />
                    <span className="text-zinc-700">已同步地址</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>同步商城地址</span>
                  </>
                )}
              </button>
            )}

            {gpsLocation && onDeleteCurrentLocation && (
              <button
                type="button"
                onClick={() => {
                  onDeleteCurrentLocation();
                  setSelectedPlaceId(null);
                  setDeletedNotice(true);
                  window.setTimeout(() => setDeletedNotice(false), 2200);
                }}
                className="h-8.5 px-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 text-[11px] font-bold flex items-center justify-center gap-1 transition-colors shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>删除定位</span>
              </button>
            )}
          </div>

          {deletedNotice && (
            <div className="text-[11px] font-bold text-zinc-600 bg-zinc-100 border border-zinc-200 rounded-lg px-2.5 py-1.5">
              已清除当前实时定位。
            </div>
          )}
        </div>

        {/* Editable Preset Address Card */}
        {onUpdatePresetAddress && (
          <div className="rounded-2xl bg-white border border-zinc-200 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-extrabold text-zinc-900">我的预设地址</div>
              {!editingPreset && (
                <button
                  type="button"
                  onClick={() => setEditingPreset(true)}
                  className="px-2 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-[11px] font-bold text-zinc-700 inline-flex items-center gap-1"
                >
                  <Pencil className="w-3 h-3" />
                  <span>修改预设地址</span>
                </button>
              )}
            </div>

            {editingPreset ? (
              <div className="space-y-2">
                <input
                  type="text"
                  value={presetDistrictDraft}
                  onChange={(e) => setPresetDistrictDraft(e.target.value)}
                  placeholder="城市 / 区域（如：上海市徐汇区）"
                  className="w-full h-9 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
                />
                <input
                  type="text"
                  value={presetStreetDraft}
                  onChange={(e) => setPresetStreetDraft(e.target.value)}
                  placeholder="详细街道与门牌号"
                  className="w-full h-9 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPresetDistrictDraft(presetAddress?.districtName || '');
                      setPresetStreetDraft(presetAddress?.streetDetail || '');
                      setEditingPreset(false);
                    }}
                    className="h-8 px-3 rounded-xl bg-zinc-100 text-xs font-bold text-zinc-600"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdatePresetAddress(presetDistrictDraft, presetStreetDraft);
                      setEditingPreset(false);
                      setPresetSavedNotice(true);
                      window.setTimeout(() => setPresetSavedNotice(false), 2200);
                    }}
                    className="h-8 px-3.5 rounded-xl bg-zinc-900 text-white text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>保存预设地址</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 text-xs text-zinc-700">
                <span className="truncate font-semibold">
                  {presetAddress
                    ? `${presetAddress.districtName} ${presetAddress.streetDetail}`.trim()
                    : '暂未设置预设地址，点右上角可填写'}
                </span>
                {presetSavedNotice && (
                  <span className="text-[10.5px] font-bold text-zinc-600 shrink-0">
                    已更新
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          {(
            [
              { id: 'all', label: `全部 (${places.length})` },
              { id: 'restaurant', label: '餐厅' },
              { id: 'convenience', label: '便利店' },
              { id: 'cafe', label: '咖啡馆' },
              { id: 'park', label: '公园' },
            ] as Array<{ id: FilterCategory; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterCat(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-[11.5px] font-bold border whitespace-nowrap transition-colors ${
                filterCat === tab.id
                  ? 'bg-zinc-900 text-white border-zinc-900'
                  : 'bg-white text-zinc-500 border-zinc-200 hover:text-zinc-950'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Nearby Places List */}
        <div className="space-y-2">
          {filteredPlaces.length === 0 ? (
            <div className="rounded-2xl bg-white border border-zinc-200 p-6 text-center text-xs text-zinc-500">
              {gpsLocation
                ? '当前分类下附近暂无地点，可以切换“全部”或点右上角重新同步。'
                : '获取定位后将自动同步周围的餐厅、便利店、咖啡馆与公园。'}
            </div>
          ) : (
            filteredPlaces.map((p) => {
              const meta = CATEGORY_META[p.category];
              const isSelected = selectedPlace?.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPlaceId(p.id)}
                  className={`w-full rounded-2xl bg-white border p-3 flex items-center gap-3 text-left transition-all ${
                    isSelected
                      ? 'border-zinc-900 ring-1 ring-zinc-900/10'
                      : 'border-zinc-200 hover:border-zinc-400'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${meta.badgeClass}`}
                  >
                    <CategoryIcon category={p.category} className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-extrabold text-zinc-900 truncate">{p.name}</span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-zinc-100 text-zinc-500 shrink-0">
                        {meta.label}
                      </span>
                    </div>
                    <div className="text-[11px] text-zinc-500 truncate mt-0.5">
                      {p.street || p.formattedAddress || gpsLocation?.district || '附近地点'}
                    </div>
                  </div>
                  <div className="text-xs font-bold tabular-nums text-zinc-700 shrink-0">
                    {p.distanceM}m
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
