# AI Desktop Companion — Master Project Context

Version: V1 Foundation
Status: Planning Phase
Project Type: AI Productivity Desktop Companion
Primary Platform: Desktop
Target Users: Developers, founders, multitaskers, productivity-heavy users

---

# 1. Project Vision

Build a sprite-based AI desktop companion that floats above all applications and helps the user manage communication, notifications, focus, and productivity.

The assistant should feel:
- alive,
- interactive,
- useful,
- lightweight,
- emotionally expressive,
- productivity-oriented.

The product is inspired by:
- Codex Pet style desktop companions
- Desktop mascots
- AI productivity assistants
- Notification intelligence systems

But the goal is NOT to build a gimmicky virtual pet.

The goal is to build:

> An intelligent desktop productivity companion that protects user focus and manages communication intelligently.

---

# 2. Core Product Philosophy

This project MUST prioritize:
- usefulness over novelty,
- productivity over entertainment,
- low distraction over noisy interactions,
- contextual intelligence over spammy AI,
- focus protection over engagement addiction.

The avatar is the emotional interaction layer.

The REAL product value is:
- notification intelligence,
- communication prioritization,
- focus protection,
- context summarization,
- interruption reduction.

---

# 3. Main Problem Statement

Modern work communication creates:
- constant distractions,
- notification overload,
- context switching,
- focus loss,
- missed important messages,
- communication fatigue.

Users constantly check:
- Google Chat,
- Slack,
- email,
- project tools,
- browsers,
- notifications.

This breaks deep work.

The desktop companion aims to solve this by acting as an intelligent communication filter and assistant.

---

# 4. Primary Product Goal

The assistant should:
- reduce unnecessary chat checking,
- surface only important information,
- summarize communication,
- visually notify intelligently,
- remain minimally distracting,
- feel emotionally interactive.

The user should feel:

> “I can stay focused while still being aware of important communication.”

---

# 5. V1 Scope Definition

VERY IMPORTANT.

This document exists specifically to prevent:
- feature creep,
- endless ideation,
- overengineering,
- scope explosion,
- unfinished development.

V1 must remain SMALL and SHIPPABLE.

---

# 6. What V1 IS

V1 is:
- a floating desktop companion,
- sprite-based animated avatar,
- Google Chat-aware assistant,
- notification intelligence layer,
- focus assistant.

---

# 7. What V1 IS NOT

V1 is NOT:
- a full Jarvis system,
- a general AI operating system,
- a multi-agent framework,
- a voice-first assistant,
- a 3D virtual character platform,
- a social AI companion,
- a VTuber system,
- a workflow automation engine.

---

# 8. HARD V1 FEATURE LOCK

Only the following features are allowed in V1.

No additional major systems should be added until V1 ships successfully.

---

# 9. V1 Core Features

# Feature 1 — Floating Desktop Avatar

## Requirements
- Always-on-top window
- Transparent background
- Frameless window
- Draggable avatar
- Position memory
- Lightweight rendering

## Avatar Behavior
- Idle animation
- Click animation
- Dragging animation
- Alert animation
- Thinking animation
- Sleep animation

---

# Feature 2 — Sprite-Based Animation System

## Requirements
- Sprite sheet rendering
- State-based animations
- Frame animations
- Smooth transitions
- Low CPU usage

## Initial Avatar States
- IDLE
- CLICKED
- DRAGGED
- ALERT
- THINKING
- SLEEP

---

# Feature 3 — Google Chat Integration

## V1 Scope
ONLY:
- mention detection,
- DM detection,
- selected space monitoring.

## V1 Non-Goals
NO:
- full workspace surveillance,
- passive scraping,
- unrestricted message access.

---

# Feature 4 — Smart Notification Reactions

## Example
Instead of:
"New message"

The assistant says:
"Urgent client issue from Shopify space."

## Requirements
- Visual notification reaction
- Speech bubble popup
- Priority classification
- Urgency highlighting

---

# Feature 5 — AI Summaries

## Requirements
- Short summaries only
- Mention-focused summaries
- Priority extraction
- Action item extraction

## Goal
Reduce the need to open Google Chat.

---

# Feature 6 — Focus Mode

## Goal
Protect user focus.

## Requirements
- Suppress low-priority notifications
- Only show important alerts
- Manual focus mode toggle

---

# Feature 7 — Quick Interaction Menu

## User Can
- open latest summary,
- mute notifications,
- enable focus mode,
- open Google Chat,
- check recent mentions.

---

# 10. V1 Strict Non-Goals

The following MUST NOT be developed during V1.

# No Voice Assistant

# No Autonomous AI Agents

# No Auto Reply System

# No Full Workflow Automation

# No Slack/Discord/Multi-platform Support

# No 3D Character Engine

# No Multiplayer/Social Features

# No AI Emotional Simulation System

# No Gamification System

# No Pet Feeding/Leveling Systems

# No Blockchain/Web3 Features

# No Complex Plugin Marketplace

# No Mobile App

These ideas may exist in future versions ONLY.

---

# 11. Product Design Philosophy

