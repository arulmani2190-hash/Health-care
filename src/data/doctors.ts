import { Appointment, Doctor, SlotBlock } from '../types';

export const SPECIALTIES = [
  'General Practice',
  'Cardiology',
  'Dermatology',
  'Pediatrics',
  'Internal Medicine',
  'Orthopedics',
] as const;

export const ALL_TIME_SLOTS = [
  '09:00 AM',
  '09:30 AM',
  '10:00 AM',
  '10:30 AM',
  '11:00 AM',
  '02:00 PM',
] as const;

export const DOCTORS: Doctor[] = [
  {
    id: 'dr-elena-vance',
    name: 'Dr. Elena Vance',
    specialty: 'General Practice',
    credentials: 'MD, MPH · Primary Care',
    clinicLocation: 'Harbor Pavilion, Suite 210',
    languages: ['English', 'Spanish'],
    supportsInPerson: true,
    supportsVideo: true,
    bio: 'Board-certified family physician focused on preventive health, annual wellness exams, and chronic care coordination.',
  },
  {
    id: 'dr-marcus-thorne',
    name: 'Dr. Marcus Thorne',
    specialty: 'Cardiology',
    credentials: 'MD, FACC · Preventive Cardiology',
    clinicLocation: 'Heart & Vascular Wing, Suite 405',
    languages: ['English'],
    supportsInPerson: true,
    supportsVideo: true,
    bio: 'Specializes in hypertension management, lipid optimization, echocardiographic evaluation, and telehealth follow-ups.',
  },
  {
    id: 'dr-priya-nair',
    name: 'Dr. Priya Nair',
    specialty: 'Dermatology',
    credentials: 'MD, FAAD · Clinical Dermatology',
    clinicLocation: 'North Clinic, Suite 118',
    languages: ['English', 'Hindi', 'Malayalam'],
    supportsInPerson: true,
    supportsVideo: true,
    bio: 'Provides full-body skin screenings, eczema and psoriasis care, and virtual dermatology consultations.',
  },
  {
    id: 'dr-david-chen',
    name: 'Dr. David Chen',
    specialty: 'Pediatrics',
    credentials: 'MD, FAAP · Adolescent & Child Health',
    clinicLocation: 'Harbor Family Center, Suite 104',
    languages: ['English', 'Mandarin'],
    supportsInPerson: true,
    supportsVideo: true,
    bio: 'Dedicated to newborn checkups, routine immunizations, school physicals, and developmental guidance.',
  },
  {
    id: 'dr-sarah-jenkins',
    name: 'Dr. Sarah Jenkins',
    specialty: 'Internal Medicine',
    credentials: 'MD, FACP · Adult Medicine',
    clinicLocation: 'Harbor Pavilion, Suite 312',
    languages: ['English', 'French'],
    supportsInPerson: true,
    supportsVideo: true,
    bio: 'Focuses on complex diagnostic workups, metabolic health, thyroid care, and longitudinal adult primary care.',
  },
  {
    id: 'dr-samuel-okafor',
    name: 'Dr. Samuel Okafor',
    specialty: 'Orthopedics',
    credentials: 'MD, FAAOS · Sports & Joint Care',
    clinicLocation: 'Rehabilitation Annex, Suite 220',
    languages: ['English'],
    supportsInPerson: true,
    supportsVideo: false,
    bio: 'Non-surgical and surgical management of knee, shoulder, and spine injuries with integrated physical therapy planning.',
  },
];

export function getTodayDateISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getTomorrowDateISO(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

export function getSlotAvailability(
  doctorName: string,
  dateISO: string,
  appointments: Appointment[],
  slotBlocks: SlotBlock[],
  ignoreAppointmentId?: string
): {
  slot: string;
  available: boolean;
  reason?: 'booked' | 'blocked';
  appointment?: Appointment;
  block?: SlotBlock;
}[] {
  const normalizedDoc = doctorName.trim().toLowerCase();

  return ALL_TIME_SLOTS.map((slot) => {
    const activeApt = appointments.find(
      (apt) =>
        apt.id !== ignoreAppointmentId &&
        (apt.status === 'pending' || apt.status === 'confirmed') &&
        apt.appointmentDate === dateISO &&
        apt.timeSlot === slot &&
        apt.doctorName.trim().toLowerCase() === normalizedDoc
    );

    if (activeApt) {
      return {
        slot,
        available: false,
        reason: 'booked' as const,
        appointment: activeApt,
      };
    }

    const activeBlock = slotBlocks.find(
      (blk) =>
        blk.blockDate === dateISO &&
        blk.timeSlot === slot &&
        blk.doctorName.trim().toLowerCase() === normalizedDoc
    );

    if (activeBlock) {
      return {
        slot,
        available: false,
        reason: 'blocked' as const,
        block: activeBlock,
      };
    }

    return {
      slot,
      available: true,
    };
  });
}

export function getNextAvailableSlotLabel(
  doctorName: string,
  appointments: Appointment[],
  slotBlocks: SlotBlock[]
): string {
  const tomorrow = getTomorrowDateISO();
  const availability = getSlotAvailability(doctorName, tomorrow, appointments, slotBlocks);
  const firstOpen = availability.find((s) => s.available);
  if (firstOpen) {
    return `${tomorrow} · ${firstOpen.slot}`;
  }
  return 'Check calendar';
}
