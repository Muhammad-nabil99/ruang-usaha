import React from 'react';
import {
  Box,
  Coffee,
  Cookie,
  CupSoda,
  Egg,
  Flame,
  HeartPulse,
  Home,
  IceCreamCone,
  Layers,
  Package,
  PenTool,
  Shirt,
  ShoppingBag,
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
 * Resolves a crisp, semantic icon & pastel badge color based on:
 * 1) Item name keywords (most specific: e.g. kopi, gas, telur, beras, mie, es teh, sabun, pulsa)
 * 2) Product category (matching all 17 categories in productCatalog.ts)
 * 3) Clean Package fallback
 */
export function resolveProductIconTheme(name = '', category = ''): IconTheme {
  const n = name.toLowerCase();
  const c = category.toLowerCase();

  // 1. Item-name specific matches (jenis item)
  if (/kopi|espresso|latte|cappuccino|americano|arabika|robusta|matcha/.test(n)) {
    return { Icon: Coffee, bg: '#FEF3C7', color: '#B45309' };
  }
  if (/teh|jus|juice|es |minum|sirup|soda|air mineral|aqua|susu|boba|cokelat|coklat/.test(n)) {
    return { Icon: CupSoda, bg: '#E0F2FE', color: '#0284C7' };
  }
  if (/es krim|ice cream|gelato|pudding|puding|dessert/.test(n)) {
    return { Icon: IceCreamCone, bg: '#FCE7F3', color: '#DB2777' };
  }
  if (/telur|telor/.test(n)) {
    return { Icon: Egg, bg: '#FFEDD5', color: '#EA580C' };
  }
  if (/beras|gula|tepung|minyak|sembako|garam|kecap|saus|bumbu/.test(n)) {
    return { Icon: Wheat, bg: '#FEF9C3', color: '#CA8A04' };
  }
  if (/mie|indomie|bakso|soto|kuah|ramen|bubur|sup/.test(n)) {
    return { Icon: Soup, bg: '#FFEDD5', color: '#C2410C' };
  }
  if (/kue|roti|donat|snack|keripik|biskuit|wafer|gorengan|pisang|cokies|cookie/.test(n)) {
    return { Icon: Cookie, bg: '#FEF3C7', color: '#D97706' };
  }
  if (/nasi|ayam|ikan|sate|burger|pizza|makan|lauk|geprek|rendang|pecel/.test(n)) {
    return { Icon: UtensilsCrossed, bg: '#FEE2E2', color: '#DC2626' };
  }
  if (/gas|lpg|elpiji/.test(n)) {
    return { Icon: Flame, bg: '#DCFCE7', color: '#15803D' };
  }
  if (/pulsa|token|pln|kuota|data|voucher|ppob|topup|top up|listrik/.test(n)) {
    return { Icon: Zap, bg: '#FEF9C3', color: '#CA8A04' };
  }
  if (/sabun|sampo|shampoo|odol|pasta gigi|detergen|deterjen|pewangi|tisu|tissue/.test(n)) {
    return { Icon: Sparkles, bg: '#EDE9FE', color: '#7C3AED' };
  }
  if (/obat|vitamin|masker|paracetamol|kesehatan|p3k/.test(n)) {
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

  // 2. Category-based fallback (all 17 catalog categories)
  if (c.includes('minuman')) return { Icon: CupSoda, bg: '#E0F2FE', color: '#0284C7' };
  if (c.includes('makanan') && c.includes('kemasan')) return { Icon: ShoppingBag, bg: '#DBEAFE', color: '#2563EB' };
  if (c.includes('makanan')) return { Icon: UtensilsCrossed, bg: '#FEE2E2', color: '#DC2626' };
  if (c.includes('snack') || c.includes('kue')) return { Icon: Cookie, bg: '#FEF3C7', color: '#D97706' };
  if (c.includes('dessert') || c.includes('es krim')) return { Icon: IceCreamCone, bg: '#FCE7F3', color: '#DB2777' };
  if (c.includes('topping') || c.includes('paket') || c.includes('combo')) {
    return { Icon: Layers, bg: '#EDE9FE', color: '#7C3AED' };
  }
  if (c.includes('sembako') || c.includes('bumbu')) return { Icon: Wheat, bg: '#FEF9C3', color: '#CA8A04' };
  if (c.includes('rumah tangga')) return { Icon: Home, bg: '#DCFCE7', color: '#16A34A' };
  if (c.includes('perawatan') || c.includes('kesehatan')) return { Icon: HeartPulse, bg: '#FFE4E6', color: '#E11D48' };
  if (c.includes('fashion')) return { Icon: Shirt, bg: '#F3E8FF', color: '#9333EA' };
  if (c.includes('elektronik')) return { Icon: Smartphone, bg: '#DBEAFE', color: '#1D4ED8' };
  if (c.includes('atk') || c.includes('tulis')) return { Icon: PenTool, bg: '#E0E7FF', color: '#4338CA' };
  if (c.includes('digital') || c.includes('ppob')) return { Icon: Zap, bg: '#FEF9C3', color: '#CA8A04' };
  if (c.includes('kemasan') || c.includes('packaging')) return { Icon: Box, bg: '#F1F5F9', color: '#475569' };
  if (c.includes('jasa') || c.includes('layanan')) return { Icon: Wrench, bg: '#CCFBF1', color: '#0D9488' };

  // 3. Default clean fallback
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
  category = '',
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

  const { Icon, bg, color } = resolveProductIconTheme(name, category);
  return (
    <span
      aria-hidden="true"
      style={{ backgroundColor: bg, color }}
      className={`${dims.box} grid shrink-0 place-items-center border border-white/80 shadow-2xs ${className}`}
    >
      <Icon className={dims.icon} />
    </span>
  );
}
