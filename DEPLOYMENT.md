# Setting up Spiro Spero on Convex and Vercel

This guide sets the app up from scratch: a new Convex project (backend, database, sign-in), then a production deployment on Vercel. It assumes the old Convex project is gone. A new project starts with an empty database, so everyone, you included, signs up again.

**How it fits together**

| Piece | Where it runs | What it holds |
| --- | --- | --- |
| Frontend (React + Vite) | Vercel | Static files only, no secrets |
| Backend (`convex/` folder) | Convex | Database, file storage, functions, sign-in |
| Secrets (`ADMIN_EMAIL`, `GEMINI_API_KEY`) | Convex environment variables | Never in the browser or in git |

Convex has two deployments per project. You develop against the **dev** deployment and visitors use the **production** one. Each has its own database and its own environment variables.

---

## 0. Before you start

- **Node.js 20.19 or newer** (`node --version`). Vite 8 needs it.
- A **Convex account** (https://convex.dev) and a **Vercel account** (https://vercel.com).
- The code in a **Git repository on GitHub, GitLab or Bitbucket**, so Vercel can build it.
- A **Gemini API key** from Google AI Studio if you want the AI assistant. Make a new key: the old one was in `VITE_GEMINI_API_KEY`, which went into the public browser bundle, so treat it as exposed and delete it in AI Studio.

**Clean up the old settings files.** The project folder has two files named `env` and `env.local` (with no leading dot). They point to the deleted deployment and contain an old deploy key and the old Gemini key. Delete both. Git already ignores them, and `npx convex dev` writes a fresh `.env.local` in step 1.

```bash
npm install
```

If a later step fails with a message about `esbuild`, allow its install script and run the step again:

```bash
npm install-scripts approve esbuild
```

---

## 1. Create the new Convex project (dev deployment)

```bash
npx convex login
```

```bash
npx convex dev --configure new
```

When it asks, choose your team and name the project (for example `spirospero`). The command then:

1. creates the project and your personal **dev** deployment;
2. writes `CONVEX_DEPLOYMENT` and `VITE_CONVEX_URL` into `.env.local`;
3. generates `convex/_generated/` (now including the auth components);
4. pushes the schema and functions, and keeps watching for changes.

Leave it running. The push installs three Convex Auth components, declared in `convex/convex.config.js`:

- `auth`: sessions and refresh tokens;
- `authPassword`: password hashes, with rate limiting on failed sign-ins;
- the rate limiter that `authPassword` uses.

Convex Auth 2.x signs tokens with the deployment's own key. You don't need `JWT_PRIVATE_KEY`, `JWKS`, `SITE_URL` or an `http.js` file, all of which version 0.0.x required.

### Set the dev environment variables

Run these in a second terminal (replace the example values):

```bash
npx convex env set ADMIN_EMAIL zhchypyp@gmail.com
```

```bash
pbpaste | npx convex env set GEMINI_API_KEY

```

(Copy the key first. Piping it keeps it out of your shell history.)

Optional: `GEMINI_API_URL` overrides the model endpoint (the default is Gemini 2.5 Flash).

### Run the app locally

```bash
npm run dev
```

Open http://localhost:5173, go to **Register** and sign up with the `ADMIN_EMAIL` address. That account becomes the admin (superuser) automatically. You'll see **Admin** in the navbar.

Everyone else needs an invite: **Admin → Invites → enter their email and role**. They then register with that same email.

---

## 2. Set up the production deployment on Convex

1. Open the Convex dashboard (https://dashboard.convex.dev), then your project, then switch the deployment picker at the top from **Development** to **Production**. Convex creates the production deployment the first time you open it or deploy to it.
2. Set the production environment variables. Production doesn't inherit the dev values:

   ```bash
   npx convex env --prod set ADMIN_EMAIL you@example.com
   ```

   ```bash
   pbpaste | npx convex env --prod set GEMINI_API_KEY
   ```

   You can also set them in the dashboard: **Production → Settings → Environment Variables**.
3. Create a deploy key: **Production → Settings → URL & Deploy Key → Generate Production Deploy Key**. Copy it; you'll paste it into Vercel in the next step. Anyone with this key can replace your production backend, so keep it only in Vercel and never commit it.

---

## 3. Deploy on Vercel

The repository's `vercel.json` already configures the build:

- **Build command:** `npx convex deploy --cmd 'npm run build'`. This pushes `convex/` to your production deployment, then builds the frontend with `VITE_CONVEX_URL` set to the production URL. You don't set `VITE_CONVEX_URL` yourself.
- **Install command:** `npm ci`. **Output directory:** `dist`.
- **Single-page app routing:** every path serves `index.html`, so links like `/novel/…/chapters` work on refresh.
- **Security headers:** `nosniff`, no framing, a strict referrer policy, and microphone access limited to the site itself (for voice typing).
- **Caching:** the hashed files in `/assets` are cached for a year.

**Commit and push first.** Vercel builds what's in Git, not your local folder.

### If the Vercel project still exists

1. **Settings → Environment Variables:**
   - **Delete** anything left from the old setup: `VITE_CONVEX_URL`, `VITE_CONVEX_SITE_URL`, `VITE_GEMINI_API_KEY`, `VITE_GEMINI_API_URL`, any `STRIPE_*`, `VITE_STRIPE_*` or `SUPABASE_*` values, and the old `CONVEX_DEPLOY_KEY`.
   - **Add** `CONVEX_DEPLOY_KEY` = the production deploy key from step 2, with the environment set to **Production** only.
   - Optional: add `VITE_COMMENTBOX_PROJECT_ID` if you use reader comments.
2. **Settings → Build and Deployment:** turn off any **Override** toggles for the build, install and output commands, so the values in `vercel.json` are used. Leave the Node.js version at 22.x (anything 20.19 or newer works).
3. **Deployments → … on the latest → Redeploy**, or push a commit.

### If you're creating a new Vercel project

1. **Add New → Project → import the repository.** The framework is detected as Vite; leave the build settings alone (`vercel.json` sets them).
2. Before clicking **Deploy**, open **Environment Variables** and add `CONVEX_DEPLOY_KEY` (Production) as above.
3. Click **Deploy**.

### Preview deployments (pull requests and branches)

The production deploy key is for production only. For a branch or pull request, Vercel builds with the **Preview** environment, where `CONVEX_DEPLOY_KEY` isn't set, so that build fails. That's a safe default: a test branch can never overwrite your live backend. To get working previews:

1. Convex dashboard → **Project Settings → Generate Preview Deploy Key**.
2. In Vercel, add it as `CONVEX_DEPLOY_KEY` for the **Preview** environment only.
3. In Convex **Project Settings → Environment Variables**, set the default values for preview deployments (`ADMIN_EMAIL` and optionally `GEMINI_API_KEY`), since every preview gets its own empty backend.

If you don't want previews, turn them off in Vercel: **Settings → Git → Ignored Build Step**, or disable Preview deployments.

### Custom domain

In Vercel: **Settings → Domains → Add** and follow the DNS instructions. HTTPS is automatic. Nothing in Convex needs to change, because sign-in uses Convex tokens, not cookies bound to a domain.

---

## 4. First production sign-in

1. Open your production URL and **Register** with the `ADMIN_EMAIL` address. You become the admin.
2. **Admin → Invites:** invite each person by email with the role **Writer** (can create projects) or **Reader** (can read, bookmark and comment).
3. Send them the site link. They register with the invited email.

**How sign-in works:**

- You stay signed in for up to **90 days**, or 30 days without opening the app (set in `convex/auth.js`).
- After repeated wrong passwords, sign-in for that account is paused for a few minutes.
- **Forgotten password:** there's no email reset (the app sends no email). In **Admin → People**, click the **key icon** next to the person. That creates a temporary password and signs them out everywhere. Send it to them privately; they can change it under **Profile → Change password**.
- **Disable** (ban icon) blocks someone's sign-in and ends their sessions immediately. **Sign out everywhere** (log-out icon) only ends their sessions.

---

## 5. Day-to-day workflow

| You want to… | Do this |
| --- | --- |
| Work on the app locally | `npx convex dev` in one terminal, `npm run dev` in another |
| Ship to production | Commit and push to your production branch; Vercel builds and runs `convex deploy` |
| Deploy from your machine instead | `CONVEX_DEPLOY_KEY=… npm run deploy` (builds frontend + pushes backend; upload `dist/` yourself) |
| Change a server secret | `npx convex env --prod set NAME value`; it takes effect immediately, no redeploy needed |
| Look at data or logs | Convex dashboard → **Production → Data / Logs / Functions** |
| Back up | Convex dashboard → **Production → Backups → Backup Now**; schedule periodic backups if your plan includes them |

**Schema changes:** `convex deploy` refuses a schema that existing documents don't match. Add new fields as `v.optional(...)`, deploy, fill them in, and only then make them required.

---

## 6. Production checklist

- [ ] The old `env` and `env.local` files are deleted. The old Gemini key and old deploy key are revoked.
- [ ] `ADMIN_EMAIL` is set on the **production** deployment (`npx convex env --prod list`).
- [ ] `GEMINI_API_KEY` is set on production if you use the AI assistant.
- [ ] Vercel has `CONVEX_DEPLOY_KEY` for Production only. No `VITE_CONVEX_URL` or other old variables are left.
- [ ] Your first production deploy log shows `Deployed Convex functions to https://<name>.convex.cloud`.
- [ ] You registered with `ADMIN_EMAIL` on the production site, and **Admin** appears in the navbar.
- [ ] A test invite works: the invited person can register, and an uninvited email is refused.
- [ ] A manual backup has been taken in the Convex dashboard.
- [ ] Optional: a custom domain is added in Vercel.

---

## Troubleshooting

**The page is blank and the console shows "VITE_CONVEX_URL is not set".** Locally, run `npx convex dev` (it writes `.env.local`). On Vercel, the build command must be the `npx convex deploy --cmd 'npm run build'` from `vercel.json`. Check that no Build Command override is on.

**The Vercel build fails with "Please set CONVEX_DEPLOY_KEY" or a 401 error.** The key is missing for that environment (Production or Preview), or it was generated for a deleted project. Generate a new one in step 2.

**"This app is invite-only" when you register as yourself.** `ADMIN_EMAIL` isn't set on that deployment (dev and prod are separate), or it's spelled differently. Emails are compared in lowercase. Fix it with `npx convex env set` (add `--prod` after `env` for production) and register again.

**You're signed out right after signing in.** The account may be disabled. Check **Admin → People**.

**Uploads fail.** Images must be PNG, JPEG, GIF or WebP and 5 MB or smaller. Only Writers and the admin can upload.
