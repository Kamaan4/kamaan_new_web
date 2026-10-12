# Connecting your Marketing dashboards — step-by-step

*A plain-English guide to gathering the access you need for the three Marketing
channels: **Search Console (SEO)**, **Meta Ads**, and **Google Ads**.*

You don't need to be technical. Each section tells you exactly what to click and
**what to copy and send me at the end**. When all three are gathered, I wire them
up in one go and your live numbers appear in the dashboard.

---

## How to read this guide

- 🧑 **You do this** — clicks inside your own Google/Meta accounts (I can't, they're yours).
- 🤖 **I do this** — the code/setup on the dashboard side. Listed so you know what's mine.
- 🔑 **Copy this** — the value to paste into a note and send me. Treat these like passwords.

> **Security note:** the tokens below are like house keys to your ad accounts. Send them
> to me privately (not over public chat/email if avoidable), and you can revoke any of them
> later from the same screens you create them on.

---

## A quick word on the SEO method change

We originally planned to connect Search Console with a "service-account key", but your
Google **organisation blocks that** (the error you saw). So for SEO we'll use the normal
**"Sign in with Google"** method instead — you click a button, pick your Google account,
and approve read-only access. Nothing about the dashboard changes; only the connection
style does. Steps are in **Section 1**.

---

## Section 1 — Google Search Console (SEO)  ⏱ ~10 min

**Goal:** let the dashboard read your search rankings, clicks and impressions.

### Part A — make sure you have access (🧑)
1. Go to **https://search.google.com/search-console**.
2. Confirm you can see your website's data (e.g. `kamaansolutions.com`). If yes, you're an
   owner/user already — good. If not, whoever set up the site needs to add you.
3. At the **top-left**, note exactly how your site is listed. It's one of:
   - a **Domain** property → looks like `kamaansolutions.com`, or
   - a **URL-prefix** property → looks like `https://kamaansolutions.com/`.
   - 🔑 **Copy this** — the exact property name.

### Part B — create the "Sign in with Google" credentials (🧑, with me on standby)
4. Go to **https://console.cloud.google.com** and pick (or create) a project — e.g.
   "Kamaan Dashboard".
5. In the top search bar, find **"Google Search Console API"** → click **Enable**.
6. Left menu → **APIs & Services → OAuth consent screen**:
   - User type: **External** → Create.
   - App name: "Kamaan Dashboard"; support email: your email; developer email: your email.
   - Save and continue through the screens. On **Test users**, add your own email.
