import React from 'react';
import {
  Box,
  Candy,
  Coffee,
  Cookie,
  CupSoda,
  Droplets,
  Egg,
  Flame,
  HeartPulse,
  IceCreamCone,
  Package,
  PenTool,
  Shirt,
  Smartphone,
  Soup,
  Sparkles,
  UtensilsCrossed,
  Wheat,
  Wrench,
  Zap,
} from 'lucide-react';
import { isSafeLogoSrc } from '../utils/ledger';

interface IconTheme {
  Icon: React.ComponentType<{ className?: string }>;
  bg: string;
  color: string;
}

/**
 * Resolves a crisp, semantic icon & pastel badge color strictly by ITEM name
 * (e.g. Minyak -> Droplets, Beras -> Wheat, Gula -> Candy, Telur -> Egg,
 * Indomie -> Soup, Kopi -> Coffee, Es Teh -> CupSoda, Gas LPG -> Flame, Sabun -> Sparkles).
 */
export function resolveProductIconTheme(name = ''): IconTheme {
  const n = name.toLowerCase();

  if (/kopi|espresso|latte|cappuccino|americano|arabika|robusta|matcha|kapal api/.test(n)) {
    return { Icon: Coffee, bg: '#FEF3C7', color: '#B45309' };
  }
  if (/teh|jus|juice|es |minum|soda|air mineral|aqua|susu|boba|cokelat|coklat/.test(n)) {
    return { Icon: CupSoda, bg: '#E0F2FE', color: '#0284C7' };
  }
  if (/minyak|oli|sirup|kecap|saus|saos|cuka|galon/.test(n)) {
    return { Icon: Droplets, bg: '#FEF3C7', color: '#D97706' };
  }
  if (/gula|permen|madu|manis/.test(n)) {
    return { Icon: Candy, bg: '#FCE7F3', color: '#DB2777' };
  }
  if (/beras|tepung|gandum|sagu|terigu|ketan|jagung/.test(n)) {
    return { Icon: Wheat, bg: '#FEF9C3', color: '#CA8A04' };
  }
  if (/telur|telor/.test(n)) {
    return { Icon: Egg, bg: '#FFEDD5', color: '#EA580C' };
  }
  if (/mie|indomie|mi |bakso|soto|kuah|ramen|bubur|sup|seblak/.test(n)) {
    return { Icon: Soup, bg: '#FFEDD5', color: '#C2410C' };
  }
  if (/es krim|ice cream|gelato|pudding|puding|dessert/.test(n)) {
    return { Icon: IceCreamCone, bg: '#FCE7F3', color: '#DB2777' };
  }
  if (/kue|roti|donat|snack|keripik|biskuit|wafer|gorengan|pisang|cookie|cokies|bolu/.test(n)) {
    return { Icon: Cookie, bg: '#FEF3C7', color: '#D97706' };
  }
  if (/nasi|ayam|ikan|sate|burger|pizza|makan|lauk|geprek|rendang|pecel|daging|sosis/.test(n)) {
    return { Icon: UtensilsCrossed, bg: '#FEE2E2', color: '#DC2626' };
  }
  if (/gas|lpg|elpiji|kompor/.test(n)) {
    return { Icon: Flame, bg: '#DCFCE7', color: '#15803D' };
  }
  if (/pulsa|token|pln|kuota|data|voucher|ppob|topup|top up|listrik/.test(n)) {
    return { Icon: Zap, bg: '#FEF9C3', color: '#CA8A04' };
  }
  if (/sabun|sampo|shampoo|odol|pasta gigi|detergen|deterjen|pewangi|tisu|tissue|pembersih/.test(n)) {
    return { Icon: Sparkles, bg: '#EDE9FE', color: '#7C3AED' };
  }
  if (/obat|vitamin|masker|paracetamol|kesehatan|p3k|tolak angin|minyak kayu putih/.test(n)) {
    return { Icon: HeartPulse, bg: '#FFE4E6', color: '#E11D48' };
  }
  if (/baju|kaos|kemeja|celana|jaket|hijab|kerudung|sepatu|sandal|tas|topi/.test(n)) {
    return { Icon: Shirt, bg: '#F3E8FF', color: '#9333EA' };
  }
  if (/hp|kabel|charger|headset|earphone|baterai|powerbank|elektronik|lampu/.test(n)) {
    return { Icon: Smartphone, bg: '#DBEAFE', color: '#1D4ED8' };
  }
  if (/buku|pulpen|pena|pensil|kertas|map|spidol|atk|penggaris/.test(n)) {
    return { Icon: PenTool, bg: '#E0E7FF', color: '#4338CA' };
  }
  if (/cup|plastik|kresek|kotak|box|kardus|sedotan|kemasan|botol/.test(n)) {
    return { Icon: Box, bg: '#F1F5F9', color: '#475569' };
  }
  if (/jasa|servis|service|laundry|cuci|potong|cetak|print|fotokopi/.test(n)) {
    return { Icon: Wrench, bg: '#CCFBF1', color: '#0D9488' };
  }

  return { Icon: Package, bg: '#DBEAFE', color: '#2563EB' };
}

interface ProductIconProps {
  name?: string;
  category?: string;
  imageUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  sm: { box: 'h-9 w-9 rounded-xl', icon: 'h-4 w-4' },
  md: { box: 'h-10 w-10 rounded-xl', icon: 'h-5 w-5' },
  lg: { box: 'h-12 w-12 rounded-xl', icon: 'h-6 w-6' },
};

export function ProductIcon({
  name = '',
  imageUrl,
  size = 'sm',
  className = '',
}: ProductIconProps) {
  const dims = SIZE_MAP[size];

  if (isSafeLogoSrc(imageUrl)) {
    return (
      <img
        src={imageUrl!}
        alt={name || 'Produk'}
        className={`${dims.box} shrink-0 border border-[#bfdbfe]/80 bg-white object-cover shadow-2xs ${className}`}
      />
    );
  }

  const { Icon, bg, color } = resolveProductIconTheme(name);
  return (
    <span
      aria-hidden="true"
      style={{ backgroundColor: bg, color }}
      className={`pos-item-icon ${dims.box} grid shrink-0 place-items-center border border-white/80 shadow-2xs transition-colors duration-150 ${className}`}
    >
      <Icon className={dims.icon} />
    </span>
  );
}
