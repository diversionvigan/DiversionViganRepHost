import { BILLIARDS_HOURLY_RATE } from '../data/rooms';
import type { PriceBreakdown, RoomCategory, RoomId, RoomLockRecord } from '../types/booking';
import { BookingStatus } from '../types/booking';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatPHP(amount: number): string {
  return `₱${amount.toLocaleString('en-PH')}`;
}

export function toDateInputValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayStr(): string {
  return toDateInputValue(new Date());
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  return toDateInputValue(dt);
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function formatReadableDate(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const dt = parseLocalDate(dateStr);
  return `${MONTH_NAMES[dt.getMonth()]} ${dt.getDate()}, ${dt.getFullYear()}`;
}

export function formatShortDate(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const dt = parseLocalDate(dateStr);
  return `${MONTH_NAMES[dt.getMonth()]} ${dt.getDate()}`;
}

/**
 * Fri (5), Sat (6), Sun (0) use Fri-Sun weekend rates.
 * Mon (1), Tue (2), Wed (3), Thu (4) use Mon-Thu weekday rates.
 */
export function isWeekendNight(dateStr: string): boolean {
  const day = parseLocalDate(dateStr).getDay();
  return day === 5 || day === 6 || day === 0;
}

export function getRateForPax(category: RoomCategory, guests: number): {
  weekday: number | null;
  weekend: number | null;
  quoteRequired: boolean;
} {
  const clamped = Math.max(1, Math.min(category.maxPax, guests));
  const tier = category.rates.find((t) => clamped >= t.minPax && clamped <= t.maxPax);
  if (tier && tier.weekday !== null && tier.weekend !== null) {
    return { weekday: tier.weekday, weekend: tier.weekend, quoteRequired: false };
  }
  // Fallback to highest explicitly priced tier as base estimate when quote is required
  const highestPriced = [...category.rates]
    .reverse()
    .find((t) => t.weekday !== null && t.weekend !== null);
  return {
    weekday: highestPriced?.weekday ?? category.startingWeekday,
    weekend: highestPriced?.weekend ?? category.startingWeekend,
    quoteRequired: true,
  };
}

export function calculatePriceBreakdown(
  category: RoomCategory,
  checkIn: string,
  checkOut: string,
  guests: number,
  billiardsHours = 0
): PriceBreakdown {
  const { weekday, weekend, quoteRequired } = getRateForPax(category, guests);
  const safeHours = Math.max(0, Math.min(24, Math.floor(billiardsHours)));
  const billiardsTotal = safeHours * BILLIARDS_HOURLY_RATE;

  if (!checkIn || !checkOut || checkOut <= checkIn) {
    return {
      nights: 0,
      weekdayNights: 0,
      weekendNights: 0,
      weekdayRate: weekday,
      weekendRate: weekend,
      roomSubtotal: 0,
      billiardsHours: safeHours,
      billiardsTotal,
      totalAmount: billiardsTotal,
      quoteRequired,
      nightDetails: [],
    };
  }

  let cursor = checkIn;
  let nights = 0;
  let weekdayNights = 0;
  let weekendNights = 0;
  let roomSubtotal = 0;
  const nightDetails: PriceBreakdown['nightDetails'] = [];

  while (cursor < checkOut && nights < 60) {
    const dt = parseLocalDate(cursor);
    const weekendFlag = isWeekendNight(cursor);
    const rate = weekendFlag ? (weekend ?? 0) : (weekday ?? 0);
    if (weekendFlag) {
      weekendNights += 1;
    } else {
      weekdayNights += 1;
    }
    roomSubtotal += rate;
    nightDetails.push({
      date: cursor,
      dayName: DAY_NAMES[dt.getDay()],
      isWeekend: weekendFlag,
      rate,
    });
    nights += 1;
    cursor = addDays(cursor, 1);
  }

  return {
    nights,
    weekdayNights,
    weekendNights,
    weekdayRate: weekday,
    weekendRate: weekend,
    roomSubtotal,
    billiardsHours: safeHours,
    billiardsTotal,
    totalAmount: roomSubtotal + billiardsTotal,
    quoteRequired,
    nightDetails,
  };
}

/** Half-open date interval overlap: [startA, endA) overlaps [startB, endB) iff startA < endB && startB < endA */
export function datesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  return startA < endB && startB < endA;
}

export function isRoomAvailable(
  roomId: RoomId,
  checkIn: string,
  checkOut: string,
  locks: RoomLockRecord[]
): boolean {
  if (!checkIn || !checkOut || checkOut <= checkIn) return true;
  return !locks.some(
    (lock) =>
      lock.roomId === roomId &&
      (lock.status === BookingStatus.PENDING || lock.status === BookingStatus.CONFIRMED) &&
      datesOverlap(checkIn, checkOut, lock.checkIn, lock.checkOut)
  );
}

export function generateReferenceCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `DTH-${suffix}`;
}

export function generateBookingId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `bk_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
  }
  return `bk_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function formatStatusLabel(status: BookingStatus): string {
  switch (status) {
    case BookingStatus.PENDING:
      return 'Pending';
    case BookingStatus.CONFIRMED:
      return 'Confirmed';
    case BookingStatus.COMPLETED:
      return 'Completed';
    case BookingStatus.CANCELLED:
      return 'Cancelled';
    default:
      return String(status);
  }
}
