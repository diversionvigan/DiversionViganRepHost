import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, collection, query, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import fs from 'node:fs';

let testEnv: RulesTestEnvironment;

const ADMIN_EMAIL = 'diversionvigan@gmail.com';

function validBooking(bookingId: string, userId: string, overrides: Record<string, unknown> = {}) {
  return {
    bookingId,
    referenceCode: 'DTH-2026-1001',
    userId,
    roomId: 'room-1',
    roomLabel: 'Room 1',
    roomTypeId: 'standard',
    roomTypeName: 'Standard Room',
    checkIn: '2026-12-28',
    checkOut: '2026-12-30',
    nights: 2,
    weekdayNights: 2,
    weekendNights: 0,
    guests: 2,
    billiardsHours: 0,
    roomSubtotal: 3000,
    billiardsTotal: 0,
    totalAmount: 3000,
    quoteRequired: false,
    bringPets: false,
    guestName: 'Maria Santos',
    guestPhone: '09171234567',
    guestEmail: 'maria@example.com',
    notes: 'Arriving around 3 PM',
    status: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

function validLock(bookingId: string, userId: string, overrides: Record<string, unknown> = {}) {
  return {
    bookingId,
    userId,
    roomId: 'room-1',
    roomTypeId: 'standard',
    checkIn: '2026-12-28',
    checkOut: '2026-12-30',
    status: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

export async function runDirtyDozenChecks() {
  testEnv = await initializeTestEnvironment({
    projectId: 'gen-lang-client-0230435253',
    firestore: {
      rules: fs.readFileSync('firestore.rules', 'utf8'),
    },
  });

  const userA = testEnv.authenticatedContext('userA', { email: 'a@example.com', email_verified: true }).firestore();
  const userB = testEnv.authenticatedContext('userB', { email: 'b@example.com', email_verified: true }).firestore();
  const spoofAdmin = testEnv.authenticatedContext('spoof', { email: ADMIN_EMAIL, email_verified: false }).firestore();
  const anon = testEnv.unauthenticatedContext().firestore();

  // Seed a valid atomic booking for userA
  const seedBatch = writeBatch(userA);
  seedBatch.set(doc(userA, 'bookings', 'bk_userA'), validBooking('bk_userA', 'userA'));
  seedBatch.set(doc(userA, 'roomLocks', 'bk_userA'), validLock('bk_userA', 'userA'));
  await assertSucceeds(seedBatch.commit());

  // 1. Unauthenticated read
  await assertFails(getDoc(doc(anon, 'bookings', 'bk_userA')));
  // 2. Cross-user PII read
  await assertFails(getDoc(doc(userB, 'bookings', 'bk_userA')));
  // 3. Blanket list scrape
  await assertFails(getDocs(query(collection(userB, 'bookings'))));
  // 4. Unverified admin email spoof
  await assertFails(getDocs(query(collection(spoofAdmin, 'bookings'))));
  // 5. Identity spoofing on create
  const b5 = writeBatch(userA);
  b5.set(doc(userA, 'bookings', 'bk_spoof'), validBooking('bk_spoof', 'userB'));
  b5.set(doc(userA, 'roomLocks', 'bk_spoof'), validLock('bk_spoof', 'userB'));
  await assertFails(b5.commit());
  // 6. Shadow field injection
  const b6 = writeBatch(userA);
  b6.set(doc(userA, 'bookings', 'bk_shadow'), validBooking('bk_shadow', 'userA', { isAdmin: true }));
  b6.set(doc(userA, 'roomLocks', 'bk_shadow'), validLock('bk_shadow', 'userA'));
  await assertFails(b6.commit());
  // 7. Status shortcutting on create
  const b7 = writeBatch(userA);
  b7.set(doc(userA, 'bookings', 'bk_conf'), validBooking('bk_conf', 'userA', { status: 'confirmed' }));
  b7.set(doc(userA, 'roomLocks', 'bk_conf'), validLock('bk_conf', 'userA', { status: 'confirmed' }));
  await assertFails(b7.commit());
  // 8. Orphaned booking without roomLock
  await assertFails(setDoc(doc(userA, 'bookings', 'bk_orphan'), validBooking('bk_orphan', 'userA')));
  // 9. Forged client timestamp
  const b9 = writeBatch(userA);
  b9.set(doc(userA, 'bookings', 'bk_time'), validBooking('bk_time', 'userA', { createdAt: '2020-01-01T00:00:00Z' }));
  b9.set(doc(userA, 'roomLocks', 'bk_time'), validLock('bk_time', 'userA'));
  await assertFails(b9.commit());
  // 10. Oversized ID poisoning
  await assertFails(setDoc(doc(userA, 'bookings', 'x'.repeat(200)), validBooking('x'.repeat(200), 'userA')));
  // 11. Value poisoning on update
  await assertFails(updateDoc(doc(userA, 'bookings', 'bk_userA'), { status: 12345, updatedAt: serverTimestamp() }));
  // 12. Self-assigned admin escalation
  await assertFails(setDoc(doc(userA, 'admins', 'userA'), { uid: 'userA', email: 'a@example.com', createdAt: serverTimestamp() }));

  await testEnv.cleanup();
}
