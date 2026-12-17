import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import {
  AppointmentBookingView,
  BookingDraft,
} from './components/AppointmentBookingView';
import { DashboardView } from './components/DashboardView';
import { DoctorDashboardView } from './components/DoctorDashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FindDoctorsView } from './components/FindDoctorsView';
import { Header } from './components/Header';
import { InfoModal } from './components/InfoModal';
import { MedicalHistoryView } from './components/MedicalHistoryView';
import { PrescriptionsView } from './components/PrescriptionsView';
import { ProfileModal } from './components/ProfileModal';
import { getTodayDateISO, getTomorrowDateISO } from './data/doctors';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import {
  addPatientNote,
  cancelAppointment,
  createAppointment,
  createSlotBlock,
  deleteAppointment,
  deletePatientNote,
  fetchOrCreatePatientProfile,
  removeSlotBlock,
  requestPrescriptionRefill,
  rescheduleAppointment,
  seedDoctorQueueSample,
  seedSamplePatientData,
  updateAppointmentByDoctor,
  updatePatientNote,
  updatePatientProfile,
} from './services/portalService';
import {
  Appointment,
  AppointmentStatus,
  Doctor,
  MedicalRecord,
  PatientProfile,
  PortalSection,
  Prescription,
  SlotBlock,
  VisitType,
  WorkspaceMode,
} from './types';

const CLINICIAN_ADMIN_EMAIL = 'ajaysathasivam@gmail.com';

function createInitialGuestAppointments(): Appointment[] {
  const tomorrow = getTomorrowDateISO();
  const today = getTodayDateISO();
  return [
    {
      id: 'guest-apt-1',
      patientId: 'guest',
      patientName: 'Maya Lin',
      doctorName: 'Dr. Elena Vance',
      specialty: 'General Practice',
      visitType: 'In-person visit',
      appointmentDate: tomorrow,
      timeSlot: '09:30 AM',
      reason: 'Annual preventive checkup and blood panel review',
      notes: 'Requested early morning fasting lab draw.',
      doctorNotes: '',
      status: 'pending',
    },
    {
      id: 'guest-apt-2',
      patientId: 'guest',
      patientName: 'Arthur Pendelton',
      doctorName: 'Dr. Marcus Thorne',
      specialty: 'Cardiology',
      visitType: 'Online consultation (Video)',
      appointmentDate: tomorrow,
      timeSlot: '10:30 AM',
      reason: 'Home blood pressure log follow-up',
      notes: 'Average systolic reading 128 mmHg over 14 days.',
      doctorNotes: 'Review 2-week ambulatory BP log during video visit.',
      status: 'confirmed',
    },
    {
      id: 'guest-apt-3',
      patientId: 'guest',
      patientName: 'Sonia Alvarez',
      doctorName: 'Dr. Priya Nair',
      specialty: 'Dermatology',
      visitType: 'In-person visit',
      appointmentDate: today,
      timeSlot: '02:00 PM',
      reason: 'Annual skin screening',
      notes: 'No new lesions reported.',
      doctorNotes: '',
      status: 'pending',
    },
  ];
}

