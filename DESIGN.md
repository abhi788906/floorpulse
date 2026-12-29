# FloorPulse Design System (`DESIGN.md`)

FloorPulse follows a strict, privacy-first visual language built for daily hybrid-office utility — calm, legible, keyboard-accessible, and fast.

## 1. Color Tokens
- **Canvas Background (Dark):** `#050914` (`--fp-bg`)
- **Elevated Surface:** `#0c1324` (`--fp-surface`) with `1px` hairline border `rgba(148, 163, 184, 0.16)` (`--fp-border`)
- **Primary Signal Accent:** Electric Cyan `#38bdf8` (`--fp-cyan`) for active navigation, A\* walking paths, and opt-in co-learning halos
- **Privacy & Warning Accent:** Signal Amber `#f59e0b` for geofence wipes, `Quiet Break` boundaries, and `HTTP 401` security drills
- **Healthy / Verified State:** Emerald `#10b981` for live AWS status and passed RLS proofs
- **Text Contrast:** Primary `#f8fafc`, Muted `#94a3b8` (`>= 4.5:1` WCAG AA contrast against dark surfaces)

## 2. Typography
- **Display & UI:** `Plus Jakarta Sans` / system geometric sans, tight negative display tracking (`-0.03em`)
- **Telemetry, Hashes & Proofs:** `JetBrains Mono` / monospace for SHA-256 digests, HTTP status codes, coordinates, and SQL RLS diagnostics

## 3. Motion & Interaction Physics
- Animate only GPU-composited properties (`transform`, `opacity`, `background-color`, `border-color`) in `150–200ms` using `cubic-bezier(0.23, 1, 0.32, 1)`.
- Tactile button press feedback (`:active { transform: scale(0.97); }`).
- Respect `@media (prefers-reduced-motion: reduce)` across all animations and map transitions.
- Every interactive control provides visible `:focus-visible` outlines for keyboard navigation (WASD / Arrow keys on the 3-floor map + `⌘K` Quick Jump).
- Support `@media (forced-colors: active)` high-contrast mode and `aria-live="polite"` status announcements.

## 4. Interaction State Diagrams

### Presence & Geofence Wipe Lifecycle
```mermaid
stateDiagram-v2
  [*] --> OptInOffCampus: Default (Zero Tracking)
  OptInOffCampus --> ActiveOnCampus: User opts in + inside 180m campus
  ActiveOnCampus --> QuietBreak: Toggle "Quiet Break" (ARIA live)
  QuietBreak --> ActiveOnCampus: Resume Open Aura
  ActiveOnCampus --> OffCampusWiped: Exit 180m / Leave Office / TTL Expires
  OffCampusWiped --> [*]: desk_x=NULL, desk_y=NULL + SHA-256 Wipe Receipt
```

### Blind PBKDF2-SHA256 Co-Learner Handshake
```mermaid
stateDiagram-v2
  [*] --> PrivateGoal: User selects goal (never sent raw)
  PrivateGoal --> SaltedDigest: PBKDF2-SHA256 (100k iter + quarterly salt)
  SaltedDigest --> AnonymousCount: Match found (identities hidden)
  AnonymousCount --> MutualReveal: BOTH peers set open_to_collaborate=true
  MutualReveal --> StudyPod: Open encrypted pod with inviter history cutoff
```
