import { ArrowRight, CalendarDays, ExternalLink, MapPin, Phone, Users } from 'lucide-react';
import { useState } from 'react';
import { AMENITIES, HERO_IMAGE, ROOM_CATEGORIES } from '../data/rooms';
import type { RoomCategory, RoomLockRecord } from '../types/booking';
import { formatPHP, getRateForPax, getTodayStr, isRoomAvailable } from '../utils/pricing';
import { RoomCardGallery } from './RoomCardGallery';
import { SmartImage } from './SmartImage';

const PROPERTY_ADDRESS =
  'H98V+J7 Diversion Vigan Transient & Private Villa, Vigan City, Ilocos Sur';
const PROPERTY_PHONE = '099977660222';
const GOOGLE_MAPS_URL = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
  PROPERTY_ADDRESS
)}`;

interface RoomsViewProps {
  checkIn: string;
  checkOut: string;
  guestFilter: number;
  locks: RoomLockRecord[];
  onCheckInChange: (value: string) => void;
  onCheckOutChange: (value: string) => void;
  onGuestFilterChange: (value: number) => void;
  onSelectRoomCategory: (category: RoomCategory) => void;
}

type CategoryFilter = 'all' | 'small' | 'family' | 'group';

export function RoomsView({
  checkIn,
  checkOut,
  guestFilter,
  locks,
  onCheckInChange,
  onCheckOutChange,
  onGuestFilterChange,
  onSelectRoomCategory,
}: RoomsViewProps) {
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const today = getTodayStr();

  const visibleCategories = ROOM_CATEGORIES.filter((cat) => {
    if (guestFilter > cat.maxPax) return false;
    if (filter === 'small') return cat.maxPax <= 3;
    if (filter === 'family') return cat.maxPax >= 4 && cat.maxPax <= 8;
    if (filter === 'group') return cat.maxPax >= 8;
    return true;
  });

  const scrollToRooms = () => {
    const el = document.getElementById('rooms-collection');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="bg-[#F8F9FA]">
      {/* Section 1: Architectural Hero + Inline Availability Bar */}
      <section className="relative bg-white border-b border-[#E5E7EB]">
        <div className="relative h-[420px] sm:h-[460px] lg:h-[520px] w-full overflow-hidden">
          <SmartImage
            src={HERO_IMAGE}
            alt="Diversion Transient House in Vigan City at dusk showing lighted rooms, wide parking area, and pet-friendly grounds"
            fallbackLabel="Diversion Transient House"
            eager
            className="w-full h-full object-cover object-[50%_40%]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-black/15" />

          <div className="absolute inset-0 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col justify-end pb-10 sm:pb-14">
            <p className="text-xs sm:text-sm font-medium tracking-wide text-white/85 mb-2">
              Air-conditioned rooms · Wide parking · Pet-friendly
            </p>
            <h1 className="font-display text-3xl sm:text-5xl lg:text-[3.5rem] font-semibold tracking-tight text-white leading-[1.08] max-w-2xl text-balance">
              Rest easy between every mile.
            </h1>
            <p className="mt-3 text-sm sm:text-base text-white/90 max-w-xl leading-relaxed">
              Modern transient rooms for solo travelers, families, and groups up to 10 guests — up to 3 Minutes to Calle Crisologo
            </p>
          </div>
        </div>

        {/* Full-width Availability Bar below hero split */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              scrollToRooms();
            }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 items-end"
          >
            <label className="block">
              <span className="flex items-center gap-1.5 text-xs font-medium text-[#4B5563] mb-1.5">
                <CalendarDays className="w-3.5 h-3.5 text-[#6B7280]" />
                Check-in
              </span>
              <input
                type="date"
                value={checkIn}
                min={today}
                onChange={(e) => onCheckInChange(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg text-[#111827] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F4C3A] focus:border-transparent"
              />
            </label>

            <label className="block">
              <span className="flex items-center gap-1.5 text-xs font-medium text-[#4B5563] mb-1.5">
                <CalendarDays className="w-3.5 h-3.5 text-[#6B7280]" />
                Check-out
              </span>
              <input
                type="date"
                value={checkOut}
                min={checkIn || today}
                onChange={(e) => onCheckOutChange(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg text-[#111827] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F4C3A] focus:border-transparent"
              />
            </label>

            <label className="block">
              <span className="flex items-center gap-1.5 text-xs font-medium text-[#4B5563] mb-1.5">
                <Users className="w-3.5 h-3.5 text-[#6B7280]" />
                Guests (pax)
              </span>
              <select
                value={guestFilter}
                onChange={(e) => onGuestFilterChange(Number(e.target.value))}
                className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg text-[#111827] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F4C3A] focus:border-transparent"
              >
                {Array.from({ length: 20 }, (_, i) => i + 1).map((num) => (
                  <option key={num} value={num}>
                    {num} {num === 1 ? 'guest' : 'guests'}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="submit"
              className="min-h-[44px] px-5 py-2.5 bg-[#0F4C3A] hover:bg-[#0B3A2C] active:scale-[0.98] text-white text-sm font-medium rounded-lg transition-all flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#0F4C3A]"
            >
              <span>Check Availability</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </section>

      {/* Section 2: Room Collection Grid */}
      <section id="rooms-collection" className="py-12 md:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-[#E5E7EB]">
            <div>
              <h2 className="font-display text-2xl md:text-3xl font-semibold tracking-tight text-[#111827]">
                Choose Your Room
              </h2>
              <p className="mt-1.5 text-sm text-[#4B5563]">
                Showing rooms suited for <span className="font-medium text-[#111827] tabular-nums">{guestFilter} pax</span>
                {checkIn && checkOut && checkOut > checkIn && (
                  <>
                    <span aria-hidden="true" className="mx-2 text-[#9CA3AF]">·</span>
                    <span className="tabular-nums">{checkIn} to {checkOut}</span>
                  </>
                )}
              </p>
            </div>

            {/* Interactive filter controls (segmented tabs) */}
            <div className="flex items-center gap-1 p-1 bg-[#EFEFEF] rounded-lg overflow-x-auto max-w-full shrink-0">
              {(
                [
                  { id: 'all', label: 'All Rooms' },
                  { id: 'small', label: '1–3 Pax' },
                  { id: 'family', label: 'Family' },
                  { id: 'group', label: '8–20 Pax' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3.5 py-2 min-h-[38px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    filter === tab.id
                      ? 'bg-white text-[#111827] shadow-xs'
                      : 'text-[#4B5563] hover:text-[#111827]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {visibleCategories.length === 0 ? (
            <div className="py-16 text-center bg-white border border-[#E5E7EB] rounded-2xl mt-8">
              <p className="text-base font-medium text-[#111827]">
                No rooms match that filter for {guestFilter} guests.
              </p>
              <p className="mt-1 text-sm text-[#6B7280]">
                Try switching back to All Rooms or reducing the guest count.
              </p>
              <button
                type="button"
                onClick={() => {
                  setFilter('all');
                  onGuestFilterChange(2);
                }}
                className="mt-5 px-5 py-2.5 min-h-[44px] text-sm font-medium bg-[#0F4C3A] text-white rounded-lg hover:bg-[#0B3A2C] transition-colors cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
              {visibleCategories.map((category) => {
                const availableCount = category.roomIds.filter((rid) =>
                  isRoomAvailable(rid, checkIn, checkOut, locks)
                ).length;
                const paxRate = getRateForPax(category, Math.min(guestFilter, category.maxPax));
                const showRate = paxRate.weekday ?? category.startingWeekday;
                const showWeekend = paxRate.weekend ?? category.startingWeekend;

                return (
                  <article
                    key={category.id}
                    className="group bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
                  >
                    <RoomCardGallery
                      images={category.gallery && category.gallery.length > 0 ? category.gallery : [category.image]}
                      alts={category.galleryAlts && category.galleryAlts.length > 0 ? category.galleryAlts : [category.imageAlt]}
                      fallbackLabel={category.name}
                      onImageClick={() => onSelectRoomCategory(category)}
                    />

                    <div className="p-5 sm:p-6 flex flex-col flex-1">
                      <p className="text-xs text-[#6B7280] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>{category.roomsSummary}</span>
                        <span aria-hidden="true">·</span>
                        <span>{category.capacityLabel}</span>
                      </p>

                      <h3 className="mt-1.5 font-display text-xl font-semibold text-[#111827]">
                        {category.name}
                      </h3>

                      <p className="mt-2 text-sm text-[#4B5563] leading-relaxed line-clamp-2">
                        {category.description}
                      </p>

                      <div className="mt-5 pt-4 border-t border-[#F3F4F6] flex items-end justify-between gap-4 mt-auto">
                        <div>
                          <p className="text-xs text-[#6B7280]">
                            Mon–Thu · Fri–Sun ({Math.min(guestFilter, category.maxPax)} pax)
                          </p>
                          <p className="mt-0.5 text-base font-semibold text-[#111827] tabular-nums">
                            <span>{formatPHP(showRate)}</span>
                            <span className="text-[#9CA3AF] font-normal mx-1.5">/</span>
                            <span className="text-[#0F4C3A]">{formatPHP(showWeekend)}</span>
                          </p>
                          {paxRate.quoteRequired && (
                            <p className="text-[11px] text-[#B45309] mt-0.5">
                              {category.pricedMaxPax}-pax base · Extra pax confirmed by host
                            </p>
                          )}
                        </div>

                        <div className="text-right shrink-0">
                          <p
                            className={`text-xs font-medium tabular-nums mb-1.5 ${
                              availableCount > 0 ? 'text-[#0F4C3A]' : 'text-[#B91C1C]'
                            }`}
                          >
                            {availableCount > 0
                              ? `${availableCount} of ${category.roomIds.length} open`
                              : 'Booked on dates'}
                          </p>
                          <button
                            type="button"
                            onClick={() => onSelectRoomCategory(category)}
                            className="px-4 py-2 min-h-[40px] text-sm font-medium bg-[#0F4C3A] hover:bg-[#0B3A2C] active:scale-[0.98] text-white rounded-lg transition-all whitespace-nowrap cursor-pointer"
                          >
                            {availableCount > 0 ? 'Reserve' : 'View Dates'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Section 3: Amenities & Property Highlights */}
      <section id="amenities-section" className="py-12 md:py-20 bg-white border-y border-[#E5E7EB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl md:text-3xl font-semibold tracking-tight text-[#111827] text-balance">
              Every Stay Includes Essential Comforts
            </h2>
            <p className="mt-2.5 text-sm md:text-base text-[#4B5563] leading-relaxed">
              Designed for hassle-free overnight stops and extended family trips, with secure access, generous parking, and a shared common kitchen.
            </p>
          </div>

          <dl className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-8">
            {AMENITIES.map((item, idx) => (
              <div key={item.name} className="pt-5 border-t border-[#E5E7EB]">
                <span className="text-xs font-medium text-[#0F4C3A] tabular-nums">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <dt className="mt-1.5 text-base font-semibold text-[#111827]">
                  {item.name}
                </dt>
                <dd className="mt-1 text-sm text-[#4B5563] leading-relaxed">
                  {item.detail}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Section 4: Contact Us & Location */}
      <section id="contact-section" className="py-12 md:py-20 bg-[#F8F9FA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl md:text-3xl font-semibold tracking-tight text-[#111827]">
              Contact Us
            </h2>
            <p className="mt-2.5 text-sm md:text-base text-[#4B5563] leading-relaxed">
              Reach out directly for booking confirmations, directions, or group stay inquiries.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Mobile Number Card */}
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div>
                <div className="w-10 h-10 rounded-full bg-[#EDF5F2] text-[#0F4C3A] flex items-center justify-center mb-4">
                  <Phone className="w-5 h-5" />
                </div>
                <p className="text-xs font-medium text-[#6B7280] uppercase tracking-wider">
                  Mobile Number
                </p>
                <a
                  href={`tel:${PROPERTY_PHONE}`}
                  className="mt-1.5 inline-block font-display text-2xl sm:text-3xl font-semibold text-[#111827] hover:text-[#0F4C3A] transition-colors tabular-nums"
                >
                  {PROPERTY_PHONE}
                </a>
                <p className="mt-3 text-sm font-medium text-[#B45309] leading-relaxed">
                  Kindly call us if you not get any booking confirmation within the day.
                </p>
              </div>

              <div>
                <a
                  href={`tel:${PROPERTY_PHONE}`}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 bg-[#0F4C3A] hover:bg-[#0B3A2C] active:scale-[0.98] text-white text-sm font-medium rounded-lg transition-all whitespace-nowrap"
                >
                  <Phone className="w-4 h-4" />
                  Call {PROPERTY_PHONE}
                </a>
              </div>
            </div>

            {/* Google Map Location Card */}
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div>
                <div className="w-10 h-10 rounded-full bg-[#EDF5F2] text-[#0F4C3A] flex items-center justify-center mb-4">
                  <MapPin className="w-5 h-5" />
                </div>
                <p className="text-xs font-medium text-[#6B7280] uppercase tracking-wider">
                  Google Map Location
                </p>
                <p className="mt-1.5 font-display text-xl sm:text-2xl font-semibold text-[#111827] leading-snug">
                  Diversion Vigan Transient &amp; Private Villa
                </p>
                <p className="mt-2 text-sm text-[#4B5563] leading-relaxed">
                  {PROPERTY_ADDRESS}
                </p>
              </div>

              <div>
                <a
                  href={GOOGLE_MAPS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 bg-white border border-[#E5E7EB] hover:bg-[#F3F4F6] text-[#111827] text-sm font-medium rounded-lg transition-colors whitespace-nowrap"
                >
                  <MapPin className="w-4 h-4 text-[#0F4C3A]" />
                  <span>Open in Google Maps</span>
                  <ExternalLink className="w-3.5 h-3.5 text-[#6B7280]" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
