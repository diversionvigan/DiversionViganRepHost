export enum BookingStatus {
  PENDING = 'pending',
  CONFIRMED = 'confirmed',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

export type RoomId =
  | 'room-0'
  | 'room-1'
  | 'room-2'
  | 'room-3'
  | 'room-7'
  | 'room-8'
  | 'room-9'
  | 'room-10'
  | 'room-11'
  | 'room-12'
  | 'room-14'
  | 'room-15'
  | 'room-16'
  | 'villa-1';

export type RoomTypeId =
  | 'big-family'
  | 'loft-family'
  | 'loft-family-wing'
  | 'standard'
  | 'family'
  | 'private-villa';

export interface RateTier {
  label: string;
  minPax: number;
  maxPax: number;
  weekday: number | null; // Mon-Thu in PHP (null = quote required)
  weekend: number | null; // Fri-Sun in PHP (null = quote required)
}

export interface RoomCategory {
  id: RoomTypeId;
  name: string;
  shortName: string;
  roomIds: RoomId[];
  roomsSummary: string;
  capacityLabel: string;
  maxPax: number;
  pricedMaxPax: number;
  description: string;
  image: string;
  imageAlt: string;
  gallery?: string[];
  galleryAlts?: string[];
  startingWeekday: number;
  startingWeekend: number;
  rates: RateTier[];
  note?: string;
}

export interface PhysicalRoom {
  id: RoomId;
  label: string;
  number: number;
  primaryTypeId: RoomTypeId;
  categoryIds: RoomTypeId[];
  maxPax: number;
}

export interface PriceBreakdown {
  nights: number;
  weekdayNights: number;
  weekendNights: number;
  weekdayRate: number | null;
  weekendRate: number | null;
  roomSubtotal: number;
  billiardsHours: number;
  billiardsTotal: number;
  totalAmount: number;
  quoteRequired: boolean;
  nightDetails: Array<{
    date: string;
    dayName: string;
    isWeekend: boolean;
    rate: number;
  }>;
}

export interface BookingRecord {
  bookingId: string;
  referenceCode: string;
  userId: string;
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
  status: BookingStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RoomLockRecord {
  bookingId: string;
  roomId: RoomId;
  roomTypeId: RoomTypeId;
  checkIn: string;
  checkOut: string;
  status: BookingStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AppView = 'rooms' | 'bookings' | 'host';

export interface GoogleFormEntryMap {
  referenceCode?: string;
  guestName?: string;
  guestPhone?: string;
  guestEmail?: string;
  roomLabel?: string;
  checkIn?: string;
  checkOut?: string;
  guests?: string;
  bringPets?: string;
  totalAmount?: string;
  notes?: string;
}

export interface GoogleFormConfig {
  formId: string;
  formTitle: string;
  responderUri: string;
  entryIds: GoogleFormEntryMap;
  updatedAt?: unknown;
}

export interface GoogleSheetConfig {
  webhookUrl?: string;
  spreadsheetUrl: string;
  title: string;
  connectedEmail?: string;
  updatedAt?: string;
}

