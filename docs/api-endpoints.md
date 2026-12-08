# Camp Fearless portal: database functions

The portal has no separate server API for its data (the few server routes at the end are for inviting staff, the backups and the health check). Every screen reads and writes by calling a **database function** in Supabase (`supabase/migrations`). Each app lists the functions it may call, with their argument names and types, in `lib/rpc.ts`; every call goes through `rpcOk` or `rpcCall` in `lib/api.ts`, so a wrong name or argument is a build error. `apps/welcome/tests/rpc-schema.test.ts` checks that list against the real schema.

How the functions behave:

- Each function checks who is calling. A signed-out caller, or a role without the permission named below, gets `{ ok: false, reason: "forbidden" }`. A rule that refuses the request gets `{ ok: false, reason, message }` (for example `full`, `invalid`, `duplicate`, `closed`), and the screen shows the message. `rpcOk` turns a refusal into an `ApiError`; `rpcCall` returns it for the screen to read.
- Writes go through `callApi` and the loading buttons, so each button shows its own wording while it runs, and a failure shows the standard "Failed to ..." toast.
- Every change, print, export and sensitive view writes an audit row from inside the function (`record_audit`), so the audit log cannot be skipped or edited.
- The public site may call only nine functions (listed at the end). Everything else is for signed-in staff.
- The portal checks the shape of the big answers (`camp_setup_state`, `staff_state`, `campuses_state`, `roster_records`, `records_for_editions`, `all_records`, `my_profile`, `payments_overview`, `audit_entries_page`, `discount_codes_state`, the waived-campers list, `last_backup` and the walk-in registration reply) when they arrive, in `lib/answer-shapes.ts`. If a field is missing or the wrong kind, the screen shows its normal error and the console names the field. `supabase/tests/answer-shapes.test.ts` runs those checks against the real functions, so a migration that changes an answer fails the tests until the portal's list is updated too.
- Permissions are the ids in `backend-tables.md`. "Staff" below means any signed-in, active staff member.

## Reads that load a screen