function HarborHealthPortal() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<PatientProfile | null>(null);
  const [authError, setAuthError] = useState('');

  // Persisted / Session Data
  const [appointments, setAppointments] = useState<Appointment[]>(createInitialGuestAppointments);
  const [slotBlocks, setSlotBlocks] = useState<SlotBlock[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [records, setRecords] = useState<MedicalRecord[]>([]);

  // Workspace & Navigation State
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>('patient');
  const [activeSection, setActiveSection] = useState<PortalSection>('appointments');
  const [appointmentsSubTab, setAppointmentsSubTab] = useState<'book' | 'list'>('book');
  const [bookingKey, setBookingKey] = useState(0);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [infoTopic, setInfoTopic] = useState<'privacy' | 'help' | null>(null);

  const [bookingDraft, setBookingDraft] = useState<BookingDraft>({
    patientName: '',
    doctorName: '',
    specialty: '',
    visitType: 'In-person visit',
    appointmentDate: getTomorrowDateISO(),
    timeSlot: '',
    reason: '',
    notes: '',
  });

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Load patient profile when authenticated
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setProfile(null);
      return;
    }
    let active = true;
    void fetchOrCreatePatientProfile(user).then((loadedProfile) => {
      if (active) {
        setProfile(loadedProfile);
        setBookingDraft((prev) =>
          prev.patientName ? prev : { ...prev, patientName: loadedProfile.displayName }
        );
      }
    });
    return () => {
      active = false;
    };
  }, [authReady, user]);

  const uid = user?.uid;
  const isClinicianAccount = Boolean(
    user?.emailVerified && user.email === CLINICIAN_ADMIN_EMAIL
  );

  // Live Firestore subscriptions gated on authReady && uid
  useEffect(() => {
    if (!authReady) return;
    if (!uid) {
      setAppointments(createInitialGuestAppointments());
      return;
    }
    const path = 'appointments';
    const q = isClinicianAccount
      ? query(collection(db, path), limit(50))
      : query(collection(db, path), where('patientId', '==', uid), limit(50));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: Appointment[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            patientId: String(d.patientId || uid),
            patientName: String(d.patientName || 'Patient'),
            doctorName: String(d.doctorName || ''),
            specialty: String(d.specialty || ''),
            visitType: (d.visitType as VisitType) || 'In-person visit',
            appointmentDate: String(d.appointmentDate || ''),
            timeSlot: String(d.timeSlot || ''),
            reason: String(d.reason || ''),
            notes: String(d.notes || ''),
            doctorNotes: String(d.doctorNotes || ''),
            status: (d.status as Appointment['status']) || 'pending',
          };
        });
        items.sort((a, b) => a.appointmentDate.localeCompare(b.appointmentDate));
        setAppointments(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
    return unsubscribe;
  }, [authReady, uid, isClinicianAccount]);

  useEffect(() => {
    if (!authReady) return;
    if (!uid) {
      setSlotBlocks([]);
      return;
    }
    const path = 'slotBlocks';
    const q = isClinicianAccount
      ? query(collection(db, path), limit(50))
      : query(collection(db, path), where('createdBy', '==', uid), limit(50));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: SlotBlock[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            createdBy: String(d.createdBy || uid),
            doctorName: String(d.doctorName || ''),
            blockDate: String(d.blockDate || ''),
            timeSlot: String(d.timeSlot || ''),
            reason: String(d.reason || ''),
          };
        });
        setSlotBlocks(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
    return unsubscribe;
  }, [authReady, uid, isClinicianAccount]);

  useEffect(() => {
    if (!authReady || !uid) {
      setPrescriptions([]);
      return;
    }
    const path = 'prescriptions';
    const q = query(collection(db, path), where('patientId', '==', uid), limit(50));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: Prescription[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            patientId: String(d.patientId || uid),
            medicationName: String(d.medicationName || ''),
            dosage: String(d.dosage || ''),
            instructions: String(d.instructions || ''),
            prescribedBy: String(d.prescribedBy || ''),
            refillsRemaining: Number(d.refillsRemaining ?? 0),
            pharmacy: String(d.pharmacy || ''),
            status: (d.status as Prescription['status']) || 'active',
            lastFilledDate: String(d.lastFilledDate || ''),
          };
        });
        setPrescriptions(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
    return unsubscribe;
  }, [authReady, uid]);

  useEffect(() => {
    if (!authReady || !uid) {
      setRecords([]);
      return;
    }
    const path = 'medicalRecords';
    const q = query(collection(db, path), where('patientId', '==', uid), limit(50));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: MedicalRecord[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            patientId: String(d.patientId || uid),
            title: String(d.title || ''),
            category: (d.category as MedicalRecord['category']) || 'Patient Note',
            clinicianName: String(d.clinicianName || ''),
            recordDate: String(d.recordDate || ''),
            summary: String(d.summary || ''),
          };
        });
        items.sort((a, b) => b.recordDate.localeCompare(a.recordDate));
        setRecords(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
    return unsubscribe;
  }, [authReady, uid]);

  async function handleSignIn() {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to sign in.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    }
  }

  async function handleSignOut() {
    await signOut(auth);
  }

  async function handleSaveProfile(updates: Omit<PatientProfile, 'uid'>) {
    if (!uid) return;
    await updatePatientProfile(uid, updates);
    setProfile({ uid, ...updates });
  }

  async function handleCreateAppointment(draft: BookingDraft): Promise<string> {
    const resolvedPatientName =
      draft.patientName.trim() || profile?.displayName || user?.displayName || 'Guest Patient';

    if (uid) {
      return await createAppointment(uid, {
        ...draft,
        patientName: resolvedPatientName,
        status: 'pending',
      });
    }
    const localId = `HH-${Date.now().toString(36).toUpperCase()}`;
    const newApt: Appointment = {
      id: localId,
      patientId: 'guest',
      patientName: resolvedPatientName,
      doctorName: draft.doctorName.trim(),
      specialty: draft.specialty || 'General Practice',
      visitType: draft.visitType,
      appointmentDate: draft.appointmentDate,
      timeSlot: draft.timeSlot,
      reason: draft.reason.trim(),
      notes: draft.notes.trim(),
      doctorNotes: '',
      status: 'pending',
    };
    setAppointments((prev) => [...prev, newApt]);
    return localId;
  }

  async function handleRescheduleAppointment(
    appointmentId: string,
    updates: {
      appointmentDate: string;
      timeSlot: string;
      visitType: VisitType;
      reason: string;
      notes: string;
    }
  ) {
    if (uid) {
      await rescheduleAppointment(appointmentId, updates);
      return;
    }
    setAppointments((prev) =>
      prev.map((a) => (a.id === appointmentId ? { ...a, ...updates } : a))
    );
  }

  async function handleUpdateAppointmentByDoctor(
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
  ) {
    if (uid) {
      await updateAppointmentByDoctor(appointmentId, updates);
      return;
    }
    setAppointments((prev) =>
      prev.map((a) => (a.id === appointmentId ? { ...a, ...updates } : a))
    );
  }

  async function handleCancelAppointment(appointmentId: string) {
    if (uid) {
      await cancelAppointment(appointmentId);
      return;
    }
    setAppointments((prev) =>
      prev.map((a) => (a.id === appointmentId ? { ...a, status: 'cancelled' } : a))
    );
  }

  async function handleDeleteAppointment(appointmentId: string) {
    if (uid) {
      await deleteAppointment(appointmentId);
      return;
    }
    setAppointments((prev) => prev.filter((a) => a.id !== appointmentId));
  }

  async function handleToggleSlotBlock(
    doctorName: string,
    blockDate: string,
    timeSlot: string,
    existingBlock?: SlotBlock
  ) {
    if (uid) {
      if (existingBlock) {
        await removeSlotBlock(existingBlock.id);
      } else {
        await createSlotBlock(uid, { doctorName, blockDate, timeSlot });
      }
      return;
    }

    if (existingBlock) {
      setSlotBlocks((prev) => prev.filter((b) => b.id !== existingBlock.id));
    } else {
      setSlotBlocks((prev) => [
        ...prev,
        {
          id: `blk-${Date.now()}-${timeSlot}`,
          createdBy: 'guest',
          doctorName,
          blockDate,
          timeSlot,
          reason: 'Clinician schedule block',
        },
      ]);
    }
  }

  async function handleRequestRefill(prescriptionId: string) {
    if (uid) {
      await requestPrescriptionRefill(prescriptionId);
      return;
    }
    setPrescriptions((prev) =>
      prev.map((rx) =>
        rx.id === prescriptionId ? { ...rx, status: 'refill_requested' } : rx
      )
    );
  }

  async function handleAddNote(input: {
    title: string;
    recordDate: string;
    summary: string;
    authorName: string;
  }) {
    if (uid) {
      await addPatientNote(uid, input);
      return;
    }
    const localNote: MedicalRecord = {
      id: `note-${Date.now()}`,
      patientId: 'guest',
      title: input.title,
      category: 'Patient Note',
      clinicianName: input.authorName || 'Patient',
      recordDate: input.recordDate || getTodayDateISO(),
      summary: input.summary,
    };
    setRecords((prev) => [localNote, ...prev]);
  }

  async function handleUpdateNote(
    recordId: string,
    input: { title: string; recordDate: string; summary: string }
  ) {
    if (uid) {
      await updatePatientNote(recordId, input);
      return;
    }
    setRecords((prev) =>
      prev.map((r) => (r.id === recordId ? { ...r, ...input } : r))
    );
  }

  async function handleDeleteNote(recordId: string) {
    if (uid) {
      await deletePatientNote(recordId);
      return;
    }
    setRecords((prev) => prev.filter((r) => r.id !== recordId));
  }

  function handleSelectDoctorForBooking(doctor: Doctor) {
    setBookingDraft((prev) => ({
      ...prev,
      doctorName: doctor.name,
      specialty: doctor.specialty,
      visitType: doctor.supportsVideo ? prev.visitType : 'In-person visit',
      timeSlot: '',
    }));
    setWorkspaceMode('patient');
    setAppointmentsSubTab('book');
    setBookingKey((k) => k + 1);
    setActiveSection('appointments');
  }

  const pendingAppointmentsCount = appointments.filter((a) => a.status === 'pending').length;

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <Header
        activeSection={activeSection}
        onNavigate={(section) => {
          setWorkspaceMode('patient');
          if (section === 'appointments') {
            setAppointmentsSubTab('book');
          }
          setActiveSection(section);
        }}
        userDisplayName={profile?.displayName || user?.displayName || null}
        userEmail={profile?.email || user?.email || null}
        isSignedIn={Boolean(user)}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
        onOpenProfile={() => setProfileModalOpen(true)}
        appointments={appointments}
        prescriptions={prescriptions}
      />

      {/* Workspace Switcher Toolbar */}
      <div className="bg-light-surface-container-low border-b border-light-outline-variant">
        <div className="max-w-5xl mx-auto px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Portal workspace mode"
            className="inline-flex items-center gap-1 p-1 rounded-md bg-light-surface-container border border-light-outline-variant"
          >
            <button
              type="button"
              role="tab"
              aria-selected={workspaceMode === 'patient'}
              onClick={() => setWorkspaceMode('patient')}
              className={`px-3.5 py-1.5 rounded text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                workspaceMode === 'patient'
                  ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              Patient Portal
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={workspaceMode === 'doctor'}
              onClick={() => setWorkspaceMode('doctor')}
              className={`px-3.5 py-1.5 rounded text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                workspaceMode === 'doctor'
                  ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              Doctor Dashboard
              {pendingAppointmentsCount > 0 ? ` (${pendingAppointmentsCount})` : ''}
            </button>
          </div>

          <div className="flex items-center gap-3 text-[12px] text-light-on-surface-variant">
            {workspaceMode === 'doctor' ? (
              <span>Clinician queue &amp; live slot controls</span>
            ) : (
              <button
                type="button"
                onClick={() => setWorkspaceMode('doctor')}
                className="font-medium text-light-primary hover:underline cursor-pointer"
              >
                Switch to Doctor Dashboard
              </button>
            )}
          </div>
        </div>
      </div>

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-8 flex flex-col gap-6">
        {authError && (
          <div
            role="alert"
            className="bg-light-error-container border border-light-error rounded-md px-4 py-3 text-[13px] text-light-on-error-container flex items-center justify-between gap-3"
          >
            <span>{authError}</span>
            <button
              type="button"
              onClick={() => setAuthError('')}
              className="text-[12px] font-medium underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {workspaceMode === 'doctor' ? (
          <DoctorDashboardView
            appointments={appointments}
            slotBlocks={slotBlocks}
            isSignedIn={Boolean(user)}
            onSignIn={handleSignIn}
            onUpdateAppointment={handleUpdateAppointmentByDoctor}
            onDeleteAppointment={handleDeleteAppointment}
            onToggleSlotBlock={handleToggleSlotBlock}
            onSeedSampleQueue={async () => {
              if (uid) await seedDoctorQueueSample(uid);
            }}
          />
        ) : (
          <>
            {activeSection === 'dashboard' && (
              <DashboardView
                profile={profile}
                appointments={appointments}
                prescriptions={prescriptions}
                records={records}
                isSignedIn={Boolean(user)}
                onSignIn={handleSignIn}
                onNavigate={setActiveSection}
                onOpenBookAppointment={() => {
                  setAppointmentsSubTab('book');
                  setBookingKey((k) => k + 1);
                  setActiveSection('appointments');
                }}
                onOpenMyAppointments={() => {
                  setAppointmentsSubTab('list');
                  setBookingKey((k) => k + 1);
                  setActiveSection('appointments');
                }}
                onOpenProfile={() => setProfileModalOpen(true)}
                onSeedSampleData={async () => {
                  if (uid) {
                    await seedSamplePatientData(
                      uid,
                      profile?.displayName || user?.displayName || 'Patient'
                    );
                  }
                }}
              />
            )}

            {activeSection === 'doctors' && (
              <FindDoctorsView
                appointments={appointments}
                slotBlocks={slotBlocks}
                onSelectDoctorForBooking={handleSelectDoctorForBooking}
                onNavigateDashboard={() => setActiveSection('dashboard')}
              />
            )}

            {activeSection === 'appointments' && (
              <AppointmentBookingView
                key={`${appointmentsSubTab}-${bookingKey}`}
                appointments={appointments}
                slotBlocks={slotBlocks}
                isSignedIn={Boolean(user)}
                draft={bookingDraft}
                onDraftChange={setBookingDraft}
                onNavigateDashboard={() => setActiveSection('dashboard')}
                onOpenDoctorDashboard={() => setWorkspaceMode('doctor')}
                onSignIn={handleSignIn}
                onCreateAppointment={handleCreateAppointment}
                onRescheduleAppointment={handleRescheduleAppointment}
                onCancelAppointment={handleCancelAppointment}
                onDeleteAppointment={handleDeleteAppointment}
                initialSubTab={appointmentsSubTab}
              />
            )}

            {activeSection === 'history' && (
              <MedicalHistoryView
                records={records}
                patientName={profile?.displayName || user?.displayName || 'Patient'}
                onNavigateDashboard={() => setActiveSection('dashboard')}
                onAddNote={handleAddNote}
                onUpdateNote={handleUpdateNote}
                onDeleteNote={handleDeleteNote}
              />
            )}

            {activeSection === 'prescriptions' && (
              <PrescriptionsView
                prescriptions={prescriptions}
                onNavigateDashboard={() => setActiveSection('dashboard')}
                onRequestRefill={handleRequestRefill}
              />
            )}
          </>
        )}
      </main>

      <footer className="border-t border-light-outline-variant bg-light-surface-container-lowest mt-auto">
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-4 text-[12px] text-light-on-surface-variant">
          <span>Harbor Health Patient &amp; Clinician Portal · Live Scheduling</span>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setInfoTopic('privacy')}
              className="hover:text-light-primary focus-visible:outline-none focus-visible:underline cursor-pointer"
            >
              Privacy notice
            </button>
            <button
              type="button"
              onClick={() => setInfoTopic('help')}
              className="hover:text-light-primary focus-visible:outline-none focus-visible:underline cursor-pointer"
            >
              User manual
            </button>
          </div>
        </div>
      </footer>

      {profileModalOpen && profile && (
        <ProfileModal
          profile={profile}
          onClose={() => setProfileModalOpen(false)}
          onSave={handleSaveProfile}
        />
      )}

      {infoTopic && <InfoModal topic={infoTopic} onClose={() => setInfoTopic(null)} />}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <HarborHealthPortal />
    </ErrorBoundary>
  );
}
