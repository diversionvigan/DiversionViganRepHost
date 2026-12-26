import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookingSheet } from './components/BookingSheet';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FirebaseProvider, useFirebaseAuth } from './components/FirebaseProvider';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HostAuthGate } from './components/HostAuthGate';
import { HostDashboardView } from './components/HostDashboardView';
import { MobileBottomNav } from './components/MobileBottomNav';
import { MyBookingsView } from './components/MyBookingsView';
import { RoomsView } from './components/RoomsView';
import { ROOM_CATEGORIES } from './data/rooms';
import {
  cancelOwnFirestoreBooking,
  createFirestoreBooking,
  deleteFirestoreBooking,
  fetchActiveRoomLocks,
  subscribeAllBookings,
  subscribeUserBookings,
  updateFirestoreBooking,
  updateFirestoreBookingStatus,
} from './lib/firestoreBookings';
import { fetchSheetSyncStatus } from './lib/googleSheets';
import {
  createLocalBooking,
  getActiveLocksFromBookings,
  loadBookings,
  loadGoogleFormConfig,
  persistBookings,
  saveLocalGoogleFormConfig,
  type CreateBookingPayload,
} from './lib/storage';
import {
  BookingStatus,
  type AppView,
  type BookingRecord,
  type GoogleFormConfig,
  type RoomCategory,
  type RoomLockRecord,
} from './types/booking';
import { addDays, getTodayStr } from './utils/pricing';

