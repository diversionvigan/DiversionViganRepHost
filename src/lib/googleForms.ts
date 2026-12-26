import type { BookingRecord, GoogleFormConfig, GoogleFormEntryMap } from '../types/booking';
import { formatPHP } from '../utils/pricing';

export function isValidGoogleFormsUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname === 'docs.google.com' &&
      parsed.pathname.startsWith('/forms/')
    );
  } catch {
    return false;
  }
}

function buildFormParams(config: GoogleFormConfig, booking: BookingRecord): URLSearchParams {
  const params = new URLSearchParams();
  const values: Record<keyof GoogleFormEntryMap, string> = {
    referenceCode: booking.referenceCode,
    guestName: booking.guestName,
    guestPhone: booking.guestPhone,
    guestEmail: booking.guestEmail,
    roomLabel: `${booking.roomLabel} (${booking.roomTypeName})`,
    checkIn: booking.checkIn,
    checkOut: booking.checkOut,
    guests: `${booking.guests} pax`,
    bringPets: booking.bringPets ? 'Yes' : 'No',
    totalAmount: formatPHP(booking.totalAmount),
    notes: booking.notes || '',
  };

  for (const [key, qid] of Object.entries(config.entryIds)) {
    if (!qid) continue;
    const cleanQid = qid.replace(/^entry\./, '').trim();
    const val = values[key as keyof GoogleFormEntryMap];
    if (cleanQid && val) {
      params.append(`entry.${cleanQid}`, val);
    }
  }
  return params;
}

export function buildPrefilledFormUrl(
  config: GoogleFormConfig,
  booking: BookingRecord
): string | null {
  if (!isValidGoogleFormsUrl(config.responderUri)) return null;
  const base = config.responderUri.split('?')[0];
  const params = buildFormParams(config, booking);
  if ([...params.keys()].length === 0) return base;
  params.set('usp', 'pp_url');
  return `${base}?${params.toString()}`;
}

/**
 * Sends booking guest details directly to a configured public Google Form endpoint.
 */
export async function syncBookingToGoogleForm(
  config: GoogleFormConfig,
  booking: BookingRecord
): Promise<{ sent: boolean; prefilledUrl: string | null }> {
  const prefilledUrl = buildPrefilledFormUrl(config, booking);
  if (!isValidGoogleFormsUrl(config.responderUri)) {
    return { sent: false, prefilledUrl: null };
  }

  const base = config.responderUri.split('?')[0];
  const formResponseUrl = base.replace(/\/viewform$/, '/formResponse');
  if (!isValidGoogleFormsUrl(formResponseUrl) || !formResponseUrl.endsWith('/formResponse')) {
    return { sent: false, prefilledUrl };
  }

  const body = buildFormParams(config, booking);
  if ([...body.keys()].length === 0) {
    return { sent: false, prefilledUrl };
  }

  try {
    await fetch(formResponseUrl, {
      method: 'POST',
      mode: 'no-cors',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
      },
      body: body.toString(),
    });
    return { sent: true, prefilledUrl };
  } catch {
    return { sent: false, prefilledUrl };
  }
}
