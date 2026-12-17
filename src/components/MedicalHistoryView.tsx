import React, { useMemo, useState } from 'react';
import { getTodayDateISO } from '../data/doctors';
import { FIELD_LIMITS, MedicalRecord, MedicalRecordCategory } from '../types';

interface MedicalHistoryViewProps {
  records: MedicalRecord[];
  patientName: string;
  onNavigateDashboard: () => void;
  onAddNote: (input: {
    title: string;
    recordDate: string;
    summary: string;
    authorName: string;
  }) => Promise<void>;
  onUpdateNote: (
    recordId: string,
    input: { title: string; recordDate: string; summary: string }
  ) => Promise<void>;
  onDeleteNote: (recordId: string) => Promise<void>;
}

const CATEGORIES: ('All' | MedicalRecordCategory)[] = [
  'All',
  'Visit Summary',
  'Lab Result',
  'Immunization',
  'Patient Note',
];

export const MedicalHistoryView: React.FC<MedicalHistoryViewProps> = ({
  records,
  patientName,
  onNavigateDashboard,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
}) => {
  const [filterCat, setFilterCat] = useState<'All' | MedicalRecordCategory>('All');
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [recordDate, setRecordDate] = useState(getTodayDateISO());
  const [summary, setSummary] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const filteredRecords = useMemo(() => {
    if (filterCat === 'All') return records;
    return records.filter((r) => r.category === filterCat);
  }, [records, filterCat]);

  function startNewNote() {
    setEditingId(null);
    setTitle('');
    setRecordDate(getTodayDateISO());
    setSummary('');
    setErrorMsg('');
    setComposerOpen(true);
  }

  function startEditNote(rec: MedicalRecord) {
    setEditingId(rec.id);
    setTitle(rec.title);
    setRecordDate(rec.recordDate);
    setSummary(rec.summary);
    setErrorMsg('');
    setComposerOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !summary.trim()) {
      setErrorMsg('Please provide both a note title and details.');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      if (editingId) {
        await onUpdateNote(editingId, {
          title: title.trim(),
          recordDate,
          summary: summary.trim(),
        });
      } else {
        await onAddNote({
          title: title.trim(),
          recordDate,
          summary: summary.trim(),
          authorName: patientName || 'Patient',
        });
      }
      setComposerOpen(false);
      setEditingId(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save note.');
    } finally {
      setSaving(false);
    }
  }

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
          <span className="text-light-on-surface">Medical history</span>
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-[28px] leading-[36px] font-semibold tracking-[-0.25px] text-light-on-surface">
              Medical history
            </h1>
            <p className="font-body text-[14px] leading-[22px] text-light-on-surface-variant">
              Review clinical visit summaries, lab results, immunizations, and your personal health
              notes.
            </p>
          </div>

          <button
            type="button"
            onClick={startNewNote}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary text-[13px] font-medium hover:bg-light-primary-container whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              note_add
            </span>
            <span>Add health note</span>
          </button>
        </div>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-md bg-light-surface-container border border-light-outline-variant self-start">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilterCat(cat)}
            className={`px-3 py-1.5 rounded text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
              filterCat === cat
                ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Note Composer */}
      {composerOpen && (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-4">
          <h2 className="font-headline text-[18px] font-semibold text-light-on-surface">
            {editingId ? 'Edit personal health note' : 'Add personal health note'}
          </h2>
          {errorMsg && (
            <div
              role="alert"
              className="bg-light-error-container border border-light-error rounded p-3 text-[13px] text-light-on-error-container"
            >
              {errorMsg}
            </div>
          )}
          <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className="md:col-span-2 flex flex-col gap-1.5">
                <span className="text-[12px] font-medium text-light-on-surface">Title</span>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.recordTitleMax}
                  placeholder="e.g., Morning blood pressure log or questions for next visit"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-[14px] text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-medium text-light-on-surface">Date</span>
                <input
                  type="date"
                  value={recordDate}
                  onChange={(e) => setRecordDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded border border-light-outline-variant bg-light-surface-container-lowest font-mono text-[14px] tabular-nums focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
                />
              </label>
            </div>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-medium text-light-on-surface">Details</span>
              <textarea
                rows={3}
                maxLength={FIELD_LIMITS.recordSummaryMax}
                placeholder="Write symptoms, measurements, or topics to discuss with your clinician"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-[14px] text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2 border-t border-light-outline-variant">
              <button
                type="button"
                onClick={() => {
                  setComposerOpen(false);
                  setEditingId(null);
                }}
                className="px-4 py-2 rounded border border-light-outline-variant text-[13px] font-medium text-light-primary cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-[13px] font-medium hover:bg-light-primary-container disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Saving...' : editingId ? 'Update note' : 'Save note'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Records List */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 shadow-sm">
        {filteredRecords.length === 0 ? (
          <div className="py-8 text-center flex flex-col items-center gap-2">
            <span
              className="material-symbols-outlined text-[32px] text-light-on-surface-variant"
              aria-hidden="true"
            >
              folder_shared
            </span>
            <p className="text-[15px] font-medium text-light-on-surface">
              No medical records in this view
            </p>
            <p className="text-[13px] text-light-on-surface-variant">
              Add a personal health note or load sample records from the Patient Dashboard.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-light-outline-variant">
            {filteredRecords.map((rec) => (
              <li key={rec.id} className="py-4 first:pt-0 last:pb-0 flex flex-col gap-2">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-col gap-0.5">
                    <h3 className="font-headline text-[16px] font-semibold text-light-on-surface">
                      {rec.title}
                    </h3>
                    <div className="text-[12px] text-light-on-surface-variant flex flex-wrap items-center gap-2">
                      <span>{rec.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{rec.clinicianName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{rec.recordDate}</span>
                    </div>
                  </div>

                  {rec.category === 'Patient Note' && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditNote(rec)}
                        className="px-2.5 py-1 rounded border border-light-outline-variant text-[12px] font-medium text-light-primary hover:bg-light-surface-container-low cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteNote(rec.id)}
                        className="px-2.5 py-1 rounded text-[12px] font-medium text-light-error hover:bg-light-error-container cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>

                <p className="text-[14px] text-light-on-surface leading-relaxed">{rec.summary}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