function BookingApp() {
  const defaultCheckIn = getTodayStr();
  const defaultCheckOut = addDays(defaultCheckIn, 1);

  const [activeView, setActiveView] = useState<AppView>('rooms');
  const [checkIn, setCheckIn] = useState(defaultCheckIn);
  const [checkOut, setCheckOut] = useState(defaultCheckOut);
  const [guestFilter, setGuestFilter] = useState(2);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<RoomCategory | null>(null);

  const { user, authReady, isAdminUser } = useFirebaseAuth();

  const [localBookings, setLocalBookings] = useState<BookingRecord[]>(() => loadBookings());
  const [cloudBookings, setCloudBookings] = useState<BookingRecord[]>([]);
  const [cloudLocks, setCloudLocks] = useState<RoomLockRecord[]>([]);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [googleFormConfig, setGoogleFormConfig] = useState<GoogleFormConfig | null>(() =>
    loadGoogleFormConfig()
  );
  const [sheetSyncConfigured, setSheetSyncConfigured] = useState(false);
  const [sheetViewUrl, setSheetViewUrl] = useState<string | null>(null);

  // Load non-PII active room locks once on startup (keeps availability accurate across devices)
  useEffect(() => {
    let active = true;
    void fetchActiveRoomLocks()
      .then((items) => {
        if (!active) return;
        setCloudLocks(items);
      })
      .catch(() => {
        // Offline or rules unavailable; local locks remain active
      });
    return () => {
      active = false;
    };
  }, []);

  // Subscribe to scoped Firestore bookings only when auth is ready and user is signed in
  const firebaseUid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !firebaseUid) {
      setCloudBookings([]);
      setCloudError(null);
      return;
    }
    setCloudError(null);
    const onError = (err: Error) => {
      setCloudError(err.message);
    };
    const unsubscribe = isAdminUser
      ? subscribeAllBookings(setCloudBookings, onError)
      : subscribeUserBookings(firebaseUid, setCloudBookings, onError);
    return unsubscribe;
  }, [authReady, firebaseUid, isAdminUser]);

  const bookings = useMemo(() => {
    if (cloudBookings.length === 0) return localBookings;
    const byId = new Map<string, BookingRecord>();
    for (const b of localBookings) byId.set(b.bookingId, b);
    for (const b of cloudBookings) byId.set(b.bookingId, b);
    return Array.from(byId.values()).sort((a, b) =>
      String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? ''))
    );
  }, [localBookings, cloudBookings]);

  useEffect(() => {
    let active = true;
    void fetchSheetSyncStatus().then((status) => {
      if (!active) return;
      setSheetSyncConfigured(status.configured);
      setSheetViewUrl(status.spreadsheetUrl);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleSheetStatusChange = useCallback(
    (status: { configured: boolean; spreadsheetUrl: string | null; title: string }) => {
      setSheetSyncConfigured(status.configured);
      setSheetViewUrl(status.spreadsheetUrl);
    },
    []
  );

  // Host session token stays strictly in React memory (never localStorage/sessionStorage)
  const [hostToken, setHostToken] = useState<string | null>(null);
  const [hostUsername, setHostUsername] = useState<string | null>(null);

  const handleHostAuthenticated = useCallback((token: string, username: string) => {
    setHostToken(token);
    setHostUsername(username);
  }, []);

  const handleHostSignOut = useCallback(() => {
    const currentToken = hostToken;
    setHostToken(null);
    setHostUsername(null);
    if (currentToken) {
      void fetch('/api/host/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${currentToken}` },
      }).catch(() => {
        // Ignore network errors during logout cleanup
      });
    }
  }, [hostToken]);

  const locks = useMemo(() => {
    const localLocks = getActiveLocksFromBookings(bookings);
    if (cloudLocks.length === 0) return localLocks;
    const today = getTodayStr();
    const byId = new Map<string, RoomLockRecord>();
    for (const lock of cloudLocks) {
      if (
        (lock.status === BookingStatus.PENDING || lock.status === BookingStatus.CONFIRMED) &&
        lock.checkOut >= today
      ) {
        byId.set(lock.bookingId, lock);
      }
    }
    for (const lock of localLocks) {
      byId.set(lock.bookingId, lock);
    }
    return Array.from(byId.values());
  }, [bookings, cloudLocks]);

  const handleCreateBooking = (payload: CreateBookingPayload): BookingRecord => {
    const created = createLocalBooking(payload, bookings);
    setLocalBookings((prev) => [created, ...prev]);
    if (user?.emailVerified) {
      void createFirestoreBooking(created, user, isAdminUser)
        .then(() => {
          setCloudLocks((prev) => [
            {
              bookingId: created.bookingId,
              roomId: created.roomId,
              roomTypeId: created.roomTypeId,
              checkIn: created.checkIn,
              checkOut: created.checkOut,
              status: created.status,
            },
            ...prev.filter((l) => l.bookingId !== created.bookingId),
          ]);
        })
        .catch((err) => {
          setCloudError(err instanceof Error ? err.message : 'Unable to sync booking to Firestore.');
        });
    }
    return created;
  };

  const handleUpdateBookingStatus = (bookingId: string, nextStatus: BookingStatus) => {
    const nowIso = new Date().toISOString();
    const isInCloud = cloudBookings.some((b) => b.bookingId === bookingId);
    setLocalBookings((prev) => {
      const next = prev.map((b) =>
        b.bookingId === bookingId ? { ...b, status: nextStatus, updatedAt: nowIso } : b
      );
      persistBookings(next);
      return next;
    });
    if (!isInCloud) return;
    if (isAdminUser) {
      void updateFirestoreBookingStatus(bookingId, nextStatus).catch((err) => {
        setCloudError(err instanceof Error ? err.message : 'Unable to update Firestore status.');
      });
    } else if (user?.emailVerified && nextStatus === BookingStatus.CANCELLED) {
      void cancelOwnFirestoreBooking(bookingId).catch((err) => {
        setCloudError(err instanceof Error ? err.message : 'Unable to cancel booking in Firestore.');
      });
    }
  };

  const handleUpdateBooking = (updated: BookingRecord) => {
    const nowIso = new Date().toISOString();
    const isInCloud = cloudBookings.some((b) => b.bookingId === updated.bookingId);
    setLocalBookings((prev) => {
      const next = prev.map((b) =>
        b.bookingId === updated.bookingId ? { ...updated, updatedAt: nowIso } : b
      );
      persistBookings(next);
      return next;
    });
    if (isAdminUser && isInCloud) {
      void updateFirestoreBooking(updated).catch((err) => {
        setCloudError(err instanceof Error ? err.message : 'Unable to update booking in Firestore.');
      });
    }
  };

  const handleDeleteBooking = (bookingId: string) => {
    const isInCloud = cloudBookings.some((b) => b.bookingId === bookingId);
    setLocalBookings((prev) => {
      const next = prev.filter((b) => b.bookingId !== bookingId);
      persistBookings(next);
      return next;
    });
    if (isAdminUser && isInCloud) {
      void deleteFirestoreBooking(bookingId).catch((err) => {
        setCloudError(err instanceof Error ? err.message : 'Unable to delete booking in Firestore.');
      });
    }
  };

  const handleSaveGoogleFormConfig = (config: GoogleFormConfig | null) => {
    saveLocalGoogleFormConfig(config);
    setGoogleFormConfig(config);
  };

  // Keep check-out always after check-in when check-in shifts forward
  const handleCheckInChange = (nextCheckIn: string) => {
    setCheckIn(nextCheckIn);
    if (nextCheckIn && (!checkOut || checkOut <= nextCheckIn)) {
      setCheckOut(addDays(nextCheckIn, 1));
    }
  };

  const handleNavigate = (view: AppView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleJumpToAmenities = () => {
    if (activeView !== 'rooms') {
      setActiveView('rooms');
      window.setTimeout(() => {
        document.getElementById('amenities-section')?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
      return;
    }
    document.getElementById('amenities-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleJumpToContact = () => {
    if (activeView !== 'rooms') {
      setActiveView('rooms');
      window.setTimeout(() => {
        document.getElementById('contact-section')?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
      return;
    }
    document.getElementById('contact-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleOpenBooking = (category?: RoomCategory) => {
    setSelectedCategory(category ?? ROOM_CATEGORIES[0]);
    setSheetOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-[#111827]">
      <Header
        activeView={activeView}
        isAdmin={false}
        onNavigate={handleNavigate}
        onJumpToAmenities={handleJumpToAmenities}
        onJumpToContact={handleJumpToContact}
        onOpenBooking={() => handleOpenBooking()}
      />

      <main className="flex-1">
        {activeView === 'rooms' && (
          <RoomsView
            checkIn={checkIn}
            checkOut={checkOut}
            guestFilter={guestFilter}
            locks={locks}
            onCheckInChange={handleCheckInChange}
            onCheckOutChange={setCheckOut}
            onGuestFilterChange={setGuestFilter}
            onSelectRoomCategory={(cat) => handleOpenBooking(cat)}
          />
        )}

        {activeView === 'bookings' && (
          <MyBookingsView
            bookings={bookings}
            onUpdateBookingStatus={handleUpdateBookingStatus}
            onStartBooking={() => handleNavigate('rooms')}
          />
        )}

        {activeView === 'host' &&
          (hostToken ? (
            <HostDashboardView
              bookings={bookings}
              localBookings={localBookings}
              cloudBookingCount={cloudBookings.length}
              cloudError={cloudError}
              locks={locks}
              googleFormConfig={googleFormConfig}
              hostToken={hostToken}
              hostUsername={hostUsername}
              onSignOut={handleHostSignOut}
              onHostUsernameUpdated={(nextUsername) => setHostUsername(nextUsername)}
              onUpdateBookingStatus={handleUpdateBookingStatus}
              onUpdateBooking={handleUpdateBooking}
              onDeleteBooking={handleDeleteBooking}
              onSaveGoogleFormConfig={handleSaveGoogleFormConfig}
              onSheetStatusChange={handleSheetStatusChange}
            />
          ) : (
            <HostAuthGate
              token={hostToken}
              onAuthenticated={handleHostAuthenticated}
            />
          ))}
      </main>

      <Footer
        onNavigate={handleNavigate}
        onJumpToContact={handleJumpToContact}
        onOpenBooking={() => handleOpenBooking()}
      />

      <MobileBottomNav
        activeView={activeView}
        isAdmin={false}
        onNavigate={handleNavigate}
      />

      <BookingSheet
        open={sheetOpen}
        initialCategory={selectedCategory}
        initialCheckIn={checkIn}
        initialCheckOut={checkOut}
        initialGuests={guestFilter}
        locks={locks}
        googleFormConfig={googleFormConfig}
        sheetSyncConfigured={sheetSyncConfigured}
        sheetViewUrl={sheetViewUrl}
        onClose={() => setSheetOpen(false)}
        onCreateBooking={handleCreateBooking}
        onViewBookings={() => handleNavigate('bookings')}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FirebaseProvider>
        <BookingApp />
      </FirebaseProvider>
    </ErrorBoundary>
  );
}
