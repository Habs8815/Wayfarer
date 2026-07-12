# Wayfarer — Connecting Your Account System

Your app now has user accounts and cloud sync via Supabase. To make it live, you
need to add your two Supabase keys and build the app. Here's how.

## Step 1 — Add your keys

Open the file:

    src/lib/supabaseConfig.js

Paste your two values between the quotes:

```js
export const SUPABASE_CONFIG = {
  url: 'https://YOUR-PROJECT.supabase.co',
  key: 'sb_publishable_YOUR_KEY',
};
```

- **url** → Supabase dashboard → Settings → Data API → Project URL
- **key** → Supabase dashboard → Settings → API Keys → Publishable key

Save the file.

## Step 2 — Build the app

In a terminal, in the project folder:

```bash
npm install
npm run build
```

This creates a `dist/` folder — that's your finished website with your keys baked in.

## Step 3 — Deploy

Drag the `dist/` folder onto https://app.netlify.com/drop (same as before).

## Step 4 — Turn on email confirmations (recommended)

In Supabase → Authentication → Providers → Email, you can choose whether new
users must confirm their email before signing in. For testing, you may want to
turn "Confirm email" OFF so you can sign up and log in instantly. For a real
launch, turn it ON.

---

## How it works now

- Users must create an account / log in before using the app
- Every visited country, trip, and photo saves to your Supabase project
- Logging in on any device shows the same data
- Each user only ever sees their own data (enforced by row-level security)

## Notes on the free tier

- Supabase free tier pauses after 7 days of no activity — just visit the
  dashboard to wake it. For an always-on app, upgrade to the $25/mo tier.
- Photos count against your 1 GB storage limit on the free tier.
