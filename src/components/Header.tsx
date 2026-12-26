import type { AppView } from '../types/booking';

interface HeaderProps {
  activeView: AppView;
  isAdmin: boolean;
  onNavigate: (view: AppView) => void;
  onJumpToAmenities: () => void;
  onJumpToContact: () => void;
  onOpenBooking: () => void;
}

export function Header({
  activeView,
  isAdmin,
  onNavigate,
  onJumpToAmenities,
  onJumpToContact,
  onOpenBooking,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 h-14 md:h-16 bg-white/95 backdrop-blur-md border-b border-[#E5E7EB] pt-safe">
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('rooms')}
          className="font-display text-lg md:text-xl font-semibold tracking-tight text-[#111827] hover:text-[#0F4C3A] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F4C3A] rounded-sm"
        >
          Diversion Transient
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#4B5563]"
        >
          <button
            type="button"
            onClick={() => onNavigate('rooms')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
              activeView === 'rooms'
                ? 'border-[#0F4C3A] text-[#111827]'
                : 'border-transparent hover:text-[#111827]'
            }`}
          >
            Rooms
          </button>
          <button
            type="button"
            onClick={onJumpToAmenities}
            className="whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:text-[#111827] transition-colors cursor-pointer"
          >
            Amenities
          </button>
          <button
            type="button"
            onClick={onJumpToContact}
            className="whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:text-[#111827] transition-colors cursor-pointer"
          >
            Contact Us
          </button>
          <button
            type="button"
            onClick={() => onNavigate('bookings')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
              activeView === 'bookings'
                ? 'border-[#0F4C3A] text-[#111827]'
                : 'border-transparent hover:text-[#111827]'
            }`}
          >
            My Bookings
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('host')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                activeView === 'host'
                  ? 'border-[#0F4C3A] text-[#111827]'
                  : 'border-transparent hover:text-[#111827]'
              }`}
            >
              Host
            </button>
          )}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenBooking}
            className="px-4 py-2 min-h-[40px] md:min-h-[40px] text-sm font-medium text-white bg-[#0F4C3A] hover:bg-[#0B3A2C] active:scale-[0.98] rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#0F4C3A]"
          >
            Book Now
          </button>
        </div>
      </div>
    </header>
  );
}
