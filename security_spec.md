# Harbor Health Firestore Security Specification

## 1. Data Invariants
1. **PII Isolation**: Patient profiles (`/patients/{userId}`) contain PII (`email`, `phone`, `dateOfBirth`, `emergencyContact`) and may only be read or written by the exact verified owner (`request.auth.uid == userId`). Blanket `list` queries on `/patients` are denied.
2. **Ownership & Clinician Access Control**: Every `/appointments`, `/prescriptions`, and `/medicalRecords` document binds `patientId` immutably. Appointments are readable/manageable by the owning patient or a verified bootstrapped clinician (`request.auth.token.email == 'ajaysathasivam@gmail.com' && request.auth.token.email_verified == true`).
3. **Verified Authentication**: All reads and writes require a signed-in user with `request.auth.token.email_verified == true`.
4. **Strict Schema & Bounds**: Every document enforces exact key allowlists (`hasAll` + `hasOnly`), string `.size()` bounds, regex ID checks, and server-side timestamps (`request.time`).
5. **Terminal State Locking**: Once an appointment reaches `'cancelled'` or `'completed'`, non-clinician mutations are blocked; clinicians may still view or clean up records via explicit rules.
6. **Dynamic Slot Blocks**: `/slotBlocks/{blockId}` allows authenticated users/clinicians to manage schedule blocks scoped by `createdBy == request.auth.uid` or `isClinician()`.

## 2. Dirty Dozen Adversarial Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unauthenticated read**: `get /appointments/apt_1` with `auth == null`.
2. **Unverified email write**: `create /appointments/apt_1` where `request.auth.token.email_verified == false`.
3. **Cross-user patient read**: `get /patients/otherUid` while signed in as `userA`.
4. **Patient directory scrape**: `list /patients` while signed in as `userA`.
5. **Identity spoofing on appointment create**: `create /appointments/apt_1` with `patientId: "otherUid"` while signed in as non-clinician `userA`.
6. **Shadow field injection**: `create /appointments/apt_1` with an extra ghost key `isAdminApproved: true`.
7. **ID poisoning**: `create /appointments/bad..id/with$chars` or >128 chars.
8. **Timestamp forgery**: `create /appointments/apt_1` with client-supplied past `createdAt` instead of `request.time`.
9. **Terminal state bypass**: Non-clinician `update /appointments/apt_cancelled` attempting to revert `status` back to `'confirmed'`.
10. **Prescription tampering**: `update /prescriptions/rx_1` attempting to modify `refillsRemaining` from `1` to `99`.
11. **Clinical record spoofing**: Non-clinician `update /medicalRecords/rec_visit` (category `'Visit Summary'`) attempting to alter a clinician's visit summary.
12. **Unbounded list/string exhaustion**: `create /patients/userA` with 25 allergy entries or a 5KB `doctorNotes` field on an appointment.
