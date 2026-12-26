import type { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import {
  BookingStatus,
  type BookingRecord,
  type RoomLockRecord,
} from '../types/booking';
import { OperationType, db, handleFirestoreError } from './firebase';

const BOOKINGS_COLLECTION = 'bookings';
const ROOM_LOCKS_COLLECTION = 'roomLocks';

function sanitizeId(raw: string, fallbackPrefix: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return clean.length >= 4 ? clean : `${fallbackPrefix}-${Date.now()}`;
}

function sanitizeRefCode(raw: string): string {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9-]/g, '-').slice(0, 32);
  return clean.length >= 4 ? clean : `DTH-${Date.now().toString().slice(-6)}`;
}

function sanitizeInt(value: number, min: number, max: number): number {
  const n = Math.floor(Number.isFinite(value) ? value : min);
  return Math.max(min, Math.min(max, n));
}

function formatDocTimestamp(value: unknown): string | undefined {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') {
    return value;
  }
  return undefined;
}

function mapDocToBooking(id: string, data: DocumentData): BookingRecord {
  return {
    bookingId: typeof data.bookingId === 'string' ? data.bookingId : id,
    referenceCode: String(data.referenceCode ?? ''),
    userId: String(data.userId ?? ''),
    roomId: data.roomId as BookingRecord['roomId'],
    roomLabel: String(data.roomLabel ?? ''),
    roomTypeId: data.roomTypeId as BookingRecord['roomTypeId'],
    roomTypeName: String(data.roomTypeName ?? ''),
    checkIn: String(data.checkIn ?? ''),
    checkOut: String(data.checkOut ?? ''),
    nights: Number(data.nights ?? 1),
    weekdayNights: Number(data.weekdayNights ?? 0),
    weekendNights: Number(data.weekendNights ?? 0),
    guests: Number(data.guests ?? 1),
    billiardsHours: Number(data.billiardsHours ?? 0),
    roomSubtotal: Number(data.roomSubtotal ?? 0),
    billiardsTotal: Number(data.billiardsTotal ?? 0),
    totalAmount: Number(data.totalAmount ?? 0),
    quoteRequired: Boolean(data.quoteRequired),
    bringPets: Boolean(data.bringPets),
    guestName: String(data.guestName ?? ''),
    guestPhone: String(data.guestPhone ?? ''),
    guestEmail: String(data.guestEmail ?? ''),
    notes: String(data.notes ?? ''),
    status: (data.status as BookingStatus) ?? BookingStatus.PENDING,
    createdAt: formatDocTimestamp(data.createdAt),
    updatedAt: formatDocTimestamp(data.updatedAt),
  };
}

function mapDocToRoomLock(id: string, data: DocumentData): RoomLockRecord {
  return {
    bookingId: typeof data.bookingId === 'string' ? data.bookingId : id,
    roomId: data.roomId as RoomLockRecord['roomId'],
    roomTypeId: data.roomTypeId as RoomLockRecord['roomTypeId'],
    checkIn: String(data.checkIn ?? ''),
    checkOut: String(data.checkOut ?? ''),
    status: (data.status as BookingStatus) ?? BookingStatus.PENDING,
    createdAt: formatDocTimestamp(data.createdAt),
    updatedAt: formatDocTimestamp(data.updatedAt),
  };
}

function buildBookingFirestorePayload(
  booking: BookingRecord,
  ownerUid: string,
  status: BookingStatus,
  createdAtValue: unknown
): Record<string, unknown> {
  const nights = sanitizeInt(booking.nights, 1, 60);
  const weekdayNights = sanitizeInt(booking.weekdayNights, 0, nights);
  const weekendNights = nights - weekdayNights;
  const roomSubtotal = sanitizeInt(booking.roomSubtotal, 0, 5000000);
  const billiardsTotal = sanitizeInt(booking.billiardsTotal, 0, 100000);

  return {
    bookingId: sanitizeId(booking.bookingId, 'bk'),
    referenceCode: sanitizeRefCode(booking.referenceCode),
    userId: sanitizeId(ownerUid, 'usr'),
    roomId: booking.roomId,
    roomLabel: booking.roomLabel.trim().slice(0, 24) || 'Room',
    roomTypeId: booking.roomTypeId,
    roomTypeName: booking.roomTypeName.trim().slice(0, 64) || 'Transient Room',
    checkIn: booking.checkIn.slice(0, 10),
    checkOut: booking.checkOut.slice(0, 10),
    nights,
    weekdayNights,
    weekendNights,
    guests: sanitizeInt(booking.guests, 1, 40),
    billiardsHours: sanitizeInt(booking.billiardsHours, 0, 48),
    roomSubtotal,
    billiardsTotal,
    totalAmount: sanitizeInt(roomSubtotal + billiardsTotal, 0, 5100000),
    quoteRequired: Boolean(booking.quoteRequired),
    bringPets: Boolean(booking.bringPets),
    guestName: booking.guestName.trim().slice(0, 100),
    guestPhone: booking.guestPhone.trim().slice(0, 24),
    guestEmail: booking.guestEmail.trim().slice(0, 120),
    notes: booking.notes.trim().slice(0, 400),
    status,
    createdAt: createdAtValue,
    updatedAt: serverTimestamp(),
  };
}

function buildRoomLockPayload(
  booking: BookingRecord,
  ownerUid: string,
  status: BookingStatus,
  createdAtValue: unknown
): Record<string, unknown> {
  return {
    bookingId: sanitizeId(booking.bookingId, 'bk'),
    userId: sanitizeId(ownerUid, 'usr'),
    roomId: booking.roomId,
    roomTypeId: booking.roomTypeId,
    checkIn: booking.checkIn.slice(0, 10),
    checkOut: booking.checkOut.slice(0, 10),
    status,
    createdAt: createdAtValue,
    updatedAt: serverTimestamp(),
  };
}