| Function | Who | Returns |
|---|---|---|
| `setup_version()` | staff | A small number that moves when Camp setup, Users and roles or Campuses and networks change, so the portal downloads those lists again only when needed |
| `camp_setup_state()` | staff | Editions, each camp's settings, welcome content, the shared settings and the paybill number and account |
| `staff_state()` | staff | Users, roles and permissions. Without `manage-users` or `download-backup` other staff show only a name and status (email, role and access blank) and only the caller's own role lists permissions |
| `site_key_status()` | Super admin | Whether the website site key (0046) is switched on |
| `campuses_state()` | staff | Networks and campuses (deleted campuses included, marked) |
| `roster_records()` | `check-in`, `check-out`, `issue-waivers`, `register`, `verify-payments` or `view-records` | Campers and facilitators of the open edition (medical notes only with `view-medical`) |
| `roster_version()` | same as the roster | A small number that moves when the roster changes. The dashboard asks it every 30 seconds and downloads the roster only when it changed and at least a minute after the last download (`lib/live-refresh.ts`) |
| `all_records()` | `issue-waivers`, `register`, `verify-payments`, `view-medical` or `view-records` | Everything for the open edition, for Reports |
| `records_for_editions(editions uuid[])` | same as `all_records` | The same, for the editions picked in Reports |
| `payments_overview()` | `verify-payments` or `view-records` | Payments with their campers and the expected amounts |
| `waived_campers()` | `manage-discount-codes` or `view-records` | Campers whose fee was waived in full |
| `discount_codes_state()` | `manage-discount-codes` | Discount codes with their batch, use and void state |
| `tribes_state()` | `view-records` | Each running camp's tribes (with girls, boys, arrived, age bands and campus counts), switches and how many campers wait for a tribe |
| `save_tribes(camp, tribes, spread_campuses, spread_siblings)` | `manage-tribes` | Creates, renames, recolours and removes a camp's tribes (2 to 6) and saves its switches |
| `copy_tribes(camp)` | `manage-tribes` | Starts a camp's tribes from the latest earlier edition that had some |
| `plan_tribes(camp, apply)` | `manage-tribes` | Re-spreads over the tribes every camper who has not arrived and was not moved by hand (it empties their tribe first, then places them; campers checked in or out and hand-moved campers stay put). No undo. `apply` false is a preview that changes nothing. Full rule in `backend-tables.md`, Tribes |
| `move_to_tribe(attendee, tribe)` | `manage-tribes` | Moves one camper to another tribe by hand; planning keeps them there |
| `remove_tribe(tribe, apply)` | `manage-tribes` | Camp-day removal: spreads all of the tribe's campers (arrived or not, hand-moved too) over the remaining tribes by the usual rules, never below 2 tribes; `apply` false previews by rolling back. Answers with who moved where and who has arrived (needs a new tag). Logged per camper. Keeps the removal (`tribe_removals`) so it can be undone |
| `undo_tribe_removal(removal)` | `manage-tribes` | Brings a removed tribe back (same name, colour, place) and puts back its campers, except any moved by hand since. Refused when the camp has 6 tribes or the name is taken |
| `dismiss_tribe_removal(removal)` | `manage-tribes` | Removes the note from the Tribes page for good; the removal can't be undone afterwards |
| `audit_entries_page(p_search, p_camp, p_area, p_edition, p_from, p_to, p_sort, p_dir, p_size, p_offset)` | `view-audit-log` | One page of the audit log (ten at a time on the screen) with how many entries match in all; the search, filters and sorting run in the database |
| `audit_entries()` | `view-audit-log` | Every audit row, for the backup file |
| `last_backup()` | `download-backup` | When the last backup was taken, and by whom (the newest "Backup downloaded" or "Cloud backup made" audit entry; a cloud one reads "Cloud backup made on demand", migration 0076) |
| `backup_tables()` | `download-backup` | The tables of the complete backup, in the order they load |
| `backup_table(name)` | `download-backup` | Every row of one table, for the complete backup zip built in the browser |
| `backup_table_for_job(name)` | the project's service key only | The same rows, for the automatic weekly backup and Back up now, which run on the server with no one signed in |
| `my_profile()` | staff | The signed-in user's profile |
| `has_permission(permission text)` | staff | Whether the signed-in role has that permission |

## Check-in and arrivals (dashboard)

| Function | Permission | What it does |
|---|---|---|
| `check_in(ids uuid[], phone_ids uuid[]?, phone_items jsonb?)` | `check-in` | Checks in campers who are Registered; `phone_ids` handed a phone in, and `phone_items` maps each of them to what came with it, one item per line (0096) |
| `set_phone_items(reg uuid, items text)` | `check-in` | Changes the list for a checked-in camper whose phone was taken; writes "Phone list changed" to the audit log without the list (0096) |
| `undo_check_in(reg uuid)` | `check-in` | Puts a checked-in camper back to Registered |
| `exit_permit(attendee uuid)` | `check-out` | Issues an exit permit (the camper is checked out) |
| `undo_check_out(attendee uuid)` | `check-out` | Puts a checked-out camper back on site |
| `edit_attendee(attendee, first, last, age, gender, phone, baptised, medical?, needs?)` | `edit-campers` | Edits a camper's details |
| `edit_attendee_contact(attendee, first, last, phone, relationship)` | `edit-campers` | Corrects a camper's or facilitator's emergency contact (migration 0079) |
| `cancel_registration(attendee uuid)` | `cancel-registrations` (`register` or `issue-waivers` for their own kind of registration) | Cancels a registration, frees the spot, keeps the payment on record |
| `move_camper_to_facilitator(camper uuid, team text, serving text, campus text)` | Super admin only | Moves an adult camper who hasn't checked in to the facilitators (0068): cancels the camper registration and adds a facilitator one with their details and payment. What they paid as a camper is kept as `carried_fee` and counts as their whole facilitator fee, so the payment still adds up. Dashboard roster, ⋯ menu, "Move to facilitators" |
| `change_facilitator_team(facilitator uuid, team text, serving text)` | Super admin only | Changes the team a registered facilitator serves in and which camp they serve (MYF, MYA or Both), in the open edition (0071). A camp they didn't serve before must be running and have a spot. Written to the audit log. Dashboard roster ⋯ menu and the Facilitators report, "Change team" |

