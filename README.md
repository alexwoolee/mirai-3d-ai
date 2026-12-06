# Mirai

**A 3D AI companion you visit in the browser.** Mirai stands in an endless, wind-blown field that follows your local sky. You type to her, she reacts before she speaks, and she answers out loud with her own voice, face and body.

![Mirai close up in the wind-blown field on a clear day](docs/images/hero-day.webp)

> **About this repository.** Mirai's source code is private. This repository documents the product, its architecture and the engineering behind it. A code walkthrough is available on request.

| | |
|---|---|
| **Status** | In active development. The rendering prototype and the app skeleton are built; the real-time engine is being built phase by phase |
| **Type** | Real-time 3D web app (WebGL) with a streamed LLM and voice pipeline |
| **Role** | Solo: product, design, architecture, engineering |
| **Author** | GleamingSeal |

## Contents
- [The idea](#the-idea)
- [Screenshots](#screenshots)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [The real-time engine](#the-real-time-engine)
- [Streaming a reply](#streaming-a-reply)
- [Making her feel alive](#making-her-feel-alive)
- [Cost, safety and privacy](#cost-safety-and-privacy)
- [Quality and testing](#quality-and-testing)
- [Key decisions](#key-decisions)
- [Roadmap](#roadmap)

## The idea
Most companion apps put a character inside a screen of buttons, coins and menus. Mirai is a place instead: a quiet scene with someone who looks alive, reacts to you and answers in her own voice.

Every screen is judged against one principle: **an experience, not an app.** There are no currencies, streak counters, button rows or menus over her face.

**The first 30 seconds:**
1. An ink loader writes 未来 ("future"), then Enter. Enter is also the gesture the browser needs before it can play sound.
2. The field: wind, music, her gaze finding you, a blink.
3. You type a line. She reacts within 300 ms (a look, a breath), then answers out loud with lip sync and an expression.

There is no signup, tutorial or wall of text before step 2.

## Screenshots
The sky, light and colour grade follow your local clock.

| Golden hour | Night |
|---|---|
| ![Close up at golden hour](docs/images/close-golden.webp) | ![Close up at night under the moon](docs/images/close-night.webp) |

**Expressions.** Short, readable beats layered on a face that never fully goes still.

<table>
  <tr>
    <td width="20%"><img src="docs/images/face-smug.webp" alt="Smug"></td>
    <td width="20%"><img src="docs/images/face-happy.webp" alt="Happy"></td>
    <td width="20%"><img src="docs/images/face-surprised.webp" alt="Surprised"></td>
    <td width="20%"><img src="docs/images/face-pout.webp" alt="Pout"></td>
    <td width="20%"><img src="docs/images/face-excited.webp" alt="Excited"></td>
  </tr>
  <tr>
    <td align="center">Smug</td>
    <td align="center">Happy</td>
    <td align="center">Surprised</td>
    <td align="center">Pout</td>
    <td align="center">Excited</td>
  </tr>
</table>

**The way in.** 未来 inks in while she loads, behind her silhouette cut out of the paper as a window onto the field. Enter lifts the veil.

![The loader: 未来 inking in beside her silhouette, the field showing through it](docs/images/veil.webp)

## Features
| Feature | What it does | Status |
|---|---|---|
| Living field | GPU-animated grass and wind, a sky and light that follow your local time, drifting motes, depth of field and bloom | Built |
| 3D character | A VRM avatar whose gaze finds you, natural blinks, breathing and physics-driven hair | Built |
| Two camera views | A wide field view and a close talk view, framed for both landscape and portrait screens | Built |
| Adaptive quality | Holds 60 fps by stepping quality down one level at a time, giving up the world before the character | Built |
| Motion system | Captured human motion retargeted onto her rig, layered (idle, full body, upper-body gestures) with smooth transitions | Built, in review |
| Living behaviour | A continuous mood drives her gaze, blinks, breath, posture and face; she plays short expressive beats chosen by that mood | In progress |
| Live face capture | Drives her face from a webcam (52 ARKit-style shapes) with per-person calibration, for recording performances | In progress (dev tool) |
| Streamed conversation | Typed message in, spoken reply out, sentence by sentence, with captions that never run ahead of her voice | Pipeline built with test providers; real LLM and voice next |
| Lip sync | Mouth shapes from the voice provider's character timestamps, blended under the current expression | Planned |
| Cost guard | Daily spend cap, per-visitor quotas, a kill switch, and graceful fallback to text and then a demo mode | Planned |
| Safety | Moderation before every model call, a fixed crisis response, reporting | Planned |
| Accounts and memory | Optional accounts, rolling summaries, and long-term facts the user can see, edit and delete | Planned |

## Tech stack
| Area | Technology |
|---|---|
| Languages | TypeScript (strict), GLSL, Python, CSS |
| Framework | Next.js 16 (App Router), React 19 |
| 3D and rendering | three.js, `@pixiv/three-vrm`, custom GLSL shaders and post-processing |
| Audio | Web Audio API (music, wind, voice queue, ducking) |
| AI | Vercel AI SDK through OpenRouter (LLM), ElevenLabs (voice), MediaPipe (face capture) |
| Data | PostgreSQL with Prisma 7, Upstash Redis (rate limits and spend counters) |
| Validation | zod at every boundary |
| Styling | CSS Modules with design tokens, Radix primitives. No Tailwind |
| Testing | Vitest, Testing Library, Playwright, axe-core, Stryker (mutation) |
| Code quality | ESLint (strict type-checked), Prettier, dependency-cruiser (architecture rules) |
| Infrastructure | Vercel, Neon Postgres, Cloudflare R2 (media), GitHub Actions, Docker (local database) |
| Asset pipeline | Python scripts for model conversion and cleanup, Blender |

## Architecture
One Next.js app around a **framework-free rendering engine**. The engine owns everything that changes every frame. React only renders the calm UI around it, so it never re-renders at 60 Hz.

```mermaid
flowchart LR
  subgraph Browser
    UI["React UI<br/>composer, captions, settings"]
    TS["TalkSession<br/>owns one turn"]
    ENG["Engine<br/>scene, avatar, face,<br/>motion, camera, audio"]
    UI --> TS
    TS -- typed commands --> ENG
    ENG -- typed events --> UI
  end

  subgraph Server["Next.js server"]
    RH["Route handler<br/>/api/v1/chat"]
    SV["Services<br/>conversation, usage, safety"]
    RP["Repositories"]
    PR["Provider ports<br/>LLM, TTS, moderation"]
    RH --> SV
    SV --> RP
    SV --> PR
  end

  TS -- "POST, streamed NDJSON" --> RH
  RP --> DB[(PostgreSQL)]
  SV --> RD[(Redis counters)]
  PR --> EXT["OpenRouter<br/>ElevenLabs"]
  ENG -. models, music .-> R2[(Cloudflare R2)]
```

### Layers
Each layer has one job and a list of things it must never do. The rules are enforced in CI by dependency-cruiser, not by convention.

| Layer | Owns | Must never |
|---|---|---|
| Route | Parse the request, call one service, shape the response or stream | Import the database, hold business rules, call a provider |
| Service | Business rules, quotas, orchestration of providers and repositories | Read the request, return HTTP responses, run SQL |
| Repository | Database queries for its own feature's tables | Hold business rules, touch another feature's tables |
| Provider adapter | One paid API behind a port: request, retry, timeout, parse, cost report | Know about features, quotas or the database |
| Client session | One turn in the browser: send, read the stream, feed the engine and the transcript | Touch the DOM or three.js internals |
| Engine | Scene, avatar, face, motion, audio, director, camera | Import React, Next.js or any server code |

### Feature modules
Every feature has the same layout, so a new contributor can find anything from the URL alone.

```
src/features/<feature>/
  contracts.ts           zod schemas and inferred types, shared by browser and server
  server/service.ts      business rules, the only entry point for routes
  server/repository.ts   database access for this feature only
  client/                browser logic that isn't a component (stream readers, stores)
  ui/                    one component per file, with its CSS Module
  index.ts / server.ts   public client-safe and server-only exports
```

## The real-time engine
The engine grew out of a single-file three.js prototype that already looked right. It is being extracted into typed modules with **screenshot parity**: a seeded RNG and a frozen clock make frames deterministic, and the engine must match the prototype within a perceptual threshold.

**Public API.** The host passes a canvas and an audio context in; the engine never creates DOM.

```ts
const engine = await createEngine({ canvas, audioContext, character, tier: "auto" });
engine.dispatch({ type: "input.sent", text });   // typed commands in
const off = engine.on("caption.word", reveal);    // typed events out
engine.dispose();                                 // frees every GPU resource, listener and audio node
```

**One explicit frame order.** Hooks scattered across components would hide this order; here it is a single loop:

| # | Step |
|---|---|
| 1 | Clock tick (delta capped at 50 ms) |
| 2 | Wind: GPU wind map plus a CPU twin, so grass, hair and sound share one wind field |
| 3 | Director: decides intent from talk state, mood and the performance queue |
| 4 | Motion: clip layers and inertialized transitions |
| 5 | Avatar: rest pose, breathing, look-at, spring bones |
| 6 | Face: expression channels mixed after the avatar update |
| 7 | Camera: talk view, then field-view blend |
| 8 | World: sky clock, title, motes |
| 9 | Audio: music and wind mapping, voice scheduling |
| 10 | Post-processing: depth of field, bloom, tone mapping and film grade |

**Engineering details worth noting:**
- **Shared wind.** The grass is animated on the GPU; a CPU mirror of the same hash and noise lets hair and audio read the identical gust. A unit test checks the CPU hash against the GLSL hash on 10,000 inputs.
- **Adaptive quality.** Quality drops one step at a time when the frame rate falls under 60 fps (thinner far grass, cheaper blur and bloom, no MSAA, lower render scale), starting lower on battery. It never steps back up mid-visit, so nothing shifts while you talk.
- **Disposal registry.** Every GPU resource is created through one registry. A leak test mounts and unmounts the scene five times and checks that renderer memory returns to baseline.
- **Typed shared state.** World, talk and face state each have exactly one writer; everything else reads through the frame context.

## Streaming a reply
One message fans out into LLM tokens, sentences, voice audio, timings and expression cues, and all of them have to land on the scene in order.

```mermaid
sequenceDiagram
  autonumber
  participant U as Visitor
  participant C as TalkSession (browser)
  participant E as Engine
  participant S as Chat route and services
  participant L as LLM
  participant T as Voice (TTS)

  U->>C: presses Enter
  C->>E: input.sent (she reacts within 300 ms)
  C->>S: POST /api/v1/chat
  S->>S: validate, check quota, moderate
  S->>L: stream the reply
  loop each complete sentence
    L-->>S: tokens
    S->>S: segment the sentence, parse its performance tag
    S->>T: synthesize (at most 2 in flight, kept in order)
    S-->>C: sentence, audio and timing events (NDJSON)
    C->>E: voice.audio and voice.align
    E-->>U: voice, lip sync, expression, caption word by word
  end
  S->>S: save the turn and record its cost
  S-->>C: done
```

**The contract in code.** [`src/chat-contract.ts`](src/chat-contract.ts) defines the request and every streamed event as zod schemas, shared by the server and the browser. [`src/errors.ts`](src/errors.ts) holds the domain errors and their HTTP status codes. Both are excerpts from the private codebase.

**Why NDJSON over fetch.** It works with POST and `AbortController`, is typed end to end by a zod discriminated union, and is easy to record as test fixtures.

| Transport | Verdict |
|---|---|
| AI SDK UI message stream | Built for text and tool calls; audio and timings would be squeezed into custom parts |
| Server-Sent Events | GET only, no request body, no clean abort |
| WebSocket | Serverless functions can't accept one, and typed input doesn't need full duplex |
| **Fetch + NDJSON** | **Chosen** |

**Failure handling.** If the model fails before the first sentence, she gives a small apologetic performance and the transcript offers Retry. If voice fails for one sentence, that sentence plays as text and the turn continues. Stopping aborts the stream; the server cancels the upstream calls and saves what was already spoken.

**Latency budget (p50 target: first audio in about 1 s):**

| Step | Time |
|---|---|
| Moderation | 120 ms |
| First LLM sentence | 500 ms |
| First voice chunk | 250 ms |
| Network and scheduling | 150 ms |

The wait is masked by her immediate reaction, and by a thinking look for longer waits.

## Making her feel alive
A character with a face is easy. A character who seems to be *someone* is the hard part, and most of the work goes here.

| System | How it works |
|---|---|
| Mood | A point in a continuous three-axis space (pleasure, arousal, dominance) with a temperament baseline, slow wander and recovery. Events push it, and the pushes fade at her own pace |
| Demeanor | One function maps mood to gaze style, blink rate, breath, chin and face, so a mood shows in her whole body, not one expression |
| Acts | Short expressive beats (a teasing look, a sigh, a moment of embarrassment), chosen by her mood or triggered by events |
| Gaze | Eye-only glances with undershoot and correction, a head that follows attention with weight, and things in the world worth looking at |
| Motion | Voluntary movement comes from captured human motion, retargeted and styled. Procedural systems handle the in-between: breath, weight shifts, sway |
| Face | Expression channels with blink, mouth and brow regions. Designed expressions own only the parts of the face they move, so they layer |

**Lesson learned along the way.** An early attempt built a slow hand raise purely from human-movement research (pulses, tremor, staggered joints). It looked glitchy: effects that sensors can measure are nearly invisible to the eye, and making each one visible stacked into noise. The decision record moved voluntary movement to captured motion and turned the research into a checklist for judging, not parameters to turn up.

**Test ladder.** Behaviour is judged on a ladder of tests, from one isolated effect (standing still, a glance to you) up to whole scenarios. Each test runs three times; the runs must differ, and all must pass.

## Cost, safety and privacy
Every reply costs money, and the project runs on a hobby budget, so cost control is part of the architecture, not an afterthought. The provider fakes are built; the rest of this section lands before the public launch.

- **Provider ports with fakes.** Local development, tests and CI use fake LLM, voice and moderation providers that stream realistic replies. Real providers are refused under test, so CI can never spend money.
- **Spend tracking.** Every provider call writes a usage row with units and its cost in micro-dollars. The daily cap is reserved before each paid call and settled after.
- **Graceful degradation.** Past a visitor's quota the reply is text-only; past the global cap, a demo mode replays recorded lines, so the link always works.
- **Kill switch.** One environment setting switches the app between live, text-only, demo and off.
- **Fail closed.** Every hosting service is configured to refuse or degrade rather than bill past its limit.
- **Privacy.** Message text is never logged; visitors are identified by a salted hash. Model requests use zero-data-retention routing. Guest conversations expire after 30 days.
- **Safety.** Moderation runs before any model call; a crisis message gets a fixed, safe response with no model call. She never claims to be human.

## Quality and testing
| Kind | Tool | Scope |
|---|---|---|
| Unit | Vitest | Services, engine maths, motion and mood plumbing (dependencies injected, no module mocks) |
| Integration | Vitest + real PostgreSQL | Every repository function, against a test database |
| End to end | Playwright (Chromium and Firefox) | The talk flow against a production build |
| Accessibility | axe-core | Every page, zero serious or critical violations |
| Visual | Playwright screenshots | Parity with the prototype, every UI state |
| Mutation | Stryker | Checks that tests actually fail when the code is wrong |
| Architecture | dependency-cruiser | Layer rules, verified against planted violations |

**Process:**
- **One phase per branch.** Small, conventional commits.
- **Decision records.** Over 30 so far, each with the options considered and when to revisit.
- **Retro after every phase.**
- **CI on every push:** typecheck, lint, architecture rules, format, unit, integration and end-to-end tests.

## Key decisions
| Decision | Chosen | Alternatives considered | Why |
|---|---|---|---|
| Rendering architecture | Framework-free TypeScript engine, mounted by one React component | react-three-fiber; keep the prototype as a static page | One explicit frame order, testable in Node, and the prototype moves over with no visible change |
| Transport | Streamed POST with NDJSON | SSE, WebSockets, AI SDK UI stream | POST body, clean abort, typed events, recordable fixtures |
| LLM access | OpenRouter, model chosen by an eval set | One provider directly; a premium model | Cross-provider fallback and zero-retention routing; the model is picked on persona hold, tag validity and latency |
| Lip sync | Voice-provider timestamps mapped to visemes | Amplitude only; Rhubarb in WebAssembly | Streams with the audio and gives real mouth shapes, at no extra cost |
| Voluntary motion | Captured human motion, styled | Fully procedural; VR capture | Procedural deliberate movement hit a ceiling; capture carries intent and weight |
| Mood | Continuous three-axis space with acts | A list of named moods | Endless coherent combinations instead of snapping between labels |
| Memory | Recent history now; summaries and editable facts after accounts | Full long-term memory early | Cost and privacy surface only pay off once accounts exist |
| Hosting | Vercel, Neon, Cloudflare R2, Upstash | All on Cloudflare; a VPS | Free tiers that fail closed, zero media egress, native Next.js streaming |
| Styling | CSS Modules and tokens, Radix for hard widgets | Tailwind | Ports the prototype's hand-written CSS without drift |

## Roadmap
| Stage | Scope | Status |
|---|---|---|
| Prototype | The field, her look, the talk view and the loader as one three.js page | Done |
| Foundation | Clean-up, app skeleton, end-to-end path through every layer with fake providers | Done |
| Engine | World, avatar, face, cameras, quality tiers, motion system, living behaviour | In progress |
| Conversation | Real LLM and voice, streaming, lip sync, expression director | Next |
| Launch readiness | Data model, cost guard, safety, pages, security review, public launch | Planned |
| After launch | Accounts, memory, voice input, more characters, personalization | Planned |

## Credits
Designed and built by **GleamingSeal**. Rendered with three.js and three-vrm.

The character model is **Lapwing by kuji**, used with the creator's permission. Outfit, hair and eye assets belong to their respective creators.

Mirai's source code is private and all rights are reserved. Screenshots are from the development build.
