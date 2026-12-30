Here is a clean, ready-to-use `README.md` tailored to **HackTrack** (`2505572-create/HackTrack`), incorporating its actual project structure (`prisma/`, `public/`, `src/`, `next.config.ts`, `.env.example`, `vercel.json`), features (live ingestion, brochure OCR, dashboard tracking), and setup instructions.

You can copy and paste this directly into `D:\hacktrack\README.md`, then commit and push to GitHub.

```markdown
# HackTrack

> **ONE web solution for all hackathons.**

HackTrack is a full-stack Next.js platform designed to discover, ingest, track, and manage hackathons in one place—featuring live event ingestion, brochure OCR extraction, milestone timelines, and glanceable progress dashboards[cite: 14].

---

## Features

- **Live Hackathon Ingestion:** Automatically pull and organize hackathon listings and updates.
- **Brochure OCR:** Extract dates, tracks, rules, and key details directly from hackathon brochures and posters.
- **Glanceable Dashboard:** Track progress with summary cards, a stage-by-stage milestone stepper, countdown banners, and quick checklists.
- **Database-Backed Persistence:** Powered by Prisma ORM for structured tracking of hackathons, tracks, and milestones.
- **Modern Next.js Stack:** Built with TypeScript, Next.js App Router, and ESLint.

---

## Project Structure

```text
HackTrack/
├── prisma/               # Prisma schema and database migrations
├── public/               # Static assets
├── src/                  # Application source code (App Router, components, API routes)
├── .env.example          # Environment variable template
├── .gitignore            # Git ignore rules
├── AGENTS.md             # Agent/development notes
├── eslint.config.mjs     # ESLint configuration
├── next.config.ts        # Next.js configuration
├── package.json          # Dependencies and scripts
├── package-lock.json     # Locked dependency versions
└── tsconfig.json         # TypeScript configuration

```

---

## Getting Started

### Prerequisites

* **Node.js** (v18 or higher recommended)
* **npm**
* A database supported by your Prisma schema

### 1. Clone the repository

```bash
git clone [https://github.com/2505572-create/HackTrack.git](https://github.com/2505572-create/HackTrack.git)
cd HackTrack

```

### 2. Install dependencies

```bash
npm install

```

### 3. Configure environment variables

Copy `.env.example` to `.env` and fill in your local configuration values (database URL, API keys, etc.):

```bash
# Windows (PowerShell)
Copy-Item .env.example .env

# macOS / Linux
cp .env.example .env

```

### 4. Set up the database (Prisma)

Generate the Prisma client and apply your schema to the database:

```bash
npx prisma generate
npx prisma db push

```

### 5. Run the development server

```bash
npm run dev

```

Open [http://localhost:3000](http://localhost:3000) in your browser to view the application.

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Starts the Next.js development server |
| `npm run build` | Builds the application for production |
| `npm run start` | Runs the production build locally |
| `npm run lint` | Runs ESLint across the project |

---

## Deployment

This project is configured for deployment on **Vercel**.

1. Import `2505572-create/HackTrack` into Vercel.
2. Add all environment variables from `.env.example` in the Vercel project settings.
3. Deploy — Vercel automatically installs dependencies, runs the build, and serves the app.

> **Note:** On the Vercel Hobby plan, cron jobs are limited to once per day (`0 0 * * *`). Adjust `vercel.json` accordingly if you are not on a Pro plan.

---

## Author

* **Shreyansh Raj** ([@2505572-create](https://www.google.com/search?q=https://github.com/2505572-create))

---

## License

This project is open source and available under the [MIT License](https://www.google.com/search?q=LICENSE).

```

### Push it to GitHub
After saving it to `D:\hacktrack\README.md`, run:
```powershell
cd D:\hacktrack
git add README.md
git commit -m "docs: update README"
git push origin main

```
