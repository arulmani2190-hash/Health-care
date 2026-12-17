import React, { useState } from 'react';
import {
  Appointment,
  MedicalRecord,
  PatientProfile,
  PortalSection,
  Prescription,
} from '../types';

interface DashboardViewProps {
  profile: PatientProfile | null;
  appointments: Appointment[];
  prescriptions: Prescription[];
  records: MedicalRecord[];
  isSignedIn: boolean;
  onSignIn: () => Promise<void>;
  onNavigate: (section: PortalSection) => void;
  onOpenBookAppointment: () => void;
  onOpenMyAppointments: () => void;
  onOpenProfile: () => void;
  onSeedSampleData: () => Promise<void>;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  profile,
  appointments,
  prescriptions,
  records,
  isSignedIn,
  onSignIn,
  onNavigate,
  onOpenBookAppointment,
  onOpenMyAppointments,
  onOpenProfile,
  onSeedSampleData,
}) => {
  const [seeding, setSeeding] = useState(false);

  const upcomingAppointments = appointments.filter(
    (a) => a.status === 'confirmed' || a.status === 'pending'
  );
  const nextAppointment = upcomingAppointments[0] || null;
  const activePrescriptions = prescriptions.filter((p) => p.status !== 'completed');

  const hasAnyData =
    appointments.length > 0 || prescriptions.length > 0 || records.length > 0;

  async function handleSeed() {
    setSeeding(true);
    try {
      await onSeedSampleData();
    } finally {
      setSeeding(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-[28px] leading-[36px] font-semibold tracking-[-0.25px] text-light-on-surface text-balance">
            {profile ? `Welcome back, ${profile.displayName}` : 'Patient dashboard'}
          </h1>
          <p className="font-body text-[14px] leading-[22px] text-light-on-surface-variant">
            Manage upcoming visits, review recent lab results, and request medication refills.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenBookAppointment}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-light-primary text-light-on-primary font-body text-[14px] font-medium hover:bg-light-primary-container transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            add
          </span>
          <span>Book an appointment</span>
        </button>
      </div>

      {/* Sign-in / Sample Data Bar */}
      {!isSignedIn ? (
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-[16px] font-semibold text-light-on-surface">
              Connect your Harbor Health record
            </h2>
            <p className="text-[13px] text-light-on-surface-variant">
              Sign in with Google to save appointments, prescriptions, and medical notes across
              devices.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onSignIn()}
            className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-[13px] font-medium hover:bg-light-primary-container whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sign in with Google
          </button>
        </div>
      ) : !hasAnyData ? (
        <div className="bg-light-surface-container-low border border-light-outline-variant rounded-md p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-[16px] font-semibold text-light-on-surface">
              Your portal is ready
            </h2>
            <p className="text-[13px] text-light-on-surface-variant">
              Book your first appointment or load a realistic sample patient chart to explore all
              features right away.
            </p>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={() => void handleSeed()}
            className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-primary text-[13px] font-medium hover:bg-light-surface-container-high whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
          >
            {seeding ? 'Loading records...' : 'Load sample patient records'}
          </button>
        </div>
      ) : null}

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-1">
          <span className="text-[12px] font-medium text-light-on-surface-variant">
            Upcoming appointments
          </span>
          <span className="font-headline text-[28px] font-bold text-light-on-surface tabular-nums">
            {upcomingAppointments.length}
          </span>
          <button
            type="button"
            onClick={onOpenMyAppointments}
            className="mt-1 self-start text-[13px] font-medium text-light-primary hover:underline cursor-pointer"
          >
            Manage schedule
          </button>
        </div>

        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-1">
          <span className="text-[12px] font-medium text-light-on-surface-variant">
            Active prescriptions
          </span>
          <span className="font-headline text-[28px] font-bold text-light-on-surface tabular-nums">
            {activePrescriptions.length}
          </span>
          <button
            type="button"
            onClick={() => onNavigate('prescriptions')}
            className="mt-1 self-start text-[13px] font-medium text-light-primary hover:underline cursor-pointer"
          >
            View medications
          </button>
        </div>

        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-1">
          <span className="text-[12px] font-medium text-light-on-surface-variant">
            Medical history entries
          </span>
          <span className="font-headline text-[28px] font-bold text-light-on-surface tabular-nums">
            {records.length}
          </span>
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="mt-1 self-start text-[13px] font-medium text-light-primary hover:underline cursor-pointer"
          >
            Review records
          </button>
        </div>
      </div>

      {/* Main 2-Column Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left 2 Columns: Next Appointment & Recent History */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-headline text-[18px] font-semibold text-light-on-surface">
                Next appointment
              </h2>
              <button
                type="button"
                onClick={onOpenMyAppointments}
                className="text-[13px] font-medium text-light-primary hover:underline cursor-pointer"
              >
                View all
              </button>
            </div>

            {nextAppointment ? (
              <div className="bg-light-surface-container-low border border-light-outline-variant rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <span className="font-headline text-[16px] font-semibold text-light-on-surface">
                    {nextAppointment.doctorName}
                  </span>
                  <span className="text-[13px] text-light-on-surface-variant">
                    {nextAppointment.specialty} · {nextAppointment.visitType} ·{' '}
                    <span className="capitalize">
                      {nextAppointment.status === 'pending'
                        ? 'Pending doctor review'
                        : nextAppointment.status}
                    </span>
                  </span>
                  <span className="font-mono text-[13px] text-light-primary font-medium tabular-nums mt-1">
                    {nextAppointment.appointmentDate} · {nextAppointment.timeSlot}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onOpenMyAppointments}
                  className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-[13px] font-medium text-light-primary hover:bg-light-surface-container-high self-start sm:self-center shrink-0 cursor-pointer"
                >
                  Reschedule or cancel
                </button>
              </div>
            ) : (
              <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-[14px] text-light-on-surface-variant">
                  You have no upcoming appointments scheduled.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('doctors')}
                  className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-[13px] font-medium text-light-primary hover:bg-light-surface-container-low self-start shrink-0 cursor-pointer"
                >
                  Find a doctor
                </button>
              </div>
            )}
          </section>

          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-headline text-[18px] font-semibold text-light-on-surface">
                Recent clinical records
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('history')}
                className="text-[13px] font-medium text-light-primary hover:underline cursor-pointer"
              >
                Open medical history
              </button>
            </div>

            {records.length === 0 ? (
              <p className="text-[14px] text-light-on-surface-variant py-2">
                Visit summaries, lab reports, and your personal health notes will appear here.
              </p>
            ) : (
              <ul className="divide-y divide-light-outline-variant">
                {records.slice(0, 3).map((rec) => (
                  <li key={rec.id} className="py-3 first:pt-0 last:pb-0 flex flex-col gap-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[14px] font-medium text-light-on-surface">
                        {rec.title}
                      </span>
                      <span className="font-mono text-[12px] text-light-on-surface-variant tabular-nums">
                        {rec.recordDate}
                      </span>
                    </div>
                    <span className="text-[12px] text-light-on-surface-variant">
                      {rec.category} · {rec.clinicianName}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right Column: Patient Profile Snapshot */}
        <aside className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-[18px] font-semibold text-light-on-surface">
              Patient profile
            </h2>
            {isSignedIn && (
              <button
                type="button"
                onClick={onOpenProfile}
                className="text-[13px] font-medium text-light-primary hover:underline cursor-pointer"
              >
                Edit
              </button>
            )}
          </div>

          <dl className="flex flex-col gap-3 text-[13px] border-t border-light-outline-variant pt-4">
            <div className="flex justify-between gap-3">
              <dt className="text-light-on-surface-variant">Name</dt>
              <dd className="font-medium text-light-on-surface text-right">
                {profile?.displayName || 'Guest Patient'}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-light-on-surface-variant">Blood type</dt>
              <dd className="font-mono font-medium text-light-on-surface text-right">
                {profile?.bloodType || 'Not set'}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-light-on-surface-variant">Phone</dt>
              <dd className="font-mono text-light-on-surface text-right tabular-nums">
                {profile?.phone || 'Not set'}
              </dd>
            </div>
            <div className="flex flex-col gap-1 pt-2 border-t border-light-outline-variant">
              <dt className="text-light-on-surface-variant">Documented allergies</dt>
              <dd className="text-light-on-surface font-medium">
                {profile && profile.allergies.length > 0
                  ? profile.allergies.join(' · ')
                  : 'None documented'}
              </dd>
            </div>
            <div className="flex flex-col gap-1 pt-2 border-t border-light-outline-variant">
              <dt className="text-light-on-surface-variant">Emergency contact</dt>
              <dd className="text-light-on-surface">
                {profile?.emergencyContact || 'Not specified'}
              </dd>
            </div>
          </dl>
        </aside>
      </div>
    </div>
  );
};
