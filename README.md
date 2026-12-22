# Telopis

An interactive 3D atlas of the human body in Serbian, for elementary and high school.
Clicking a bone, muscle or organ shows a description for the chosen level.

Code, file names and docs are in English. Everything pupils see or hear is in Serbian.

## Getting started

Requires Node 22.18 or newer.

```bash
npm install
npm run dev
```

Open the address printed in the terminal, usually http://localhost:5173.

| Command | What it does |
|---|---|
| `npm run build` | Builds the production version into `dist` |
| `npm run preview` | Serves that version locally |
| `npm run check` | Checks that every model part has a description and that all relations are valid |

## Reading aloud in Serbian

The "Čitaj naglas" button plays recordings made with the Serbian voices of Microsoft Azure. Without recordings it reads only if the device has a real Serbian voice; otherwise the button is hidden.

1. In the Azure portal create a "Speech" resource, tier F0 (free up to half a million characters a month).
2. Copy `.env.example` to `.env.local` and fill in the key and region. The key never goes to git or into the app.
3. `npm run record-voice -- --sample` records only the thigh bone, to hear how it sounds.
4. `npm run record-voice` records everything. After changing texts run it again; it records only what changed.
5. `npm run record-voice -- --answers` also records the multiple-choice answers. Until then the tutor reads only the question.
6. `npm run record-voice -- --usage` shows how many characters were used this month. Recording stops by itself before the limit.

## Where to change what

| What | Where |
|---|---|
| Bone, muscle and organ descriptions | `src/content/skeleton.ts`, `muscles.ts`, `organs.ts` |
| Questions | `src/content/questions/`, short ones in `src/questions.ts` |
| Tutor's looks | `src/components/Character.tsx` (movements are in `src/index.css`) |
| Tutor's dialogue | `src/components/Tutor.tsx` |
| Landing page | `src/components/Landing.tsx` |
| Heart and lung activity | `src/rhythm.ts` (pulse and breathing), `src/components/Animated.tsx` (how parts move), `src/content/activity.ts` (text) |
| Reading aloud | `src/voice.ts` |

## Deployment and security

The app is static: run `npm ci && npm run build` and publish the `dist` folder. There is no server, account, cookie or tracking. The browser remembers only the level, script, tutor and whether the voice is on.

- `public/_headers` holds the security rules that Cloudflare Pages and Netlify apply automatically. On another host, enter the same rules in its format. The app may load only its own files, so adding an external service requires a change to `Content-Security-Policy`.
- `public/404.html` makes a missing file return a real error. Without it the browser could cache a wrong voice recording.
- The Azure key exists only in `.env.local` and is used only by the recording script. Never put it in a variable starting with `VITE_`, because those end up in the app.
- Before every release: `npm audit`, `npm run check` and `npm run build`.
