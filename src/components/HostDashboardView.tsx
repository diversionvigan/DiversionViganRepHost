import { LogOut, Pencil, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { PHYSICAL_ROOMS } from '../data/rooms';
import {
  BookingStatus,
  type BookingRecord,
  type GoogleFormConfig,
  type RoomLockRecord,
} from '../types/booking';
import {
  addDays,
  datesOverlap,
  formatPHP,
  formatReadableDate,
  formatStatusLabel,
  getTodayStr,
} from '../utils/pricing';
import { FirebaseCloudPanel } from './FirebaseCloudPanel';
import { GoogleFormsPanel } from './GoogleFormsPanel';
import { GoogleSheetsPanel } from './GoogleSheetsPanel';
import { HostCredentialsPanel } from './HostCredentialsPanel';
import { HostEditBookingModal } from './HostEditBookingModal';

interface HostDashboardViewProps {
  bookings: BookingRecord[];
  localBookings: BookingRecord[];
  cloudBookingCount: number;
  cloudError: string | null;
  locks: RoomLockRecord[];
  googleFormConfig: GoogleFormConfig | null;
  hostToken: string;
  hostUsername: string | null;
  onSignOut: () => void;
  onHostUsernameUpdated: (username: string) => void;
  onUpdateBookingStatus: (bookingId: string, nextStatus: BookingStatus) => void;
  onUpdateBooking: (updated: BookingRecord) => void;
  onDeleteBooking: (bookingId: string) => void;
  onSaveGoogleFormConfig: (config: GoogleFormConfig | null) => void;
  onSheetStatusChange: (status: {
    configured: boolean;
    spreadsheetUrl: string | null;
    title: string;
  }) => void;
}

type StatusFilter = 'all' | BookingStatus;

function getStatusClass(status: BookingStatus): string {
  switch (status) {
    case BookingStatus.CONFIRMED:
      return 'text-[#0F4C3A]';
    case BookingStatus.PENDING:
      return 'text-[#B45309]';
    case BookingStatus.COMPLETED:
      return 'text-[#374151]';
    case BookingStatus.CANCELLED:
      return 'text-[#B91C1C]';
  }
}

export function HostDashboardView({
  bookings,
  localBookings,
  cloudBookingCount,
  cloudError,
  locks,
  googleFormConfig,
  hostToken,
  hostUsername,
  onSignOut,
  onHostUsernameUpdated,
  onUpdateBookingStatus,
  onUpdateBooking,
  onDeleteBooking,
  onSaveGoogleFormConfig,
  onSheetStatusChange,
}: HostDashboardViewProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [boardDate, setBoardDate] = useState(getTodayStr());
  const [editingBooking, setEditingBooking] = useState<BookingRecord | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const statusCounts = useMemo(() => {
    return {
      all: bookings.length,
      [BookingStatus.PENDING]: bookings.filter((b) => b.status === BookingStatus.PENDING).length,
      [BookingStatus.CONFIRMED]: bookings.filter((b) => b.status === BookingStatus.CONFIRMED).length,
      [BookingStatus.COMPLETED]: bookings.filter((b) => b.status === BookingStatus.COMPLETED).length,
      [BookingStatus.CANCELLED]: bookings.filter((b) => b.status === BookingStatus.CANCELLED).length,
    };
  }, [bookings]);

  const stats = useMemo(() => {
    const pending = bookings.filter((b) => b.status === BookingStatus.PENDING).length;
    const confirmed = bookings.filter((b) => b.status === BookingStatus.CONFIRMED).length;
    const nextDay = addDays(boardDate, 1);
    const occupied = PHYSICAL_ROOMS.filter((room) =>
      locks.some(
        (lock) =>
          lock.roomId === room.id &&
          (lock.status === BookingStatus.PENDING || lock.status === BookingStatus.CONFIRMED) &&
          datesOverlap(boardDate, nextDay, lock.checkIn, lock.checkOut)
      )
    ).length;
    const revenue = bookings
      .filter(
        (b) => b.status === BookingStatus.CONFIRMED || b.status === BookingStatus.COMPLETED
      )
      .reduce((sum, b) => sum + b.totalAmount, 0);
    return { pending, confirmed, occupied, revenue };
  }, [bookings, locks, boardDate]);

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (!q) return true;
      return (
        b.referenceCode.toLowerCase().includes(q) ||
        b.guestName.toLowerCase().includes(q) ||
        b.guestPhone.toLowerCase().includes(q) ||
        b.roomLabel.toLowerCase().includes(q) ||
        b.roomTypeName.toLowerCase().includes(q)
      );
    });
  }, [bookings, statusFilter, searchQuery]);

  const handleStatusChange = (bookingId: string, nextStatus: BookingStatus) => {
    onUpdateBookingStatus(bookingId, nextStatus);
  };

  return (
    <section className="py-10 md:py-16 min-h-[75vh]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Heading */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E5E7EB]">
          <div>
            <h1 className="font-display text-3xl md:text-4xl font-semibold tracking-tight text-[#111827]">
              Host Reservations Console
            </h1>
            <p className="mt-1.5 text-sm text-[#4B5563]">
              Review incoming transient booking requests, confirm guest stays, and inspect live room occupancy across all {PHYSICAL_ROOMS.length} units.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-[#6B7280] shrink-0">
            {hostUsername && <span className="truncate max-w-[160px]">{hostUsername}</span>}
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-[#374151] bg-white border border-[#E5E7EB] hover:bg-[#F3F4F6] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>

        {/* KPI Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5">
            <p className="text-xs font-medium text-[#6B7280]">Pending Requests</p>
            <p className="mt-2 font-display text-3xl font-semibold text-[#B45309] tabular-nums">
              {stats.pending}
            </p>
          </div>
          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5">
            <p className="text-xs font-medium text-[#6B7280]">Confirmed Stays</p>
            <p className="mt-2 font-display text-3xl font-semibold text-[#0F4C3A] tabular-nums">
              {stats.confirmed}
            </p>
          </div>
          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5">
            <p className="text-xs font-medium text-[#6B7280]">Occupied ({boardDate})</p>
            <p className="mt-2 font-display text-3xl font-semibold text-[#111827] tabular-nums">
              {stats.occupied}
              <span className="text-base font-normal text-[#9CA3AF]"> / {PHYSICAL_ROOMS.length}</span>
            </p>
          </div>
          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5">
            <p className="text-xs font-medium text-[#6B7280]">Confirmed Revenue</p>
            <p className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-[#111827] tabular-nums">
              {formatPHP(stats.revenue)}
            </p>
          </div>
        </div>

        {/* Google Sheets Auto-Sync */}
        <GoogleSheetsPanel
          hostToken={hostToken}
          bookings={bookings}
          onStatusChange={onSheetStatusChange}
        />

        {/* Google Forms Sync Management */}
        <GoogleFormsPanel config={googleFormConfig} onSave={onSaveGoogleFormConfig} />

        {/* Firebase Cloud Firestore Sync */}
        <FirebaseCloudPanel
          localBookings={localBookings}
          cloudBookingCount={cloudBookingCount}
          cloudError={cloudError}
        />

        {/* Supabase Host Sign-In Credentials */}
        <HostCredentialsPanel
          hostToken={hostToken}
          currentUsername={hostUsername}
          onUsernameUpdated={onHostUsernameUpdated}
        />

        {/* Room Occupancy Board */}
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#F3F4F6]">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#111827]">
                Room Occupancy Board
              </h2>
              <p className="text-xs text-[#6B7280] mt-0.5">
                Check which physical rooms are open or held on a given night.
              </p>
            </div>
            <input
              type="date"
              value={boardDate}
              onChange={(e) => setBoardDate(e.target.value)}
              aria-label="Inspect occupancy date"
              className="min-h-[42px] px-3 py-2 text-sm bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg tabular-nums text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#0F4C3A]"
            />
          </div>

          <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7 gap-3">
            {PHYSICAL_ROOMS.map((room) => {
              const nextDay = addDays(boardDate, 1);
              const lock = locks.find(
                (l) =>
                  l.roomId === room.id &&
                  (l.status === BookingStatus.PENDING || l.status === BookingStatus.CONFIRMED) &&
                  datesOverlap(boardDate, nextDay, l.checkIn, l.checkOut)
              );
              return (
                <div
                  key={room.id}
                  className={`p-3 rounded-xl border text-left ${
                    lock
                      ? lock.status === BookingStatus.CONFIRMED
                        ? 'bg-[#EDF5F2] border-[#0F4C3A]/30'
                        : 'bg-[#FFFBEB] border-[#D97706]/30'
                      : 'bg-[#F8F9FA] border-[#E5E7EB]'
                  }`}
                >
                  <div className="text-sm font-semibold text-[#111827] whitespace-nowrap">
                    {room.label}
                  </div>
                  <div className="text-[11px] text-[#6B7280] tabular-nums">
                    Up to {room.maxPax} pax
                  </div>
                  <div
                    className={`mt-1.5 text-xs font-medium ${
                      lock
                        ? lock.status === BookingStatus.CONFIRMED
                          ? 'text-[#0F4C3A]'
                          : 'text-[#B45309]'
                        : 'text-[#6B7280]'
                    }`}
                  >
                    {lock ? formatStatusLabel(lock.status) : 'Open'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Reservations Table / List */}
        <div>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4">
            <div className="flex items-center gap-1 p-1 bg-[#EFEFEF] rounded-lg overflow-x-auto max-w-full">
              {(
                [
                  { id: 'all', label: `All (${statusCounts.all})` },
                  { id: BookingStatus.PENDING, label: `Pending (${statusCounts[BookingStatus.PENDING]})` },
                  { id: BookingStatus.CONFIRMED, label: `Confirmed (${statusCounts[BookingStatus.CONFIRMED]})` },
                  { id: BookingStatus.COMPLETED, label: `Completed (${statusCounts[BookingStatus.COMPLETED]})` },
                  { id: BookingStatus.CANCELLED, label: `Cancelled (${statusCounts[BookingStatus.CANCELLED]})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3.5 py-2 min-h-[38px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums cursor-pointer ${
                    statusFilter === tab.id
                      ? 'bg-white text-[#111827] shadow-xs'
                      : 'text-[#4B5563] hover:text-[#111827]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <label className="relative block w-full md:w-72">
              <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search guest, phone, room, ref…"
                className="w-full min-h-[42px] pl-9 pr-3 py-2 text-sm bg-white border border-[#E5E7EB] rounded-lg text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#0F4C3A]"
              />
            </label>
          </div>

          {filteredBookings.length === 0 ? (
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-10 text-center text-sm text-[#6B7280]">
              No reservations match your current filter.
            </div>
          ) : (
            <div className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden divide-y divide-[#F3F4F6]">
              {filteredBookings.map((booking) => (
                <div
                  key={booking.bookingId}
                  className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="text-xs text-[#6B7280] flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                      <span className="font-mono font-medium text-[#111827]">
                        {booking.referenceCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-semibold ${getStatusClass(booking.status)}`}>
                        {formatStatusLabel(booking.status)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{booking.roomLabel}</span>
                    </p>
                    <h3 className="text-base font-semibold text-[#111827]">
                      {booking.guestName}{' '}
                      <span className="font-normal text-[#6B7280] text-sm">
                        · {booking.guestPhone}
                      </span>
                    </h3>
                    <p className="text-xs sm:text-sm text-[#4B5563] tabular-nums">
                      {formatReadableDate(booking.checkIn)} – {formatReadableDate(booking.checkOut)}
                      <span aria-hidden="true" className="mx-2 text-[#9CA3AF]">·</span>
                      {booking.guests} pax{booking.bringPets ? ' · Pet' : ''}
                      <span aria-hidden="true" className="mx-2 text-[#9CA3AF]">·</span>
                      <span className="font-semibold text-[#111827]">
                        {formatPHP(booking.totalAmount)}
                      </span>
                      {booking.quoteRequired && (
                        <span className="text-[#B45309] ml-1">(Quote pending)</span>
                      )}
                    </p>
                    {booking.notes && (
                      <p className="text-xs text-[#6B7280]">Note: {booking.notes}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {confirmDeleteId === booking.bookingId ? (
                      <>
                        <span className="text-xs text-[#991B1B] mr-1">
                          Delete {booking.referenceCode}?
                        </span>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-3.5 py-2 min-h-[40px] text-xs font-medium text-[#374151] bg-white border border-[#E5E7EB] hover:bg-[#F3F4F6] rounded-lg cursor-pointer whitespace-nowrap"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteBooking(booking.bookingId);
                            setConfirmDeleteId(null);
                          }}
                          className="px-3.5 py-2 min-h-[40px] text-xs font-medium text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg cursor-pointer whitespace-nowrap"
                        >
                          Confirm Delete
                        </button>
                      </>
                    ) : (
                      <>
                        {booking.status === BookingStatus.PENDING && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                handleStatusChange(booking.bookingId, BookingStatus.CONFIRMED)
                              }
                              className="px-4 py-2 min-h-[40px] text-xs font-medium bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white rounded-lg cursor-pointer whitespace-nowrap"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleStatusChange(booking.bookingId, BookingStatus.CANCELLED)
                              }
                              className="px-4 py-2 min-h-[40px] text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] hover:bg-[#FEE2E2] rounded-lg cursor-pointer whitespace-nowrap"
                            >
                              Decline
                            </button>
                          </>
                        )}
                        {booking.status === BookingStatus.CONFIRMED && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                handleStatusChange(booking.bookingId, BookingStatus.COMPLETED)
                              }
                              className="px-4 py-2 min-h-[40px] text-xs font-medium bg-[#111827] hover:bg-[#374151] text-white rounded-lg cursor-pointer whitespace-nowrap"
                            >
                              Mark Completed
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleStatusChange(booking.bookingId, BookingStatus.CANCELLED)
                              }
                              className="px-4 py-2 min-h-[40px] text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] hover:bg-[#FEE2E2] rounded-lg cursor-pointer whitespace-nowrap"
                            >
                              Cancel
                            </button>
                          </>
                        )}
                        {(booking.status === BookingStatus.CANCELLED ||
                          booking.status === BookingStatus.COMPLETED) && (
                          <button
                            type="button"
                            onClick={() =>
                              handleStatusChange(booking.bookingId, BookingStatus.CONFIRMED)
                            }
                            className="px-4 py-2 min-h-[40px] text-xs font-medium text-[#374151] bg-white border border-[#E5E7EB] hover:bg-[#F3F4F6] rounded-lg cursor-pointer whitespace-nowrap"
                          >
                            Restore
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setEditingBooking(booking)}
                          aria-label={`Edit booking ${booking.referenceCode}`}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-[#111827] bg-white border border-[#E5E7EB] hover:bg-[#F3F4F6] rounded-lg cursor-pointer whitespace-nowrap"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(booking.bookingId)}
                          aria-label={`Delete booking ${booking.referenceCode}`}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-[#B91C1C] bg-white border border-[#FECACA] hover:bg-[#FEF2F2] rounded-lg cursor-pointer whitespace-nowrap"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <HostEditBookingModal
        booking={editingBooking}
        allBookings={bookings}
        onClose={() => setEditingBooking(null)}
        onSave={(updated) => onUpdateBooking(updated)}
      />
    </section>
  );
}
