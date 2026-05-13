# Cherry Pop

Desktop AI companion built with Electron + React (Vite), with Google Chat integration and animated avatar states.

## Tech Stack

- Electron
- React 18
- Vite
- Google APIs (`googleapis`)
- OpenAI SDK

## Prerequisites

- Node.js 18+ (recommended: latest LTS)
- npm

## Getting Started

```bash
npm install
npm run dev
```

This starts:
- Vite dev server at `http://localhost:5173`
- Electron app once the dev server is ready

## Build

```bash
npm run build
```

## Electron Packaging

```bash
npm run build:electron
```

## Project Structure

```text
electron/          Main process, preload, auth and Google Chat services
src/               React renderer app (UI, hooks, avatar engine)
assets/            App icons and static packaging assets
public/            Public renderer assets
```

## Environment / Setup Notes

- Configure Google OAuth credentials in the app settings before connecting Google Chat.
- If using OpenAI-powered summarization, set the API key through the app's settings flow.

## License

MIT
