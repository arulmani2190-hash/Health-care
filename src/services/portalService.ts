import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { getTodayDateISO, getTomorrowDateISO } from '../data/doctors';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AppointmentStatus,
  FIELD_LIMITS,
  MedicalRecordCategory,
  PatientProfile,
  VisitType,
} from '../types';

function clampString(value: string, max: number): string {
  return value.trim().slice(0, max);
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'HH';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export async function fetchOrCreatePatientProfile(user: User): Promise<PatientProfile> {
  const path = `patients/${user.uid}`;
  const docRef = doc(db, 'patients', user.uid);
  try {
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: user.uid,
        displayName: String(data.displayName || user.displayName || 'Patient'),
        email: String(data.email || user.email || ''),
        phone: String(data.phone || ''),
        dateOfBirth: String(data.dateOfBirth || ''),
        bloodType: String(data.bloodType || ''),
        allergies: Array.isArray(data.allergies) ? data.allergies.map(String) : [],
        emergencyContact: String(data.emergencyContact || ''),
      };
    }

    const displayName = clampString(
      user.displayName || user.email?.split('@')[0] || 'Patient',
      FIELD_LIMITS.displayNameMax
    );
    const email = clampString(user.email || 'patient@harborhealth.example', FIELD_LIMITS.emailMax);

    const newProfile = {
      uid: user.uid,
      displayName,
      email,
      phone: '',
      dateOfBirth: '',
      bloodType: '',
      allergies: [] as string[],
      emergencyContact: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(docRef, newProfile);
    return {
      uid: user.uid,
      displayName,
      email,
      phone: '',
      dateOfBirth: '',
      bloodType: '',
      allergies: [],
      emergencyContact: '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updatePatientProfile(
  uid: string,
  updates: Omit<PatientProfile, 'uid'>
): Promise<void> {
  const path = `patients/${uid}`;
  try {
    const allergies = updates.allergies
      .map((a) => clampString(a, FIELD_LIMITS.allergyItemMax))
      .filter(Boolean)
      .slice(0, FIELD_LIMITS.allergiesMaxCount);

    await updateDoc(doc(db, 'patients', uid), {
      displayName: clampString(updates.displayName || 'Patient', FIELD_LIMITS.displayNameMax),
      email: clampString(updates.email || 'patient@harborhealth.example', FIELD_LIMITS.emailMax),
      phone: clampString(updates.phone, FIELD_LIMITS.phoneMax),
      dateOfBirth: clampString(updates.dateOfBirth, FIELD_LIMITS.dobMax),
      bloodType: clampString(updates.bloodType, FIELD_LIMITS.bloodTypeMax),
      allergies,
      emergencyContact: clampString(updates.emergencyContact, FIELD_LIMITS.emergencyContactMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createAppointment(
  uid: string,
  input: {
    patientName: string;
    doctorName: string;
    specialty: string;
    visitType: VisitType;
    appointmentDate: string;
    timeSlot: string;
    reason: string;
    notes: string;
    status?: 'pending' | 'confirmed';
  }
): Promise<string> {
  const appointmentRef = doc(collection(db, 'appointments'));
  const path = `appointments/${appointmentRef.id}`;
  if (!FIELD_LIMITS.datePattern.test(input.appointmentDate)) {
    throw new Error('Appointment date must be in YYYY-MM-DD format.');
  }

  try {
    await setDoc(appointmentRef, {
      patientId: uid,
      patientName: clampString(input.patientName || 'Patient', FIELD_LIMITS.displayNameMax),
      doctorName: clampString(input.doctorName, FIELD_LIMITS.doctorNameMax),
      specialty: clampString(input.specialty || 'General Practice', FIELD_LIMITS.specialtyMax),
      visitType: input.visitType,
      appointmentDate: input.appointmentDate,
      timeSlot: clampString(input.timeSlot, FIELD_LIMITS.timeSlotMax),
      reason: clampString(input.reason, FIELD_LIMITS.reasonMax),
      notes: clampString(input.notes, FIELD_LIMITS.notesMax),
      doctorNotes: '',
      status: input.status || 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return appointmentRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function rescheduleAppointment(
  appointmentId: string,
  updates: {
    appointmentDate: string;
    timeSlot: string;
    visitType: VisitType;
    reason: string;
    notes: string;
  }
): Promise<void> {
  const path = `appointments/${appointmentId}`;
  if (!FIELD_LIMITS.datePattern.test(updates.appointmentDate)) {
    throw new Error('Appointment date must be in YYYY-MM-DD format.');
  }
  try {
    await updateDoc(doc(db, 'appointments', appointmentId), {
      appointmentDate: updates.appointmentDate,
      timeSlot: clampString(updates.timeSlot, FIELD_LIMITS.timeSlotMax),
      visitType: updates.visitType,
      reason: clampString(updates.reason, FIELD_LIMITS.reasonMax),
      notes: clampString(updates.notes, FIELD_LIMITS.notesMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateAppointmentByDoctor(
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
): Promise<void> {
  const path = `appointments/${appointmentId}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (updates.doctorName !== undefined) {
    payload.doctorName = clampString(updates.doctorName, FIELD_LIMITS.doctorNameMax);
  }
  if (updates.specialty !== undefined) {
    payload.specialty = clampString(updates.specialty, FIELD_LIMITS.specialtyMax);
  }
  if (updates.appointmentDate !== undefined) {
    if (!FIELD_LIMITS.datePattern.test(updates.appointmentDate)) {
      throw new Error('Appointment date must be in YYYY-MM-DD format.');
    }
    payload.appointmentDate = updates.appointmentDate;
  }
  if (updates.timeSlot !== undefined) {
    payload.timeSlot = clampString(updates.timeSlot, FIELD_LIMITS.timeSlotMax);
  }
  if (updates.visitType !== undefined) {
    payload.visitType = updates.visitType;
  }
  if (updates.doctorNotes !== undefined) {
    payload.doctorNotes = clampString(updates.doctorNotes, FIELD_LIMITS.notesMax);
  }
  if (updates.status !== undefined) {
    payload.status = updates.status;
  }

  try {
    await updateDoc(doc(db, 'appointments', appointmentId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelAppointment(appointmentId: string): Promise<void> {
  const path = `appointments/${appointmentId}`;
  try {
    await updateDoc(doc(db, 'appointments', appointmentId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAppointment(appointmentId: string): Promise<void> {
  const path = `appointments/${appointmentId}`;
  try {
    await deleteDoc(doc(db, 'appointments', appointmentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createSlotBlock(
  uid: string,
  input: {
    doctorName: string;
    blockDate: string;
    timeSlot: string;
    reason?: string;
  }
): Promise<string> {
  const blockRef = doc(collection(db, 'slotBlocks'));
  const path = `slotBlocks/${blockRef.id}`;
  try {
    await setDoc(blockRef, {
      createdBy: uid,
      doctorName: clampString(input.doctorName, FIELD_LIMITS.doctorNameMax),
      blockDate: input.blockDate,
      timeSlot: clampString(input.timeSlot, FIELD_LIMITS.timeSlotMax),
      reason: clampString(input.reason || 'Clinician schedule block', FIELD_LIMITS.blockReasonMax),
      createdAt: serverTimestamp(),
    });
    return blockRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeSlotBlock(blockId: string): Promise<void> {
  const path = `slotBlocks/${blockId}`;
  try {
    await deleteDoc(doc(db, 'slotBlocks', blockId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function requestPrescriptionRefill(prescriptionId: string): Promise<void> {
  const path = `prescriptions/${prescriptionId}`;
  try {
    await updateDoc(doc(db, 'prescriptions', prescriptionId), {
      status: 'refill_requested',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function addPatientNote(
  uid: string,
  input: {
    title: string;
    recordDate: string;
    summary: string;
    authorName: string;
  }
): Promise<string> {
  const recRef = doc(collection(db, 'medicalRecords'));
  const path = `medicalRecords/${recRef.id}`;
  try {
    await setDoc(recRef, {
      patientId: uid,
      title: clampString(input.title, FIELD_LIMITS.recordTitleMax),
      category: 'Patient Note' as MedicalRecordCategory,
      clinicianName: clampString(input.authorName || 'Self-reported', FIELD_LIMITS.doctorNameMax),
      recordDate: clampString(input.recordDate || getTodayDateISO(), 20),
      summary: clampString(input.summary, FIELD_LIMITS.recordSummaryMax),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return recRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePatientNote(
  recordId: string,
  input: {
    title: string;
    recordDate: string;
    summary: string;
  }
): Promise<void> {
  const path = `medicalRecords/${recordId}`;
  try {
    await updateDoc(doc(db, 'medicalRecords', recordId), {
      title: clampString(input.title, FIELD_LIMITS.recordTitleMax),
      recordDate: clampString(input.recordDate || getTodayDateISO(), 20),
      summary: clampString(input.summary, FIELD_LIMITS.recordSummaryMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePatientNote(recordId: string): Promise<void> {
  const path = `medicalRecords/${recordId}`;
  try {
    await deleteDoc(doc(db, 'medicalRecords', recordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Explicit user-triggered sample clinic queue for Doctor Dashboard (<= 5 docs)
export async function seedDoctorQueueSample(uid: string): Promise<void> {
  const batch = writeBatch(db);
  const today = getTodayDateISO();
  const tomorrow = getTomorrowDateISO();

  const samples = [
    {
      patientName: 'Maya Lin',
      doctorName: 'Dr. Elena Vance',
      specialty: 'General Practice',
      visitType: 'In-person visit',
      appointmentDate: tomorrow,
      timeSlot: '09:00 AM',
      reason: 'Annual preventive checkup and lab review',
      notes: 'Requested early morning fasting blood draw.',
      doctorNotes: '',
      status: 'pending',
    },
    {
      patientName: 'Arthur Pendelton',
      doctorName: 'Dr. Marcus Thorne',
      specialty: 'Cardiology',
      visitType: 'Online consultation (Video)',
      appointmentDate: tomorrow,
      timeSlot: '10:30 AM',
      reason: 'Home blood pressure log follow-up',
      notes: 'Average systolic reading 128 mmHg over 14 days.',
      doctorNotes: '',
      status: 'pending',
    },
    {
      patientName: 'Sonia Alvarez',
      doctorName: 'Dr. Priya Nair',
      specialty: 'Dermatology',
      visitType: 'In-person visit',
      appointmentDate: today,
      timeSlot: '02:00 PM',
      reason: 'Annual skin screening',
      notes: 'No new lesions reported.',
      doctorNotes: 'Chart prepped for dermoscopy.',
      status: 'confirmed',
    },
  ];

  samples.forEach((s) => {
    const ref = doc(collection(db, 'appointments'));
    batch.set(ref, {
      patientId: uid,
      ...s,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'doctor-sample-queue');
  }
}

// Explicitly user-triggered sample patient chart (bounded <= 7 docs via batch)
export async function seedSamplePatientData(uid: string, patientName: string): Promise<void> {
  const batch = writeBatch(db);
  const tomorrow = getTomorrowDateISO();

  const aptRef = doc(collection(db, 'appointments'));
  batch.set(aptRef, {
    patientId: uid,
    patientName: clampString(patientName || 'Patient', FIELD_LIMITS.displayNameMax),
    doctorName: 'Dr. Elena Vance',
    specialty: 'General Practice',
    visitType: 'In-person visit',
    appointmentDate: tomorrow,
    timeSlot: '10:00 AM',
    reason: 'Annual preventive physical & blood panel review',
    notes: 'Fasting morning lab draw completed prior to visit.',
    doctorNotes: '',
    status: 'confirmed',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const rx1 = doc(collection(db, 'prescriptions'));
  batch.set(rx1, {
    patientId: uid,
    medicationName: 'Lisinopril',
    dosage: '10 mg tablet',
    instructions: 'Take 1 tablet by mouth once daily in the morning.',
    prescribedBy: 'Dr. Marcus Thorne',
    refillsRemaining: 3,
    pharmacy: 'Harbor Pavilion Pharmacy',
    status: 'active',
    lastFilledDate: '2026-11-28',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const rx2 = doc(collection(db, 'prescriptions'));
  batch.set(rx2, {
    patientId: uid,
    medicationName: 'Atorvastatin',
    dosage: '20 mg tablet',
    instructions: 'Take 1 tablet by mouth once daily in the evening.',
    prescribedBy: 'Dr. Marcus Thorne',
    refillsRemaining: 2,
    pharmacy: 'Harbor Pavilion Pharmacy',
    status: 'active',
    lastFilledDate: '2026-11-15',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const rec1 = doc(collection(db, 'medicalRecords'));
  batch.set(rec1, {
    patientId: uid,
    title: 'Comprehensive Metabolic & Lipid Panel',
    category: 'Lab Result',
    clinicianName: 'Dr. Elena Vance',
    recordDate: '2026-12-04',
    summary:
      'Total cholesterol 178 mg/dL, LDL 96 mg/dL, HDL 58 mg/dL, fasting glucose 91 mg/dL, eGFR >90 mL/min. All values within reference intervals.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const rec2 = doc(collection(db, 'medicalRecords'));
  batch.set(rec2, {
    patientId: uid,
    title: 'Cardiology Preventive Consultation',
    category: 'Visit Summary',
    clinicianName: 'Dr. Marcus Thorne',
    recordDate: '2026-11-14',
    summary:
      'Resting BP 118/76 mmHg, HR 66 bpm. Continue current preventive regimen and aerobic exercise 150 min/week. Routine follow-up in 6 months.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const rec3 = doc(collection(db, 'medicalRecords'));
  batch.set(rec3, {
    patientId: uid,
    title: 'Seasonal Influenza Quadrivalent Vaccine',
    category: 'Immunization',
    clinicianName: 'Harbor Immunization Clinic',
    recordDate: '2026-10-19',
    summary: 'Administered left deltoid IM without adverse reaction. Next seasonal dose due Autumn 2027.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch-sample-seed');
  }
}
