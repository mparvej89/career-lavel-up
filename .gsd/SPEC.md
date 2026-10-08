# SPEC.md — Project Specification

> **Status**: `FINALIZED`
> **Project**: Career Level Up
> **Milestone**: v1.0 — Full-Stack Generation, Rendering & Sharing Polish

## Vision
Career Level Up enables professionals, founders, freelancers, and students to effortlessly transform their resumes into beautiful, shareable "Career Cards" and milestone journeys that showcase achievements visually across social platforms and mobile devices.

## Goals
1. **End-to-End Card Generation**: Ensure reliable card creation from CV parser or manual inputs with seamless background Cloud Function image generation and graceful fallback states.
2. **Interactive Visual Card Rendering**: Display responsive, visually stunning milestone cards with support for touch swipe navigation, loading animations, and high-fidelity layouts on both mobile and desktop.
3. **Frictionless Social Sharing**: Enable one-click sharing across LinkedIn, X (Twitter), WhatsApp, and direct link copying with accurate metadata and session-aware view/share analytics.

## Non-Goals (Out of Scope for v1.0)
- User login / OAuth account management (guest/anonymous Firestore cards for now).
- Paid tiers, payment gateways, or monetization locks.
- Video / animated gif exports (focus on static high-res card images and interactive web view).

## Users
- **Job Seekers & Professionals**: Share career highlights and major promotions on LinkedIn.
- **Founders & Indie Hackers**: Show milestones and product launches.
- **Freelancers & Consultants**: Highlight client projects and service offerings.
- **Students & Graduates**: Showcase degrees, internships, and university achievements.

## Constraints
- **Framework**: Angular 22 standalone components + Ionic 9.
- **Cloud Backend**: Firebase Cloud Firestore & Google Cloud Run / Cloud Functions for headless generation.
- **Parsing**: Client-side parsing using `pdfjs-dist` and `mammoth` (no server upload needed for raw CVs).

## Success Criteria
- [ ] Card generation flow smoothly handles pending, generating, and completed states without UI hangs.
- [ ] Users can navigate showcase cards with smooth touch swipe and auto-slide on mobile.
- [ ] Public view route (`/view/:cardId`) renders cards accurately and records valid analytics.
- [ ] Social sharing and direct copy work seamlessly on both mobile (Web Share API) and desktop browsers.
