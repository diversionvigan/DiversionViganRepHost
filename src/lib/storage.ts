import {
  BookingStatus,
  type BookingRecord,
  type GoogleFormConfig,
  type GoogleSheetConfig,
  type RoomId,
  type RoomLockRecord,
  type RoomTypeId,
} from '../types/booking';
import {
  datesOverlap,
  generateBookingId,
  generateReferenceCode,
  getTodayStr,
} from '../utils/pricing';

const BOOKINGS_STORAGE_KEY = 'diversion_transient_bookings_v1';
const GOOGLE_FORM_STORAGE_KEY = 'diversion_transient_google_form_v1';
const GOOGLE_SHEET_STORAGE_KEY = 'diversion_transient_google_sheet_v1';

export interface CreateBookingPayload {
  roomId: RoomId;
  roomLabel: string;
  roomTypeId: RoomTypeId;
  roomTypeName: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  weekdayNights: number;
  weekendNights: number;
  guests: number;
  billiardsHours: number;
  roomSubtotal: number;
  billiardsTotal: number;
  totalAmount: number;
  quoteRequired: boolean;
  bringPets: boolean;
  guestName: string;
  guestPhone: string;
  guestEmail: string;
  notes: string;
}

export function loadBookings(): BookingRecord[] {
  try {
    const raw = localStorage.getItem(BOOKINGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as BookingRecord[]) : [];
  } catch {
    return [];
  }
}

export function persistBookings(bookings: BookingRecord[]): void {
  try {
    localStorage.setItem(BOOKINGS_STORAGE_KEY, JSON.stringify(bookings));
  } catch {
    // Ignore storage quota issues
  }
}

export function getActiveLocksFromBookings(bookings: BookingRecord[]): RoomLockRecord[] {
  const today = getTodayStr();
  return bookings
    .filter(
      (b) =>
        (b.status === BookingStatus.PENDING || b.status === BookingStatus.CONFIRMED) &&
        b.checkOut >= today
    )
    .map((b) => ({
      bookingId: b.bookingId,
      roomId: b.roomId,
      roomTypeId: b.roomTypeId,
      checkIn: b.checkIn,
      checkOut: b.checkOut,
      status: b.status,
    }));
}

export function createLocalBooking(
  payload: CreateBookingPayload,
  existingBookings: BookingRecord[]
): BookingRecord {
  const today = getTodayStr();
  const hasConflict = existingBookings.some(
    (b) =>
      b.checkOut >= today &&
      (b.status === BookingStatus.PENDING || b.status === BookingStatus.CONFIRMED) &&
      b.roomId === payload.roomId &&
      datesOverlap(payload.checkIn, payload.checkOut, b.checkIn, b.checkOut)
  );
  if (hasConflict) {
    throw new Error(
      `${payload.roomLabel} is already booked for those dates. Please choose another room or date range.`
    );
  }

  const nowIso = new Date().toISOString();
  const booking: BookingRecord = {
    bookingId: generateBookingId(),
    referenceCode: generateReferenceCode(),
    userId: 'local-guest',
    roomId: payload.roomId,
    roomLabel: payload.roomLabel.trim().slice(0, 24),
    roomTypeId: payload.roomTypeId,
    roomTypeName: payload.roomTypeName.trim().slice(0, 64),
    checkIn: payload.checkIn,
    checkOut: payload.checkOut,
    nights: payload.nights,
    weekdayNights: payload.weekdayNights,
    weekendNights: payload.weekendNights,
    guests: payload.guests,
    billiardsHours: 0,
    roomSubtotal: Math.max(0, Math.floor(payload.roomSubtotal)),
    billiardsTotal: 0,
    totalAmount: Math.max(0, Math.floor(payload.roomSubtotal)),
    quoteRequired: Boolean(payload.quoteRequired),
    bringPets: Boolean(payload.bringPets),
    guestName: payload.guestName.trim().slice(0, 100),
    guestPhone: payload.guestPhone.trim().slice(0, 24),
    guestEmail: payload.guestEmail.trim().slice(0, 120),
    notes: payload.notes.trim().slice(0, 400),
    status: BookingStatus.PENDING,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  persistBookings([booking, ...existingBookings]);
  return booking;
}

export function loadGoogleFormConfig(): GoogleFormConfig | null {
  try {
    const raw = localStorage.getItem(GOOGLE_FORM_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as GoogleFormConfig;
  } catch {
    return null;
  }
}

export function saveLocalGoogleFormConfig(config: GoogleFormConfig | null): void {
  try {
    if (!config) {
      localStorage.removeItem(GOOGLE_FORM_STORAGE_KEY);
    } else {
      localStorage.setItem(GOOGLE_FORM_STORAGE_KEY, JSON.stringify(config));
    }
  } catch {
    // Ignore storage quota issues
  }
}

export function loadGoogleSheetConfig(): GoogleSheetConfig | null {
  try {
    const raw = localStorage.getItem(GOOGLE_SHEET_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GoogleSheetConfig;
    if (!parsed?.title) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveLocalGoogleSheetConfig(config: GoogleSheetConfig | null): void {
  try {
    if (!config) {
      localStorage.removeItem(GOOGLE_SHEET_STORAGE_KEY);
    } else {
      localStorage.setItem(GOOGLE_SHEET_STORAGE_KEY, JSON.stringify(config));
    }
  } catch {
    // Ignore storage quota issues
  }
}

