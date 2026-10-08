# Architecture Decision Records (ADR)

## Log

### ADR-001: Client-Side CV Document Parsing
- **Date**: 2026-10-08
- **Status**: Accepted
- **Context**: Users upload PDF or DOCX resumes. We need to extract structured career data without risking privacy or incurring heavy backend server costs.
- **Decision**: Use `pdfjs-dist` and `mammoth` entirely within the browser for parsing, extracting text, milestones, and skills on the client side.
- **Consequences**: Fast processing, zero server upload bandwidth for raw files, high privacy for users.

### ADR-002: Realtime Firestore Sync for Cloud Function Generation
- **Date**: 2026-10-08
- **Status**: Accepted
- **Context**: Image generation via headless browser / Cloud Functions takes 2–5 seconds.
- **Decision**: Card records are created with status `pending`, triggering the generation endpoint asynchronously. The client listens to document updates via `onSnapshot`, automatically reflecting status `completed` once the image URL is populated.
- **Consequences**: Smooth, non-blocking UI with instantaneous feedback and real-time updates.
