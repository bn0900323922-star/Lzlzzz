import React from 'react';
import { ProductShape } from '../../data/shopCatalog';

interface ProductPhotoProps {
  imageUrl?: string;
  alt: string;
  productId?: string;
  shape?: ProductShape;
  tagLabel?: string;
  accentColor?: string;
  bgTint?: string;
  className?: string;
}

const FALLBACK_PRODUCT_PHOTOS: Record<string, string> = {
  watch: '/src/assets/images/icon_still_watch_cross_1796446949631.jpg',
  bag: '/assets/shop/shop_leather_tote.jpg',
  perfume: '/src/assets/images/shop_cedar_perfume_alone_1796701218735.jpg',
  ring: '/src/assets/images/icon_photo_silver_jewelry_1796446274988.jpg',
  cigarette: '/src/assets/images/shop_matte_black_lighter_1796701216790.jpg',
  beer: '/assets/shop/shop_peach_soda.jpg',
  wine: '/src/assets/images/shop_clean_plum_wine_1797059522745.jpg',
  coffee: '/src/assets/images/shop_clean_coldbrew_1797059523787.jpg',
  tissue: '/src/assets/images/shop_clean_tissues_1797059524175.jpg',
  umbrella: '/src/assets/images/shop_clear_long_umbrella_1796701217484.jpg',
  bottle: '/src/assets/images/shop_clean_thermos_1797059521840.jpg',
  lipstick: '/src/assets/images/shop_clean_lipstick_1797059538512.jpg',
  cream: '/src/assets/images/shop_clean_handcream_1797059538868.jpg',
  headphone: '/src/assets/images/shop_clean_headphones_1797059539254.jpg',
  camera: '/src/assets/images/shop_film_camera_alone_1796701219103.jpg',
  lamp: '/src/assets/images/shop_warm_bedside_lamp_1796701217247.jpg',
  snack: '/assets/shop/shop_fruit_cup.jpg',
  bento: '/src/assets/images/icon_still_clover_book_1796446949643.jpg',
  jacket: '/assets/shop/shop_dark_coat.jpg',
  shoe: '/src/assets/images/shop_clean_loafers_1797059540275.jpg',
  mug: '/src/assets/images/icon_still_porcelain_cup_1796446951279.jpg',
  pillow: '/assets/shop/shop_linen_pillow.jpg',
};

export const ProductPhoto: React.FC<ProductPhotoProps> = ({
  imageUrl,
  alt,
  shape,
  bgTint = '#f4f4f5',
  className = 'w-full aspect-square',
}) => {
  const resolvedSrc =
    imageUrl && !imageUrl.startsWith('sku:')
      ? imageUrl
      : (shape && FALLBACK_PRODUCT_PHOTOS[shape]) ||
        '/src/assets/images/icon_still_porcelain_cup_1796446951279.jpg';

  return (
    <div
      style={{ backgroundColor: bgTint }}
      className={`${className} overflow-hidden relative flex items-center justify-center`}
    >
      <img
        src={resolvedSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        className="w-full h-full object-contain object-center p-1.5 transition-transform duration-200 group-hover:scale-[1.03]"
      />
    </div>
  );
};

export interface ShippingAddressCardProps {
  recipient: string;
  phone?: string;
  districtName: string;
  streetDetail: string;
  isDefault?: boolean;
  isGpsSynced?: boolean;
  compact?: boolean;
}

export const ShippingAddressCard: React.FC<ShippingAddressCardProps> = ({
  recipient,
  phone,
  districtName,
  streetDetail,
  isDefault = false,
  isGpsSynced = false,
  compact = false,
}) => {
  return (
    <div
      className={`rounded-xl border border-stone-200/90 bg-stone-50/90 select-text ${
        compact ? 'px-3 py-2 space-y-1' : 'px-3.5 py-2.5 space-y-1.5'
      }`}
    >
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 min-w-0 font-bold text-stone-900">
          <span className="truncate">{recipient}</span>
          {phone && <span className="text-stone-500 font-semibold tabular-nums shrink-0">{phone}</span>}
          {isGpsSynced && (
            <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 text-[10px] font-bold shrink-0">
              定位同步
            </span>
          )}
        </div>
        {isDefault && (
          <span className="text-[10.5px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded shrink-0">
            预设地址
          </span>
        )}
      </div>
      <div className="text-[11.5px] text-stone-600 leading-snug break-words">
        {districtName} {streetDetail}
      </div>
    </div>
  );
};
