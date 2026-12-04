# DESIGN.md — Byzo Share (`share.byzo.cc`)

Source of truth for visual design, motion language, and interaction craft across Byzo Share.

## 1. Audience & Context of Use
- **Who**: Anyone moving photos, videos, documents, or clipboard snippets between their phone and laptop (iPhone ↔ Windows, Android ↔ Mac, colleague-to-colleague on shared Wi-Fi, or remote peers via 6-digit room code).
- **Where & Device**: Equally split between mobile browsers (one-handed, thumb-first) and desktop browsers (drag-and-drop from Finder/Explorer).
- **Mood**: Immediate, zero-friction, trustworthy. The user wants to drop a file and see it land on the other device in seconds without signing in or wondering whether a cloud server kept a copy.

## 2. Concept
**Acoustic Sonar & Avionics Transponder Desk** — an open-air proximity radar on matte obsidian glass where devices appear as live beacons orbiting your origin node, turning into radial telemetry gauges while files stream peer-to-peer.

## 3. Three References
1. **Braun / Teenage Engineering hardware instruments** — matte dark anodized surfaces, crisp hairline grids, tactile physical press feedback (`scale: 0.97`), and functional indicator LEDs rather than ornamental gradients.
2. **Marine & ATC sonar scopes** — concentric calibrated range rings, soft radial sweep, and calm spatial positioning of nearby peers around a centered "You" beacon.
3. **Swiss technical telemetry displays** — tabular monospace numerals for live transfer speed (`MB/s`), ETA, chunk progress, and 6-digit pairing codes; zero jitter during updates.

## 4. Signature Move
**The Live Sonar Radar Stage**: A centered "You" transponder beacon emitting calibrated concentric radar rings with a continuous gentle sweep. Nearby peers float into orbit with spring physics and morph directly into animated circular SVG telemetry progress rings around their own avatar during active WebRTC transfers.

## 5. Design Decisions & Rationale
- **Position on axes**:
  - **Density**: Balanced (open radar stage on the core app; structured editorial sections on SEO landing pages).
  - **Tone**: Technical & tactile.
  - **Theme**: Dark-only matte obsidian (`#090c0c`, harmonized to the Byzo Share brand logo `#01cfbe`; no light theme toggle).
  - **Shape**: Mixed — circular peer bubbles and pill telemetry badges paired with crisp `14px` (`--radius-lg`) glass panels and `10px` (`--radius-md`) controls.
  - **Type Pairing**:
    - Display / Headings: **Space Grotesk** — geometric precision that reads like hardware instrumentation without feeling cold.
    - Body / UI: **Plus Jakarta Sans** — legible, friendly humanist geometry for instructions, buttons, and SEO guides.
    - Telemetry / Codes: **JetBrains Mono** (`tabular-nums`) — fixed-width numerals for 6-digit room codes, `MB/s`, `%`, ETA, and Direct/Relayed indicators so numbers never jitter.
- **Palette (Matte Obsidian Dark matched to `#01cfbe` logo, WCAG AA verified)**:
  - Canvas: `#090c0c` (matte obsidian slate)
  - Elevated Surface: `#101516` / `#151c1d` / Glass `rgba(16, 21, 22, 0.78)` with `backdrop-blur-md`
  - Subtle Hairline Border: `rgba(255, 255, 255, 0.09)`
  - Primary Ink: `#f3f7f7` (contrast > 15:1)
  - Secondary Ink: `#93a4a6` (contrast > 7:1)
  - Primary Accent (Byzo Teal — sampled directly from `public/logo.png`): `#01cfbe` (text on accent `#041b19`, contrast > 10:1)
  - Secondary Accent (Relay Amber): `#f5a623` (used for Relayed TURN indicator and warnings)
  - Danger / Decline: `#f25f5c`
- **Border & Shadow Language**: 1px translucent hairline borders (`--border`) + soft matte ambient elevation shadows + subtle SVG fractal-noise grain overlay at 2.5% opacity for physical depth.
- **Motion Style (`motion/react`)**:
  - Primary spring: `stiffness: 360, damping: 28, mass: 0.9` for peer bubble entry/exit and sheet presentation.
  - Micro-interaction tap: `scale: 0.97` (`duration: 0.12`).
  - GPU-only properties (`transform`, `opacity`, SVG `strokeDashoffset`).
  - Full `prefers-reduced-motion` support: radar sweep, idle bobbing, and confetti degrade cleanly to static states.

## 6. Anti-Choices (What This Project Deliberately Is Not)
- No purple/indigo/blue neon gradients or aurora backdrops.
- No fake social proof, invented user counts, or filler marketing buzzwords.
- No login walls, account prompts, or cloud upload bars — everything reinforces direct browser-to-browser P2P physics.
- No layout shifts: fixed-height radar stage, reserved badge slots, and skeleton placeholders while signaling initializes.
- No emojis in UI chrome, logs, or code.

## 7. Attribution
Open-source project by **byzo.cc** (`https://byzo.cc`), developed by **samir.byzo.cc** (`https://samir.byzo.cc`), displayed cleanly in the global footer and SEO metadata.
