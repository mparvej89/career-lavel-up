# ROADMAP.md

> **Current Phase**: Phase 1: Card Generation Pipeline & State Management
> **Milestone**: v1.0 — Polish, Rendering & Viral Sharing

## Must-Haves (from SPEC)
- [ ] Reliable card generation flow with Firestore realtime sync & Cloud Function triggers
- [ ] High-fidelity card layout with smooth mobile touch swipe navigation
- [ ] Multi-channel social sharing (Web Share API, LinkedIn, Twitter/X, WhatsApp) with analytics tracking

## Phases

### Phase 1: Card Generation Pipeline & State Management
**Status**: ⬜ Not Started
**Objective**: Solidify Firestore data contracts, refine Cloud Function image trigger with retry/fallback, and provide real-time loading feedback in UI.
**Requirements**: REQ-01, REQ-02

### Phase 2: Mobile Touch Experience & Showcase Carousel
**Status**: ⬜ Not Started
**Objective**: Enhance HomePage showcase slider with butter-smooth touch swipe gestures, auto-slide pausing on interaction, and responsive desktop/mobile layouts.
**Requirements**: REQ-03

### Phase 3: Public Card View & Interactive Visual Journey
**Status**: ⬜ Not Started
**Objective**: Build out the dedicated public view page (`/view/:cardId`) and card detail preview (`/card/:cardId`) with visual journey badges and stats.
**Requirements**: REQ-04

### Phase 4: Social Viral Sharing & Analytics Tracking
**Status**: ⬜ Not Started
**Objective**: Implement one-tap Web Share API, social link generators, clipboard feedback toasts, and session-aware view/share counters in Firestore.
**Requirements**: REQ-05
