# Thandi

An autonomous WhatsApp AI persona runtime built with Node.js, TypeScript, MongoDB, Mongoose, and Gemini that models human presence through lived history, evolving internal state, and layered character psychology.

## Philosophy: Why History and State Create the Simulation of a Human Being

Most bots treat each prompt as a reset. The design philosophy behind **Thandi** starts from a different premise:

1. **History creates continuity:** A person is shaped by where they come from, who raised them, who they know, and what they have experienced over time. Thandi pairs pre-authored backstory and relationship lore (`llm/history/family/`, `llm/history/social/`, `llm/core/`, `llm/persona/`) with live conversational memory (`Memory`, `ChatHistory`, `UserProfile`) so interactions carry weight across time.
2. **Internal state as the counterpart to brain chemistry:** Just as human mood, drive, and responsiveness shift through neurochemical fluctuations and circadian rhythms rather than static logic alone, Thandi maintains dynamic internal state (`mood`, `activity`, `energy`) and relational `vibe` and familiarity tiers (`StateEngine`, `ScheduleCron`, `FamiliarityEngine`, `DecisionEngine`). When paired with continuous history, those shifts produce the simulation of an inner life, changing how Thandi shows up, replies, paces messages, and relates to different people.

Whether viewed as an ambitious character simulation or a deeply layered conversational agent, the core ambition is clear: build a living digital presence with roots, memory, emotional texture, and human-like pacing on WhatsApp.

## Table of Contents