## Registration, waivers and payments

| Function | Permission | What it does |
|---|---|---|
| `submit_walk_in_registration(input jsonb)` | `register` | Registers a batch of walk-in campers with one payment |
| `set_payment_amount(payment uuid, amount integer)` | `verify-payments` | Saves the amount typed from the M-Pesa message |
| `decide_payment(payment uuid, next text)` | `verify-payments` | Verifies, flags or reopens a payment |
| `create_discount_codes(campus, quantity, percent)` | `manage-discount-codes` | Makes a batch of camper discount codes for a campus |
| `create_facilitator_discount_codes(quantity, percent)` | `manage-discount-codes` | Makes a batch of facilitator discount codes |
| `void_discount_code(code_id uuid)` | `manage-discount-codes` | Voids an unused code |

## Camp setup and editions

All need `edit-camp-setup`, except where the row says Super admin.

| Function | What it does |
|---|---|
| `create_edition(name)`, `rename_edition(edition, name)` | Creates or renames an edition (a new edition opens and closes any other, after the portal asks) |
| `close_edition(edition)`, `reopen_edition(edition)` | Closes an edition (read-only) or reopens it |
| `save_camp_settings(camp, camp_start, camp_end, camper_limit, online_fee, walk_in_fee, opens, closes, closes_time)` | Saves one camp's dates, fees, limit and registration window; `closes_time` (Kenya time, optional, default 23:59) is when the link closes on the closing day |
| `save_welcome_content(camp, description, image, bring[], expect[], know[])` | Saves the welcome page text and image for a camp |
| `save_poster_image(image)` | Saves the image used on registration posters |
| `save_facilitator_fee(fee)` | Saves the facilitator fee for the open edition |
| `set_camp_paused(camp, paused)` | Pauses or resumes a camp's registration link |
| `set_camp_countdown(camp, visible)` | Shows or hides the closing countdown on the welcome page |
| `set_camp_runs(camp, runs)` | Switches a camp on or off for the edition |
| `set_camp_day_restriction(restricted)` | Turns "Restrict system actions until camp day" on or off for the open edition. While on (migration 0066), the reads behind the roster, Reports, Payments, Tribes, Discounts and the audit log leave out a camp's campers before its camp day for everyone but a Super admin |
| `save_registration_look(look)` | Super admin only. Sets the public registration pages' look, `classic` or `soft` |
| `delete_edition(edition)` | Super admin only. Deletes an edition that has no campers, facilitators or payments (its discount codes go too); otherwise refuses with `has_registrations` |

## Campuses and networks

All need `manage-campuses`: `add_network(name)`, `rename_network(network, name)`, `delete_network(network)`, `add_campus(name, network)`, `rename_campus(campus, name)`, `move_campus(campus, network)`, `delete_campus(campus)`. A campus with registrations is archived, not erased.

## Users and roles

| Function | Permission | What it does |
|---|---|---|
| `save_role(role_id, name, description, can_sign_in, permissions[])` | `manage-users` (a Super admin to change the Super admin role) | Creates or edits a role |
| `set_role_team(role_id, is_team)`, `delete_role(role_id)` | `manage-users` | Marks a role as a facilitator team, deletes a role |
| `set_staff_role(staff_id, role)` | a Super admin | Changes a user's role (two Super admins are always kept) |
| `set_staff_access(staff_id, access)` | `manage-users` | Sets a user's camp access |
| `set_staff_status(staff_id, status)` | `manage-users` | Activates or deactivates a user |
| `remove_staff(staff_id)` | `manage-users` | Removes a user (their name stays on records as "(removed)") |

