export type PortalSection =
  | 'dashboard'
  | 'doctors'
  | 'appointments'
  | 'history'
  | 'prescriptions';

export type WorkspaceMode = 'patient' | 'doctor';

export type VisitType = 'In-person visit' | 'Online consultation (Video)';

export type AppointmentStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

export type PrescriptionStatus = 'active' | 'refill_requested' | 'completed';

export type MedicalRecordCategory =
  | 'Visit Summary'
  | 'Lab Result'
  | 'Immunization'
  | 'Patient Note';

export interface PatientProfile {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  bloodType: string;
  allergies: string[];
  emergencyContact: string;
}

export interface Appointment {
  id: string;
  patientId: string;
  patientName: string;
  doctorName: string;
  specialty: string;
  visitType: VisitType;
  appointmentDate: string;
  timeSlot: string;
  reason: string;
  notes: string;
  doctorNotes: string;
  status: AppointmentStatus;
}

export interface SlotBlock {
  id: string;
  createdBy: string;
  doctorName: string;
  blockDate: string;
  timeSlot: string;
  reason: string;
}

export interface Prescription {
  id: string;
  patientId: string;
  medicationName: string;
  dosage: string;
  instructions: string;
  prescribedBy: string;
  refillsRemaining: number;
  pharmacy: string;
  status: PrescriptionStatus;
  lastFilledDate: string;
}

export interface MedicalRecord {
  id: string;
  patientId: string;
  title: string;
  category: MedicalRecordCategory;
  clinicianName: string;
  recordDate: string;
  summary: string;
}

export interface Doctor {
  id: string;
  name: string;
  specialty: string;
  credentials: string;
  clinicLocation: string;
  languages: string[];
  supportsInPerson: boolean;
  supportsVideo: boolean;
  bio: string;
}

// Validation limits synchronized with firebase-blueprint.json & firestore.rules
export const FIELD_LIMITS = {
  idMax: 128,
  idPattern: /^[a-zA-Z0-9_-]+$/,
  datePattern: /^\d{4}-\d{2}-\d{2}$/,
  displayNameMax: 100,
  emailMax: 120,
  phoneMax: 30,
  dobMax: 20,
  bloodTypeMax: 10,
  allergiesMaxCount: 20,
  allergyItemMax: 80,
  emergencyContactMax: 120,
  doctorNameMax: 120,
  specialtyMax: 80,
  timeSlotMax: 20,
  reasonMax: 200,
  notesMax: 1000,
  blockReasonMax: 120,
  recordTitleMax: 140,
  recordSummaryMax: 1500,
} as const;
