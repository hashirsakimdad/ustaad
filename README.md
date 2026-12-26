# Ustaad (استاد)

**Take a photo of something broken at home. Ustaad marks the fault, explains the fix in Urdu, reads it out loud, and checks your work when you're done.**

[Live app](https://ustaad-repair-assistant.ai.studio) · [1-minute demo video](https://youtu.be/ozZE72LLe8s) · [Open in Google AI Studio](https://aistudio.google.com/apps/3d304afd-f6dd-4c64-b19a-8365d2a24a59)

![Five Ustaad screens: home, fault circled on a door hinge, a repair step, the finished repair, and a gas warning](docs/screens.jpg)

Most repair help online is in English and assumes you already know what the part is called. Ustaad starts from a photo and answers in everyday Urdu. *Ustaad* is what people in Pakistan call a master craftsman.

Built by [Muhammad Hashir Sakimdad](https://github.com/hashirsakimdad) in Google AI Studio for the DevFest 2026 Buildathon by GDG Cloud Islamabad.

## Built in Google AI Studio

The app was built and published from AI Studio's Build mode.

![Ustaad open in Google AI Studio, with the build chat on the left and the live preview on the right](docs/ai-studio.jpg)

## Try it in 30 seconds

Open the [live app](https://ustaad-repair-assistant.ai.studio) and tap **دروازے کا قبضہ (3D sample)**. It walks through a loose door hinge from start to finish. The sample's answers and audio are stored in the app, so it makes no AI calls.

To try the real thing, tap **تصویر کھینچیں** and use your own photo.

## What it does

- **Marks the fault.** Gemini returns the location of the problem and the app circles it on your photo.
- **Lets you correct it.** Tap **یہ حصہ نہیں؟** and point to the right spot. It looks again at that part.
- **Takes a description.** You can type or speak the problem along with the photo.
- **Goes one step at a time.** Each repair step gets its own screen, with an Urdu voice.
- **Checks the job.** Send a photo of the finished work. The answer is done, not done, or unclear, with a correction when something is still wrong.
- **Hands over to a mechanic.** **مستری کو بھیجیں** shares the marked photo and the problem.

## When it refuses

Ustaad gives no repair steps for gas, mains electricity, UPS or inverter internals, brakes, or structural damage. It shows a warning and tells you to call a professional.

This applies to the description as well as the photo. A normal-looking photo with "I can smell gas" still gets the warning.

## How it works

1. You send a photo, with a note if you like.
2. Gemini names the item, finds the fault and decides whether it is safe to fix at home.
3. If it isn't safe, you get a warning and no steps. If it is, the fault is circled and the steps appear in Urdu.
4. Each step can be read out loud.
5. You send a photo of the finished work, and Gemini compares it with the first one.

The React app talks to a small Express server. Only the server calls Gemini, so the API key never reaches the browser.

| Endpoint | Job | Model |
| --- | --- | --- |
| `POST /api/inspect` | Find the item, the fault and its location, and write the steps | `gemini-3.5-flash-lite` |
| `POST /api/check-step` | Compare the before and after photos | `gemini-3.5-flash-lite` |
| `POST /api/tts` | Read a step in Urdu | `gemini-3.8-flash-lite-tts` |
| `GET /api/health` | Server status | none |

A few details:

- If the vision model is overloaded or takes longer than 20 seconds, the server tries `gemini-3.1-flash-lite` once.
- Gemini sometimes answers in Hindi script. The server detects it and asks for a rewrite in Urdu script before showing anything.
- Voice for the current and next step is prepared in the background and cached.

## Run it locally

You need Node.js 22 and a [Gemini API key](https://aistudio.google.com/apikey).

```bash
git clone https://github.com/hashirsakimdad/ustaad.git
cd ustaad
npm install --legacy-peer-deps
cp .env.example .env
```

Put your key in `.env` as `GEMINI_API_KEY`, then:

```bash
npm run dev
```

Open http://localhost:3000.

`--legacy-peer-deps` is needed because the pinned `esbuild` version is older than the one Vite 8 asks for.

## Project structure

```
server.ts               Express server, Gemini prompts, safety rules, Urdu checks
src/App.tsx             Screen flow
src/components/         Home, photo confirm, diagnosis, guided steps, finish
src/utils/              Audio cache, image resize, fault circle, share image
src/data/               Stored 3D sample
public/assets/          Sample photos and Urdu audio
```

## Known limits

- So far it has been tested mostly with 3D-rendered photos of a door hinge. Real photos need more testing.
- It can be wrong. If the marked part doesn't match what you see, correct it or ask someone who knows the job.
- Urdu voice for your own photos can hit a Gemini rate limit when you move through steps quickly. The text still works.
- Speaking the problem depends on your browser's speech recognition.

## Built with

React 19, TypeScript, Tailwind CSS 4, Vite, Express and the Google Gen AI SDK. Fonts are Lalezar and Noto Naskh Arabic.
