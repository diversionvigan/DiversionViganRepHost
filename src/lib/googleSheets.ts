import type { BookingRecord } from '../types/booking';

export const RESERVATIONS_SHEET_HEADERS = [
  'Timestamp',
  'Reference Code',
  'Status',
  'Room Number',
  'Room Type',
  'Check-in',
  'Check-out',
  'Nights',
  'Weekday Nights',
  'Weekend Nights',
  'Guests (Pax)',
  'Bringing Pet',
  'Guest Name',
  'Mobile Number',
  'Email Address',
  'Room Subtotal (PHP)',
  'Total Amount (PHP)',
  'Quote Required',
  'Notes / Arrival Time',
] as const;

export const APPS_SCRIPT_TEMPLATE = `const HEADERS = [
  'Timestamp',
  'Reference Code',
  'Status',
  'Room Number',
  'Room Type',
  'Check-in',
  'Check-out',
  'Nights',
  'Weekday Nights',
  'Weekend Nights',
  'Guests (Pax)',
  'Bringing Pet',
  'Guest Name',
  'Mobile Number',
  'Email Address',
  'Room Subtotal (PHP)',
  'Total Amount (PHP)',
  'Quote Required',
  'Notes / Arrival Time'
];

function doPost(e) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }

  const payload = JSON.parse(e.postData.contents || '{}');
  const rows = Array.isArray(payload.rows) ? payload.rows : [];
  const lastRow = sheet.getLastRow();
  const existingRefs = new Set();

  if (lastRow >= 2) {
    const refValues = sheet.getRange(2, 2, lastRow - 1, 1).getValues();
    refValues.forEach(function (r) {
      if (r[0]) existingRefs.add(String(r[0]).trim());
    });
  }

  let added = 0;
  rows.forEach(function (item) {
    const ref = String(item.referenceCode || '').trim();
    if (!ref || existingRefs.has(ref)) return;
    sheet.appendRow([
      item.timestamp || new Date().toISOString(),
      ref,
      item.status || 'Pending',
      item.roomLabel || '',
      item.roomTypeName || '',
      item.checkIn || '',
      item.checkOut || '',
      item.nights || 0,
      item.weekdayNights || 0,
      item.weekendNights || 0,
      item.guests || 1,
      item.bringPets || 'No',
      item.guestName || '',
      "'" + String(item.guestPhone || ''),
      item.guestEmail || '',
      item.roomSubtotal || 0,
      item.totalAmount || 0,
      item.quoteRequired || 'No',
      item.notes || ''
    ]);
    existingRefs.add(ref);
    added++;
  });

  return ContentService
    .createTextOutput(JSON.stringify({ ok: true, added: added }))
    .setMimeType(ContentService.MimeType.JSON);
}`;

export function isValidGoogleSheetsUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname === 'docs.google.com' &&
      /^\/spreadsheets\/d\/[a-zA-Z0-9_-]+/.test(parsed.pathname)
    );
  } catch {
    return false;
  }
}

export function isValidAppsScriptUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname === 'script.google.com' &&
      /^\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/.test(parsed.pathname)
    );
  } catch {
    return false;
  }
}

export interface SheetSyncResult {
  synced: boolean;
  configured: boolean;
  spreadsheetUrl?: string | null;
  title?: string;
  error?: string;
}

export async function fetchSheetSyncStatus(): Promise<{
  configured: boolean;
  source: 'env' | 'host' | 'none';
  spreadsheetUrl: string | null;
  title: string;
}> {
  const res = await fetch('/api/sheets/status');
  if (!res.ok) {
    return {
      configured: false,
      source: 'none',
      spreadsheetUrl: null,
      title: 'Diversion Transient House — Reservations',
    };
  }
  return (await res.json()) as {
    configured: boolean;
    source: 'env' | 'host' | 'none';
    spreadsheetUrl: string | null;
    title: string;
  };
}

export async function syncBookingToSheetWebhook(booking: BookingRecord): Promise<SheetSyncResult> {
  try {
    const res = await fetch('/api/sheets/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ booking }),
    });
    const data = (await res.json()) as SheetSyncResult;
    return data;
  } catch {
    return {
      synced: false,
      configured: true,
      error: 'Unable to reach Google Sheets sync endpoint.',
    };
  }
}

export async function saveHostSheetsWebhookConfig(
  hostToken: string,
  payload: { webhookUrl: string; spreadsheetUrl: string; title: string }
): Promise<{ configured: boolean; spreadsheetUrl: string | null; title: string }> {
  const res = await fetch('/api/host/sheets-config', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${hostToken}`,
    },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as {
    configured?: boolean;
    spreadsheetUrl?: string | null;
    title?: string;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || 'Unable to save Google Sheets connection.');
  }
  return {
    configured: Boolean(data.configured),
    spreadsheetUrl: data.spreadsheetUrl ?? null,
    title: data.title || 'Diversion Transient House — Reservations',
  };
}

export async function clearHostSheetsWebhookConfig(hostToken: string): Promise<void> {
  await fetch('/api/host/sheets-config', {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${hostToken}` },
  });
}

export async function syncBatchBookingsToSheet(
  hostToken: string,
  bookings: BookingRecord[]
): Promise<{ count: number }> {
  const res = await fetch('/api/host/sheets-sync-batch', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${hostToken}`,
    },
    body: JSON.stringify({ bookings }),
  });
  const data = (await res.json()) as { synced?: boolean; count?: number; error?: string };
  if (!res.ok || !data.synced) {
    throw new Error(data.error || 'Unable to sync bookings to Google Sheets.');
  }
  return { count: data.count ?? 0 };
}
