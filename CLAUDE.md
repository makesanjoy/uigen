# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

UIGen is an AI-powered React component generator with live preview. Users describe components in natural language, Claude generates them via tool calling, and results are rendered live in an iframe using Babel standalone. Components exist in a virtual in-memory file system (no disk writes).

## Commands

```bash
npm run setup       # Install deps + generate Prisma client + run migrations (first-time setup)
npm run dev         # Start Next.js dev server with Turbopack
npm run build       # Production build
npm run lint        # ESLint
npm run test        # Vitest unit/integration tests
npm run db:reset    # Reset SQLite database to initial migration state
```

## Architecture

**Stack:** Next.js 15 App Router, React 19, TypeScript, Tailwind CSS v4, SQLite + Prisma, Vercel AI SDK + Anthropic Claude.

### Core Flow

1. User sends a message via `ChatInterface`
2. `POST /api/chat` (`src/app/api/chat/route.ts`) streams a response using `streamText` from the Vercel AI SDK
3. Claude is given two tools to manipulate files:
   - `str_replace_editor` (`src/lib/tools/str-replace.ts`) — find-and-replace within existing files
   - `file_manager` (`src/lib/tools/file-manager.ts`) — create or delete files
4. Tool calls are dispatched via `useFileSystem` context to mutate the `VirtualFileSystem` instance
5. `PreviewFrame` re-renders the iframe whenever files change, bundling via Babel standalone
6. For authenticated users, the serialized file system and messages are persisted to SQLite

### Key Files

| File | Role |
|------|------|
| `src/app/api/chat/route.ts` | Main AI endpoint — configures tools, streams Claude responses, persists to DB |
| `src/lib/file-system.ts` | `VirtualFileSystem` class — in-memory FS with serialize/deserialize |
| `src/lib/provider.ts` | Language model provider; includes `MockLanguageModel` (used when no `ANTHROPIC_API_KEY`) |
| `src/lib/prompts/generation.tsx` | System prompt — instructs Claude to use React + Tailwind, root entry at `/App.jsx`, imports via `@/` alias |
| `src/lib/contexts/chat-context.tsx` | Wraps Vercel AI SDK `useChat`; manages messages and anonymous-work state |
| `src/lib/contexts/file-system-context.tsx` | Provides `VirtualFileSystem` and dispatches tool call results |
| `src/app/main-content.tsx` | Three-panel layout: Chat (35%) | Preview or Code (65%) |
| `src/components/preview/PreviewFrame.tsx` | Renders components in iframe using Babel standalone |
| `src/lib/auth.ts` | JWT sessions via `jose`, stored in `auth-token` HTTP-only cookie |
| `prisma/schema.prisma` | `User` and `Project` models; `Project.data` stores serialized VFS as JSON |

### AI Tool Conventions

- Claude must always produce a root entry at `/App.jsx`
- All non-library imports use the `@/` path alias (e.g., `import Foo from '@/components/Foo'`)
- The API route allows up to 40 tool steps (4 in mock mode), with a 120s max duration

### Authentication

JWT-based, server-side only. `src/middleware.ts` protects `/api/projects/*` and `/api/filesystem/*`. Password hashing uses bcrypt (10 rounds). Sessions expire after 7 days.

### Mock Provider

When `ANTHROPIC_API_KEY` is not set, `MockLanguageModel` in `src/lib/provider.ts` returns one of three static templates (Counter, ContactForm, Card) based on the prompt. Useful for UI development without API costs.

### Environment Variables

- `ANTHROPIC_API_KEY` — enables real Claude; omit to use mock provider
- `JWT_SECRET` — defaults to a dev key if unset
