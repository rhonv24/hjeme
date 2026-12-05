# Hjem — family app

The family's calendar, chat, 8-hour snaps, reminders, weather and dinner ideas.

- **Hosting:** GitHub Pages (these files, as they are)
- **Backend:** Supabase project **Hjem** (`qrhbqviguabvzafoptxk`, Stockholm). Its database, photo storage, access rules, the `dinner` and `cleanup` functions and a 10-minute cleanup job are already set up.
- **Weather:** open-meteo.com (free, no key). Change the place in `config.js`.

## Put it online (GitHub Pages)
1. On github.com, create a new repository called `hjem`. It can be public; there are no secrets in these files.
2. Choose **Add file → Upload files** and drop in every file from this folder (not the folder itself). Commit.
3. Go to **Settings → Pages**. Under *Build and deployment*, choose **Deploy from a branch**, then branch `main`, folder `/ (root)`, and save.
4. After a minute the app is at `https://<your-username>.github.io/hjem/`.

## One setting in the Supabase dashboard
Go to **Authentication → Sign In / Providers → Email** and turn **Confirm email** off, then save.
(Hjem uses email + password. Only emails on the family list can see anything.)

Optional, for dinner ideas: go to **Edge Functions → Secrets** and add `ANTHROPIC_API_KEY` (a key from console.anthropic.com).

## Food: dinner, shopping lists, matpakke
The **Food** tab has three parts:
- **Dinner** — the week's plan. Tap a day to type a dinner or open its recipe; *Fill the empty days* asks Claude for a varied week; *Shop for the week* turns the planned recipes into a shopping list.
- **Shopping** — lists you give to someone. They get a phone notification when a list is made for them and when it changes (edits are bundled, so they get one notification about a minute after you stop editing, not one per item). Whoever made the list hears when everything is ticked off.
- **Matpakke** — quick packed-lunch ideas for barnehage (built-in ideas work without Claude; *New ideas from Claude* uses the `dinner` function).

**Price comparison** (optional): get a free API key at kassal.app (Hobby plan: 60 calls/minute, 10 000/month), then in Supabase go to **Edge Functions → Secrets** and add `KASSALAPP_API_KEY`. Each list then shows which chain (Kiwi, Rema 1000, Meny, Extra, Spar, Joker, Oda…) is cheapest for the same products. Lookups are cached for 24 hours. Chains don't publish in-store stock, so it compares prices only.

The database changes are in `supabase/migrations/` and the function code in `supabase/functions/` (both already applied to the Hjem project).

## Calendar alerts and repeats
Events can have a first and second alert (like Apple Calendar) and repeat every day, week, 2 weeks, month or year, with an optional end date. Alerts arrive as phone notifications for whoever added the event and anyone invited who hasn't said no. Tap an event and choose **Edit** to change it; deleting a repeating event deletes all its repeats.

## Profile photos
Tap your initial (top right) → **Add photo**. Photos are cropped square and only visible to the family. Without one, your initial is shown.

## iPad and computer
On wider screens Hjem switches to a side menu and two columns, with a clock on Today — good for a shared iPad in the kitchen.

**Sharing a device:** open your profile → **Add person to this device**, and the other person signs in once. After that, tap the picture at the top → *Who's using Hjem?* to switch with one tap, no password. Messages, lists and events are then sent as whoever is selected. *Sign out* on a shared device only signs that person out there, not on their own phone.

## Adding events to other calendars
Open an event → **Add to my calendar**: Apple Calendar (opens the event, tap *Add to Calendar*), Google Calendar, or an .ics file for Outlook and others. Repeats and alerts come along. It's a copy, so later changes in Hjem don't update it. Served by the `ics` function, using a private per-event link.

## Notifications
Each person turns them on under their profile → Notifications, from the home-screen app (iPhone needs iOS 16.4 or later).
They cover new messages, snaps, comments, likes, invitations/replies and due reminders. Sending is handled by the `notify` function in Supabase.

## First sign-in
The first person to create an account starts the family. After that, only family members can get in. Invite people under your profile (tap your initial at the top right) → Invite family member, which shares a one-time link.

On iPhone, open the link in Safari, then tap Share → **Add to Home Screen**.

## Good to know
- Supabase's free plan pauses a project after about a week with no use. Opening it in the dashboard wakes it up.
- Forgot password: reset it from Supabase → Authentication → Users, or switch to email codes later (needs custom SMTP, e.g. Gmail).
