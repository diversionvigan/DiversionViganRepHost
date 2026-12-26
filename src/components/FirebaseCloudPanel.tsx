import { Cloud, LogOut, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import {
  ADMIN_EMAIL,
  FIREBASE_PROJECT_ID,
  FIRESTORE_DATABASE_ID,
} from '../lib/firebase';
import { syncLocalBookingsToFirestore } from '../lib/firestoreBookings';
import type { BookingRecord } from '../types/booking';
import { useFirebaseAuth } from './FirebaseProvider';

interface FirebaseCloudPanelProps {
  localBookings: BookingRecord[];
  cloudBookingCount: number;
  cloudError: string | null;
}

export function FirebaseCloudPanel({
  localBookings,
  cloudBookingCount,
  cloudError,
}: FirebaseCloudPanelProps) {
  const {
    user,
    authReady,
    isAdminUser,
    authBusy,
    authError,
    signInWithGoogle,
    signOutUser,
  } = useFirebaseAuth();

  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const handleSyncLocal = async () => {
    if (!user || !isAdminUser) return;
    setSyncing(true);
    setSyncMessage(null);
    setSyncError(null);
    try {
      const count = await syncLocalBookingsToFirestore(localBookings, user);
      setSyncMessage(
        count === 0
          ? 'No local bookings to upload.'
          : `Uploaded ${count} local booking${count === 1 ? '' : 's'} to Cloud Firestore.`
      );
    } catch (err) {
      setSyncError(
        err instanceof Error ? err.message : 'Unable to upload local bookings to Firestore.'
      );
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-[#F3F4F6]">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#111827] flex items-center gap-2">
            <Cloud className="w-5 h-5 text-[#0F4C3A] shrink-0" />
            <span>Firebase Cloud Sync</span>
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-[#4B5563]">
            Sync guest reservations and room availability locks with Cloud Firestore (project{' '}
            <span className="font-mono text-xs text-[#111827]">{FIREBASE_PROJECT_ID}</span>).
          </p>
        </div>

        <div className="text-left sm:text-right shrink-0">
          <p className="text-[11px] font-medium text-[#6B7280]">Firestore status</p>
          <p
            className={`mt-0.5 text-xs font-semibold ${
              isAdminUser ? 'text-[#0F4C3A]' : 'text-[#374151]'
            }`}
          >
            {!authReady
              ? 'Checking…'
              : isAdminUser
              ? `Connected (${cloudBookingCount} synced)`
              : user
              ? 'Non-admin Google account'
              : 'Not connected'}
          </p>
        </div>
      </div>

      {(authError || syncError || cloudError) && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs sm:text-sm text-[#991B1B]"
        >
          {authError || syncError || cloudError}
        </div>
      )}

      {syncMessage && (
        <div className="p-3.5 rounded-xl bg-[#EDF5F2] border border-[#0F4C3A]/20 text-xs sm:text-sm text-[#0F4C3A]">
          {syncMessage}
        </div>
      )}

      {!user ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-xs text-[#4B5563]">
            Connect with your verified admin Google account ({ADMIN_EMAIL}) to manage all reservations live in Cloud Firestore.
          </p>
          <button
            type="button"
            disabled={authBusy}
            onClick={() => void signInWithGoogle()}
            className="px-5 py-2.5 min-h-[42px] text-xs font-medium bg-[#0F4C3A] hover:bg-[#0B3A2C] disabled:opacity-60 text-white rounded-lg cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            {authBusy ? 'Connecting…' : 'Connect Google Account'}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-[#4B5563]">
              Signed in as{' '}
              <span className="font-medium text-[#111827]">{user.email}</span>
              <span className="text-[#9CA3AF] mx-1.5">·</span>
              <span className="font-mono text-[11px]">{FIRESTORE_DATABASE_ID}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {isAdminUser && (
                <button
                  type="button"
                  disabled={syncing || localBookings.length === 0}
                  onClick={() => void handleSyncLocal()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-medium bg-[#0F4C3A] hover:bg-[#0B3A2C] disabled:opacity-50 text-white rounded-lg cursor-pointer transition-colors whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                  <span>
                    {syncing
                      ? 'Uploading…'
                      : `Upload Local Bookings (${localBookings.length})`}
                  </span>
                </button>
              )}

              <button
                type="button"
                disabled={authBusy}
                onClick={() => void signOutUser()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-[#374151] bg-white border border-[#E5E7EB] hover:bg-[#F3F4F6] rounded-lg cursor-pointer transition-colors whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Disconnect</span>
              </button>
            </div>
          </div>

          {!isAdminUser && (
            <p className="text-xs text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-xl p-3">
              Your Firestore security rules restrict full reservation management to the verified host account ({ADMIN_EMAIL}).
            </p>
          )}
        </div>
      )}
    </div>
  );
}
