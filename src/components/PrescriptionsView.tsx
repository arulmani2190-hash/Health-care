import React, { useState } from 'react';
import { Prescription } from '../types';

interface PrescriptionsViewProps {
  prescriptions: Prescription[];
  onNavigateDashboard: () => void;
  onRequestRefill: (prescriptionId: string) => Promise<void>;
}

export const PrescriptionsView: React.FC<PrescriptionsViewProps> = ({
  prescriptions,
  onNavigateDashboard,
  onRequestRefill,
}) => {
  const [requestingId, setRequestingId] = useState<string | null>(null);

  async function handleRefill(id: string) {
    setRequestingId(id);
    try {
      await onRequestRefill(id);
    } finally {
      setRequestingId(null);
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
          <span className="text-light-on-surface">Prescriptions</span>
        </nav>

        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-[28px] leading-[36px] font-semibold tracking-[-0.25px] text-light-on-surface">
            Prescriptions
          </h1>
          <p className="font-body text-[14px] leading-[22px] text-light-on-surface-variant">
            Track current medications, dosage instructions, pharmacy routing, and refill status.
          </p>
        </div>
      </div>

      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 shadow-sm">
        {prescriptions.length === 0 ? (
          <div className="py-8 text-center flex flex-col items-center gap-2">
            <span
              className="material-symbols-outlined text-[32px] text-light-on-surface-variant"
              aria-hidden="true"
            >
              medication
            </span>
            <p className="text-[15px] font-medium text-light-on-surface">
              No active prescriptions on file
            </p>
            <p className="text-[13px] text-light-on-surface-variant">
              Prescriptions issued during Harbor Health visits—or sample records loaded from your
              dashboard—will appear here.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-light-outline-variant">
            {prescriptions.map((rx) => (
              <li
                key={rx.id}
                className="py-5 first:pt-0 last:pb-0 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="font-headline text-[17px] font-semibold text-light-on-surface">
                      {rx.medicationName}
                    </h2>
                    <span className="font-mono text-[13px] text-light-on-surface-variant">
                      {rx.dosage}
                    </span>
                  </div>

                  <p className="text-[14px] text-light-on-surface">{rx.instructions}</p>

                  <div className="text-[12px] text-light-on-surface-variant flex flex-wrap items-center gap-2 pt-1">
                    <span>Prescribed by {rx.prescribedBy}</span>
                    <span aria-hidden="true">·</span>
                    <span>{rx.pharmacy}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      Last filled {rx.lastFilledDate}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {rx.refillsRemaining} refills remaining
                    </span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0">
                  {rx.status === 'active' ? (
                    <button
                      type="button"
                      disabled={rx.refillsRemaining <= 0 || requestingId === rx.id}
                      onClick={() => void handleRefill(rx.id)}
                      className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-[13px] font-medium hover:bg-light-primary-container disabled:opacity-50 whitespace-nowrap cursor-pointer"
                    >
                      {requestingId === rx.id ? 'Submitting...' : 'Request refill'}
                    </button>
                  ) : rx.status === 'refill_requested' ? (
                    <div
                      role="status"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-warning-container text-on-warning-container text-[13px] font-medium whitespace-nowrap"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        schedule
                      </span>
                      <span>Refill requested</span>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-1.5 text-[13px] font-medium text-light-on-surface-variant whitespace-nowrap">
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        task_alt
                      </span>
                      <span>Completed</span>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
