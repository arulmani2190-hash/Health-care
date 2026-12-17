import React, { useState } from 'react';
import { FIELD_LIMITS, PatientProfile } from '../types';

interface ProfileModalProps {
  profile: PatientProfile;
  onClose: () => void;
  onSave: (updates: Omit<PatientProfile, 'uid'>) => Promise<void>;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({ profile, onClose, onSave }) => {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [phone, setPhone] = useState(profile.phone);
  const [dateOfBirth, setDateOfBirth] = useState(profile.dateOfBirth);
  const [bloodType, setBloodType] = useState(profile.bloodType);
  const [allergiesText, setAllergiesText] = useState(profile.allergies.join(', '));
  const [emergencyContact, setEmergencyContact] = useState(profile.emergencyContact);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!displayName.trim()) {
      setErrorMsg('Full name is required.');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      const parsedAllergies = allergiesText
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
        .slice(0, FIELD_LIMITS.allergiesMaxCount);

      await onSave({
        displayName: displayName.trim(),
        email: profile.email,
        phone: phone.trim(),
        dateOfBirth: dateOfBirth.trim(),
        bloodType: bloodType.trim(),
        allergies: parsedAllergies,
        emergencyContact: emergencyContact.trim(),
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-light-on-surface/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
    >
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md max-w-lg w-full p-6 shadow-sm flex flex-col gap-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="profile-modal-title"
              className="font-headline text-[20px] font-semibold text-light-on-surface"
            >
              Patient profile
            </h2>
            <p className="text-[13px] text-light-on-surface-variant">
              Keep your contact details, blood type, and documented allergies current.
            </p>
          </div>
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

        {errorMsg && (
          <div
            role="alert"
            className="bg-light-error-container border border-light-error rounded-md p-3 text-[13px] text-light-on-error-container"
          >
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-medium text-light-on-surface">Full name</span>
              <input
                type="text"
                maxLength={FIELD_LIMITS.displayNameMax}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-[14px] text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-medium text-light-on-surface">Phone number</span>
              <input
                type="tel"
                maxLength={FIELD_LIMITS.phoneMax}
                placeholder="(555) 234-5678"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-[14px] text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-medium text-light-on-surface">Date of birth</span>
              <input
                type="date"
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-[14px] text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-medium text-light-on-surface">Blood type</span>
              <select
                value={bloodType}
                onChange={(e) => setBloodType(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-[14px] text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
              >
                <option value="">Not specified</option>
                <option value="O+">O+</option>
                <option value="O-">O-</option>
                <option value="A+">A+</option>
                <option value="A-">A-</option>
                <option value="B+">B+</option>
                <option value="B-">B-</option>
                <option value="AB+">AB+</option>
                <option value="AB-">AB-</option>
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-medium text-light-on-surface">
              Known allergies (comma-separated)
            </span>
            <input
              type="text"
              placeholder="e.g., Penicillin, Peanuts"
              value={allergiesText}
              onChange={(e) => setAllergiesText(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-[14px] text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-medium text-light-on-surface">
              Emergency contact
            </span>
            <input
              type="text"
              maxLength={FIELD_LIMITS.emergencyContactMax}
              placeholder="Name · Relationship · Phone"
              value={emergencyContact}
              onChange={(e) => setEmergencyContact(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-[14px] text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
            />
          </label>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-light-outline-variant">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant text-[14px] font-medium hover:bg-light-surface-container-low cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded bg-light-primary text-light-on-primary text-[14px] font-medium hover:bg-light-primary-container disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save profile'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
