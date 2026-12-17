import React, { useEffect, useMemo, useState } from 'react';
import {
  DOCTORS,
  getSlotAvailability,
  getTodayDateISO,
  getTomorrowDateISO,
} from '../data/doctors';
import {
  Appointment,
  AppointmentStatus,
  FIELD_LIMITS,
  SlotBlock,
  VisitType,
} from '../types';

interface DoctorDashboardViewProps {
  appointments: Appointment[];
  slotBlocks: SlotBlock[];
  isSignedIn: boolean;
  onSignIn: () => Promise<void>;
  onUpdateAppointment: (
    appointmentId: string,
    updates: {
      doctorName?: string;
      specialty?: string;
      appointmentDate?: string;
      timeSlot?: string;
      visitType?: VisitType;
      doctorNotes?: string;
      status?: AppointmentStatus;
    }
  ) => Promise<void>;
  onDeleteAppointment: (appointmentId: string) => Promise<void>;
  onToggleSlotBlock: (
    doctorName: string,
    blockDate: string,
    timeSlot: string,
    existingBlock?: SlotBlock
  ) => Promise<void>;
  onSeedSampleQueue: () => Promise<void>;
}

export const DoctorDashboardView: React.FC<DoctorDashboardViewProps> = ({
  appointments,
  slotBlocks,
  isSignedIn,
  onSignIn,
  onUpdateAppointment,
  onDeleteAppointment,
  onToggleSlotBlock,
  onSeedSampleQueue,
}) => {
  const [doctorFilter, setDoctorFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<'all' | AppointmentStatus>('all');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Selected appointment editable state
  const [editDoctor, setEditDoctor] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editSlot, setEditSlot] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [seeding, setSeeding] = useState(false);

  // Slot Manager state
  const [scheduleDoctor, setScheduleDoctor] = useState<string>(DOCTORS[0].name);
  const [scheduleDate, setScheduleDate] = useState<string>(getTomorrowDateISO());
  const [togglingSlot, setTogglingSlot] = useState<string | null>(null);

  const filteredAppointments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return appointments.filter((apt) => {
      if (
        doctorFilter !== 'All' &&
        apt.doctorName.trim().toLowerCase() !== doctorFilter.toLowerCase()
      ) {
        return false;
      }
      if (statusFilter !== 'all' && apt.status !== statusFilter) {
        return false;
      }
      if (dateFilter && apt.appointmentDate !== dateFilter) {
        return false;
      }
      if (q) {
        const hay = `${apt.patientName} ${apt.doctorName} ${apt.specialty} ${apt.reason}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [appointments, doctorFilter, statusFilter, dateFilter, searchQuery]);

  // Keep a valid selected appointment when list updates
  useEffect(() => {
    if (filteredAppointments.length === 0) {
      setSelectedId(null);
      return;
    }
    const stillVisible = filteredAppointments.some((a) => a.id === selectedId);
    if (!stillVisible) {
      setSelectedId(filteredAppointments[0].id);
    }
  }, [filteredAppointments, selectedId]);

  const selectedAppointment = useMemo(
    () => filteredAppointments.find((a) => a.id === selectedId) || null,
    [filteredAppointments, selectedId]
  );

  useEffect(() => {
    if (selectedAppointment) {
      setEditDoctor(selectedAppointment.doctorName);
      setEditDate(selectedAppointment.appointmentDate);
      setEditSlot(selectedAppointment.timeSlot);
      setEditNotes(selectedAppointment.doctorNotes || '');
      setFeedbackMsg('');
    }
  }, [selectedAppointment]);

  // Sync schedule manager doctor when doctorFilter changes
  useEffect(() => {
    if (doctorFilter !== 'All') {
      setScheduleDoctor(doctorFilter);
    }
  }, [doctorFilter]);

  const pendingCount = appointments.filter((a) => a.status === 'pending').length;
  const confirmedCount = appointments.filter((a) => a.status === 'confirmed').length;
  const completedCount = appointments.filter((a) => a.status === 'completed').length;

  const scheduleAvailability = useMemo(
    () => getSlotAvailability(scheduleDoctor, scheduleDate, appointments, slotBlocks),
    [scheduleDoctor, scheduleDate, appointments, slotBlocks]
  );
  const openSlotsCount = scheduleAvailability.filter((s) => s.available).length;

  const editSlotAvailability = useMemo(
    () =>
      selectedAppointment
        ? getSlotAvailability(
            editDoctor || selectedAppointment.doctorName,
            editDate || selectedAppointment.appointmentDate,
            appointments,
            slotBlocks,
            selectedAppointment.id
          )
        : [],
    [selectedAppointment, editDoctor, editDate, appointments, slotBlocks]
  );

  async function handleAction(nextStatus?: AppointmentStatus) {
    if (!selectedAppointment) return;
    setSaving(true);
    setFeedbackMsg('');
    try {
      const matchedDoc = DOCTORS.find(
        (d) => d.name.toLowerCase() === editDoctor.trim().toLowerCase()
      );
      await onUpdateAppointment(selectedAppointment.id, {
        doctorName: editDoctor.trim() || selectedAppointment.doctorName,
        specialty: matchedDoc ? matchedDoc.specialty : selectedAppointment.specialty,
        appointmentDate: editDate || selectedAppointment.appointmentDate,
        timeSlot: editSlot || selectedAppointment.timeSlot,
        doctorNotes: editNotes,
        status: nextStatus ?? selectedAppointment.status,
      });
      setFeedbackMsg(
        nextStatus === 'confirmed'
          ? 'Appointment selected and confirmed.'
          : nextStatus === 'completed'
          ? 'Appointment marked as completed.'
          : nextStatus === 'cancelled'
          ? 'Appointment cancelled and slot released.'
          : 'Changes saved.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleSeedQueue() {
    setSeeding(true);
    try {
      await onSeedSampleQueue();
    } finally {
      setSeeding(false);
    }
  }

  async function handleToggleSlot(
    slot: string,
    existingBlock?: SlotBlock
  ) {
    setTogglingSlot(slot);
    try {
      await onToggleSlotBlock(scheduleDoctor, scheduleDate, slot, existingBlock);
    } finally {
      setTogglingSlot(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-[28px] leading-[36px] font-semibold tracking-[-0.25px] text-light-on-surface text-balance">
            Doctor dashboard
          </h1>
          <p className="font-body text-[14px] leading-[22px] text-light-on-surface-variant">
            Select incoming patient appointments to confirm, reassign, record clinical notes, or
            manage live clinic slot availability.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <select
            aria-label="Filter by clinician"
            value={doctorFilter}
            onChange={(e) => setDoctorFilter(e.target.value)}
            className="px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-[13px] font-medium text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
          >
            <option value="All">All clinicians</option>
            {DOCTORS.map((doc) => (
              <option key={doc.id} value={doc.name}>
                {doc.name}
              </option>
            ))}
          </select>

          {appointments.length === 0 && (
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedQueue()}
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-[13px] font-medium hover:bg-light-primary-container disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              {seeding ? 'Loading queue...' : 'Load sample queue'}
            </button>
          )}
        </div>
      </div>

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
              Operating in local session mode. Sign in with Google to synchronize clinician updates
              and slot blocks with Firestore.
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

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-col gap-1">
          <span className="text-[12px] font-medium text-light-on-surface-variant">
            Pending selection
          </span>
          <span className="font-headline text-[26px] font-bold text-light-secondary tabular-nums">
            {pendingCount}
          </span>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-col gap-1">
          <span className="text-[12px] font-medium text-light-on-surface-variant">
            Confirmed visits
          </span>
          <span className="font-headline text-[26px] font-bold text-light-primary tabular-nums">
            {confirmedCount}
          </span>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-col gap-1">
          <span className="text-[12px] font-medium text-light-on-surface-variant">
            Completed visits
          </span>
          <span className="font-headline text-[26px] font-bold text-light-on-surface tabular-nums">
            {completedCount}
          </span>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-col gap-1">
          <span className="text-[12px] font-medium text-light-on-surface-variant">
            Open slots ({scheduleDate})
          </span>
          <span className="font-headline text-[26px] font-bold text-light-on-surface tabular-nums">
            {openSlotsCount} / {scheduleAvailability.length}
          </span>
        </div>
      </div>

      {/* Main Split Workspace: Queue (Left) + Selected Appointment Inspector (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Filterable Appointment Queue */}
        <section
          aria-labelledby="queue-heading"
          className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2
              id="queue-heading"
              className="font-headline text-[18px] font-semibold text-light-on-surface"
            >
              Appointment queue
            </h2>
            <span className="font-mono text-[12px] text-light-on-surface-variant tabular-nums">
              {filteredAppointments.length} shown
            </span>
          </div>

          {/* Search & Date Filter */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <label className="sm:col-span-2 relative">
              <span className="sr-only">Search appointments</span>
              <span
                className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              >
                search
              </span>
              <input
                type="search"
                placeholder="Search patient, clinician, or reason"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-[13px] text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
              />
            </label>

            <div className="flex items-center gap-1.5">
              <input
                type="date"
                aria-label="Filter by appointment date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="w-full px-2.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-mono text-[12px] tabular-nums focus:outline-none focus:border-light-primary"
              />
              {dateFilter && (
                <button
                  type="button"
                  onClick={() => setDateFilter('')}
                  aria-label="Clear date filter"
                  className="px-2 py-2 rounded border border-light-outline-variant text-[12px] text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Status Tabs */}
          <div className="flex flex-wrap items-center gap-1 p-1 rounded bg-light-surface-container border border-light-outline-variant self-start">
            {(['all', 'pending', 'confirmed', 'completed', 'cancelled'] as const).map((status) => (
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
            ))}
          </div>

          {/* Queue Rows */}
          {filteredAppointments.length === 0 ? (
            <div className="py-10 text-center flex flex-col items-center gap-2 border-t border-light-outline-variant">
              <span
                className="material-symbols-outlined text-[28px] text-light-on-surface-variant"
                aria-hidden="true"
              >
                event_available
              </span>
              <p className="text-[14px] font-medium text-light-on-surface">
                No appointments match your filters
              </p>
              <p className="text-[12px] text-light-on-surface-variant">
                Book an appointment in Patient Portal or load a sample clinic queue.
              </p>
              {appointments.length === 0 && (
                <button
                  type="button"
                  disabled={seeding}
                  onClick={() => void handleSeedQueue()}
                  className="mt-2 px-4 py-2 rounded bg-light-primary text-light-on-primary text-[13px] font-medium hover:bg-light-primary-container cursor-pointer"
                >
                  {seeding ? 'Loading queue...' : 'Load sample queue'}
                </button>
              )}
            </div>
          ) : (
            <ul className="divide-y divide-light-outline-variant border-t border-light-outline-variant">
              {filteredAppointments.map((apt) => {
                const isSelected = apt.id === selectedId;
                return (
                  <li key={apt.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(apt.id)}
                      className={`w-full text-left py-3.5 px-3 -mx-0 rounded transition-colors flex items-start justify-between gap-3 cursor-pointer ${
                        isSelected
                          ? 'bg-light-surface-variant/45'
                          : 'hover:bg-light-surface-container-low'
                      }`}
                    >
                      <div className="flex flex-col gap-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-headline text-[15px] font-semibold text-light-on-surface">
                            {apt.patientName || 'Patient'}
                          </span>
                          <span className="text-[12px] text-light-on-surface-variant">
                            for {apt.doctorName} · {apt.specialty}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-[12px]">
                          <span className="font-mono text-light-on-surface tabular-nums">
                            {apt.appointmentDate} · {apt.timeSlot}
                          </span>
                          <span aria-hidden="true" className="text-light-outline">
                            ·
                          </span>
                          <span className="text-light-on-surface-variant">{apt.visitType}</span>
                        </div>

                        {apt.reason && (
                          <p className="text-[12px] text-light-on-surface-variant truncate">
                            {apt.reason}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <span
                          className={`inline-flex items-center gap-1 text-[12px] font-medium ${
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
                          <span className="capitalize">{apt.status}</span>
                        </span>
                        <span className="text-[11px] font-medium text-light-primary">
                          {isSelected ? 'Selected' : 'Select'}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Right Column: Selected Appointment Detail & Action Panel */}
        <aside
          aria-labelledby="selected-apt-heading"
          className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-4"
        >
          <h2
            id="selected-apt-heading"
            className="font-headline text-[18px] font-semibold text-light-on-surface"
          >
            Selected appointment
          </h2>

          {!selectedAppointment ? (
            <p className="text-[13px] text-light-on-surface-variant py-6">
              Select an appointment from the queue to inspect patient details, assign a clinician,
              confirm the visit, or update clinical notes.
            </p>
          ) : (
            <div className="flex flex-col gap-4">
              {feedbackMsg && (
                <div
                  role="status"
                  className="bg-success-container text-on-success-container rounded px-3 py-2 text-[13px] font-medium flex items-center gap-2"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    check_circle
                  </span>
                  <span>{feedbackMsg}</span>
                </div>
              )}

              <dl className="bg-light-surface-container-low border border-light-outline-variant rounded-md p-4 flex flex-col gap-2 text-[13px]">
                <div className="flex justify-between gap-2">
                  <dt className="text-light-on-surface-variant">Patient</dt>
                  <dd className="font-medium text-light-on-surface">
                    {selectedAppointment.patientName || 'Patient'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-light-on-surface-variant">Visit type</dt>
                  <dd className="text-light-on-surface">{selectedAppointment.visitType}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-light-on-surface-variant">Status</dt>
                  <dd className="font-medium capitalize text-light-on-surface">
                    {selectedAppointment.status}
                  </dd>
                </div>
                {(selectedAppointment.reason || selectedAppointment.notes) && (
                  <div className="pt-2 border-t border-light-outline-variant flex flex-col gap-0.5">
                    <dt className="text-light-on-surface-variant">Patient reason &amp; notes</dt>
                    <dd className="text-light-on-surface">
                      {[selectedAppointment.reason, selectedAppointment.notes]
                        .filter(Boolean)
                        .join(' — ')}
                    </dd>
                  </div>
                )}
              </dl>

              {/* Editable Clinician / Date / Slot / Doctor Notes */}
              <div className="flex flex-col gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-[12px] font-medium text-light-on-surface">
                    Assigned clinician
                  </span>
                  <select
                    value={editDoctor}
                    disabled={
                      selectedAppointment.status === 'cancelled' ||
                      selectedAppointment.status === 'completed'
                    }
                    onChange={(e) => setEditDoctor(e.target.value)}
                    className="w-full px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-[13px] text-light-on-surface disabled:opacity-60"
                  >
                    {DOCTORS.map((doc) => (
                      <option key={doc.id} value={doc.name}>
                        {doc.name} ({doc.specialty})
                      </option>
                    ))}
                    {!DOCTORS.some((d) => d.name === editDoctor) && editDoctor && (
                      <option value={editDoctor}>{editDoctor}</option>
                    )}
                  </select>
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="text-[12px] font-medium text-light-on-surface">Date</span>
                    <input
                      type="date"
                      min={getTodayDateISO()}
                      value={editDate}
                      disabled={
                        selectedAppointment.status === 'cancelled' ||
                        selectedAppointment.status === 'completed'
                      }
                      onChange={(e) => setEditDate(e.target.value)}
                      className="w-full px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-mono text-[13px] tabular-nums disabled:opacity-60"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[12px] font-medium text-light-on-surface">Time slot</span>
                    <select
                      value={editSlot}
                      disabled={
                        selectedAppointment.status === 'cancelled' ||
                        selectedAppointment.status === 'completed'
                      }
                      onChange={(e) => setEditSlot(e.target.value)}
                      className="w-full px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-mono text-[13px] tabular-nums disabled:opacity-60"
                    >
                      {editSlotAvailability.map((item) => (
                        <option
                          key={item.slot}
                          value={item.slot}
                          disabled={!item.available && item.slot !== selectedAppointment.timeSlot}
                        >
                          {item.slot}
                          {!item.available && item.slot !== selectedAppointment.timeSlot
                            ? ' (Unavailable)'
                            : ''}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="text-[12px] font-medium text-light-on-surface">
                    Clinician notes
                  </span>
                  <textarea
                    rows={3}
                    maxLength={FIELD_LIMITS.notesMax}
                    placeholder="Add triage instructions, prep requirements, or consultation summary"
                    value={editNotes}
                    disabled={selectedAppointment.status === 'cancelled'}
                    onChange={(e) => setEditNotes(e.target.value)}
                    className="w-full px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-[13px] text-light-on-surface disabled:opacity-60"
                  />
                </label>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-light-outline-variant">
                {selectedAppointment.status === 'pending' && (
                  <>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleAction('confirmed')}
                      className="flex-1 px-4 py-2 rounded bg-light-primary text-light-on-primary text-[13px] font-medium hover:bg-light-primary-container disabled:opacity-60 whitespace-nowrap cursor-pointer"
                    >
                      {saving ? 'Updating...' : 'Select & confirm'}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleAction('cancelled')}
                      className="px-3.5 py-2 rounded text-[13px] font-medium text-light-error hover:bg-light-error-container disabled:opacity-60 cursor-pointer"
                    >
                      Decline
                    </button>
                  </>
                )}

                {selectedAppointment.status === 'confirmed' && (
                  <>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleAction('completed')}
                      className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-[13px] font-medium hover:bg-light-primary-container disabled:opacity-60 whitespace-nowrap cursor-pointer"
                    >
                      {saving ? 'Updating...' : 'Mark completed'}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleAction()}
                      className="px-3.5 py-2 rounded border border-light-outline-variant text-[13px] font-medium text-light-primary hover:bg-light-surface-container-low disabled:opacity-60 cursor-pointer"
                    >
                      Save changes
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleAction('cancelled')}
                      className="px-3.5 py-2 rounded text-[13px] font-medium text-light-error hover:bg-light-error-container disabled:opacity-60 cursor-pointer"
                    >
                      Cancel visit
                    </button>
                  </>
                )}

                {(selectedAppointment.status === 'completed' ||
                  selectedAppointment.status === 'cancelled') && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void onDeleteAppointment(selectedAppointment.id)}
                    className="px-3.5 py-2 rounded border border-light-outline-variant text-[13px] font-medium text-light-on-surface-variant hover:bg-light-surface-container-low cursor-pointer"
                  >
                    Remove from list
                  </button>
                )}
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Dynamic Slot Availability Manager */}
      <section
        aria-labelledby="slot-manager-heading"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2
              id="slot-manager-heading"
              className="font-headline text-[18px] font-semibold text-light-on-surface"
            >
              Dynamic clinic slot availability
            </h2>
            <p className="text-[13px] text-light-on-surface-variant">
              Click any open slot to block it for rounds or admin time, or click a blocked slot to
              reopen it for patient booking.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Select clinician schedule"
              value={scheduleDoctor}
              onChange={(e) => setScheduleDoctor(e.target.value)}
              className="px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-[13px] text-light-on-surface"
            >
              {DOCTORS.map((doc) => (
                <option key={doc.id} value={doc.name}>
                  {doc.name}
                </option>
              ))}
            </select>

            <input
              type="date"
              aria-label="Select schedule date"
              min={getTodayDateISO()}
              value={scheduleDate}
              onChange={(e) => setScheduleDate(e.target.value)}
              className="px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-mono text-[13px] tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {scheduleAvailability.map((item) => {
            const isBooked = item.reason === 'booked';
            const isBlocked = item.reason === 'blocked';
            return (
              <button
                key={item.slot}
                type="button"
                disabled={isBooked || togglingSlot === item.slot}
                onClick={() => {
                  if (!isBooked) {
                    void handleToggleSlot(item.slot, item.block);
                  }
                }}
                className={`p-3 rounded border text-left flex flex-col gap-1 transition-colors ${
                  isBooked
                    ? 'border-light-primary bg-light-surface-variant/40 cursor-default'
                    : isBlocked
                    ? 'border-light-outline-variant bg-light-surface-container-high text-light-on-surface-variant hover:border-light-primary cursor-pointer'
                    : 'border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary cursor-pointer'
                }`}
              >
                <span className="font-mono text-[13px] font-medium text-light-on-surface tabular-nums">
                  {item.slot}
                </span>
                <span className="text-[11px] font-medium">
                  {isBooked ? (
                    <span className="text-light-primary">
                      Booked · {item.appointment?.patientName || 'Patient'}
                    </span>
                  ) : isBlocked ? (
                    <span className="text-light-error">Blocked (Click to open)</span>
                  ) : (
                    <span className="text-success">Open (Click to block)</span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
