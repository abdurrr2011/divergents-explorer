# Accounts and admin panel

Students can create an account so their saved and compared options follow them to any device. Administrators get an **Admin** page with three tabs: institutions and programmes, users, and statistics.

The site stays static. Accounts use [Supabase](https://supabase.com) (Auth + Postgres with row-level security), loaded in the browser from the jsDelivr CDN.

## Modes (`src/backend-config.mjs`)

| Mode | What happens |
| --- | --- |
| `off` | No accounts. The explorer works exactly as before. |
| `demo` (current default) | Accounts, lists and admin edits are stored only in this browser's localStorage. The first account created becomes an administrator. For review only — nothing is shared between devices or people. |
| `supabase` | Real accounts shared by everyone who uses the deployed site. |

## Set up Supabase (about 15 minutes)

1. Create a free project at supabase.com. Choose a region close to Kazakhstan (for example Frankfurt).
2. Open **SQL Editor**, paste all of `supabase/schema.sql` and run it.
3. **Authentication → URL Configuration**: set *Site URL* to the deployed address and add it to *Redirect URLs* (email confirmation and password-reset links return there).
4. **Authentication → Providers → Email**: keep *Confirm email* on.
5. **Project Settings → API**: copy the *Project URL* and the *anon public* key into `src/backend-config.mjs`, and set `mode: 'supabase'`. Never use the `service_role` key in the site.
6. Deploy, create your own account on the site, then make it an administrator in the SQL Editor:
   ```sql
   update public.profiles set role = 'admin'
   where id = (select id from auth.users where email = 'you@example.com');
   ```
7. Reload the site: the **Admin** item appears in the navigation.

## What is stored

- Supabase Auth: email and password hash.
- `profiles`: optional display name, optional grade (7–11), role, blocked flag, sign-up date.
- `shortlists`: IDs of saved and compared admission routes.
- `catalogue_records`: programmes added or edited in the admin panel (draft or published).

Students are minors. Before turning accounts on for the school, the school should approve the audience and sign-in method (see PROJECT_STATUS.md), tell parents what is stored, and name the people who get the administrator role.

## Security model

- Row-level security is on for every table. Students can read and change only their own profile and lists; they cannot change their own role or blocked flag (a trigger resets those fields).
- Only administrators can list users (`admin_users()`), read statistics (`admin_stats()`), see drafts and write catalogue records.
- Anyone can read *published* catalogue records — they are public catalogue data.
- Blocked users are signed out on their next visit and cannot add to their lists.
- Administrators cannot remove their own admin role, so the school cannot lock itself out by accident.

## Admin panel

**Institutions and programmes** — add a programme (institution, programme, how to apply, tuition, official source link, optional deadline) or pick any programme already in the catalogue and edit it. Every text field is entered in English, Russian and Kazakh so all three interface languages stay complete. Save as a draft or publish; published records are merged over `catalogue.json` on the next page load. Records added this way are marked `partial` and should be checked by the school's reviewer like any other data.

**Users** — list accounts with grade, role and sign-up date; make someone an administrator or a student; block or unblock.

**Statistics** — total accounts, sign-ups in the last 30 days, most saved programmes, popular interest groups and countries (from saved options), and accounts by grade.

## Pin the client version before rollout

`clientModule` loads `@supabase/supabase-js@2` (latest 2.x). For a reviewed release, replace `@2` with the exact version you tested.
