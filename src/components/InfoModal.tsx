import React from 'react';

interface InfoModalProps {
  topic: 'privacy' | 'help';
  onClose: () => void;
}

export const InfoModal: React.FC<InfoModalProps> = ({ topic, onClose }) => {
  return (
    <div
      className="fixed inset-0 z-50 bg-light-on-surface/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="info-modal-title"
    >
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md max-w-lg w-full p-6 shadow-sm flex flex-col gap-4">
        <div className="flex items-start justify-between gap-4">
          <h2
            id="info-modal-title"
            className="font-headline text-[20px] font-semibold text-light-on-surface"
          >
            {topic === 'privacy' ? 'Harbor Health Privacy Notice' : 'Patient Portal User Guide'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 inline-flex items-center justify-center rounded text-light-on-surface-variant hover:bg-light-surface-container-low cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        {topic === 'privacy' ? (
          <div className="flex flex-col gap-3 text-[14px] text-light-on-surface-variant leading-relaxed">
            <p>
              Your Harbor Health patient profile, scheduled appointments, prescriptions, and
              personal health notes are stored privately under your verified account identifier.
            </p>
            <p>
              Only you can read or modify your personal records. You may review, edit, or delete
              your personal notes and cancel upcoming appointments at any time.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3 text-[14px] text-light-on-surface-variant leading-relaxed">
            <p>
              <strong className="text-light-on-surface font-medium">Booking a visit:</strong>{' '}
              Select a clinician or enter your preferred doctor on Step 1, choose an open date and
              time slot on Step 2, and confirm on Step 3.
            </p>
            <p>
              <strong className="text-light-on-surface font-medium">Managing appointments:</strong>{' '}
              Open the My Appointments tab under Appointments to reschedule or cancel confirmed
              visits.
            </p>
            <p>
              <strong className="text-light-on-surface font-medium">Prescriptions &amp; history:</strong>{' '}
              Request medication refills directly from Prescriptions and record personal symptoms or
              questions in Medical History.
            </p>
          </div>
        )}

        <div className="flex justify-end pt-3 border-t border-light-outline-variant">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-[14px] font-medium hover:bg-light-primary-container cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