export async function fetchActiveRoomLocks(): Promise<RoomLockRecord[]> {
  try {
    const q = query(
      collection(db, ROOM_LOCKS_COLLECTION),
      where('status', 'in', [BookingStatus.PENDING, BookingStatus.CONFIRMED]),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapDocToRoomLock(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, ROOM_LOCKS_COLLECTION);
  }
}

export function subscribeUserBookings(
  uid: string,
  onData: (items: BookingRecord[]) => void,
  onError: (err: Error) => void
): () => void {
  const q = query(
    collection(db, BOOKINGS_COLLECTION),
    where('userId', '==', uid),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => mapDocToBooking(d.id, d.data()))
        .sort((a, b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, BOOKINGS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeAllBookings(
  onData: (items: BookingRecord[]) => void,
  onError: (err: Error) => void
): () => void {
  const q = query(collection(db, BOOKINGS_COLLECTION), limit(250));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => mapDocToBooking(d.id, d.data()))
        .sort((a, b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, BOOKINGS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createFirestoreBooking(
  booking: BookingRecord,
  user: User,
  isAdmin: boolean
): Promise<void> {
  const id = sanitizeId(booking.bookingId, 'bk');
  const status = isAdmin ? booking.status : BookingStatus.PENDING;
  const bookingRef = doc(db, BOOKINGS_COLLECTION, id);
  const lockRef = doc(db, ROOM_LOCKS_COLLECTION, id);

  try {
    const batch = writeBatch(db);
    batch.set(bookingRef, buildBookingFirestorePayload(booking, user.uid, status, serverTimestamp()));
    batch.set(lockRef, buildRoomLockPayload(booking, user.uid, status, serverTimestamp()));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${BOOKINGS_COLLECTION}/${id}`);
  }
}

export async function cancelOwnFirestoreBooking(bookingId: string): Promise<void> {
  const id = sanitizeId(bookingId, 'bk');
  const bookingRef = doc(db, BOOKINGS_COLLECTION, id);
  const lockRef = doc(db, ROOM_LOCKS_COLLECTION, id);

  try {
    const batch = writeBatch(db);
    batch.update(bookingRef, {
      status: BookingStatus.CANCELLED,
      updatedAt: serverTimestamp(),
    });
    batch.update(lockRef, {
      status: BookingStatus.CANCELLED,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${BOOKINGS_COLLECTION}/${id}`);
  }
}

export async function updateFirestoreBookingStatus(
  bookingId: string,
  nextStatus: BookingStatus
): Promise<void> {
  const id = sanitizeId(bookingId, 'bk');
  const bookingRef = doc(db, BOOKINGS_COLLECTION, id);
  const lockRef = doc(db, ROOM_LOCKS_COLLECTION, id);

  try {
    const batch = writeBatch(db);
    batch.update(bookingRef, {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    batch.update(lockRef, {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${BOOKINGS_COLLECTION}/${id}`);
  }
}

export async function updateFirestoreBooking(updated: BookingRecord): Promise<void> {
  const id = sanitizeId(updated.bookingId, 'bk');
  const bookingRef = doc(db, BOOKINGS_COLLECTION, id);
  const lockRef = doc(db, ROOM_LOCKS_COLLECTION, id);

  try {
    const snap = await getDoc(bookingRef);
    if (!snap.exists()) {
      return;
    }
    const existing = snap.data();
    const ownerUid = typeof existing.userId === 'string' ? existing.userId : updated.userId;
    const originalCreatedAt = existing.createdAt ?? serverTimestamp();

    const batch = writeBatch(db);
    batch.set(
      bookingRef,
      buildBookingFirestorePayload(updated, ownerUid, updated.status, originalCreatedAt)
    );
    batch.set(
      lockRef,
      buildRoomLockPayload(updated, ownerUid, updated.status, originalCreatedAt)
    );
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${BOOKINGS_COLLECTION}/${id}`);
  }
}

export async function deleteFirestoreBooking(bookingId: string): Promise<void> {
  const id = sanitizeId(bookingId, 'bk');
  const bookingRef = doc(db, BOOKINGS_COLLECTION, id);
  const lockRef = doc(db, ROOM_LOCKS_COLLECTION, id);

  try {
    const batch = writeBatch(db);
    batch.delete(bookingRef);
    batch.delete(lockRef);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${BOOKINGS_COLLECTION}/${id}`);
  }
}

export async function syncLocalBookingsToFirestore(
  localBookings: BookingRecord[],
  adminUser: User
): Promise<number> {
  const candidates = localBookings.slice(0, 100);
  if (candidates.length === 0) return 0;

  let synced = 0;
  try {
    // Keep batches comfortably below Firestore's 500-op limit (2 writes per booking)
    for (let i = 0; i < candidates.length; i += 20) {
      const slice = candidates.slice(i, i + 20);
      const batch = writeBatch(db);
      for (const b of slice) {
        const id = sanitizeId(b.bookingId, 'bk');
        const ownerUid =
          b.userId && b.userId !== 'local-guest' ? b.userId : adminUser.uid;
        batch.set(
          doc(db, BOOKINGS_COLLECTION, id),
          buildBookingFirestorePayload(b, ownerUid, b.status, serverTimestamp())
        );
        batch.set(
          doc(db, ROOM_LOCKS_COLLECTION, id),
          buildRoomLockPayload(b, ownerUid, b.status, serverTimestamp())
        );
      }
      await batch.commit();
      synced += slice.length;
    }
    return synced;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, BOOKINGS_COLLECTION);
  }
}
