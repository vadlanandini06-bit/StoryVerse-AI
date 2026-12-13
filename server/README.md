# StoryVerse AI — complete project

## Included
- React + TypeScript + Vite frontend
- Express backend with Gemini story and illustration endpoints
- Relative `/api/...` requests (no browser-side localhost URL)
- Story listen controls with Female/Male voice choices using the browser's Speech Synthesis API
- Browser slideshow export as WebM
- Single-service Render deployment configuration

## Run locally
1. Install Node.js 20 or newer.
2. Extract this ZIP.
3. In the project root, copy `.env.example` to `.env`.
4. Put your Gemini key in `.env`:
   `GEMINI_API_KEY=your_real_key`
5. Install and run:
   ```bash
   npm install
   npm run dev
   ```
6. In a second terminal:
   ```bash
   npm start
   ```
   Open the Vite URL shown in the first terminal. The API server listens on port 5000.

For local development, Vite proxies `/api` requests to `http://localhost:5000`. (See vite.config.ts.)

## Deploy to Render (one Web Service)
1. Push the extracted project to a GitHub repository.
2. In Render, create **New > Web Service** and connect that repository.
3. Use:
   - Build Command: `npm install && npm run build`
   - Start Command: `npm start`
   - Environment: `Node`
4. In Render > Environment, add `GEMINI_API_KEY` with your own key.
5. Optionally add `STORY_MODEL=gemini-2.5-flash` and `IMAGE_MODEL=gemini-2.5-flash-image`.
6. Deploy. The Express server serves the built `dist` frontend and `/api` endpoints from the same service.

## Audio notes
The Listen button uses the voices installed in the visitor's browser/device via Web Speech API. The Female/Male selector chooses a matching named voice if the browser exposes one; otherwise it uses an available voice with a different pitch. Voice availability and quality vary by browser, operating system, and selected story language. It does not require a separate API key. Use current Chrome or Edge and allow audio playback.

## Video notes / known limitation
The current video export creates a WebM slideshow from scene illustrations and titles. It does **not** embed the spoken browser narration or background music. Browser Speech Synthesis audio cannot reliably be captured into the canvas MediaRecorder stream. A separate server-side text-to-speech provider and audio/video muxing step are required for a true narrated MP4/WebM. Do not advertise the current export as a narrated video until that is added.

## API key safety
Never put your Gemini API key in frontend code or commit `.env` to GitHub. Set it only as a private environment variable in Render.
