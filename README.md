# VoiceMate — Multilingual Voice Assistant

VoiceMate is a mobile-first web application built with React, Vite, Node.js and Express. It is designed to work on desktop browsers and Android mobile browsers.

## Included features
- English, Telugu and Hindi interface/language selection.
- Voice input using the browser Web Speech API where supported.
- Spoken replies using browser speech synthesis.
- Text chat connected to a Node.js/Express backend.
- Optional server-side OpenAI Responses API integration.
- Built-in multilingual fallback so the app runs without an API key.
- Reminders stored in browser local storage, with in-page due alerts while the app is open.
- Emergency contact storage and a confirmation step before opening the device dialer.
- PWA manifest and installable-app metadata.
- Dockerfile and docker-compose.yml for the hackathon deployment requirement.

## Quick start (Docker)
```bash
docker compose up --build
```
Open http://localhost:3000. No API key or `.env` file is needed.

## Voice commands
- "Remind me to take medicine at 8 pm" / "रात 8 बजे दवा याद दिलाना" / "రాత్రి 8 గంటలకు మందు గుర్తు చేయి"
- "Show my reminders"
- "Help me" or "Emergency" (asks for confirmation before opening the dialer)

Run the command tests with `npm test`.

## Requirements
- Node.js 20 or newer (Node 22 recommended).
- npm.
- Git for publishing to GitHub.
- Docker Desktop is needed only for the Docker verification step. You can build and run VoiceMate without Docker.

## Run locally without Docker
1. Extract the ZIP file.
2. Open the `VoiceMate` folder in VS Code.
3. Open Terminal → New Terminal. Confirm the terminal is in the folder containing the main `package.json`.
4. Install dependencies:
   ```bash
   npm install
   npm --prefix server install
   npm --prefix client install
   ```
5. Start the frontend and backend:
   ```bash
   npm run dev
   ```
6. Open http://localhost:5173

The API health endpoint is http://localhost:5000/api/health.

To stop the app, click the terminal and press `Ctrl + C`.

## Optional AI setup
VoiceMate works without an AI key. To enable AI answers:
1. For local runs, copy `.env.example` to `server/.env` and add `PORT=5000`. For Docker, copy it to `.env` in the project root.
2. Add your own API key in `server/.env`:
   ```env
   PORT=5000
   OPENAI_API_KEY=your_api_key_here
   OPENAI_MODEL=gpt-4.1-mini
   ```
3. Stop and restart `npm run dev`.

Keep the key only in `server/.env`. Do not put it in React/Vite client variables and do not commit it to GitHub. API usage may incur charges. If the key is absent, invalid, unavailable, or the service fails, the backend uses the built-in fallback.

## Android phone testing
1. Connect your Android phone and development computer to the same Wi-Fi network.
2. On Windows, open Command Prompt and run `ipconfig`. Find the computer's IPv4 address under the active Wi-Fi adapter.
3. On the phone, open `http://YOUR_COMPUTER_IP:5173`.
4. If Windows Firewall asks, allow Node.js on your private network.
5. Test typed chat first. Test microphone access in a browser that supports the Web Speech API.

Important: browsers generally require HTTPS or localhost for microphone access. A phone opening your computer's plain HTTP LAN address may not be treated as a secure context. For a reliable microphone test on Android, use an HTTPS deployment or secure tunnel. Web Speech API language availability differs by browser/device. Speech synthesis uses voices installed by the browser/device.

## Docker verification (after installing Docker Desktop)
From the project root:
```bash
docker compose up --build
```
Then open http://localhost:3000. Stop it with `Ctrl + C`, then:
```bash
docker compose down
```

The compose file publishes port 3000 and the app serves the built React interface, not a default web server page.

## GitHub publishing checklist
1. Create a public GitHub repository named `VoiceMate`.
2. In the project folder run:
   ```bash
   git init
   git add .
   git commit -m "Build VoiceMate multilingual voice assistant"
   git branch -M main
   git remote add origin YOUR_GITHUB_REPOSITORY_URL
   git push -u origin main
   ```
3. Confirm `.env` is not committed. Only `.env.example` should be public.
4. Ask a friend to clone the repository and follow the README local setup steps.

## Demo video (up to 3 minutes)
Suggested recording sequence:
- 0:00–0:20: Introduce the problem and VoiceMate.
- 0:20–0:50: Change English/Telugu/Hindi and send a typed message.
- 0:50–1:20: Use microphone and spoken reply on a supported browser.
- 1:20–1:45: Add, complete and delete a reminder.
- 1:45–2:10: Save an emergency contact and show the confirmation before opening the dialer (do not place a real call during the demo).
- 2:10–2:35: Explain optional AI and no-key fallback.
- 2:35–2:55: Show the GitHub repository and, once installed, Docker Compose running on port 3000.

## Pitch deck content checklist
Include:
- Problem and solution.
- Target users and a credible estimate/research basis for potential reach (do not invent a market-size statistic).
- Dependencies: browser speech services; optional AI API and possible usage cost; fallback behavior.
- Launch plan: prototype, user testing, accessibility/language testing, security review, deployment and feedback.
- Limitations and safety: not a native APK, no automatic emergency dispatch, reminders require the page to remain open for in-page alerts.

## Honest capability and safety notes
- This is a mobile-first web app/PWA-style prototype, not a native Android APK.
- Speech recognition depends on browser support, microphone permissions, network access and language availability.
- Speech output depends on voices available on the device.
- Reminders are saved locally in this browser. Due alerts appear only while the app is open; they are not guaranteed background notifications or cloud sync.
- Emergency contacts are user-managed. VoiceMate only opens the phone dialer after explicit confirmation; it does not automatically call emergency services or send an SOS.
- VoiceMate is not a substitute for emergency services, medical care or professional advice.
- AI responses may be inaccurate. Verify important information.
