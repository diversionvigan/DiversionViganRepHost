import type { AppView } from '../types/booking';

interface FooterProps {
  onNavigate: (view: AppView) => void;
  onJumpToContact: () => void;
  onOpenBooking: () => void;
}

export function Footer({ onNavigate, onJumpToContact, onOpenBooking }: FooterProps) {
  return (
    <footer className="bg-white border-t border-[#E5E7EB] pb-20 md:pb-0">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div>
          <p className="font-display text-lg font-semibold text-[#111827]">
            Diversion Transient House
          </p>
          <p className="mt-1 text-xs text-[#6B7280]">
            Aircon rooms · Private CR · Free Wi-Fi · Wide parking · Pet-friendly · 24-hour CCTV
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-sm text-[#4B5563]">
          <button
            type="button"
            onClick={() => onNavigate('rooms')}
            className="hover:text-[#111827] transition-colors cursor-pointer"
          >
            Rooms
          </button>
          <button
            type="button"
            onClick={onJumpToContact}
            className="hover:text-[#111827] transition-colors cursor-pointer"
          >
            Contact Us
          </button>
          <button
            type="button"
            onClick={() => onNavigate('bookings')}
            className="hover:text-[#111827] transition-colors cursor-pointer"
          >
            My Bookings
          </button>
          <button
            type="button"
            onClick={onOpenBooking}
            className="font-medium text-[#0F4C3A] hover:text-[#0B3A2C] transition-colors cursor-pointer"
          >
            Reserve a Room
          </button>
          <button
            type="button"
            onClick={() => onNavigate('host')}
            aria-label="Host Console"
            className="text-xs text-[#9CA3AF] blur-[1.5px] opacity-60 hover:blur-0 hover:opacity-100 hover:text-[#4B5563] focus-visible:blur-0 focus-visible:opacity-100 transition-all cursor-pointer"
          >
            Host
          </button>
        </div>
      </div>
    </footer>
  );
}
