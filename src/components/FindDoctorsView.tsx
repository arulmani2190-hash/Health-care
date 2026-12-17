import React, { useMemo, useState } from 'react';
import {
  DOCTORS,
  getNextAvailableSlotLabel,
  SPECIALTIES,
} from '../data/doctors';
import { Appointment, Doctor, SlotBlock } from '../types';

interface FindDoctorsViewProps {
  appointments: Appointment[];
  slotBlocks: SlotBlock[];
  onSelectDoctorForBooking: (doctor: Doctor) => void;
  onNavigateDashboard: () => void;
}

export const FindDoctorsView: React.FC<FindDoctorsViewProps> = ({
  appointments,
  slotBlocks,
  onSelectDoctorForBooking,
  onNavigateDashboard,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>('All');
  const [visitMode, setVisitMode] = useState<'all' | 'video'>('all');

  const filteredDoctors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return DOCTORS.filter((doc) => {
      const matchesQuery =
        !q ||
        doc.name.toLowerCase().includes(q) ||
        doc.specialty.toLowerCase().includes(q) ||
        doc.bio.toLowerCase().includes(q);
      const matchesSpecialty =
        selectedSpecialty === 'All' || doc.specialty === selectedSpecialty;
      const matchesMode = visitMode === 'all' || doc.supportsVideo;
      return matchesQuery && matchesSpecialty && matchesMode;
    });
  }, [searchQuery, selectedSpecialty, visitMode]);

  return (
    <div className="flex flex-col gap-6">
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
          <span className="text-light-on-surface">Find doctors</span>
        </nav>

        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-[28px] leading-[36px] font-semibold tracking-[-0.25px] text-light-on-surface">
            Find doctors
          </h1>
          <p className="font-body text-[14px] leading-[22px] text-light-on-surface-variant">
            Browse Harbor Health clinicians by specialty and consultation format, then book
            directly into a live open slot.
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-col md:flex-row gap-3">
        <label className="flex-1 flex flex-col gap-1">
          <span className="sr-only">Search clinicians</span>
          <div className="relative">
            <span
              className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="search"
              placeholder="Search by doctor name, specialty, or care focus"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-[14px] text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
            />
          </div>
        </label>

        <select
          aria-label="Filter by specialty"
          value={selectedSpecialty}
          onChange={(e) => setSelectedSpecialty(e.target.value)}
          className="px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-[14px] text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
        >
          <option value="All">All specialties</option>
          {SPECIALTIES.map((spec) => (
            <option key={spec} value={spec}>
              {spec}
            </option>
          ))}
        </select>

        <div className="inline-flex items-center gap-1 p-1 rounded bg-light-surface-container border border-light-outline-variant shrink-0 self-start">
          <button
            type="button"
            onClick={() => setVisitMode('all')}
            className={`px-3 py-1.5 rounded text-[13px] font-medium whitespace-nowrap cursor-pointer ${
              visitMode === 'all'
                ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            All visits
          </button>
          <button
            type="button"
            onClick={() => setVisitMode('video')}
            className={`px-3 py-1.5 rounded text-[13px] font-medium whitespace-nowrap cursor-pointer ${
              visitMode === 'video'
                ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Video available
          </button>
        </div>
      </div>

      {/* Results Grid */}
      {filteredDoctors.length === 0 ? (
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-10 text-center flex flex-col items-center gap-2">
          <p className="text-[15px] font-medium text-light-on-surface">
            No clinicians match your filter criteria
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedSpecialty('All');
              setVisitMode('all');
            }}
            className="mt-2 px-4 py-2 rounded border border-light-outline-variant text-[13px] font-medium text-light-primary hover:bg-light-surface-container-low cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredDoctors.map((docItem) => {
            const nextLabel = getNextAvailableSlotLabel(
              docItem.name,
              appointments,
              slotBlocks
            );
            return (
              <article
                key={docItem.id}
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex flex-col gap-2">
                  <div>
                    <h2 className="font-headline text-[18px] font-semibold text-light-on-surface">
                      {docItem.name}
                    </h2>
                    <p className="text-[13px] font-medium text-light-primary">
                      {docItem.specialty} · {docItem.credentials}
                    </p>
                  </div>

                  <p className="text-[13px] text-light-on-surface-variant leading-relaxed">
                    {docItem.bio}
                  </p>

                  <div className="text-[12px] text-light-on-surface-variant flex flex-wrap items-center gap-2 pt-1">
                    <span>{docItem.clinicLocation}</span>
                    <span aria-hidden="true">·</span>
                    <span>Languages: {docItem.languages.join(', ')}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {docItem.supportsVideo ? 'In-person & Video' : 'In-person only'}
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-light-outline-variant flex items-center justify-between gap-3">
                  <div className="flex flex-col">
                    <span className="text-[11px] text-light-on-surface-variant">
                      Next available
                    </span>
                    <span className="font-mono text-[13px] font-medium text-light-on-surface tabular-nums">
                      {nextLabel}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectDoctorForBooking(docItem)}
                    className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-[13px] font-medium hover:bg-light-primary-container whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Book appointment
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
