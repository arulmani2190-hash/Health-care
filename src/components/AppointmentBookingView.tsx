import React, { useMemo, useState } from 'react';
import {
  DOCTORS,
  getSlotAvailability,
  getTodayDateISO,
  getTomorrowDateISO,
  SPECIALTIES,
} from '../data/doctors';
import { Appointment, FIELD_LIMITS, SlotBlock, VisitType } from '../types';

export interface BookingDraft {
  patientName: string;
  doctorName: string;
  specialty: string;
  visitType: VisitType;
  appointmentDate: string;
  timeSlot: string;
  reason: string;
  notes: string;
}

interface AppointmentBookingViewProps {
  appointments: Appointment[];
  slotBlocks: SlotBlock[];
  isSignedIn: boolean;
  draft: BookingDraft;
  onDraftChange: (next: BookingDraft) => void;
  onNavigateDashboard: () => void;
  onOpenDoctorDashboard: () => void;
  onSignIn: () => Promise<void>;
  onCreateAppointment: (draft: BookingDraft) => Promise<string>;
  onRescheduleAppointment: (
    appointmentId: string,
    updates: {
      appointmentDate: string;
      timeSlot: string;
      visitType: VisitType;
      reason: string;
      notes: string;
    }
  ) => Promise<void>;
  onCancelAppointment: (appointmentId: string) => Promise<void>;
  onDeleteAppointment: (appointmentId: string) => Promise<void>;
  initialSubTab?: 'book' | 'list';
}

