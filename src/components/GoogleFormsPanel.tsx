import { ExternalLink } from 'lucide-react';
import { useState } from 'react';
import { isValidGoogleFormsUrl } from '../lib/googleForms';
import type { GoogleFormConfig, GoogleFormEntryMap } from '../types/booking';

interface GoogleFormsPanelProps {
  config: GoogleFormConfig | null;
  onSave: (config: GoogleFormConfig | null) => void;
}

const ENTRY_FIELDS: Array<{ key: keyof GoogleFormEntryMap; label: string; placeholder: string }> = [
  { key: 'referenceCode', label: 'Reference Entry ID', placeholder: 'e.g. 123456789' },
  { key: 'guestName', label: 'Full Name Entry ID', placeholder: 'e.g. 234567890' },
  { key: 'guestPhone', label: 'Mobile Entry ID', placeholder: 'e.g. 345678901' },
  { key: 'guestEmail', label: 'Email Entry ID', placeholder: 'e.g. 456789012' },
  { key: 'roomLabel', label: 'Room Entry ID', placeholder: 'e.g. 567890123' },
  { key: 'checkIn', label: 'Check-in Entry ID', placeholder: 'e.g. 678901234' },
  { key: 'checkOut', label: 'Check-out Entry ID', placeholder: 'e.g. 789012345' },
  { key: 'guests', label: 'Guests Entry ID', placeholder: 'e.g. 890123456' },
  { key: 'bringPets', label: 'Pet Entry ID', placeholder: 'e.g. 901234567' },
  { key: 'totalAmount', label: 'Total Entry ID', placeholder: 'e.g. 112233445' },
  { key: 'notes', label: 'Notes Entry ID', placeholder: 'e.g. 223344556' },
];

export function GoogleFormsPanel({ config, onSave }: GoogleFormsPanelProps) {
  const [formUrl, setFormUrl] = useState(config?.responderUri ?? '');
  const [formTitle, setFormTitle] = useState(
    config?.formTitle ?? 'Diversion Transient House — Guest Booking Form'
  );
  const [entryIds, setEntryIds] = useState<GoogleFormEntryMap>(config?.entryIds ?? {});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSavedMsg(null);

    const trimmedUrl = formUrl.trim();
    if (!isValidGoogleFormsUrl(trimmedUrl)) {
      setErrorMsg('Please enter a valid https://docs.google.com/forms/... link.');
      return;
    }

    const cleanedEntries: GoogleFormEntryMap = {};
    for (const field of ENTRY_FIELDS) {
      const val = (entryIds[field.key] ?? '').replace(/^entry\./, '').trim();
      if (val) cleanedEntries[field.key] = val;
    }

    const idMatch = trimmedUrl.match(/\/forms\/d\/(?:e\/)?([a-zA-Z0-9_-]+)/);
    const nextConfig: GoogleFormConfig = {
      formId: idMatch?.[1] ?? 'google-form',
      formTitle: formTitle.trim() || 'Booking Form',
      responderUri: trimmedUrl.split('?')[0],
      entryIds: cleanedEntries,
    };

    onSave(nextConfig);
    setSavedMsg('Google Form settings saved locally. Reserve Your Stay submissions will sync to this form.');
  };

  const handleDisconnect = () => {
    setFormUrl('');
    setEntryIds({});
    setSavedMsg(null);
    setErrorMsg(null);
    onSave(null);
  };

  return (
    <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-[#F3F4F6]">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#111827]">
            Google Form Link
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-[#4B5563]">
            Paste your Google Form viewform URL and optional field entry IDs to send Reserve Your Stay guest details directly to your form.
          </p>
        </div>

        {config && (
          <a
            href={config.responderUri}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-medium text-[#0F4C3A] bg-[#EDF5F2] hover:bg-[#dcebe5] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <span>Open Form</span>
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

      {savedMsg && (
        <div className="p-3.5 rounded-xl bg-[#EDF5F2] border border-[#0F4C3A]/20 text-xs sm:text-sm text-[#0F4C3A]">
          {savedMsg}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="block">
            <span className="block text-xs font-medium text-[#4B5563] mb-1">
              Form Title
            </span>
            <input
              type="text"
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="Diversion Transient Booking Form"
              className="w-full min-h-[42px] px-3 py-2 text-sm bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#0F4C3A]"
            />
          </label>
          <label className="block">
            <span className="block text-xs font-medium text-[#4B5563] mb-1">
              Google Form View URL
            </span>
            <input
              type="url"
              value={formUrl}
              onChange={(e) => setFormUrl(e.target.value)}
              placeholder="https://docs.google.com/forms/d/e/.../viewform"
              required
              className="w-full min-h-[42px] px-3 py-2 text-sm bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#0F4C3A]"
            />
          </label>
        </div>

        <details className="group">
          <summary className="text-xs font-medium text-[#0F4C3A] cursor-pointer select-none">
            Field Entry IDs (optional — for automatic pre-fill &amp; submission)
          </summary>
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {ENTRY_FIELDS.map((field) => (
              <label key={field.key} className="block">
                <span className="block text-[11px] font-medium text-[#6B7280] mb-1">
                  {field.label}
                </span>
                <input
                  type="text"
                  value={entryIds[field.key] ?? ''}
                  onChange={(e) =>
                    setEntryIds((prev) => ({ ...prev, [field.key]: e.target.value }))
                  }
                  placeholder={field.placeholder}
                  className="w-full min-h-[38px] px-3 py-1.5 text-xs bg-white border border-[#E5E7EB] rounded-lg text-[#111827] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F4C3A]"
                />
              </label>
            ))}
          </div>
        </details>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="submit"
            className="px-5 py-2 min-h-[42px] text-xs font-medium bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white rounded-lg cursor-pointer transition-colors"
          >
            Save Form Link
          </button>
          {config && (
            <button
              type="button"
              onClick={handleDisconnect}
              className="px-4 py-2 min-h-[42px] text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] hover:bg-[#FEE2E2] rounded-lg cursor-pointer transition-colors"
            >
              Remove Link
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
