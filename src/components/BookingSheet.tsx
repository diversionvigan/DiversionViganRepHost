import { Check, Minus, Plus, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  PHYSICAL_ROOMS,
  ROOM_CATEGORIES,
  getPhysicalRoomById,
} from '../data/rooms';
import { syncBookingToGoogleForm } from '../lib/googleForms';
import {
  isValidGoogleSheetsUrl,
  syncBookingToSheetWebhook,
} from '../lib/googleSheets';
import type { CreateBookingPayload } from '../lib/storage';
import type {
  BookingRecord,
  GoogleFormConfig,
  RoomCategory,
  RoomId,
  RoomLockRecord,
} from '../types/booking';
import {
  calculatePriceBreakdown,
  formatPHP,
  formatReadableDate,
  getTodayStr,
  isRoomAvailable,
} from '../utils/pricing';
import { RoomCardGallery } from './RoomCardGallery';

interface BookingSheetProps {
  open: boolean;
  initialCategory: RoomCategory | null;
  initialCheckIn: string;
  initialCheckOut: string;
  initialGuests: number;
  locks: RoomLockRecord[];
  googleFormConfig: GoogleFormConfig | null;
  sheetSyncConfigured: boolean;
  sheetViewUrl: string | null;
  onClose: () => void;
  onCreateBooking: (payload: CreateBookingPayload) => BookingRecord;
  onViewBookings: () => void;
}

