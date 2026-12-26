import { Cloud, LogOut } from 'lucide-react';
import { useState } from 'react';
import { BookingStatus, type BookingRecord } from '../types/booking';
import { formatPHP, formatReadableDate, formatStatusLabel } from '../utils/pricing';
import { useFirebaseAuth } from './FirebaseProvider';

interface MyBookingsViewProps {
  bookings: BookingRecord[];
  onUpdateBookingStatus: (bookingId: string, nextStatus: BookingStatus) => void;
  onStartBooking: () => void;
}

function getStatusTextClass(status: BookingStatus): string {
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

export function MyBookingsView({
  bookings,
  onUpdateBookingStatus,
  onStartBooking,
}: MyBookingsViewProps) {
  const { user, authReady, authBusy, authError, signInWithGoogle, signOutUser } =
    useFirebaseAuth();
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);

  const handleCancelBooking = (bookingId: string) => {
    onUpdateBookingStatus(bookingId, BookingStatus.CANCELLED);
    setConfirmCancelId(null);
  };

  return (
    <section className="py-10 md:py-16 min-h-[70vh]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="pb-6 border-b border-[#E5E7EB] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl md:text-4xl font-semibold tracking-tight text-[#111827]">
              My Bookings
            </h1>
            <p className="mt-1.5 text-sm text-[#4B5563]">
              {user
                ? `Synced with your Google account (${user.email}) and saved locally.`
                : 'Track pending requests, confirmed rooms, and stay summaries. Sign in with Google to sync across devices.'}
            </p>
          </div>

          {authReady && (
            <div className="shrink-0">
              {user ? (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void signOutUser()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-[#374151] bg-white border border-[#E5E7EB] hover:bg-[#F3F4F6] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void signInWithGoogle()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-medium text-[#0F4C3A] bg-[#EDF5F2] hover:bg-[#dcebe5] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Cloud className="w-3.5 h-3.5" />
                  <span>{authBusy ? 'Signing in…' : 'Sync with Google'}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {authError && (
          <div
            role="alert"
            className="mt-4 p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs sm:text-sm text-[#991B1B]"
          >
            {authError}
          </div>
        )}

        {bookings.length === 0 ? (
          <div className="mt-8 bg-white border border-[#E5E7EB] rounded-2xl p-8 sm:p-12 text-center">
            <h2 className="font-display text-2xl font-semibold text-[#111827]">
              No bookings yet
            </h2>
            <p className="mt-2 text-sm text-[#4B5563]">
              Pick your dates and room type to send your first reservation request.
            </p>
            <button
              type="button"
              onClick={onStartBooking}
              className="mt-6 min-h-[46px] px-6 py-2.5 bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white text-sm font-medium rounded-xl transition-colors cursor-pointer"
            >
              Book a Room
            </button>
          </div>
        ) : (
          <div className="mt-8 space-y-5">
            {bookings.map((booking) => (
              <article
                key={booking.bookingId}
                className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-6"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#F3F4F6]">
                  <div>
                    <p className="text-xs text-[#6B7280] flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                      <span className="font-mono font-medium text-[#111827]">
                        {booking.referenceCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-semibold ${getStatusTextClass(booking.status)}`}>
                        {formatStatusLabel(booking.status)}
                      </span>
                    </p>
                    <h2 className="mt-1 font-display text-xl font-semibold text-[#111827]">
                      {booking.roomLabel} — {booking.roomTypeName}
                    </h2>
                  </div>
                  <div className="sm:text-right">
                    <p className="text-lg font-semibold text-[#111827] tabular-nums">
                      {formatPHP(booking.totalAmount)}
                    </p>
                    <p className="text-xs text-[#6B7280]">
                      {booking.quoteRequired ? 'Base rate · Quote pending' : 'Estimated total'}
                    </p>
                  </div>
                </div>

                <dl className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                  <div>
                    <dt className="text-xs text-[#6B7280]">Check-in</dt>
                    <dd className="mt-0.5 font-medium text-[#111827] tabular-nums">
                      {formatReadableDate(booking.checkIn)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#6B7280]">Check-out</dt>
                    <dd className="mt-0.5 font-medium text-[#111827] tabular-nums">
                      {formatReadableDate(booking.checkOut)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#6B7280]">Guests</dt>
                    <dd className="mt-0.5 font-medium text-[#111827] tabular-nums">
                      {booking.guests} pax{booking.bringPets ? ' · Pet' : ''}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#6B7280]">Nights</dt>
                    <dd className="mt-0.5 font-medium text-[#111827] tabular-nums">
                      {booking.nights} ({booking.weekdayNights} wkdy / {booking.weekendNights} wknd)
                    </dd>
                  </div>
                </dl>

                {booking.notes && (
                  <div className="mt-4 pt-3 border-t border-[#F3F4F6] text-xs text-[#4B5563]">
                    <p>Notes: {booking.notes}</p>
                  </div>
                )}

                {booking.status === BookingStatus.PENDING && (
                  <div className="mt-4 pt-4 border-t border-[#F3F4F6] flex flex-wrap items-center justify-end gap-3">
                    {confirmCancelId === booking.bookingId ? (
                      <>
                        <span className="text-xs text-[#4B5563] mr-auto">
                          Cancel this pending booking request?
                        </span>
                        <button
                          type="button"
                          onClick={() => setConfirmCancelId(null)}
                          className="px-4 py-2 min-h-[40px] text-xs font-medium text-[#374151] bg-white border border-[#E5E7EB] hover:bg-[#F3F4F6] rounded-lg cursor-pointer"
                        >
                          Keep Booking
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCancelBooking(booking.bookingId)}
                          className="px-4 py-2 min-h-[40px] text-xs font-medium text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg cursor-pointer"
                        >
                          Confirm Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmCancelId(booking.bookingId)}
                        className="px-4 py-2 min-h-[40px] text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] hover:bg-[#FEE2E2] rounded-lg transition-colors cursor-pointer"
                      >
                        Cancel Request
                      </button>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
