import { Minus, Plus, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  PHYSICAL_ROOMS,
  ROOM_CATEGORIES,
  getPhysicalRoomById,
} from '../data/rooms';
import {
  BookingStatus,
  type BookingRecord,
  type RoomCategory,
  type RoomId,
} from '../types/booking';
import {
  calculatePriceBreakdown,
  datesOverlap,
  formatPHP,
} from '../utils/pricing';

interface HostEditBookingModalProps {
  booking: BookingRecord | null;
  allBookings: BookingRecord[];
  onClose: () => void;
  onSave: (updated: BookingRecord) => void;
}

export function HostEditBookingModal({
  booking,
  allBookings,
  onClose,
  onSave,
}: HostEditBookingModalProps) {
  const [status, setStatus] = useState<BookingStatus>(BookingStatus.PENDING);
  const [roomTypeId, setRoomTypeId] = useState<RoomCategory['id']>(ROOM_CATEGORIES[0].id);
  const [roomId, setRoomId] = useState<RoomId>('room-0');
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [guests, setGuests] = useState(1);
  const [bringPets, setBringPets] = useState(false);
  const [customTotal, setCustomTotal] = useState('');
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!booking) return;
    setStatus(booking.status);
    setRoomTypeId(booking.roomTypeId);
    setRoomId(booking.roomId);
    setCheckIn(booking.checkIn);
    setCheckOut(booking.checkOut);
    setGuests(booking.guests);
    setBringPets(booking.bringPets);
    setCustomTotal(String(booking.totalAmount));
    setGuestName(booking.guestName);
    setGuestPhone(booking.guestPhone);
    setGuestEmail(booking.guestEmail);
    setNotes(booking.notes || '');
    setErrorMsg(null);
  }, [booking]);

  useEffect(() => {
    if (!booking) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [booking, onClose]);

  const category = useMemo(
    () => ROOM_CATEGORIES.find((c) => c.id === roomTypeId) ?? ROOM_CATEGORIES[0],
    [roomTypeId]
  );

  // Keep selected room & guest count valid when category changes
  useEffect(() => {
    if (!booking) return;
    if (!category.roomIds.includes(roomId)) {
      setRoomId(category.roomIds[0]);
    }
    if (guests > category.maxPax) {
      setGuests(category.maxPax);
    }
  }, [booking, category, roomId, guests]);

  const breakdown = useMemo(
    () => calculatePriceBreakdown(category, checkIn, checkOut, guests, 0),
    [category, checkIn, checkOut, guests]
  );

  if (!booking) return null;

  const handleUseCalculatedRate = () => {
    setCustomTotal(String(breakdown.roomSubtotal));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!checkIn || !checkOut || checkOut <= checkIn) {
      setErrorMsg('Check-out date must be after check-in date.');
      return;
    }
    if (breakdown.nights < 1 || breakdown.nights > 60) {
      setErrorMsg('Stays must be between 1 and 60 nights.');
      return;
    }

    const cleanName = guestName.trim();
    const cleanPhone = guestPhone.trim();
    const cleanEmail = guestEmail.trim();
    if (cleanName.length < 2) {
      setErrorMsg('Please enter the guest full name.');
      return;
    }
    if (cleanPhone.length < 7) {
      setErrorMsg('Please enter a valid contact phone number.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    const parsedTotal = customTotal.trim() === '' ? breakdown.roomSubtotal : Number(customTotal);
    if (!Number.isFinite(parsedTotal) || parsedTotal < 0) {
      setErrorMsg('Total amount must be a valid non-negative number.');
      return;
    }

    // Check overlap with other active bookings if this booking holds a room
    if (status === BookingStatus.PENDING || status === BookingStatus.CONFIRMED) {
      const conflict = allBookings.find(
        (other) =>
          other.bookingId !== booking.bookingId &&
          (other.status === BookingStatus.PENDING || other.status === BookingStatus.CONFIRMED) &&
          other.roomId === roomId &&
          datesOverlap(checkIn, checkOut, other.checkIn, other.checkOut)
      );
      if (conflict) {
        setErrorMsg(
          `Conflicts with ${conflict.referenceCode} (${conflict.guestName}, ${conflict.checkIn} – ${conflict.checkOut}). Pick another room or dates.`
        );
        return;
      }
    }

    const roomObj = getPhysicalRoomById(roomId);
    const updated: BookingRecord = {
      ...booking,
      status,
      roomTypeId: category.id,
      roomTypeName: category.name,
      roomId: roomObj?.id ?? roomId,
      roomLabel: roomObj?.label ?? booking.roomLabel,
      checkIn,
      checkOut,
      nights: breakdown.nights,
      weekdayNights: breakdown.weekdayNights,
      weekendNights: breakdown.weekendNights,
      guests,
      bringPets,
      roomSubtotal: breakdown.roomSubtotal,
      totalAmount: Math.floor(parsedTotal),
      quoteRequired:
        breakdown.quoteRequired && Math.floor(parsedTotal) === breakdown.roomSubtotal,
      guestName: cleanName.slice(0, 100),
      guestPhone: cleanPhone.slice(0, 24),
      guestEmail: cleanEmail.slice(0, 120),
      notes: notes.trim().slice(0, 400),
      updatedAt: new Date().toISOString(),
    };

    onSave(updated);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-booking-title"
    >
      <button
        type="button"
        aria-label="Close edit panel"
        onClick={onClose}
        className="absolute inset-0 bg-black/50 backdrop-blur-[2px] animate-fade-in cursor-pointer"
      />

      <div className="relative z-10 w-full md:w-[500px] max-h-[92dvh] md:max-h-full bg-white rounded-t-3xl md:rounded-none shadow-2xl flex flex-col animate-sheet-up">
        <div className="md:hidden pt-3 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-[#D1D5DB]" />
        </div>

        <div className="px-5 sm:px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2
              id="edit-booking-title"
              className="font-display text-xl font-semibold text-[#111827]"
            >
              Edit Reservation
            </h2>
            <p className="text-xs text-[#6B7280] mt-0.5 font-mono">
              {booking.referenceCode}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] rounded-full transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
            {/* Status */}
            <label className="block">
              <span className="block text-xs font-medium text-[#4B5563] mb-1.5">
                Reservation Status
              </span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as BookingStatus)}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#0F4C3A]"
              >
                <option value={BookingStatus.PENDING}>Pending</option>
                <option value={BookingStatus.CONFIRMED}>Confirmed</option>
                <option value={BookingStatus.COMPLETED}>Completed</option>
                <option value={BookingStatus.CANCELLED}>Cancelled</option>
              </select>
            </label>

            {/* Room Type & Physical Room */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="block text-xs font-medium text-[#4B5563] mb-1.5">
                  Room Type
                </span>
                <select
                  value={roomTypeId}
                  onChange={(e) => setRoomTypeId(e.target.value as RoomCategory['id'])}
                  className="w-full min-h-[44px] px-3 py-2 text-sm bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#0F4C3A]"
                >
                  {ROOM_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-[#4B5563] mb-1.5">
                  Room Number
                </span>
                <select
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value as RoomId)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#0F4C3A]"
                >
                  {category.roomIds.map((rid) => {
                    const room = PHYSICAL_ROOMS.find((r) => r.id === rid);
                    return room ? (
                      <option key={rid} value={rid}>
                        {room.label}
                      </option>
                    ) : null;
                  })}
                </select>
              </label>
            </div>

            {/* Dates */}
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="block text-xs font-medium text-[#4B5563] mb-1.5">
                  Check-in
                </span>
                <input
                  type="date"
                  value={checkIn}
                  onChange={(e) => setCheckIn(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-3 py-2 text-sm bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl text-[#111827] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F4C3A]"
                />
              </label>
              <label className="block">
                <span className="block text-xs font-medium text-[#4B5563] mb-1.5">
                  Check-out
                </span>
                <input
                  type="date"
                  value={checkOut}
                  min={checkIn || undefined}
                  onChange={(e) => setCheckOut(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-3 py-2 text-sm bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl text-[#111827] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F4C3A]"
                />
              </label>
            </div>

            {/* Guests & Pet */}
            <div className="divide-y divide-[#F3F4F6] border-y border-[#F3F4F6]">
              <div className="py-3 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-[#111827]">Guests (pax)</div>
                  <div className="text-xs text-[#6B7280]">Up to {category.maxPax} guests</div>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setGuests((g) => Math.max(1, g - 1))}
                    disabled={guests <= 1}
                    aria-label="Decrease guests"
                    className="w-10 h-10 rounded-full border border-[#E5E7EB] flex items-center justify-center text-[#111827] hover:bg-[#F3F4F6] disabled:opacity-40 cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-6 text-center text-sm font-semibold tabular-nums">
                    {guests}
                  </span>
                  <button
                    type="button"
                    onClick={() => setGuests((g) => Math.min(category.maxPax, g + 1))}
                    disabled={guests >= category.maxPax}
                    aria-label="Increase guests"
                    className="w-10 h-10 rounded-full border border-[#E5E7EB] flex items-center justify-center text-[#111827] hover:bg-[#F3F4F6] disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <label className="py-3 flex items-center justify-between gap-4 cursor-pointer">
                <div>
                  <div className="text-sm font-medium text-[#111827]">Bringing a pet</div>
                  <div className="text-xs text-[#6B7280]">Pets are allowed on the property</div>
                </div>
                <input
                  type="checkbox"
                  checked={bringPets}
                  onChange={(e) => setBringPets(e.target.checked)}
                  className="w-5 h-5 accent-[#0F4C3A] rounded cursor-pointer"
                />
              </label>
            </div>

            {/* Total Rate */}
            <div className="bg-[#F8F9FA] rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#4B5563]">
                  Total Amount (PHP)
                </span>
                {breakdown.nights > 0 && (
                  <button
                    type="button"
                    onClick={handleUseCalculatedRate}
                    className="text-[11px] font-medium text-[#0F4C3A] hover:underline cursor-pointer"
                  >
                    Use calculated: {formatPHP(breakdown.roomSubtotal)}
                  </button>
                )}
              </div>
              <input
                type="number"
                min={0}
                step={1}
                value={customTotal}
                onChange={(e) => setCustomTotal(e.target.value)}
                required
                className="w-full min-h-[42px] px-3 py-2 text-sm bg-white border border-[#E5E7EB] rounded-xl text-[#111827] tabular-nums font-semibold focus:outline-none focus:ring-2 focus:ring-[#0F4C3A]"
              />
              {breakdown.nights > 0 && (
                <p className="text-[11px] text-[#6B7280] tabular-nums">
                  {breakdown.nights} night{breakdown.nights === 1 ? '' : 's'} ({breakdown.weekdayNights} wkdy / {breakdown.weekendNights} wknd)
                  {breakdown.quoteRequired ? ' · Extra-guest quote tier' : ''}
                </p>
              )}
            </div>

            {/* Guest Info */}
            <div className="space-y-3">
              <label className="block">
                <span className="block text-xs font-medium text-[#4B5563] mb-1">
                  Full Name
                </span>
                <input
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  maxLength={100}
                  required
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border border-[#E5E7EB] rounded-xl text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#0F4C3A]"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="block text-xs font-medium text-[#4B5563] mb-1">
                    Mobile Number
                  </span>
                  <input
                    type="tel"
                    value={guestPhone}
                    onChange={(e) => setGuestPhone(e.target.value)}
                    maxLength={24}
                    required
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border border-[#E5E7EB] rounded-xl text-[#111827] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F4C3A]"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs font-medium text-[#4B5563] mb-1">
                    Email Address
                  </span>
                  <input
                    type="email"
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    maxLength={120}
                    required
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border border-[#E5E7EB] rounded-xl text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#0F4C3A]"
                  />
                </label>
              </div>

              <label className="block">
                <span className="block text-xs font-medium text-[#4B5563] mb-1">
                  Notes / Arrival Time
                </span>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  maxLength={400}
                  className="w-full px-3.5 py-2 text-sm bg-white border border-[#E5E7EB] rounded-xl text-[#111827] resize-none focus:outline-none focus:ring-2 focus:ring-[#0F4C3A]"
                />
              </label>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs sm:text-sm text-[#991B1B]"
              >
                {errorMsg}
              </div>
            )}
          </div>

          <div className="px-5 sm:px-6 py-4 border-t border-[#E5E7EB] bg-white pb-safe shrink-0 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[46px] px-4 py-2.5 bg-white border border-[#E5E7EB] hover:bg-[#F8F9FA] text-[#111827] text-sm font-medium rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 min-h-[46px] px-4 py-2.5 bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
            >
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
