import { CurrencyConfig } from '../types';

export interface CountryCurrencyInfo {
  countryName: string;
  aliases: string[];
  code: string;
  symbol: string;
}

export const COUNTRY_CURRENCY_CATALOG: CountryCurrencyInfo[] = [
  { countryName: '中国', aliases: ['中国', '中国大陆', '内地', 'china', 'cn', 'cny', 'rmb', '人民币'], code: 'CNY', symbol: '¥' },
  { countryName: '台湾', aliases: ['台湾', '中国台湾', 'taiwan', 'tw', 'twd', '新台币', '台币'], code: 'TWD', symbol: 'NT$' },
  { countryName: '香港', aliases: ['香港', '中国香港', 'hong kong', 'hk', 'hkd', '港币', '港元'], code: 'HKD', symbol: 'HK$' },
  { countryName: '澳门', aliases: ['澳门', '中国澳门', 'macau', 'mo', 'mop', '澳门元'], code: 'MOP', symbol: 'MOP$' },
  { countryName: '日本', aliases: ['日本', 'japan', 'jp', 'jpy', '日元', '日圆'], code: 'JPY', symbol: 'JP¥' },
  { countryName: '韩国', aliases: ['韩国', '南韩', 'korea', 'south korea', 'kr', 'krw', '韩元'], code: 'KRW', symbol: '₩' },
  { countryName: '美国', aliases: ['美国', 'usa', 'us', 'united states', 'america', 'usd', '美元', '美金'], code: 'USD', symbol: '$' },
  { countryName: '英国', aliases: ['英国', 'uk', 'united kingdom', 'britain', 'gb', 'gbp', '英镑'], code: 'GBP', symbol: '£' },
  { countryName: '欧元区（法国/德国/意大利等）', aliases: ['法国', '德国', '意大利', '西班牙', '荷兰', '比利时', '奥地利', '希腊', '葡萄牙', '芬兰', '爱尔兰', '欧盟', '欧洲', 'france', 'germany', 'italy', 'spain', 'europe', 'eu', 'eur', '欧元'], code: 'EUR', symbol: '€' },
  { countryName: '新加坡', aliases: ['新加坡', 'singapore', 'sg', 'sgd', '新元', '坡币'], code: 'SGD', symbol: 'S$' },
  { countryName: '马来西亚', aliases: ['马来西亚', '大马', 'malaysia', 'my', 'myr', '马币', '林吉特'], code: 'MYR', symbol: 'RM' },
  { countryName: '泰国', aliases: ['泰国', 'thailand', 'th', 'thb', '泰铢'], code: 'THB', symbol: '฿' },
  { countryName: '澳大利亚', aliases: ['澳大利亚', '澳洲', 'australia', 'au', 'aud', '澳元'], code: 'AUD', symbol: 'A$' },
  { countryName: '加拿大', aliases: ['加拿大', 'canada', 'ca', 'cad', '加元'], code: 'CAD', symbol: 'C$' },
  { countryName: '瑞士', aliases: ['瑞士', 'switzerland', 'ch', 'chf', '瑞郎', '瑞士法郎'], code: 'CHF', symbol: 'CHF' },
  { countryName: '新西兰', aliases: ['新西兰', '纽西兰', 'new zealand', 'nz', 'nzd', '纽元'], code: 'NZD', symbol: 'NZ$' },
  { countryName: '越南', aliases: ['越南', 'vietnam', 'vn', 'vnd', '越南盾'], code: 'VND', symbol: '₫' },
  { countryName: '印度尼西亚', aliases: ['印度尼西亚', '印尼', 'indonesia', 'id', 'idr', '印尼盾'], code: 'IDR', symbol: 'Rp' },
  { countryName: '菲律宾', aliases: ['菲律宾', 'philippines', 'ph', 'php', '比索'], code: 'PHP', symbol: '₱' },
  { countryName: '印度', aliases: ['印度', 'india', 'in', 'inr', '卢比'], code: 'INR', symbol: '₹' },
  { countryName: '俄罗斯', aliases: ['俄罗斯', '俄国', 'russia', 'ru', 'rub', '卢布'], code: 'RUB', symbol: '₽' },
  { countryName: '巴西', aliases: ['巴西', 'brazil', 'br', 'brl', '雷亚尔'], code: 'BRL', symbol: 'R$' },
  { countryName: '墨西哥', aliases: ['墨西哥', 'mexico', 'mx', 'mxn'], code: 'MXN', symbol: 'MX$' },
  { countryName: '瑞典', aliases: ['瑞典', 'sweden', 'se', 'sek', '瑞典克朗'], code: 'SEK', symbol: 'kr' },
  { countryName: '挪威', aliases: ['挪威', 'norway', 'no', 'nok', '挪威克朗'], code: 'NOK', symbol: 'kr' },
  { countryName: '丹麦', aliases: ['丹麦', 'denmark', 'dk', 'dkk', '丹麦克朗'], code: 'DKK', symbol: 'kr' },
  { countryName: '土耳其', aliases: ['土耳其', 'turkey', 'turkiye', 'tr', 'try', '里拉'], code: 'TRY', symbol: '₺' },
  { countryName: '阿联酋', aliases: ['阿联酋', '迪拜', 'uae', 'dubai', 'ae', 'aed', '迪拉姆'], code: 'AED', symbol: 'د.إ' },
  { countryName: '沙特阿拉伯', aliases: ['沙特', '沙特阿拉伯', 'saudi', 'sa', 'sar'], code: 'SAR', symbol: '﷼' },
  { countryName: '波兰', aliases: ['波兰', 'poland', 'pl', 'pln', '兹罗提'], code: 'PLN', symbol: 'zł' },
  { countryName: '南非', aliases: ['南非', 'south africa', 'za', 'zar', '兰特'], code: 'ZAR', symbol: 'R' },
  { countryName: '阿根廷', aliases: ['阿根廷', 'argentina', 'ar', 'ars'], code: 'ARS', symbol: 'AR$' },
  { countryName: '智利', aliases: ['智利', 'chile', 'cl', 'clp'], code: 'CLP', symbol: 'CL$' },
  { countryName: '埃及', aliases: ['埃及', 'egypt', 'eg', 'egp'], code: 'EGP', symbol: 'E£' },
  { countryName: '捷克', aliases: ['捷克', 'czech', 'cz', 'czk'], code: 'CZK', symbol: 'Kč' },
  { countryName: '匈牙利', aliases: ['匈牙利', 'hungary', 'hu', 'huf'], code: 'HUF', symbol: 'Ft' },
  { countryName: '以色列', aliases: ['以色列', 'israel', 'il', 'ils'], code: 'ILS', symbol: '₪' },
];