export const AppointmentBookingView: React.FC<AppointmentBookingViewProps> = ({
  appointments,
  slotBlocks,
  isSignedIn,
  draft,
  onDraftChange,
  onNavigateDashboard,
  onOpenDoctorDashboard,
  onSignIn,
  onCreateAppointment,
  onRescheduleAppointment,
  onCancelAppointment,
  onDeleteAppointment,
  initialSubTab = 'book',
}) => {
  const [subTab, setSubTab] = useState<'book' | 'list'>(initialSubTab);
  const [step, setStep] = useState<0 | 1 | 2 | 3>(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedRefId, setConfirmedRefId] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'pending' | 'confirmed' | 'completed' | 'cancelled'
  >('all');

  // Reschedule modal state
  const [rescheduling, setRescheduling] = useState<Appointment | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleSlot, setRescheduleSlot] = useState('');
  const [rescheduleSaving, setRescheduleSaving] = useState(false);

  const matchedDoctor = useMemo(
    () =>
      DOCTORS.find(
        (d) => d.name.toLowerCase() === draft.doctorName.trim().toLowerCase()
      ),
    [draft.doctorName]
  );

  // Dynamic slot availability from live appointments + live clinician slot blocks
  const slotAvailability = useMemo(
    () =>
      getSlotAvailability(
        draft.doctorName,
        draft.appointmentDate,
        appointments,
        slotBlocks
      ),
    [draft.doctorName, draft.appointmentDate, appointments, slotBlocks]
  );

  const openSlotsCount = useMemo(
    () => slotAvailability.filter((s) => s.available).length,
    [slotAvailability]
  );

  const rescheduleAvailability = useMemo(
    () =>
      rescheduling
        ? getSlotAvailability(
            rescheduling.doctorName,
            rescheduleDate,
            appointments,
            slotBlocks,
            rescheduling.id
          )
        : [],
    [rescheduling, rescheduleDate, appointments, slotBlocks]
  );

  const filteredAppointments = useMemo(() => {
    return appointments.filter((apt) => {
      if (statusFilter === 'all') return true;
      return apt.status === statusFilter;
    });
  }, [appointments, statusFilter]);

  function clearError() {
    if (errorMsg) setErrorMsg('');
  }

  function handleStepTabClick(targetIdx: 0 | 1 | 2) {
    clearError();
    if (targetIdx === 1 && !draft.doctorName.trim()) {
      setErrorMsg('Please enter a doctor name or select a clinician profile first.');
      return;
    }
    if (targetIdx === 2) {
      if (!draft.doctorName.trim()) {
        setErrorMsg('Please enter a doctor name or select a clinician profile first.');
        setStep(0);
        return;
      }
      if (!draft.appointmentDate || !draft.timeSlot) {
        setErrorMsg('Please select a date and an available time slot before reviewing.');
        setStep(1);
        return;
      }
    }
    setStep(targetIdx);
  }

  function handleContinueToStep2() {
    if (!draft.doctorName.trim()) {
      setErrorMsg('Please enter a doctor name or select one of the clinicians below.');
      return;
    }
    clearError();
    setStep(1);
  }

  function handleContinueToStep3() {
    if (!draft.appointmentDate || !draft.timeSlot) {
      setErrorMsg('Please select a date and an available time slot before reviewing.');
      return;
    }
    const chosen = slotAvailability.find((s) => s.slot === draft.timeSlot);
    if (!chosen || !chosen.available) {
      setErrorMsg('That time slot is no longer available. Please choose another open slot.');
      return;
    }
    clearError();
    setStep(2);
  }

  async function handleConfirmBooking() {
    if (!draft.doctorName.trim() || !draft.appointmentDate || !draft.timeSlot) {
      setErrorMsg('Please complete all required appointment fields before confirming.');
      return;
    }
    clearError();
    setSubmitting(true);
    try {
      const refId = await onCreateAppointment(draft);
      setConfirmedRefId(refId);
      setStep(3);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to save appointment. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleBookAnother() {
    onDraftChange({
      patientName: draft.patientName,
      doctorName: '',
      specialty: '',
      visitType: 'In-person visit',
      appointmentDate: getTomorrowDateISO(),
      timeSlot: '',
      reason: '',
      notes: '',
    });
    setConfirmedRefId('');
    clearError();
    setStep(0);
  }

  function openRescheduleModal(apt: Appointment) {
    setRescheduling(apt);
    setRescheduleDate(apt.appointmentDate);
    setRescheduleSlot(apt.timeSlot);
  }

  async function handleSaveReschedule(e: React.FormEvent) {
    e.preventDefault();
    if (!rescheduling || !rescheduleDate || !rescheduleSlot) return;
    setRescheduleSaving(true);
    try {
      await onRescheduleAppointment(rescheduling.id, {
        appointmentDate: rescheduleDate,
        timeSlot: rescheduleSlot,
        visitType: rescheduling.visitType,
        reason: rescheduling.reason,
        notes: rescheduling.notes,
      });
      setRescheduling(null);
    } finally {
      setRescheduleSaving(false);
    }
  }

  const combinedNotes = [draft.reason.trim(), draft.notes.trim()].filter(Boolean).join(' — ');

  return (
    <div className="flex flex-col gap-6">
      {/* Breadcrumbs & Page Title */}
      <div className="flex flex-col gap-3">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 text-[12px] text-light-on-surface-variant"
        >
          <button
            type="button"
            onClick={onNavigateDashboard}
            className="hover:text-light-primary focus-visible:outline-none focus-visible:underline cursor-pointer"
          >
            Patient dashboard
          </button>
          <span aria-hidden="true">/</span>
          <span className="text-light-on-surface">
            {subTab === 'book' ? 'Book an appointment' : 'My appointments'}
          </span>
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-[28px] leading-[36px] font-semibold tracking-[-0.25px] text-light-on-surface text-balance">
              {subTab === 'book' ? 'Book an appointment' : 'My appointments'}
            </h1>
            <p className="font-body text-[14px] leading-[22px] text-light-on-surface-variant">
              {subTab === 'book'
                ? 'Choose a doctor, select a live available time slot, and submit your visit request.'
                : 'Track clinician confirmation, view visit notes, reschedule, or cancel upcoming appointments.'}
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Appointments view"
            className="inline-flex items-center gap-1 p-1 rounded-md bg-light-surface-container border border-light-outline-variant self-start sm:self-auto shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'book'}
              onClick={() => setSubTab('book')}
              className={`px-3.5 py-1.5 rounded text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                subTab === 'book'
                  ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              Book appointment
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'list'}
              onClick={() => setSubTab('list')}
              className={`px-3.5 py-1.5 rounded text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                subTab === 'list'
                  ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              My appointments ({appointments.length})
            </button>
          </div>
        </div>
      </div>

      {/* Sign-in sync banner when unauthenticated */}
      {!isSignedIn && (
        <div className="bg-light-surface-container-low border border-light-outline-variant rounded-md px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className="material-symbols-outlined text-light-primary text-[20px] shrink-0"
              aria-hidden="true"
            >
              info
            </span>
            <span className="font-body text-[13px] text-light-on-surface">
              Sign in with Google to save appointments directly to your Harbor Health patient
              record across sessions.
            </span>
          </div>
          <button
            type="button"
            onClick={() => void onSignIn()}
            className="px-3.5 py-1.5 rounded bg-light-primary text-light-on-primary text-[13px] font-medium hover:bg-light-primary-container whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sign in with Google
          </button>
        </div>
      )}

      {subTab === 'book' ? (
        <>
          {/* Step Indicator */}
          <nav
            aria-label="Booking progress"
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4"
          >
            <ol className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { idx: 0 as const, label: 'Doctor & visit type', num: '1' },
                { idx: 1 as const, label: 'Date, time & notes', num: '2' },
                { idx: 2 as const, label: 'Review & confirm', num: '3' },
              ].map((item) => {
                const isActive = step === item.idx;
                const isCompleted = step > item.idx;
                return (
                  <li key={item.num}>
                    <button
                      type="button"
                      onClick={() => handleStepTabClick(item.idx)}
                      aria-current={isActive ? 'step' : undefined}
                      className={`w-full flex items-center gap-3 p-2.5 rounded text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary cursor-pointer ${
                        isActive
                          ? 'bg-light-surface-variant text-light-primary'
                          : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
                      }`}
                    >
                      <span
                        className={`inline-flex items-center justify-center w-7 h-7 rounded-full font-mono text-[13px] font-medium shrink-0 tabular-nums ${
                          isActive || isCompleted
                            ? 'bg-light-primary text-light-on-primary'
                            : 'bg-light-surface-container-high text-light-on-surface-variant'
                        }`}
                      >
                        {isCompleted ? (
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            check
                          </span>
                        ) : (
                          item.num
                        )}
                      </span>
                      <span className="font-body text-[14px] font-medium">{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>

          {/* Inline Validation Alert */}
          {errorMsg && (
            <div
              role="alert"
              className="bg-light-error-container border border-light-error rounded-md p-4 flex items-start gap-3"
            >
              <span
                className="material-symbols-outlined text-light-error text-[20px] shrink-0 mt-0.5"
                aria-hidden="true"
              >
                error
              </span>
              <div className="flex flex-col gap-0.5">
                <span className="font-body text-[14px] font-medium text-light-on-error-container">
                  Required details missing
                </span>
                <span className="font-body text-[13px] text-light-on-error-container">
                  {errorMsg}
                </span>
              </div>
            </div>
          )}

          {/* STEP 1: Doctor & Consultation Type */}
          {step === 0 && (
            <section
              aria-labelledby="step-1-heading"
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-6"
            >
              <div className="flex flex-col gap-1">
                <h2
                  id="step-1-heading"
                  className="font-headline text-[22px] leading-[28px] font-semibold text-light-on-surface"
                >
                  Step 1: Select doctor and visit type
                </h2>
                <p className="font-body text-[13px] text-light-on-surface-variant">
                  Enter a clinician name or choose from available Harbor Health specialists below.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-[12px] font-medium text-light-on-surface">
                    Patient name
                  </span>
                  <input
                    id="booking-patient-name"
                    type="text"
                    maxLength={FIELD_LIMITS.displayNameMax}
                    placeholder="Your full name"
                    value={draft.patientName}
                    onChange={(e) => {
                      clearError();
                      onDraftChange({ ...draft, patientName: e.target.value });
                    }}
                    className="w-full px-3.5 py-2.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface placeholder:text-light-on-surface-variant font-body text-[14px] focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-[12px] font-medium text-light-on-surface">
                    Doctor name
                  </span>
                  <input
                    id="booking-doctor-name"
                    type="text"
                    maxLength={FIELD_LIMITS.doctorNameMax}
                    placeholder="Enter doctor name"
                    value={draft.doctorName}
                    onChange={(e) => {
                      clearError();
                      onDraftChange({ ...draft, doctorName: e.target.value });
                    }}
                    className="w-full px-3.5 py-2.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface placeholder:text-light-on-surface-variant font-body text-[14px] focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-[12px] font-medium text-light-on-surface">
                    Specialty
                  </span>
                  <select
                    id="booking-specialty"
                    value={draft.specialty}
                    onChange={(e) => {
                      clearError();
                      onDraftChange({ ...draft, specialty: e.target.value });
                    }}
                    className="w-full px-3.5 py-2.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-[14px] focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
                  >
                    <option value="">Select specialty</option>
                    {SPECIALTIES.map((spec) => (
                      <option key={spec} value={spec}>
                        {spec}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex flex-col gap-2">
                <span className="font-body text-[12px] font-medium text-light-on-surface">
                  Recommended Harbor Health clinicians
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {DOCTORS.slice(0, 4).map((docItem) => {
                    const isSelected =
                      draft.doctorName.trim().toLowerCase() === docItem.name.toLowerCase();
                    const openOnSelectedDate = getSlotAvailability(
                      docItem.name,
                      draft.appointmentDate,
                      appointments,
                      slotBlocks
                    ).filter((s) => s.available).length;
                    return (
                      <button
                        key={docItem.id}
                        type="button"
                        onClick={() => {
                          clearError();
                          onDraftChange({
                            ...draft,
                            doctorName: docItem.name,
                            specialty: docItem.specialty,
                            timeSlot: '',
                          });
                        }}
                        className={`text-left p-4 rounded border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary flex items-center justify-between gap-3 cursor-pointer ${
                          isSelected
                            ? 'border-light-primary bg-light-surface-variant/50'
                            : 'border-light-outline-variant bg-light-surface-container-low hover:border-light-primary'
                        }`}
                      >
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <span className="font-body text-[14px] font-medium text-light-on-surface truncate">
                            {docItem.name}
                          </span>
                          <span className="font-body text-[12px] text-light-on-surface-variant">
                            {docItem.specialty} ·{' '}
                            {docItem.supportsVideo ? 'In-person or Video' : 'In-person visit'} ·{' '}
                            <span className="tabular-nums">{openOnSelectedDate} open</span>
                          </span>
                        </div>
                        <span className="font-body text-[12px] font-medium text-light-primary whitespace-nowrap shrink-0">
                          {isSelected ? 'Selected' : 'Select'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <fieldset className="flex flex-col gap-2">
                <legend className="font-body text-[12px] font-medium text-light-on-surface mb-1">
                  Consultation type
                </legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label
                    className={`flex items-center gap-3 p-4 rounded border cursor-pointer transition-colors ${
                      draft.visitType === 'In-person visit'
                        ? 'border-light-primary bg-light-surface-variant/30'
                        : 'border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary'
                    }`}
                  >
                    <input
                      type="radio"
                      name="visitType"
                      value="In-person visit"
                      checked={draft.visitType === 'In-person visit'}
                      onChange={() =>
                        onDraftChange({ ...draft, visitType: 'In-person visit' })
                      }
                      className="text-light-primary focus:ring-light-primary"
                    />
                    <div className="flex flex-col gap-0.5">
                      <span className="font-body text-[14px] font-medium text-light-on-surface">
                        In-person visit
                      </span>
                      <span className="font-body text-[12px] text-light-on-surface-variant">
                        {matchedDoctor ? matchedDoctor.clinicLocation : 'Meet at the clinic location'}
                      </span>
                    </div>
                  </label>

                  <label
                    className={`flex items-center gap-3 p-4 rounded border cursor-pointer transition-colors ${
                      draft.visitType === 'Online consultation (Video)'
                        ? 'border-light-primary bg-light-surface-variant/30'
                        : 'border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary'
                    }`}
                  >
                    <input
                      type="radio"
                      name="visitType"
                      value="Online consultation (Video)"
                      checked={draft.visitType === 'Online consultation (Video)'}
                      onChange={() =>
                        onDraftChange({
                          ...draft,
                          visitType: 'Online consultation (Video)',
                        })
                      }
                      className="text-light-primary focus:ring-light-primary"
                    />
                    <div className="flex flex-col gap-0.5">
                      <span className="font-body text-[14px] font-medium text-light-on-surface">
                        Online consultation (Video)
                      </span>
                      <span className="font-body text-[12px] text-light-on-surface-variant">
                        Secure Harbor Health telehealth visit room
                      </span>
                    </div>
                  </label>
                </div>
              </fieldset>

              <footer className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={onNavigateDashboard}
                  className="inline-flex items-center justify-center px-4 py-2.5 rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant font-body text-[14px] font-medium hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  id="to-step-2"
                  type="button"
                  onClick={handleContinueToStep2}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-light-primary text-light-on-primary font-body text-[14px] font-medium hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 cursor-pointer"
                >
                  Continue to date &amp; time
                </button>
              </footer>
            </section>
          )}

          {/* STEP 2: Date, Time Slot & Notes */}
          {step === 1 && (
            <section
              aria-labelledby="step-2-heading"
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-6"
            >
              <div className="flex flex-col gap-1">
                <h2
                  id="step-2-heading"
                  className="font-headline text-[22px] leading-[28px] font-semibold text-light-on-surface"
                >
                  Step 2: Choose date, time slot, and notes
                </h2>
                <p className="font-body text-[13px] text-light-on-surface-variant">
                  Live schedule for {draft.doctorName || 'your clinician'}:{' '}
                  <span className="font-mono tabular-nums font-medium text-light-on-surface">
                    {openSlotsCount} of {slotAvailability.length}
                  </span>{' '}
                  slots open on {draft.appointmentDate}.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-[12px] font-medium text-light-on-surface">
                    Appointment date
                  </span>
                  <input
                    id="booking-date"
                    type="date"
                    min={getTodayDateISO()}
                    value={draft.appointmentDate}
                    onChange={(e) => {
                      clearError();
                      onDraftChange({ ...draft, appointmentDate: e.target.value, timeSlot: '' });
                    }}
                    className="w-full px-3.5 py-2.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-mono text-[14px] tabular-nums focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-[12px] font-medium text-light-on-surface">
                    Reason for visit
                  </span>
                  <input
                    id="booking-reason"
                    type="text"
                    maxLength={FIELD_LIMITS.reasonMax}
                    placeholder="Enter reason for visit (e.g., Annual checkup)"
                    value={draft.reason}
                    onChange={(e) =>
                      onDraftChange({ ...draft, reason: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface placeholder:text-light-on-surface-variant font-body text-[14px] focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
                  />
                </label>
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-body text-[12px] font-medium text-light-on-surface">
                    Select an available time slot
                  </span>
                  <span className="font-body text-[12px] text-light-on-surface-variant">
                    Booked or clinician-blocked slots are disabled
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
                  {slotAvailability.map((item) => {
                    const isSelected = draft.timeSlot === item.slot && item.available;
                    if (!item.available) {
                      return (
                        <button
                          key={item.slot}
                          type="button"
                          disabled
                          aria-disabled="true"
                          title={
                            item.reason === 'blocked'
                              ? 'Blocked by clinician'
                              : 'Already booked'
                          }
                          className="px-3 py-2.5 rounded border border-light-outline-variant bg-light-surface-container-high text-light-on-surface-variant font-mono text-[13px] font-medium opacity-50 cursor-not-allowed line-through tabular-nums"
                        >
                          {item.slot}
                        </button>
                      );
                    }
                    return (
                      <button
                        key={item.slot}
                        type="button"
                        onClick={() => {
                          clearError();
                          onDraftChange({ ...draft, timeSlot: item.slot });
                        }}
                        className={`px-3 py-2.5 rounded border font-mono text-[13px] font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary cursor-pointer ${
                          isSelected
                            ? 'bg-light-primary text-light-on-primary border-light-primary'
                            : 'border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:border-light-primary'
                        }`}
                      >
                        {item.slot}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="font-body text-[12px] font-medium text-light-on-surface">
                  Appointment notes (optional)
                </span>
                <textarea
                  id="booking-notes"
                  rows={3}
                  maxLength={FIELD_LIMITS.notesMax}
                  placeholder="Share symptoms, questions, or preparation notes for your clinician"
                  value={draft.notes}
                  onChange={(e) => onDraftChange({ ...draft, notes: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface placeholder:text-light-on-surface-variant font-body text-[14px] focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
                />
              </label>

              <footer className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-light-outline-variant">
                <button
                  id="back-to-step-1"
                  type="button"
                  onClick={() => {
                    clearError();
                    setStep(0);
                  }}
                  className="inline-flex items-center justify-center px-4 py-2.5 rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant font-body text-[14px] font-medium hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary cursor-pointer"
                >
                  Back
                </button>
                <button
                  id="to-step-3"
                  type="button"
                  onClick={handleContinueToStep3}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-light-primary text-light-on-primary font-body text-[14px] font-medium hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 cursor-pointer"
                >
                  Review appointment
                </button>
              </footer>
            </section>
          )}

          {/* STEP 3: Review & Confirm */}
          {step === 2 && (
            <section
              aria-labelledby="step-3-heading"
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <h2
                    id="step-3-heading"
                    className="font-headline text-[22px] leading-[28px] font-semibold text-light-on-surface"
                  >
                    Step 3: Review your appointment
                  </h2>
                  <p className="font-body text-[13px] text-light-on-surface-variant">
                    Check all details before submitting. Once submitted, your clinician can select
                    and confirm your visit in the Doctor Dashboard.
                  </p>
                </div>
                <button
                  id="edit-from-review"
                  type="button"
                  onClick={() => setStep(0)}
                  className="inline-flex items-center justify-center px-3.5 py-2 rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant font-body text-[14px] font-medium hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary cursor-pointer"
                >
                  Edit details
                </button>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-light-surface-container-low rounded-md p-5 border border-light-outline-variant">
                <div className="flex flex-col gap-0.5">
                  <dt className="font-body text-[12px] font-medium text-light-on-surface-variant">
                    Patient
                  </dt>
                  <dd className="font-body text-[16px] font-medium text-light-on-surface">
                    {draft.patientName.trim() || 'Patient'}
                  </dd>
                </div>
                <div className="flex flex-col gap-0.5">
                  <dt className="font-body text-[12px] font-medium text-light-on-surface-variant">
                    Doctor &amp; specialty
                  </dt>
                  <dd className="font-body text-[16px] font-medium text-light-on-surface">
                    {draft.doctorName.trim()} · {draft.specialty || 'General Practice'}
                  </dd>
                </div>
                <div className="flex flex-col gap-0.5">
                  <dt className="font-body text-[12px] font-medium text-light-on-surface-variant">
                    Consultation type
                  </dt>
                  <dd className="font-body text-[16px] font-medium text-light-on-surface">
                    {draft.visitType}
                  </dd>
                </div>
                <div className="flex flex-col gap-0.5">
                  <dt className="font-body text-[12px] font-medium text-light-on-surface-variant">
                    Date &amp; time slot
                  </dt>
                  <dd className="font-mono text-[13px] font-medium text-light-on-surface tabular-nums">
                    {draft.appointmentDate} · {draft.timeSlot}
                  </dd>
                </div>
                <div className="sm:col-span-2 flex flex-col gap-0.5 pt-2 border-t border-light-outline-variant">
                  <dt className="font-body text-[12px] font-medium text-light-on-surface-variant">
                    Reason &amp; notes
                  </dt>
                  <dd className="font-body text-[14px] text-light-on-surface">
                    {combinedNotes || 'No additional notes provided'}
                  </dd>
                </div>
              </dl>

              <footer className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-light-outline-variant">
                <button
                  id="back-to-step-2"
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center justify-center px-4 py-2.5 rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant font-body text-[14px] font-medium hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary cursor-pointer"
                >
                  Back
                </button>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={onNavigateDashboard}
                    className="inline-flex items-center justify-center px-4 py-2.5 rounded text-light-error font-body text-[14px] font-medium hover:bg-light-error-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-error cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    id="confirm-booking-btn"
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleConfirmBooking()}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-light-primary text-light-on-primary font-body text-[14px] font-medium hover:bg-light-primary-container disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      check_circle
                    </span>
                    <span>{submitting ? 'Submitting...' : 'Confirm booking'}</span>
                  </button>
                </div>
              </footer>
            </section>
          )}

          {/* STEP 4: Confirmed State */}
          {step === 3 && (
            <section
              aria-labelledby="confirmed-heading"
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-8 shadow-sm flex flex-col items-start gap-5"
            >
              <div
                role="status"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-warning-container text-on-warning-container font-body text-[12px] font-medium"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  schedule
                </span>
                <span>Submitted · Pending doctor confirmation</span>
              </div>

              <div className="flex flex-col gap-1">
                <h2
                  id="confirmed-heading"
                  className="font-headline text-[22px] leading-[28px] font-semibold text-light-on-surface"
                >
                  Appointment request submitted
                </h2>
                <p className="font-body text-[14px] text-light-on-surface-variant">
                  Your time slot is now reserved and appears in the Doctor Dashboard for clinician
                  selection and confirmation.
                </p>
              </div>

              <dl className="w-full grid grid-cols-1 sm:grid-cols-3 gap-4 bg-light-surface-container-low rounded-md p-4 border border-light-outline-variant">
                <div>
                  <dt className="text-[12px] text-light-on-surface-variant">Reference ID</dt>
                  <dd className="font-mono text-[13px] font-medium text-light-on-surface tabular-nums">
                    {confirmedRefId.slice(0, 10).toUpperCase()}
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] text-light-on-surface-variant">Clinician</dt>
                  <dd className="text-[14px] font-medium text-light-on-surface">
                    {draft.doctorName}
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] text-light-on-surface-variant">Scheduled time</dt>
                  <dd className="font-mono text-[13px] font-medium text-light-on-surface tabular-nums">
                    {draft.appointmentDate} · {draft.timeSlot}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleBookAnother}
                  className="inline-flex items-center justify-center px-4 py-2.5 rounded bg-light-primary text-light-on-primary font-body text-[14px] font-medium hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary cursor-pointer"
                >
                  Book another appointment
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab('list')}
                  className="inline-flex items-center justify-center px-4 py-2.5 rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant font-body text-[14px] font-medium hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary cursor-pointer"
                >
                  View my appointments
                </button>
                <button
                  type="button"
                  onClick={onOpenDoctorDashboard}
                  className="inline-flex items-center justify-center px-4 py-2.5 rounded text-light-on-surface-variant font-body text-[14px] font-medium hover:text-light-primary cursor-pointer"
                >
                  Review in Doctor Dashboard
                </button>
              </div>
            </section>
          )}
        </>
      ) : (
        /* MY APPOINTMENTS LIST */
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-light-outline-variant">
            <div className="flex flex-wrap items-center gap-1 p-1 rounded bg-light-surface-container border border-light-outline-variant">
              {(['all', 'pending', 'confirmed', 'completed', 'cancelled'] as const).map(
                (status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusFilter(status)}
                    className={`px-3 py-1 rounded text-[12px] font-medium capitalize transition-colors cursor-pointer ${
                      statusFilter === status
                        ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                        : 'text-light-on-surface-variant hover:text-light-on-surface'
                    }`}
                  >
                    {status}
                  </button>
                )
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                handleBookAnother();
                setSubTab('book');
              }}
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-[13px] font-medium hover:bg-light-primary-container cursor-pointer"
            >
              New appointment
            </button>
          </div>

          {filteredAppointments.length === 0 ? (
            <div className="py-10 text-center flex flex-col items-center gap-3">
              <span
                className="material-symbols-outlined text-[32px] text-light-on-surface-variant"
                aria-hidden="true"
              >
                calendar_month
              </span>
              <p className="text-[15px] font-medium text-light-on-surface">
                No appointments found
              </p>
              <p className="text-[13px] text-light-on-surface-variant max-w-md">
                Book a visit with a Harbor Health clinician and track confirmation status here.
              </p>
              <button
                type="button"
                onClick={() => setSubTab('book')}
                className="mt-1 px-4 py-2 rounded bg-light-primary text-light-on-primary text-[13px] font-medium hover:bg-light-primary-container cursor-pointer"
              >
                Book an appointment
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-light-outline-variant">
              {filteredAppointments.map((apt) => (
                <li
                  key={apt.id}
                  className="py-4 first:pt-0 last:pb-0 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-headline text-[16px] font-semibold text-light-on-surface">
                        {apt.doctorName}
                      </span>
                      <span className="text-[13px] text-light-on-surface-variant">
                        {apt.specialty} · {apt.visitType}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-[13px]">
                      <span className="font-mono text-light-on-surface tabular-nums">
                        {apt.appointmentDate} · {apt.timeSlot}
                      </span>
                      <span aria-hidden="true" className="text-light-outline">
                        ·
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          apt.status === 'pending'
                            ? 'text-warning'
                            : apt.status === 'confirmed'
                            ? 'text-success'
                            : apt.status === 'cancelled'
                            ? 'text-light-error'
                            : 'text-light-primary'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                          {apt.status === 'pending'
                            ? 'schedule'
                            : apt.status === 'confirmed'
                            ? 'check_circle'
                            : apt.status === 'cancelled'
                            ? 'cancel'
                            : 'task_alt'}
                        </span>
                        <span className="capitalize">
                          {apt.status === 'pending' ? 'Pending doctor review' : apt.status}
                        </span>
                      </span>
                    </div>
                    {(apt.reason || apt.notes) && (
                      <p className="text-[13px] text-light-on-surface-variant mt-0.5">
                        {[apt.reason, apt.notes].filter(Boolean).join(' — ')}
                      </p>
                    )}
                    {apt.doctorNotes && (
                      <p className="text-[13px] text-light-primary mt-0.5">
                        Clinician note: {apt.doctorNotes}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {(apt.status === 'pending' || apt.status === 'confirmed') && (
                      <>
                        <button
                          type="button"
                          onClick={() => openRescheduleModal(apt)}
                          className="px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-[13px] font-medium text-light-primary hover:bg-light-surface-container-low cursor-pointer"
                        >
                          Reschedule
                        </button>
                        <button
                          type="button"
                          onClick={() => void onCancelAppointment(apt.id)}
                          className="px-3 py-1.5 rounded text-[13px] font-medium text-light-error hover:bg-light-error-container cursor-pointer"
                        >
                          Cancel visit
                        </button>
                      </>
                    )}
                    {(apt.status === 'cancelled' || apt.status === 'completed') && (
                      <button
                        type="button"
                        onClick={() => void onDeleteAppointment(apt.id)}
                        className="px-3 py-1.5 rounded text-[13px] font-medium text-light-on-surface-variant hover:bg-light-surface-container-low cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Reschedule Modal */}
      {rescheduling && (
        <div
          className="fixed inset-0 z-50 bg-light-on-surface/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reschedule-title"
        >
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md max-w-md w-full p-6 shadow-sm flex flex-col gap-4">
            <h2
              id="reschedule-title"
              className="font-headline text-[18px] font-semibold text-light-on-surface"
            >
              Reschedule with {rescheduling.doctorName}
            </h2>
            <form onSubmit={(e) => void handleSaveReschedule(e)} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-medium text-light-on-surface">New date</span>
                <input
                  type="date"
                  min={getTodayDateISO()}
                  value={rescheduleDate}
                  onChange={(e) => setRescheduleDate(e.target.value)}
                  className="w-full px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-mono text-[14px] tabular-nums"
                />
              </label>
              <div className="flex flex-col gap-1.5">
                <span className="text-[12px] font-medium text-light-on-surface">New time slot</span>
                <div className="grid grid-cols-3 gap-2">
                  {rescheduleAvailability.map((item) => (
                    <button
                      key={item.slot}
                      type="button"
                      disabled={!item.available}
                      onClick={() => setRescheduleSlot(item.slot)}
                      className={`px-2.5 py-2 rounded border font-mono text-[12px] tabular-nums ${
                        !item.available
                          ? 'border-light-outline-variant bg-light-surface-container-high opacity-50 line-through cursor-not-allowed'
                          : rescheduleSlot === item.slot
                          ? 'bg-light-primary text-light-on-primary border-light-primary cursor-pointer'
                          : 'border-light-outline-variant text-light-on-surface hover:border-light-primary cursor-pointer'
                      }`}
                    >
                      {item.slot}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => setRescheduling(null)}
                  className="px-4 py-2 rounded border border-light-outline-variant text-[13px] font-medium text-light-primary cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={rescheduleSaving}
                  className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-[13px] font-medium hover:bg-light-primary-container cursor-pointer"
                >
                  {rescheduleSaving ? 'Saving...' : 'Save new time'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
