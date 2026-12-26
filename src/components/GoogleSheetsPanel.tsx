import { Check, Copy, ExternalLink, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  APPS_SCRIPT_TEMPLATE,
  RESERVATIONS_SHEET_HEADERS,
  clearHostSheetsWebhookConfig,
  fetchSheetSyncStatus,
  isValidAppsScriptUrl,
  isValidGoogleSheetsUrl,
  saveHostSheetsWebhookConfig,
  syncBatchBookingsToSheet,
} from '../lib/googleSheets';
import type { BookingRecord } from '../types/booking';

const TARGET_HOST_EMAIL = 'diversionvigan@gmail.com';

interface GoogleSheetsPanelProps {
  hostToken: string;
  bookings: BookingRecord[];
  onStatusChange: (status: {
    configured: boolean;
    spreadsheetUrl: string | null;
    title: string;
  }) => void;
}

export function GoogleSheetsPanel({
  hostToken,
  bookings,
  onStatusChange,
}: GoogleSheetsPanelProps) {
  const [configured, setConfigured] = useState(false);
  const [source, setSource] = useState<'env' | 'host' | 'none'>('none');
  const [savedSheetUrl, setSavedSheetUrl] = useState<string | null>(null);
  const [title, setTitle] = useState('Diversion Transient House — Reservations');

  const [webhookInput, setWebhookInput] = useState('');
  const [sheetUrlInput, setSheetUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('Diversion Transient House — Reservations');

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [confirmSyncOpen, setConfirmSyncOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadStatus = async () => {
      const status = await fetchSheetSyncStatus();
      if (!active) return;
      setConfigured(status.configured);
      setSource(status.source);
      setSavedSheetUrl(status.spreadsheetUrl);
      setTitle(status.title);
      setTitleInput(status.title);
      if (status.spreadsheetUrl) setSheetUrlInput(status.spreadsheetUrl);
      onStatusChange({
        configured: status.configured,
        spreadsheetUrl: status.spreadsheetUrl,
        title: status.title,
      });
    };
    void loadStatus();
    return () => {
      active = false;
    };
  }, [onStatusChange]);

  const safeSheetUrl =
    savedSheetUrl && isValidGoogleSheetsUrl(savedSheetUrl) ? savedSheetUrl : null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    const trimmedWebhook = webhookInput.trim();
    const trimmedSheetUrl = sheetUrlInput.trim();

    if (!isValidAppsScriptUrl(trimmedWebhook)) {
      setErrorMsg(
        'Please paste a valid Google Apps Script Web App URL (https://script.google.com/macros/s/.../exec).'
      );
      return;
    }
    if (trimmedSheetUrl && !isValidGoogleSheetsUrl(trimmedSheetUrl)) {
      setErrorMsg(
        'Please enter a valid Google Sheet link (https://docs.google.com/spreadsheets/d/...).'
      );
      return;
    }

    setBusyAction('save');
    try {
      const saved = await saveHostSheetsWebhookConfig(hostToken, {
        webhookUrl: trimmedWebhook,
        spreadsheetUrl: trimmedSheetUrl,
        title: titleInput.trim() || 'Diversion Transient House — Reservations',
      });
      setConfigured(true);
      setSource('host');
      setSavedSheetUrl(saved.spreadsheetUrl);
      setTitle(saved.title);
      setWebhookInput('');
      onStatusChange({
        configured: true,
        spreadsheetUrl: saved.spreadsheetUrl,
        title: saved.title,
      });
      setStatusMsg(
        'Google Sheets auto-sync connected. Every new Reserve Your Stay booking will send all 19 details straight to your sheet.'
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to save Google Sheets connection.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleDisconnect = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    setConfirmSyncOpen(false);
    setBusyAction('disconnect');
    try {
      await clearHostSheetsWebhookConfig(hostToken);
      const next = await fetchSheetSyncStatus();
      setConfigured(next.configured);
      setSource(next.source);
      setSavedSheetUrl(next.spreadsheetUrl);
      onStatusChange({
        configured: next.configured,
        spreadsheetUrl: next.spreadsheetUrl,
        title: next.title,
      });
      setStatusMsg(
        next.configured
          ? 'Removed runtime link. Server secret configuration remains active.'
          : 'Disconnected Google Sheets webhook. Your spreadsheet itself was not deleted.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmSyncAll = async () => {
    setConfirmSyncOpen(false);
    setErrorMsg(null);
    setStatusMsg(null);
    setBusyAction('sync');
    try {
      const result = await syncBatchBookingsToSheet(hostToken, bookings);
      setStatusMsg(
        `Sent ${result.count} booking record(s) to Google Sheets. Any reference codes already in the sheet are skipped automatically.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to sync bookings to Google Sheets.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_TEMPLATE);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setErrorMsg('Could not copy automatically. Please select and copy the script below.');
    }
  };

  return (
    <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-[#F3F4F6]">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#111827]">
            Google Sheets Auto-Sync
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-[#4B5563]">
            Connect a Google Apps Script Web App URL from{' '}
            <span className="font-medium text-[#111827]">{TARGET_HOST_EMAIL}</span>&apos;s Google
            Sheet to auto-sync all {RESERVATIONS_SHEET_HEADERS.length} <strong>Reserve Your Stay</strong>{' '}
            details with no sign-in required.
          </p>
        </div>

        {safeSheetUrl && (
          <a
            href={safeSheetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-medium text-[#0F4C3A] bg-[#EDF5F2] hover:bg-[#dcebe5] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <span>Open Sheet</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs sm:text-sm text-[#991B1B]"
        >
          {errorMsg}
        </div>
      )}

      {statusMsg && (
        <div className="p-3.5 rounded-xl bg-[#EDF5F2] border border-[#0F4C3A]/20 text-xs sm:text-sm text-[#0F4C3A]">
          {statusMsg}
        </div>
      )}

      {configured && (
        <div className="bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#111827] truncate">{title}</p>
              <p className="text-xs text-[#0F4C3A] mt-0.5">
                Auto-sync active ({source === 'env' ? 'configured via server secret' : 'saved in host session'})
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={busyAction !== null || bookings.length === 0}
                onClick={() => setConfirmSyncOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-medium bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${busyAction === 'sync' ? 'animate-spin' : ''}`}
                />
                {busyAction === 'sync' ? 'Syncing…' : `Sync Bookings (${bookings.length})`}
              </button>
              {source === 'host' && (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void handleDisconnect()}
                  className="px-4 py-2 min-h-[40px] text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] hover:bg-[#FEE2E2] rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  Disconnect
                </button>
              )}
            </div>
          </div>

          {confirmSyncOpen && (
            <div className="pt-3 border-t border-[#E5E7EB] flex flex-wrap items-center gap-3">
              <p className="text-xs text-[#374151] mr-auto">
                Send {bookings.length} local booking record(s) to <strong>{title}</strong>? Duplicate
                reference codes are skipped automatically.
              </p>
              <button
                type="button"
                onClick={() => setConfirmSyncOpen(false)}
                className="px-3.5 py-2 min-h-[38px] text-xs font-medium text-[#374151] bg-white border border-[#E5E7EB] hover:bg-[#F3F4F6] rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmSyncAll()}
                className="px-3.5 py-2 min-h-[38px] text-xs font-medium text-white bg-[#0F4C3A] hover:bg-[#0B3A2C] rounded-lg cursor-pointer"
              >
                Confirm Sync
              </button>
            </div>
          )}
        </div>
      )}

      <form onSubmit={(e) => void handleSave(e)} className="space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="block">
            <span className="block text-xs font-medium text-[#4B5563] mb-1">
              Apps Script Web App URL
            </span>
            <input
              type="url"
              value={webhookInput}
              onChange={(e) => setWebhookInput(e.target.value)}
              placeholder="https://script.google.com/macros/s/.../exec"
              required
              className="w-full min-h-[42px] px-3 py-2 text-sm bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#0F4C3A]"
            />
          </label>
          <label className="block">
            <span className="block text-xs font-medium text-[#4B5563] mb-1">
              Google Sheet Link (optional)
            </span>
            <input
              type="url"
              value={sheetUrlInput}
              onChange={(e) => setSheetUrlInput(e.target.value)}
              placeholder="https://docs.google.com/spreadsheets/d/..."
              className="w-full min-h-[42px] px-3 py-2 text-sm bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#0F4C3A]"
            />
          </label>
        </div>

        <label className="block max-w-md">
          <span className="block text-xs font-medium text-[#4B5563] mb-1">Sheet Label</span>
          <input
            type="text"
            value={titleInput}
            onChange={(e) => setTitleInput(e.target.value)}
            placeholder="Diversion Transient House — Reservations"
            className="w-full min-h-[42px] px-3 py-2 text-sm bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#0F4C3A]"
          />
        </label>

        <div className="pt-1 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={busyAction !== null}
            className="px-5 py-2.5 min-h-[42px] text-xs font-medium bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white rounded-lg transition-colors cursor-pointer disabled:opacity-50"
          >
            {busyAction === 'save' ? 'Saving…' : configured ? 'Update Connection' : 'Connect Google Sheet'}
          </button>
          <p className="text-[11px] text-[#6B7280]">
            For permanent deployments, also set <code className="font-mono">GOOGLE_SHEETS_WEBHOOK_URL</code> in Settings → Secrets.
          </p>
        </div>
      </form>

      <details className="pt-2 border-t border-[#F3F4F6]">
        <summary className="text-xs font-medium text-[#0F4C3A] cursor-pointer select-none">
          1-minute setup: copy Apps Script code for {TARGET_HOST_EMAIL}&apos;s Google Sheet
        </summary>
        <div className="mt-3 space-y-3 text-xs text-[#4B5563]">
          <ol className="list-decimal list-inside space-y-1">
            <li>Open your Google Sheet under <strong>{TARGET_HOST_EMAIL}</strong> and go to <strong>Extensions → Apps Script</strong>.</li>
            <li>Paste the code below, click <strong>Deploy → New deployment → Web app</strong>, set <strong>Who has access</strong> to <strong>Anyone</strong>, and deploy.</li>
            <li>Copy the generated <code className="font-mono">https://script.google.com/macros/s/.../exec</code> URL and paste it above.</li>
          </ol>

          <div className="relative">
            <button
              type="button"
              onClick={() => void handleCopyScript()}
              className="absolute top-2.5 right-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] text-[11px] font-medium bg-white border border-[#E5E7EB] hover:bg-[#F3F4F6] text-[#111827] rounded-lg cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#0F4C3A]" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy Code'}
            </button>
            <pre className="p-4 pt-12 bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl text-[11px] leading-relaxed overflow-x-auto max-h-60 text-[#1F2937]">
              <code>{APPS_SCRIPT_TEMPLATE}</code>
            </pre>
          </div>
        </div>
      </details>
    </div>
  );
}
