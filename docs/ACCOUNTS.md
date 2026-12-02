# Accounts and admin panel

Students can create an account so their saved and compared options follow them to any device. Administrators get an **Admin** page with three tabs: institutions and programmes, users, and statistics.

The site stays static. Accounts use [Supabase](https://supabase.com) (Auth + Postgres with row-level security), loaded in the browser from the jsDelivr CDN.

## Modes (`src/backend-config.mjs`)

| Mode | What happens |
| --- | --- |
| `off` (public default) | No accounts. The explorer works exactly as before. |
| `demo` | Accounts, lists and admin edits are stored only in this browser's localStorage. The first account created becomes an administrator. For review only — nothing is shared between devices or people. |
| `supabase` | Real accounts shared by everyone who uses the deployed site. |

## Set up school accounts

1. Use a Supabase project managed by the school or its designated maintainer. Run `supabase/schema.sql` in the SQL Editor.
2. In Authentication, disable public sign-ups and keep email confirmation enabled. Set the deployed Site URL as the Site URL and approved redirect. Verify invite and recovery email delivery in the school's project.
3. Invite only the approved staff and students through Authentication → Users. Start with synthetic test accounts, including two students and an administrator. Send each real invitation individually through the approved school process.
4. Promote the designated administrator from the SQL Editor after creating their account:

   ```sql
   update public.profiles set role = 'admin'
   where id = (select id from auth.users where email = 'admin@example.com');
   ```

5. Configure the project's URL and **publishable key** (or legacy public anon key) in `src/backend-config.mjs` and change the mode to `supabase` in the approved deployment. Never share or commit a secret key or a password.
6. With the test accounts, verify invite/recovery, admin visibility and denied student access to admin operations. In one browser, save an item as student A, sign out, then sign in as student B. Confirm B sees only their own list and that signing out restores the guest list. Also test from a second browser and confirm a blocked student has no list access.

Account mode stays off in the public build until the project is configured and this check passes. The catalogue can remain public while accounts are invite-only.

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

**Institutions and programmes** — add a programme (institution, programme, how to apply, tuition, official source link, optional deadline) or pick any programme already in the catalogue and edit it. Every text field is entered in English, Russian and Kazakh so all three interface languages stay complete. Save as a draft or publish; published records are merged over the bundled catalogue on the next page load. Records added this way are marked `partial` and should be checked by the school's reviewer like any other data.

**Users** — list accounts with grade, role and sign-up date; make someone an administrator or a student; block or unblock.

**Statistics** — total accounts, sign-ups in the last 30 days, most saved programmes, popular interest groups and countries (from saved options), and accounts by grade.

## Pin the client version before rollout

`clientModule` loads `@supabase/supabase-js@2` (latest 2.x). For a reviewed release, replace `@2` with the exact version you tested.
