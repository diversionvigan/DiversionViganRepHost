import { BedDouble, CalendarCheck, LayoutGrid } from 'lucide-react';
import type { AppView } from '../types/booking';

interface MobileBottomNavProps {
  activeView: AppView;
  isAdmin: boolean;
  onNavigate: (view: AppView) => void;
}

export function MobileBottomNav({ activeView, isAdmin, onNavigate }: MobileBottomNavProps) {
  const items: Array<{ id: AppView; label: string; icon: typeof BedDouble }> = [
    { id: 'rooms', label: 'Rooms', icon: BedDouble },
    { id: 'bookings', label: 'Bookings', icon: CalendarCheck },
  ];

  if (isAdmin) {
    items.push({ id: 'host', label: 'Host', icon: LayoutGrid });
  }

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E5E7EB] pb-safe"
    >
      <div
        className={`grid h-14 ${isAdmin ? 'grid-cols-3' : 'grid-cols-2'} items-center max-w-lg mx-auto`}
      >
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                active ? 'text-[#0F4C3A]' : 'text-[#6B7280] hover:text-[#111827]'
              }`}
              aria-current={active ? 'page' : undefined}
            >
              <Icon className="w-5 h-5" strokeWidth={active ? 2.2 : 1.75} />
              <span className={`text-[11px] leading-none tracking-tight whitespace-nowrap ${active ? 'font-semibold' : 'font-medium'}`}>
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