The assistant should feel:
- calm,
- minimal,
- expressive,
- useful,
- non-intrusive.

The assistant should NOT:
- become annoying,
- spam interactions,
- constantly animate aggressively,
- interrupt deep work unnecessarily.

---

# 12. Avatar Design Direction

## Recommended Style
Pixel-art sprite companion.

Reason:
- lightweight,
- easier animation pipeline,
- nostalgic,
- easier state management,
- developer-friendly aesthetic.

---

# 13. Avatar Personality Rules

The avatar should:
- react subtly,
- animate occasionally,
- remain passive most of the time.

The assistant should NEVER:
- constantly demand attention,
- speak excessively,
- behave chaotically.

The avatar is a companion.
Not a distraction engine.

---

# 14. Core User Experience Goal

Ideal experience:

User is coding/designing/working.

The assistant quietly exists on the screen.

Only when something important happens:
- avatar reacts,
- notification appears,
- summary shown.

The user stays focused without repeatedly opening chat applications.

---

# 15. Technical Architecture

```txt
Desktop Companion App
│
├── Electron Shell
│
├── PixiJS Avatar Renderer
│
├── Sprite Animation Engine
│
├── Notification System
│
├── AI Processing Layer
│
├── Google Chat Integration Layer
│
└── Local Settings + Memory
```

---

# 16. Recommended Tech Stack

# Desktop Framework
Electron

# Frontend
React + Vite

# Rendering Engine
PixiJS

# Animation Handling
Sprite sheets + finite state machine

# AI
OpenAI API OR Gemini API

# Local Storage
Electron Store OR SQLite

---

# 17. Animation System Rules

Use:
- sprite sheets,
- finite state machine,
- lightweight animations.

DO NOT:
- overcomplicate animation logic,
- add physics engines initially,
- add unnecessary rendering complexity.

---

# 18. State Machine Architecture

Required animation states:

```txt
IDLE
CLICK
DRAG
THINKING
ALERT
SLEEP
```

Transitions must remain simple and deterministic.

---

# 19. Notification Intelligence Philosophy

The assistant should prioritize:
- urgency,
- relevance,
- focus protection.

NOT:
- engagement,
- screen time,
- excessive notifications.

---

# 20. AI Usage Rules

AI should ONLY be used for:
- summarization,
- urgency classification,
- message simplification,
- action extraction.

AI should NOT:
- autonomously control systems,
- endlessly chat,
- behave like a general chatbot.

---

# 21. Performance Requirements

The app MUST remain:
- lightweight,
- responsive,
- low memory usage,
- low CPU usage.

Target feeling:
- invisible overhead.

The assistant should NEVER feel heavy.

---

# 22. Security Principles

The project MUST:
- minimize permissions,
- securely store tokens,
- avoid unnecessary data retention,
- avoid reading unrelated communication.

User trust is critical.

---

# 23. UX Priorities

Priority order:

1. Stability
2. Low distraction
3. Smooth animations
4. Useful notifications
5. AI summaries
6. Personality polish

NOT the opposite.

---

# 24. Build Order (MANDATORY)

The project development MUST follow this exact order.

---

# Phase 1 — Desktop Overlay Foundation

Build:
- Electron app
- transparent window
- always-on-top layer
- draggable avatar

DO NOT continue until stable.

---

# Phase 2 — Sprite Animation Engine

Build:
- sprite renderer
- animation states
- idle loops
- click reactions
- dragging animations

DO NOT continue until polished.

---

# Phase 3 — Google Chat Integration

Build:
- mention detection
- event handling
- notification pipeline

DO NOT continue until reliable.

---

# Phase 4 — Notification Reactions

Build:
- speech bubbles
- urgency highlights
- popup summaries
- quick actions

---

# Phase 5 — AI Summarization

Build:
- concise summaries
- priority extraction
- action item extraction.

---

# Phase 6 — Focus Mode

Build:
- priority filtering
- silent mode
- interruption reduction.

---

# 25. Feature Creep Prevention Rules

Before adding ANY new feature, ask:

1. Does this help focus?
2. Does this reduce context switching?
3. Does this improve productivity?
4. Is this required for V1?
5. Will this delay shipping?

If the answer to #4 is NO,
DO NOT add it to V1.

---

# 26. Definition of Success For V1

V1 succeeds if:
- the avatar feels alive,
- notifications feel useful,
- summaries reduce chat checking,
- the app remains lightweight,
- the experience feels calming and productive.

V1 does NOT need:
- viral features,
- advanced AI agents,
- enterprise complexity.

---

# 27. Long-Term Vision (NOT V1)

Future versions MAY include:
- Slack support,
- email integration,
- voice interaction,
- autonomous workflows,
- advanced memory,
- Live2D avatars,
- desktop awareness,
- AI scheduling,
- cross-platform sync.

These are NOT part of V1.

---

# 28. Final Project Principle

Ship a small, polished, emotionally engaging productivity assistant.

Do NOT attempt to build the ultimate AI operating system in V1.

The project succeeds through:
- focus,
- simplicity,
- polish,
- usefulness,
- emotional interaction,
- reliability.

Shipping matters more than endless ideation.