export function BookingSheet({
  open,
  initialCategory,
  initialCheckIn,
  initialCheckOut,
  initialGuests,
  locks,
  googleFormConfig,
  sheetSyncConfigured,
  sheetViewUrl,
  onClose,
  onCreateBooking,
  onViewBookings,
}: BookingSheetProps) {
  const today = getTodayStr();
  const [categoryId, setCategoryId] = useState(initialCategory?.id ?? ROOM_CATEGORIES[0].id);
  const [checkIn, setCheckIn] = useState(initialCheckIn);
  const [checkOut, setCheckOut] = useState(initialCheckOut);
  const [guests, setGuests] = useState(initialGuests);
  const [selectedRoomId, setSelectedRoomId] = useState<RoomId | null>(null);
  const [bringPets, setBringPets] = useState(false);

  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingRecord | null>(null);
  const [formSyncUrl, setFormSyncUrl] = useState<string | null>(null);
  const [formSynced, setFormSynced] = useState(false);
  const [sheetSyncStatus, setSheetSyncStatus] = useState<'idle' | 'synced' | 'error'>('idle');
  const [sheetSyncMessage, setSheetSyncMessage] = useState<string | null>(null);
  const [syncedSheetUrl, setSyncedSheetUrl] = useState<string | null>(null);

  const category = useMemo(
    () => ROOM_CATEGORIES.find((c) => c.id === categoryId) ?? ROOM_CATEGORIES[0],
    [categoryId]
  );

  // Sync defaults whenever the sheet opens for a new selection
  useEffect(() => {
    if (!open) return;
    const cat = initialCategory ?? ROOM_CATEGORIES[0];
    setCategoryId(cat.id);
    setCheckIn(initialCheckIn);
    setCheckOut(initialCheckOut);
    setGuests(Math.max(1, Math.min(cat.maxPax, initialGuests)));
    setBringPets(false);
    setErrorMsg(null);
    setConfirmedBooking(null);
    setFormSyncUrl(null);
    setFormSynced(false);
    setSheetSyncStatus('idle');
    setSheetSyncMessage(null);
    setSyncedSheetUrl(null);

    const firstOpen =
      cat.roomIds.find((rid) => isRoomAvailable(rid, initialCheckIn, initialCheckOut, locks)) ??
      cat.roomIds[0];
    setSelectedRoomId(firstOpen);
  }, [open, initialCategory, initialCheckIn, initialCheckOut, initialGuests]);

  // Keep selected room valid when switching category or dates
  useEffect(() => {
    if (!category.roomIds.includes(selectedRoomId as RoomId)) {
      const firstOpen =
        category.roomIds.find((rid) => isRoomAvailable(rid, checkIn, checkOut, locks)) ??
        category.roomIds[0];
      setSelectedRoomId(firstOpen);
    }
    if (guests > category.maxPax) {
      setGuests(category.maxPax);
    }
  }, [category, selectedRoomId, checkIn, checkOut, locks, guests]);

  // Close on Escape key
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  const breakdown = useMemo(
    () => calculatePriceBreakdown(category, checkIn, checkOut, guests, 0),
    [category, checkIn, checkOut, guests]
  );

  const selectedRoomIsOpen = selectedRoomId
    ? isRoomAvailable(selectedRoomId, checkIn, checkOut, locks)
    : false;

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!selectedRoomId) {
      setErrorMsg('Please select a room number.');
      return;
    }
    if (!checkIn || !checkOut || checkOut <= checkIn) {
      setErrorMsg('Check-out date must be after check-in date.');
      return;
    }
    if (breakdown.nights < 1 || breakdown.nights > 60) {
      setErrorMsg('Stays must be between 1 and 60 nights.');
      return;
    }
    if (!selectedRoomIsOpen) {
      setErrorMsg('That room is already booked on those dates. Pick another room or date range.');
      return;
    }
    const cleanName = guestName.trim();
    const cleanPhone = guestPhone.trim();
    const cleanEmail = guestEmail.trim();
    if (cleanName.length < 2) {
      setErrorMsg('Please enter the primary guest full name.');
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

    const roomObj = getPhysicalRoomById(selectedRoomId);
    if (!roomObj) {
      setErrorMsg('Selected room could not be found.');
      return;
    }

    setSubmitting(true);
    try {
      const created = onCreateBooking({
        roomId: roomObj.id,
        roomLabel: roomObj.label,
        roomTypeId: category.id,
        roomTypeName: category.name,
        checkIn,
        checkOut,
        nights: breakdown.nights,
        weekdayNights: breakdown.weekdayNights,
        weekendNights: breakdown.weekendNights,
        guests,
        billiardsHours: 0,
        roomSubtotal: breakdown.roomSubtotal,
        billiardsTotal: 0,
        totalAmount: breakdown.roomSubtotal,
        quoteRequired: breakdown.quoteRequired,
        bringPets,
        guestName: cleanName,
        guestPhone: cleanPhone,
        guestEmail: cleanEmail,
        notes: notes.trim(),
      });
      if (googleFormConfig) {
        const syncRes = await syncBookingToGoogleForm(googleFormConfig, created);
        setFormSynced(syncRes.sent);
        setFormSyncUrl(syncRes.prefilledUrl);
      }
      if (sheetSyncConfigured) {
        const sheetRes = await syncBookingToSheetWebhook(created);
        if (sheetRes.synced) {
          setSheetSyncStatus('synced');
          setSyncedSheetUrl(sheetRes.spreadsheetUrl || sheetViewUrl || null);
          setSheetSyncMessage(
            `All reservation details were auto-synced to "${sheetRes.title || 'Google Sheets'}".`
          );
        } else if (sheetRes.configured) {
          setSheetSyncStatus('error');
          setSheetSyncMessage(
            sheetRes.error
              ? `Booking saved locally, but sheet sync failed: ${sheetRes.error}`
              : 'Booking saved locally, but sheet sync failed.'
          );
        }
      }
      setConfirmedBooking(created);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save booking request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-sheet-title"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close booking panel"
        onClick={onClose}
        className="absolute inset-0 bg-black/50 backdrop-blur-[2px] animate-fade-in cursor-pointer"
      />

      {/* Drawer (Desktop right slide-over / Mobile rounded-t-3xl bottom sheet) */}
      <div className="relative z-10 w-full md:w-[500px] max-h-[92dvh] md:max-h-full bg-white rounded-t-3xl md:rounded-none shadow-2xl flex flex-col animate-sheet-up">
        {/* Mobile drag handle */}
        <div className="md:hidden pt-3 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-[#D1D5DB]" />
        </div>

        {/* Sheet Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2
              id="booking-sheet-title"
              className="font-display text-xl font-semibold text-[#111827]"
            >
              {confirmedBooking ? 'Reservation Request Sent' : 'Reserve Your Stay'}
            </h2>
            {!confirmedBooking && (
              <p className="text-xs text-[#6B7280] mt-0.5">
                {category.name} · {category.capacityLabel}
              </p>
            )}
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

        {/* Sheet Body */}
        {confirmedBooking ? (
          <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-8">
            <div className="w-12 h-12 rounded-full bg-[#EDF5F2] text-[#0F4C3A] flex items-center justify-center mb-5">
              <Check className="w-6 h-6" strokeWidth={2.2} />
            </div>
            <h3 className="font-display text-2xl font-semibold text-[#111827]">
              We&apos;ve held {confirmedBooking.roomLabel} for review.
            </h3>
            <p className="mt-2 text-sm text-[#4B5563] leading-relaxed">
              Your booking request is saved as pending. The host will confirm your reservation and coordinate payment details directly via your phone or email.
            </p>

            <div className="mt-6 bg-[#F8F9FA] border border-[#E5E7EB] rounded-2xl p-5 space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-[#6B7280]">Reference</span>
                <span className="font-mono font-semibold text-[#111827] tabular-nums">
                  {confirmedBooking.referenceCode}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#6B7280]">Room</span>
                <span className="font-medium text-[#111827]">
                  {confirmedBooking.roomLabel} ({confirmedBooking.roomTypeName})
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#6B7280]">Stay</span>
                <span className="font-medium text-[#111827] tabular-nums text-right">
                  {formatReadableDate(confirmedBooking.checkIn)} – {formatReadableDate(confirmedBooking.checkOut)}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#6B7280]">Guests</span>
                <span className="font-medium text-[#111827] tabular-nums">
                  {confirmedBooking.guests} pax{confirmedBooking.bringPets ? ' · With pet' : ''}
                </span>
              </div>
              <div className="pt-3 border-t border-[#E5E7EB] flex justify-between gap-4 items-baseline">
                <span className="font-medium text-[#111827]">
                  {confirmedBooking.quoteRequired ? 'Estimated total (base rate)' : 'Estimated total'}
                </span>
                <span className="text-lg font-semibold text-[#0F4C3A] tabular-nums">
                  {formatPHP(confirmedBooking.totalAmount)}
                </span>
              </div>
            </div>

            {sheetSyncStatus === 'synced' && sheetSyncMessage && (
              <p className="mt-4 text-xs text-[#0F4C3A]">{sheetSyncMessage}</p>
            )}

            {sheetSyncStatus === 'error' && sheetSyncMessage && (
              <p className="mt-4 text-xs text-[#B45309]">{sheetSyncMessage}</p>
            )}

            {sheetSyncStatus === 'synced' &&
              syncedSheetUrl &&
              isValidGoogleSheetsUrl(syncedSheetUrl) && (
                <a
                  href={syncedSheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center justify-center w-full min-h-[42px] px-4 py-2 text-xs font-medium text-[#0F4C3A] bg-[#EDF5F2] hover:bg-[#dcebe5] rounded-xl transition-colors"
                >
                  Open Reservations Google Sheet
                </a>
              )}

            {formSynced && (
              <p className="mt-4 text-xs text-[#0F4C3A]">
                Guest details have been sent to Diversion Transient&apos;s Google Form.
              </p>
            )}

            {formSyncUrl && (
              <a
                href={formSyncUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center justify-center w-full min-h-[42px] px-4 py-2 text-xs font-medium text-[#0F4C3A] bg-[#EDF5F2] hover:bg-[#dcebe5] rounded-xl transition-colors"
              >
                Open Pre-filled Google Form
              </a>
            )}

            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onViewBookings();
                }}
                className="flex-1 min-h-[46px] px-5 py-2.5 bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white text-sm font-medium rounded-xl transition-colors cursor-pointer"
              >
                View My Bookings
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex-1 min-h-[46px] px-5 py-2.5 bg-white border border-[#E5E7EB] hover:bg-[#F8F9FA] text-[#111827] text-sm font-medium rounded-xl transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-6">
              {category.gallery && category.gallery.length > 1 && (
                <div className="rounded-2xl overflow-hidden border border-[#E5E7EB]">
                  <RoomCardGallery
                    key={category.id}
                    images={category.gallery}
                    alts={category.galleryAlts ?? []}
                    fallbackLabel={category.name}
                    aspectClass="aspect-[16/10]"
                  />
                </div>
              )}

              {/* Room Type Selector */}
              <div>
                <label className="block text-xs font-medium text-[#4B5563] mb-1.5">
                  Room Type
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value as RoomCategory['id'])}
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#0F4C3A]"
                >
                  {ROOM_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.roomsSummary} · {c.capacityLabel})
                    </option>
                  ))}
                </select>
              </div>

              {/* Physical Room Unit Picker */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-[#4B5563]">
                    Select Room Number
                  </span>
                  <span className="text-xs text-[#6B7280]">
                    Availability reflects selected dates
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {category.roomIds.map((rid) => {
                    const room = PHYSICAL_ROOMS.find((r) => r.id === rid);
                    if (!room) return null;
                    const available = isRoomAvailable(rid, checkIn, checkOut, locks);
                    const active = selectedRoomId === rid;
                    return (
                      <button
                        key={rid}
                        type="button"
                        onClick={() => setSelectedRoomId(rid)}
                        className={`min-h-[48px] px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                          active
                            ? available
                              ? 'border-[#0F4C3A] bg-[#EDF5F2] text-[#0F4C3A]'
                              : 'border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]'
                            : available
                            ? 'border-[#E5E7EB] bg-white text-[#111827] hover:border-[#9CA3AF]'
                            : 'border-[#E5E7EB] bg-[#F8F9FA] text-[#9CA3AF]'
                        }`}
                      >
                        <div className="text-sm font-semibold whitespace-nowrap">{room.label}</div>
                        <div className="text-[11px] leading-tight">
                          {available ? 'Available' : 'Booked'}
                        </div>
                      </button>
                    );
                  })}
                </div>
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
                    min={today}
                    onChange={(e) => setCheckIn(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 text-sm bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl text-[#111827] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F4C3A]"
                    required
                  />
                </label>
                <label className="block">
                  <span className="block text-xs font-medium text-[#4B5563] mb-1.5">
                    Check-out
                  </span>
                  <input
                    type="date"
                    value={checkOut}
                    min={checkIn || today}
                    onChange={(e) => setCheckOut(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 text-sm bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl text-[#111827] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F4C3A]"
                    required
                  />
                </label>
              </div>

              {/* Guests & Billiards Steppers */}
              <div className="divide-y divide-[#F3F4F6] border-y border-[#F3F4F6]">
                <div className="py-3.5 flex items-center justify-between gap-4">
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

                <label className="py-3.5 flex items-center justify-between gap-4 cursor-pointer">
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

              {/* Rate Breakdown */}
              <div className="bg-[#F8F9FA] rounded-2xl p-4 space-y-2 text-sm">
                <div className="text-xs font-semibold text-[#111827] mb-1">
                  Rate Breakdown
                </div>
                {breakdown.nights === 0 ? (
                  <p className="text-xs text-[#6B7280]">Select valid check-in and check-out dates to see your total.</p>
                ) : (
                  <>
                    {breakdown.weekdayNights > 0 && breakdown.weekdayRate !== null && (
                      <div className="flex justify-between text-[#4B5563]">
                        <span>
                          {breakdown.weekdayNights} weekday{' '}
                          {breakdown.weekdayNights === 1 ? 'night' : 'nights'} (Mon–Thu × {formatPHP(breakdown.weekdayRate)})
                        </span>
                        <span className="tabular-nums font-medium text-[#111827]">
                          {formatPHP(breakdown.weekdayNights * breakdown.weekdayRate)}
                        </span>
                      </div>
                    )}
                    {breakdown.weekendNights > 0 && breakdown.weekendRate !== null && (
                      <div className="flex justify-between text-[#4B5563]">
                        <span>
                          {breakdown.weekendNights} weekend{' '}
                          {breakdown.weekendNights === 1 ? 'night' : 'nights'} (Fri–Sun × {formatPHP(breakdown.weekendRate)})
                        </span>
                        <span className="tabular-nums font-medium text-[#111827]">
                          {formatPHP(breakdown.weekendNights * breakdown.weekendRate)}
                        </span>
                      </div>
                    )}
                    <div className="pt-2.5 mt-1 border-t border-[#E5E7EB] flex justify-between items-baseline">
                      <span className="font-semibold text-[#111827]">
                        {breakdown.quoteRequired
                          ? `Estimated Total (${category.pricedMaxPax}-pax base)`
                          : 'Estimated Total'}
                      </span>
                      <span className="text-lg font-semibold text-[#0F4C3A] tabular-nums">
                        {formatPHP(breakdown.totalAmount)}
                      </span>
                    </div>
                    {breakdown.quoteRequired && (
                      <p className="text-xs text-[#B45309] pt-1">
                        Rates are listed up to {category.pricedMaxPax} pax. The host will confirm the final rate for additional guests.
                      </p>
                    )}
                  </>
                )}
              </div>

              {/* Guest Details */}
              <div className="space-y-3.5">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#111827]">Guest Details</h3>
                  {sheetSyncConfigured ? (
                    <span className="text-[11px] text-[#0F4C3A]">
                      Auto-syncs to Google Sheet
                    </span>
                  ) : (
                    googleFormConfig && (
                      <span className="text-[11px] text-[#0F4C3A]">
                        Syncs to Google Form
                      </span>
                    )
                  )}
                </div>
                <label className="block">
                  <span className="block text-xs font-medium text-[#4B5563] mb-1">
                    Full Name
                  </span>
                  <input
                    type="text"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="e.g. Maria Santos"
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
                      placeholder="0917 000 0000"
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
                      placeholder="you@example.com"
                      maxLength={120}
                      required
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border border-[#E5E7EB] rounded-xl text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#0F4C3A]"
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="block text-xs font-medium text-[#4B5563] mb-1">
                    Arrival Time or Requests (optional)
                  </span>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Estimated check-in time, parking note, pet details, etc."
                    rows={2}
                    maxLength={400}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E5E7EB] rounded-xl text-[#111827] resize-none focus:outline-none focus:ring-2 focus:ring-[#0F4C3A]"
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

            {/* Sticky Submit Footer */}
            <div className="px-5 sm:px-6 py-4 border-t border-[#E5E7EB] bg-white pb-safe shrink-0">
              <button
                type="submit"
                disabled={submitting || !selectedRoomIsOpen || breakdown.nights === 0}
                className="w-full min-h-[48px] px-5 py-3 bg-[#0F4C3A] hover:bg-[#0B3A2C] active:scale-[0.98] disabled:bg-[#9CA3AF] text-white text-sm font-semibold rounded-xl transition-all cursor-pointer disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {submitting ? (
                  'Submitting Request…'
                ) : (
                  <>
                    <span>Confirm Booking Request</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatPHP(breakdown.totalAmount)}</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
