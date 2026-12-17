import React, { useEffect, useRef, useState } from 'react';
import { getInitials } from '../services/portalService';
import { Appointment, PortalSection, Prescription } from '../types';

interface HeaderProps {
  activeSection: PortalSection;
  onNavigate: (section: PortalSection) => void;
  userDisplayName: string | null;
  userEmail: string | null;
  isSignedIn: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenProfile: () => void;
  appointments: Appointment[];
  prescriptions: Prescription[];
}

const NAV_ITEMS: { id: PortalSection; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'doctors', label: 'Find doctors' },
  { id: 'appointments', label: 'Appointments' },
  { id: 'history', label: 'Medical history' },
  { id: 'prescriptions', label: 'Prescriptions' },
];

export const Header: React.FC<HeaderProps> = ({
  activeSection,
  onNavigate,
  userDisplayName,
  userEmail,
  isSignedIn,
  onSignIn,
  onSignOut,
  onOpenProfile,
  appointments,
  prescriptions,
}) => {
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
      }
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) {
        setAccountOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const upcomingCount = appointments.filter((a) => a.status === 'confirmed').length;
  const refillPendingCount = prescriptions.filter((p) => p.status === 'refill_requested').length;
  const notificationsCount = upcomingCount + refillPendingCount;

  const displayName = userDisplayName || 'Guest Patient';
  const initials = getInitials(displayName);

  return (
    <header className="sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Wordmark */}
        <div className="flex items-center gap-8 min-w-0">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="flex items-center gap-2.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-light-primary text-light-on-primary">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                local_hospital
              </span>
            </span>
            <span className="font-headline text-[18px] font-semibold tracking-tight text-light-on-surface whitespace-nowrap shrink-0">
              Harbor Health
            </span>
          </button>

          {/* Zone 2: Primary Navigation */}
          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`px-3 py-2 rounded font-body text-[14px] font-medium whitespace-nowrap shrink-0 transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary cursor-pointer ${
                    isActive
                      ? 'bg-light-surface-variant text-light-primary'
                      : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Zone 3: Actions & Account */}
        <div className="flex items-center gap-3 shrink-0">
          {/* Notifications Popover */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              aria-label={`Notifications${notificationsCount > 0 ? ` (${notificationsCount} items)` : ''}`}
              aria-expanded={notifOpen}
              onClick={() => {
                setNotifOpen((prev) => !prev);
                setAccountOpen(false);
              }}
              className="relative inline-flex items-center justify-center w-10 h-10 rounded text-light-on-surface-variant hover:bg-light-surface-container-high hover:text-light-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 transition-colors duration-100 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                notifications
              </span>
              {notificationsCount > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-light-primary text-light-on-primary font-mono text-[10px] leading-4 text-center tabular-nums">
                  {notificationsCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-sm p-4 z-40">
                <div className="flex items-center justify-between pb-2.5 border-b border-light-outline-variant">
                  <span className="font-headline text-[14px] font-semibold text-light-on-surface">
                    Care updates
                  </span>
                  <span className="font-mono text-[12px] text-light-on-surface-variant tabular-nums">
                    {notificationsCount} active
                  </span>
                </div>

                {notificationsCount === 0 ? (
                  <p className="py-4 text-[13px] text-light-on-surface-variant">
                    No upcoming appointments or pending prescription refills.
                  </p>
                ) : (
                  <ul className="divide-y divide-light-outline-variant max-h-64 overflow-y-auto">
                    {appointments
                      .filter((a) => a.status === 'confirmed')
                      .slice(0, 3)
                      .map((apt) => (
                        <li key={apt.id} className="py-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              onNavigate('appointments');
                            }}
                            className="w-full text-left hover:bg-light-surface-container-low rounded p-1.5 -mx-1.5 transition-colors cursor-pointer"
                          >
                            <p className="text-[13px] font-medium text-light-on-surface">
                              Upcoming: {apt.doctorName}
                            </p>
                            <p className="font-mono text-[12px] text-light-on-surface-variant tabular-nums">
                              {apt.appointmentDate} · {apt.timeSlot}
                            </p>
                          </button>
                        </li>
                      ))}
                    {prescriptions
                      .filter((p) => p.status === 'refill_requested')
                      .slice(0, 2)
                      .map((rx) => (
                        <li key={rx.id} className="py-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              onNavigate('prescriptions');
                            }}
                            className="w-full text-left hover:bg-light-surface-container-low rounded p-1.5 -mx-1.5 transition-colors cursor-pointer"
                          >
                            <p className="text-[13px] font-medium text-light-on-surface">
                              Refill requested: {rx.medicationName}
                            </p>
                            <p className="text-[12px] text-light-on-surface-variant">
                              Sent to {rx.pharmacy}
                            </p>
                          </button>
                        </li>
                      ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Patient Account Zone */}
          {isSignedIn ? (
            <div className="relative pl-3 border-l border-light-outline-variant" ref={accountRef}>
              <button
                type="button"
                onClick={() => {
                  setAccountOpen((prev) => !prev);
                  setNotifOpen(false);
                }}
                aria-expanded={accountOpen}
                className="flex items-center gap-2.5 rounded px-1.5 py-1 hover:bg-light-surface-container-low transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary cursor-pointer"
              >
                <span
                  className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-light-primary-container text-light-on-primary-container font-body text-[12px] font-medium shrink-0"
                  aria-hidden="true"
                >
                  {initials}
                </span>
                <span className="hidden sm:inline font-body text-[14px] font-medium text-light-on-surface whitespace-nowrap max-w-[140px] truncate">
                  {displayName}
                </span>
              </button>

              {accountOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-sm p-3 z-40">
                  <div className="px-2 py-2 border-b border-light-outline-variant">
                    <p className="text-[14px] font-medium text-light-on-surface truncate">
                      {displayName}
                    </p>
                    {userEmail && (
                      <p className="text-[12px] text-light-on-surface-variant truncate">
                        {userEmail}
                      </p>
                    )}
                  </div>
                  <div className="pt-2 flex flex-col gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setAccountOpen(false);
                        onOpenProfile();
                      }}
                      className="w-full text-left px-2.5 py-2 rounded text-[13px] font-medium text-light-on-surface hover:bg-light-surface-container-low transition-colors cursor-pointer"
                    >
                      Patient profile &amp; allergies
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountOpen(false);
                        onSignOut();
                      }}
                      className="w-full text-left px-2.5 py-2 rounded text-[13px] font-medium text-light-error hover:bg-light-error-container transition-colors cursor-pointer"
                    >
                      Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="pl-3 border-l border-light-outline-variant flex items-center">
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center justify-center px-4 py-2 rounded bg-light-primary text-light-on-primary font-body text-[13px] font-medium whitespace-nowrap shrink-0 hover:bg-light-primary-container transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 cursor-pointer"
              >
                Sign in
              </button>
            </div>
          )}

          {/* Mobile Navigation Toggle */}
          <button
            type="button"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded text-light-on-surface-variant hover:bg-light-surface-container-high hover:text-light-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary cursor-pointer"
          >
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
              {mobileMenuOpen ? 'close' : 'menu'}
            </span>
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden border-t border-light-outline-variant bg-light-surface-container-lowest px-6 py-3 flex flex-wrap gap-2"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`px-3 py-2 rounded font-body text-[14px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-light-surface-variant text-light-primary'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
};