7. Left menu → **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   - Application type: **Web application**.
   - Name: "Kamaan Dashboard SEO".
   - Under **Authorised redirect URIs**, click **Add URI** and paste the address **I give you**
     (it'll look like `https://your-dashboard-address/api/seo/oauth/callback`).
     👉 *Ask me for this exact line before you save — it must match perfectly.*
   - Click **Create**.
8. A box pops up with two values:
   - 🔑 **Copy this** — **Client ID**
   - 🔑 **Copy this** — **Client secret**

### Part C — finish (🤖 then 🧑)
9. I add those two values to the dashboard's settings. *(my part)*
10. You open **Marketing → SEO → Connect**, click **Sign in with Google**, choose the
    account that can see Search Console, and approve. Live data appears within seconds.

---

## Section 2 — Meta Ads (Facebook & Instagram)  ⏱ ~15 min

**Goal:** read your Meta ad spend, leads and return.

### Part A — confirm your access (🧑)
1. Go to **https://business.facebook.com** and make sure you're an **admin** of the
   Business and can see your **Ad Account**.
2. **Business Settings → Accounts → Ad accounts**: click your ad account and note the
   **Account ID** (a long number).
   - 🔑 **Copy this** — the Ad Account ID (we'll write it as `act_` + the number, e.g. `act_1234567890`).

### Part B — create a non-expiring access token (🧑)
*We use a "System User" token because, unlike a personal token, it doesn't expire every
60 days — so the dashboard stays connected.*

3. **Business Settings → Users → System users → Add**:
   - Name: "Kamaan Dashboard"; role: **Admin** (or Employee with the asset assigned).
4. Click **Add assets** → assign your **Ad Account** with **View performance** (read) access.
5. Click **Generate new token**:
   - App: if you don't have one, click to create a basic app (type **Business**) — or pick
     an existing app. (🤖 I can guide this bit if the app list is empty.)
   - Permissions: tick **`ads_read`** and **`read_insights`**.
   - Generate, then **copy the token immediately** (it's only shown once).
   - 🔑 **Copy this** — the System User access token.
6. From the app you used, also grab:
   - 🔑 **Copy this** — **App ID**
   - 🔑 **Copy this** — **App Secret** (Settings → Basic → Show)

### Part C — finish (🤖)
7. Send me the four values (Ad Account ID, token, App ID, App Secret). I wire the Meta Ads
   tab to live data. *(my part)*

---

## Section 3 — Google Ads (paid search)  ⏱ ~20 min + possible approval wait

**Goal:** read your Google Ads spend, conversions and return.
**Heads-up:** Google requires a one-time **developer token approval** that can take a day
or two — so start this one first if you can.

### Part A — confirm your access (🧑)
1. Sign in to **https://ads.google.com** and confirm you can see your campaigns.
2. **Top-right**, note your **Customer ID** (formatted `123-456-7890`).
   - 🔑 **Copy this** — the Customer ID.

### Part B — apply for a developer token (🧑)
*A developer token is Google's permission slip for reading account data via the API.*

3. You need a **Manager (MCC) account** to request one. If you don't have a manager account,
   create a free one at **https://ads.google.com/home/tools/manager-accounts/** and link your
   ads account to it.
4. In the **manager account** → **Tools → Setup → API Center**.
5. Fill in the short form and submit for **Basic access**.
   - 🔑 **Copy this** — the **Developer token** shown (works in "test" mode immediately; full
     access arrives once approved).

### Part C — create the sign-in credentials (🧑, with me on standby)
6. In **https://console.cloud.google.com** (same project as Section 1 is fine):
   - Search **"Google Ads API"** → **Enable**.
   - **APIs & Services → Credentials → Create credentials → OAuth client ID → Web application**
     (or reuse the one from Section 1).
   - 🔑 **Copy this** — **Client ID** and **Client secret** (if new).
7. Open **Ops → Marketing → Google Ads**. Type in the manager account ID, developer token,
   Client ID and Client secret, then **Save details**. *(They are stored encrypted in Ops —
   never paste them into a chat.)*
8. The page shows a **redirect address**. In Google Cloud → **Credentials**, open your client
   and add that exact address under **Authorised redirect URIs**, then save.

### Part D — finish (🧑)
9. Back in Ops, click **Sign in with Google** and approve with the Google account that can
   open your manager account. Every client ad account under the manager then appears, with
   its last-30-day spend and leads.

---

## Final checklist — what to send me

When you've gathered these, send them over (privately) and I'll connect all three:

**Search Console (SEO)**
- [ ] Property name (e.g. `sc-domain:kamaansolutions.com` or `https://kamaansolutions.com/`)
- [ ] OAuth **Client ID**
- [ ] OAuth **Client secret**

**Meta Ads**
- [ ] Ad Account ID (`act_…`)
- [ ] System User access token
- [ ] App ID
- [ ] App Secret

**Google Ads**
- [ ] Customer ID (`123-456-7890`)
- [ ] Developer token
- [ ] OAuth Client ID
- [ ] OAuth Client secret
- [ ] Refresh token

---

## If any of this feels fiddly

That's normal — these are developer consoles built for engineers. For any step marked
🧑, you can share your screen / read me what you see and I'll tell you exactly what to
click next. The two things only you can do are **logging in** and **clicking "Approve"** —
everything else I can either do or talk you through.