- [Philosophy: Why History and State Create the Simulation of a Human Being](#philosophy-why-history-and-state-create-the-simulation-of-a-human-being)
- [Architecture and Data Flow](#architecture-and-data-flow)
- [Repository Structure](#repository-structure)
- [Character, History, and Consciousness Subsystems](#character-history-and-consciousness-subsystems)
- [Messaging and Gemini Pipeline](#messaging-and-gemini-pipeline)
- [Configuration and Setup](#configuration-and-setup)
- [Deployment](#deployment)
- [Known Limitations and Hardening Notes](#known-limitations-and-hardening-notes)

## Architecture and Data Flow

Incoming WhatsApp events flow through an orchestration pipeline centered in `src/index.ts`, combining live database state, historical lore, and asynchronous memory extraction:

```text
WhatsApp Event (Baileys)
  -> MessageIngestor (unwrap message, detect mentions/names/media, download media)
  -> DecisionEngine (evaluate reply eligibility and calculate typing delay)
  -> MongoDB (load/update UserProfile, State, Memory, and ChatHistory)
  -> ContextBuilder + PromptParser (resolve llm/index.txt imports and assemble prompts)
  -> GeminiClient (generate response and handle multimodal media)
  -> HumanizedDispatcher (split into bursts, simulate typing/presence, send via WhatsApp)
  -> ExtractionEngine (asynchronously extract facts and persist new memories)
```

## Repository Structure

### Application Source (`src/`)

- `src/index.ts`: Main application bootstrap and end to end message processing orchestrator.
- `src/config/constants.ts`: Circadian schedules, reply probabilities, and vibe thresholds.
- `src/config/env.ts`: Environment variable parsing and validation using Zod.
- `src/messaging/MessageIngestor.ts`: Unwraps WhatsApp payloads, detects name drops, direct mentions, and media, and downloads media attachments.
- `src/messaging/WhatsAppClient.ts`: Manages Baileys authentication, pairing, reconnection logic, and socket lifecycle events.
- `src/messaging/HumanizedDispatcher.ts`: Splits long outputs into conversational bursts and simulates typing and presence states.
- `src/messaging/ScheduleCron.ts`: Runs periodic state refresh jobs on a 15 minute interval.
- `src/consciousness/DecisionEngine.ts`: Evaluates whether Thandi should reply to a message and computes typing delay timing.
- `src/consciousness/FamiliarityEngine.ts`: Maps relationship tiers into tone guidance and interaction processing logic.
- `src/consciousness/StateEngine.ts`: Maintains global mood, activity, and energy state across runtime ticks.
- `src/consciousness/ExtractionEngine.ts`: Uses Gemini in the background to extract factual memories from conversations.
- `src/llm/PromptParser.ts`: Resolves `@import` directives starting from `llm/index.txt`.
- `src/llm/ContextBuilder.ts`: Builds structured system and user prompts from persona files, state, memories, and chat history.
- `src/llm/GeminiClient.ts`: Sends requests to Gemini and handles multimodal media inputs.
- `src/database/connection.ts`: Establishes the MongoDB connection and handles fatal startup errors.
- `src/database/models/UserProfile.ts`: Schema for per user identity, vibe scores, relationship tier, and observations.
- `src/database/models/Memory.ts`: Schema for extracted long term facts tied to users.
- `src/database/models/ChatHistory.ts`: Schema for recent per chat message history.
- `src/database/models/State.ts`: Singleton schema for Thandi's global mood, activity, and energy state.
- `src/database/repositories/UserRepository.ts`: Data access layer for creating users, updating timestamps, and modifying vibe state.
- `src/database/repositories/MemoryRepository.ts`: Data access layer for memory deduplication and prompt formatting.

### Character, Lore, and Prompt Modules (`llm/`)

- `llm/index.txt`: Master prompt manifest that imports core, persona, style, system, family, and social modules.
- `llm/core/`: Core identity, physical/embodied framing, psychological profile, and character manifests (including `core/identity.txt`).
- `llm/persona/`: Preferences, secrets, desires, and psychological shadow traits that give depth beyond surface replies.
- `llm/style/`: Speech patterns, texting cadence, and dynamic tone matrix rules that adapt expression to context and state.
- `llm/system/`: Operational directives, runtime constraints, and boundary/safety instructions (including `system/operational_rules.txt`).
- `llm/history/family/`: Family history and relationships (including `history/family/father_aminu.txt`, plus mother, brother, and sister histories).
- `llm/history/social/`: Extended family, peer group, and mentor histories that ground Thandi in a wider social world.

### Project and Deployment Files

- `package.json`: Package dependencies, TypeScript build configuration, and start/build scripts.
- `tsconfig.json`: Strict TypeScript compiler configuration targeting ES2022 and NodeNext modules.
- `.env.example`: Template of environment variables required to run the service.
- `Railway.toml`: Build and deployment configuration for Railway.

## Character, History, and Consciousness Subsystems

### 1. Lived History and Relationship Memory

Thandi's identity is anchored in two layers of history:

- **Static lore and lineage (`llm/history/`, `llm/core/`, `llm/persona/`):** Family ties, social circles, inner desires, secrets, and psychological shadows assembled via `PromptParser` from `llm/index.txt`.
- **Dynamic conversational memory (`UserProfile`, `Memory`, `ChatHistory`):** Tracks each person's history with Thandi, stores deduplicated facts extracted asynchronously by `ExtractionEngine` via `MemoryRepository`, and maintains per user vibe, familiarity tier, and observations via `UserRepository`.

### 2. Simulated Mood, Energy, and Circadian Rhythm

Rather than acting like an always-on utility, Thandi operates on simulated internal rhythms:

- **StateEngine and ScheduleCron:** Update mood, activity, and energy over time and on a 15 minute schedule aligned with circadian patterns.
- **DecisionEngine:** Evaluates whether a direct message, mention, or name drop warrants a reply given current state and probabilities, and calculates how long typing should take.
- **FamiliarityEngine:** Translates relationship standing into appropriate tone and relational framing.

## Messaging and Gemini Pipeline

### 1. Ingestion and Humanized Delivery

`MessageIngestor` unwraps WhatsApp payloads from Baileys, detects mentions, name drops, and media, and downloads media attachments. `HumanizedDispatcher` splits responses into message bursts, sends presence and typing states, pauses for the computed typing delay, and delivers messages in sequence.

### 2. Prompt Construction and Generation

`PromptParser` expands `@import` directives from `llm/index.txt`, `ContextBuilder` merges the persona with live state, user profile, memories, and recent chat history, and `GeminiClient` generates the response (including multimodal media handling).

## Configuration and Setup

1. Install dependencies:

```bash
npm install
```

2. Configure environment variables based on `.env.example` (MongoDB connection string, Gemini API key, and WhatsApp/bot settings), validated at startup in `src/config/env.ts`.

3. Build and run:

```bash
npm run build
npm start
```

## Deployment

`Railway.toml` configures building with TypeScript (`npm run build`) and starting the compiled application. Ensure database access, persistent storage where needed, and environment secrets are configured securely in your hosting environment.

## Known Limitations and Hardening Notes

For anyone maintaining, extending, or hardening the repository:

- **Repository hygiene:** Add `.gitignore`, `README.md`, a license file, and a lockfile; ensure WhatsApp authentication state (`baileys_auth_info/`) is ignored so session credentials are never committed.
- **Environment variable consistency:** `.env.example` references `WA_OWNER_PHONE_NUMBER` while `WhatsAppClient.ts` reads `BOT_PHONE_NUMBER`; standardize naming across config and runtime code.
- **Dependency declarations:** Declare `@hapi/boom` explicitly in `package.json` since it is imported directly.
- **Model configuration:** `ExtractionEngine` hardcodes a model identifier rather than using a single shared configuration source.
- **State and loop wiring:** Hook `FamiliarityEngine.processInteraction()` into the main message flow if dynamic vibe/observation updates are desired, enforce zero-energy rules consistently in `DecisionEngine`, use explicit timezone conversion (such as SAST) instead of relying solely on `Date().getHours()`, cap or prune `ChatHistory` growth in MongoDB, and guard `WhatsAppClient.initialize()` against recursive reconnect loops.
- **Safety and verification:** Pair prompt-level boundaries with application-level checks where needed, and add automated tests and CI workflows.


WhatsApp warning: WhatsApp does not officially support or permit automated systems, bots, or unofficial clients like Baileys, and running an automated account can risk temporary or permanent account bans or restrictions.