export const DEFAULT_CURRENCY_CONFIG: CurrencyConfig = {
  code: 'CNY',
  symbol: '¥',
  countryName: '中国',
  rateFromCny: 1,
};

export function findCountryCurrency(query: string): CountryCurrencyInfo | null {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return null;
  const exact = COUNTRY_CURRENCY_CATALOG.find(
    (item) =>
      item.countryName.toLowerCase() === q ||
      item.code.toLowerCase() === q ||
      item.aliases.some((a) => a.toLowerCase() === q)
  );
  if (exact) return exact;
  return (
    COUNTRY_CURRENCY_CATALOG.find(
      (item) =>
        item.countryName.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.aliases.some((a) => a.toLowerCase().includes(q) || q.includes(a.toLowerCase()))
    ) || null
  );
}

export function convertFromCny(amountCny: number, cfg?: CurrencyConfig): number {
  const rate = cfg?.rateFromCny && Number.isFinite(cfg.rateFromCny) && cfg.rateFromCny > 0 ? cfg.rateFromCny : 1;
  return amountCny * rate;
}

export function formatCurrencyAmount(amountCny: number, cfg?: CurrencyConfig, decimals?: number): string {
  const active = cfg || DEFAULT_CURRENCY_CONFIG;
  const converted = convertFromCny(Number.isFinite(amountCny) ? amountCny : 0, active);
  const dec =
    typeof decimals === 'number'
      ? decimals
      : active.code === 'JPY' || active.code === 'KRW' || active.code === 'VND' || active.code === 'IDR'
      ? 0
      : 2;
  return `${active.symbol}${converted.toFixed(dec)}`;
}

export function getCurrencySymbol(cfg?: CurrencyConfig): string {
  return cfg?.symbol || '¥';
}