Inviting a user takes two database functions and the portal's `/api/invite` route. `check_invite(email, role_id, access, person?)` (`manage-users`) says whether the invite is allowed, and writes nothing. The route then creates the account and sends the Supabase Auth invite email using the service key (`SUPABASE_SERVICE_ROLE_KEY`, kept as a Cloudflare secret and read only by that route). Then `record_invite(user_id, email, role_id, access, person?)` saves the pending staff row and the "User invited" audit entry together, after checking everything again and that the account is the one just invited. If that last step fails, the route deletes the account it just created, so nobody is left with a login and no staff record. A Super admin is needed to invite into a role that manages users (the same rule as `set_staff_role`). Someone who was removed can be invited again (0067): their staff row and login are reused, so `check_invite` also answers `accountId` and `setUp`. If they had already set a password, the sign-in service won't send them an invite, so the route sends a choose-a-password email instead (same `/set-password` page, which sees the pending invite), and their login is never deleted if a later step fails. A resend (the row's Resend invite) sends no facilitator: from 0072 the database uses the name and phone saved on that email's pending or removed invite and checks them the same way.

## Your own account

| Function | Permission | What it does |
|---|---|---|
| `activate_my_account(first, last, phone)` | the invited user | Finishes an invite: sets the name and phone and activates the account |
| `update_my_profile(first, last, phone)` | staff | Saves the profile |
| `set_my_photo(path)` | staff (own photo only) | Saves or removes the profile photo (not written to the audit log) |
| `note_password_changed()` | staff | Keeps the date of your password change (shown only to you on Account) after Supabase Auth changes it; not written to the audit log since 0095 |
| `my_sessions()` | staff | The devices you are signed in on (browser, IP address, rough place, signed in, last active, which one is this device), from Supabase Auth |
| `note_session_place(city, country)` | staff, through `/api/session-place` (site key) | Saves where your current sign-in came from (Cloudflare's city and country for the request), shown on Signed-in devices |
| `note_signed_out_other_devices(devices)` | staff | Writes "Signed out other devices" to the audit log after Supabase Auth signs out your other devices |
| `log_event(action, area, summary?)` | depends on the action (for example `download-backup` for "Backup downloaded", a local download, and "Cloud backup made", Back up now) | Writes an audit row for an action done in the browser |

## Functions the public site may call

`public_camps`, `public_campuses`, `public_facilitator_teams`, `check_discount_code`, `check_facilitator_discount_code`, `find_poster`, `submit_camper_registration`, `submit_facilitator_registration` and `capitalise_sentences`. The two submit functions validate everything again on the server (the shared rules in `packages/shared`), enforce the duplicate check, the camp limit and the registration window, and limit repeated attempts (`rate_blocked`). Details of what the public pages send are in `apps/welcome/docs/registration-pages-handoff.md`.

## Refusals the screens react to

| `reason` | What the screen does |
|---|---|
| `forbidden` (signed out, inactive, or no permission) | Shows "You don't have access to do this." |
| `invalid` | Shows the message under the field |
| `duplicate`, `full`, `closed`, `conflict`, `not_found`, `too_many` and the discount-code reasons (`discount_invalid`, `discount_used`, `code_used` and so on) | Shows the message from the function |
| A transport or server error | Shows "Failed to <action>. Something went wrong on our end. Please try again." and re-enables the button |

## The portal's own server routes

| Route | Who | What it does |
|---|---|---|
| `POST /api/invite` | a signed-in caller the database allows to invite | Checks the invite with `check_invite`, sends the email with the service key, then saves it with `record_invite` (see `app/api/invite/route.ts`) |
| `POST /api/backup-copy` | Super admin with `download-backup` | Keeps a copy of the complete backup that was just downloaded in the private Cloudflare R2 bucket (folder `manual/`, newest 20 kept) |
| `POST /api/backup-now` | Super admin with `download-backup` | "Back up now" in the Backups card on System health: makes a complete backup on the server and keeps it in the bucket (`manual/`) |
| `POST /internal/scheduled-backup` | the Worker's own Sunday schedule only (`worker.ts` refuses everyone else) | The automatic weekly backup, saved in the bucket (`weekly/`, newest 12 kept) |
| `GET /api/health` | Super admin only (decided by `site_key_status()`) | Runs the System health checks: the database's site key, the registration site's own `/api/health` and registration pages, and this portal's settings. Answers yes/no per setting and plain sentences, never a secret (see `lib/health-report.ts`, shown on the System health page) |
