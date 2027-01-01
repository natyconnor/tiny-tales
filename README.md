# 📖 Tiny Tales

A magical reading exercise generator for kids! Create simple, engaging stories with customizable word lengths perfect for early readers.

![Tiny Tales](https://img.shields.io/badge/Made%20with-❤️-red) ![React](https://img.shields.io/badge/React-18-blue) ![TypeScript](https://img.shields.io/badge/TypeScript-5-blue) ![Tailwind](https://img.shields.io/badge/Tailwind-3-teal)

## ✨ Features

- **📝 Custom Topics**: Enter any topic for your story (brave cats, magical forests, funny robots...)
- **📏 Word Length Control**: Slider to set maximum letters per word (3-8 letters)
- **🎨 Kid-Friendly UI**: Colorful, playful design with dyslexia-friendly fonts
- **🖨️ Print Stories**: Export and print stories for offline reading
- **📚 Story History**: Automatically saves recent stories to localStorage
- **✨ Word Highlighting**: Hover over words for interactive reading practice
- **🔗 Share Stories**: Share your favorite tales with others without needing a login
- **🎁 Free budget**: Uses your Vercel AI Gateway monthly credit and shows remaining $ plus an estimate per story

## 🚀 Getting Started

### Prerequisites

- Node.js 26 (`.nvmrc` pins 26.15.1)
- [pnpm](https://pnpm.io/) (or npm/yarn)
- A [Vercel](https://vercel.com) account (for AI Gateway free credits)

### Quick Start

1. **Clone and install**
   ```bash
   git clone https://github.com/yourusername/tiny-tales.git
   cd tiny-tales
   pnpm install
   ```

2. **Set up Convex** (required for shared story links)
   ```bash
   npx convex dev
   ```
   This creates a Convex project, deploys the schema, and adds `VITE_CONVEX_URL` to `.env.local`. Keep this running in one terminal.

3. **Add AI Gateway auth** (required for generation)

   Edit `.env.local` and add:
   ```env
   # Preferred for local/CI: create a key in the Vercel dashboard → AI Gateway
   AI_GATEWAY_API_KEY=your_ai_gateway_api_key_here

   # Strongly recommended; required in production for stable signed /api/image tokens
   IMAGE_PROXY_SIGNING_SECRET=your_random_long_secret_here
   ```

   Or link the project and pull OIDC credentials:
   ```bash
   vercel link
   vercel env pull .env.local
   ```

   Every Vercel team gets **$5/month** of AI Gateway credit with no monthly commitment. See [AI Gateway pricing](https://vercel.com/docs/ai-gateway/pricing).

4. **Start the app** (in a second terminal)
   ```bash
   pnpm dev:all
   ```
   Open [http://localhost:5173](http://localhost:5173). The API server runs on port 3001; Vite proxies `/api/*` to it.

### Development Notes

- **Terminals**: You need `npx convex dev` (Convex backend) and `pnpm dev:all` (frontend + API) running
- **Alternative**: Run `pnpm dev:api` and `pnpm dev` separately if you prefer
- **API port**: Override with `API_PORT` env variable
- **Debug panel**: Always on locally. In production, open the app with `?debug=1` to see each request with its full prompt and raw model output
- **Budget**: The UI shows remaining AI Gateway credit and an estimate for the selected story + image models. Generation stops only when credits are exhausted.

## 🧪 Comparing Models

`bakeoff/` is a local tool for deciding which models belong in the app. It runs the app's real prompts on a fixed test set, saves every output, and shows them side by side for you to judge.

```bash
pnpm bakeoff plan      # What is missing and what it should cost (free)
pnpm bakeoff run       # Generate what is missing, after asking you
pnpm bakeoff review    # Side-by-side review page (free)
```

- **Add a model**: list it in `bakeoff/models.ts`. The app's own models are always included.
- **Add a test**: add it to `bakeoff/cases.ts`. Text and image models are tested separately, so every image model draws the same scenes.
- **Spend less**: narrow a run with `--only image`, `--models recraft` or `--cases frog-and-duck`, and set a limit with `--max-usd 0.25`. Nothing is generated twice, and a stopped run picks up where it left off.
- **Judge**: model names and cost stay hidden until every model on the tab has a verdict. Verdicts are saved in `bakeoff/verdicts.json`; outputs in `bakeoff/results/` are not committed.

Changing a prompt or test case makes its saved outputs out of date, so the next run generates (and pays for) them again.

## 🌐 Deployment

Deploy to **Vercel** (configured via `vercel.json`):

1. Push to GitHub and import the project in [Vercel](https://vercel.com)
2. Add environment variables:
   - `VITE_CONVEX_URL` — from your Convex dashboard (deploy with `npx convex deploy`)
   - `AI_GATEWAY_API_KEY` — optional on Vercel if OIDC is enabled for the project; recommended for clarity
   - `IMAGE_PROXY_SIGNING_SECRET` — required secret used to sign internal image proxy tokens
3. Deploy; Vercel builds the frontend and runs the API serverless functions

Shared story links (`/s/:id`) are handled by the SPA rewrite in `vercel.json`.

## 🛠️ Tech Stack

- **Frontend**: React 18, TypeScript, Vite
- **Styling**: Tailwind CSS
- **AI**: Vercel AI Gateway (text + images via AI SDK)
- **Backend**: Convex (story sharing)
- **Deployment**: Vercel
- **Storage**: Convex

## 📁 Project Structure

```
tiny-tales/
├── api/
│   ├── generate.ts      # Story generation endpoint
│   ├── idea.ts          # Story idea endpoint
│   ├── story/           # Prompts, reading levels, validation, pipeline
│   ├── image.ts         # Server-side image proxy endpoint
│   ├── imageProxyToken.ts # HMAC signing helpers for proxy URLs
│   ├── modelCatalog.ts  # Curated AI Gateway models
│   ├── models.ts        # Model list endpoint
│   ├── budget.ts        # Remaining credits + story cost estimate
│   └── storyBudget.ts   # Shared credit/estimate helpers
├── bakeoff/             # Local model comparison tool
├── convex/
│   ├── schema.ts        # Shared stories schema
│   └── stories.ts       # Share & fetch mutations/queries
├── src/
│   ├── components/      # UI components
│   ├── App.tsx
│   └── main.tsx
├── server.ts            # Local dev API server
├── vercel.json          # Vercel config + rewrites
└── vite.config.ts       # Vite config + API proxy
```

## 🎯 How It Works

1. **Enter a topic** — What should the story be about?
2. **Set word length** — Slider for max letters per word (3–8)
3. **Generate** — AI creates a story and 4 illustrations (uses remaining AI Gateway credit)
4. **Read & share** — Hover words, print, or share via link

## 🙏 Attribution

Tiny Tales uses [Vercel AI Gateway](https://vercel.com/ai-gateway) for text and image generation.


Made with ❤️ for little readers everywhere
