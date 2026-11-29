# GDPR / EU-UK Compliance — Sunai Hospital Inbound Concierge

Effective date: 28 November 2026
Applicable regulations: GDPR (Regulamentul (UE) 2016/679), Legea nr. 133/2025 a României privind protecția datelor cu caracter personal, UK GDPR (Data Protection Act 2018).

## 1. Scope

This document describes how the Sunai inbound voice concierge agent handles personal data and special-category (medical) data for the hospital inbound contact number(s). It covers every inbound call type: random/wrong number, patients, currently admitted patients, logistics providers and distributors, tech/maintenance, legal, onboarding, client services, ambulance services, insurance and all other hospital-related inbound business activities.

## 2. Lawful basis for processing

| Data category | Lawful basis (GDPR Art. 6) | Condition (GDPR Art. 9 for special-category data) |
|---|---|---|
| Caller name, phone, email | Art. 6(1)(b) — performance of a contract (booking/pre-contractual steps) | N/A (ordinary personal data) |
| Date of birth, CNP last-4 | Art. 6(1)(c) — legal obligation (patient identification) | Art. 9(2)(h) — medical diagnosis/provision of health care |
| Medical symptoms, medications, triage notes | Art. 6(1)(c) — legal obligation (health care) | Art. 9(2)(h) — provision of health care |
| Insurance company, insurance ID | Art. 6(1)(b) — contract (billing/decontare) | N/A |
| Call recordings / transcripts | Art. 6(1)(f) — legitimate interest (quality, billing, dispute resolution), disclosed to caller | Art. 9(2)(h) where medical content is present |
| Consent for parental (minors) | Art. 6(1)(a) — consent | Art. 9(2)(a) — explicit consent |

Consent is obtained explicitly before collecting medical data and before sending results by email. Consent is stored per-session (`privacyConsent: true`, `privacyConsentAt: timestamp`) and can be revoked at any time by contacting the DPO.

## 3. Data minimization

The agent collects only the slots strictly necessary for each call type, as defined in `hospital.config.json` `intake_slots` and `hospital-concierge.json` `call_type_slot_map`. No data is guessed or assumed — the `no_guessing_rule` requires the caller to repeat unclear information. Fields not relevant to a given call type are left empty.

## 4. Caller disclosure

Every call opens with: _"Această conversație este transcrisă."_ (This conversation is transcribed.) The full disclosure in `entity.gdpr.call_recording_disclosure` is played before any personal or medical data is collected:

> "Această conversație este transcrisă și înregistrată pentru îmbunătățirea calității asistenței medicale și a facturării, conform normelor GDPR."

## 5. Data retention

- Call transcripts and session data: retained 2555 days (7 years), aligned with Romanian medical record retention requirements.
- Consent records: retained for the same period as the underlying data.
- Audio recordings (if provider retains them): same retention, then automatically purged.

Deletion requests (right to erasure / "right to be forgotten"): `DELETE /session` endpoint; DPO contact: `dpo@sfantamaria.ro`.

## 6. Data subject rights

| Right | Implementation |
|---|---|
| Right to access (Art. 15) | `GET /session` returns all stored session data for the caller. |
| Right to rectification (Art. 16) | Caller can request correction during the call or via DPO. |
| Right to erasure (Art. 17) | `DELETE /session` endpoint; DPO processes written requests. |
| Right to portability (Art. 20) | Session data exported in machine-readable JSON via `GET /session`. |
| Right to object (Art. 21) | Caller may object to profiling/automated decision-making; call is transferred to human staff. |
| Right to restriction (Art. 18) | Supported via DPO request. |

## 7. Data breach notification

- Internal detection → DPO notified immediately.
- Supervisory authority (ANSPDCP, Romania) notified within 72 hours of becoming aware of a breach likely to result in a risk to rights and freedoms (GDPR Art. 33).
- Affected data subjects notified without undue delay where high risk (GDPR Art. 34).
- Breach log maintained by DPO.

## 8. Special-category (medical) data safeguards

- Medical data is classified as special-category under GDPR Art. 9.
- Explicit consent is collected before processing medical data.
- Results are delivered via password-protected PDF; password = date of birth in ZZLLAAAA format (communicated verbally, never stored in plaintext alongside the document).
- Email delivery is opt-in; callers may instead view results in the patient portal/app.
- Access to session data is restricted to authenticated hospital staff via role-based access control.
- Audit log records who accessed which session and when.

## 9. Third-party processors

| Processor | Purpose | Location | Safeguards |
|---|---|---|---|
| Voice telephony provider (VoIPstudio/Plivo/Twilio/etc.) | Call transport | EU/US | Standard Contractual Clauses; BAA/DPA in place |
| STT provider (Deepgram / local faster-whisper) | Transcription | EU/US | DPA; local option avoids cross-border transfer |
| TTS provider (ElevenLabs / Cartesia) | Speech synthesis | EU/US | DPA in place |
| LLM inference (OpenRouter / Ollama / local) | Response generation | EU/US | Local model option available; no medical data retained by provider |
| Qdrant (vector retrieval) | Semantic search over pitch corpus | EU | Self-hosted option; no personal data indexed |
| Blob storage (photos/logos) | Asset storage | EU | DPA in place |

No personal or medical data is sent to any processor without a Data Processing Agreement. Local/self-hosted alternatives are available for STT, TTS, LLM, and vector retrieval to keep data within the hospital's infrastructure.

## 10. Cross-border transfers

Where processors are located outside the EEA/UK, transfers are governed by:
- Standard Contractual Clauses (EU Commission 2021/914), or
- The processor's adequacy decision (e.g., Switzerland, Israel), or
- Local/self-hosted deployment to avoid transfer entirely.

## 11. Data protection officer

- Name/E-mail: DPO, `dpo@sfantamaria.ro`
- Privacy notice: `https://www.sfantamaria.ro/privacy`
- Responsible for: breach response, subject rights requests, DPIA, staff training, processor oversight.

## 12. Data Protection Impact Assessment (DPIA)

A DPIA is required because the system processes special-category data on a large scale via automated means. The DPIA covers:
- Systematic description of processing operations
- Assessment of necessity and proportionality
- Identification and assessment of risks to rights and freedoms
- Measures to address risks (encryption, access controls, retention limits, consent flow)
- Sign-off by DPO and hospital management

## 13. Local vs cloud deployment compliance

| Deployment | Data residency | Compliance notes |
|---|---|---|
| Local (Docker Compose, on-prem) | Hospital premises / chosen EU region | Full control; simplest GDPR compliance |
| AWS ECS Fargate (eu-west-1 / eu-central-1) | EU region | AWS DPA in place; data remains in EU |
| AWS ECS Fargate (non-EU region) | Non-EU | Requires SCCs and DPO approval; not recommended for medical data |

## 14. Security measures

- Transport: TLS 1.2+ for all API traffic.
- At rest: encrypted volumes (AWS EBS encryption or LUKS on-prem).
- Access: IAM roles with least privilege; no long-lived credentials in containers.
- Secrets: environment variables only; never logged.
- Logging: access logs exclude medical content and identifiers where possible; audit logs retained separately.

## 15. Contact

Data protection officer: `dpo@sfantamaria.ro`
Privacy notice: `https://www.sfantamaria.ro/privacy`
Supervisory authority (Romania): ANSPDCP — https://www.anspdcp.ro
