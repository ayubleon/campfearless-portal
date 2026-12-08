# Camp Fearless portal: database tables and data flow

The tables in the Supabase database (`supabase/migrations`), the columns that matter, how they connect, which screen reads or writes each one, and what is worked out and never stored. Every screen reads and writes through the database functions listed in `api-endpoints.md`, and each app keeps its typed list of them in `lib/rpc.ts`.

Conventions: ids are strings (UUID or ULID); `*_at` are timestamps (UTC, shown in East Africa Time); money is whole KES integers; enums are lowercase snake_case in the database and shown in sentence case. "Edition" is explained next.

## The one idea that shapes everything: editions

An **edition** is one run of the camps (MYF and MYA together), **named by the administrator** ("Easter 2026", "December 2026"). It is not a quarter or a year. Registrations, payments, waivers, facilitators and the camp settings (fees, limit, dates, link) belong to an edition. Campuses, networks, users, roles and the camps' identity (name, age limits) do not.

- Many editions can exist but only **one is open at a time**. Registration, Discounts and Payments only work on open editions. Closed editions are read-only and found in Reports.
- An edition has **no dates of its own**: they are the earliest camp start to the latest camp end of its camps.

## Tables

### Camps and editions

**editions**
| column | notes |
|---|---|
| id | |
| name | unique, set by the administrator |
| status | `open` or `closed` |
| facilitator_fee | KES, one fee for both camps (Camp setup, General settings) |
| created_at, created_by | created_by is a `staff.id` |

**camps** (static: two rows, `MYF` and `MYA`)
| column | notes |
|---|---|
| id | `MYF`, `MYA` |
| name | as campers see it, e.g. "MYF: Mavuno Young & Fearless" |
| description | |
| age_min, age_max | MYF 14 to 18, MYA 18 and no upper limit (`age_max` null), so an 18-year-old may join either (migration 0089). Registration validates against these and Reports splits "Under 18 / 18 and over" at MYA's `age_min`. The label "MYF (14 - 18)" is built from them, never stored |

**edition_camps** (one row per edition and camp; this is what the MYF and MYA cards in Camp setup edit)
| column | notes |
|---|---|
| edition_id, camp_id | primary key together |
| camp_start, camp_end | dates; the edition's dates are derived from these. **Empty (null) in a newly created edition** until a Super admin sets them |
| camper_limit | |
| online_fee, walk_in_fee | KES per camper |
| registration_opens, registration_closes | dates; **null in a new edition**. While any of the four dates is null the camp's registration answers "Registration not open yet" and nobody can register |
| paused | registration link paused; campers can't sign up |
| show_countdown | "Show closing countdown" switch, on by default; the welcome page counts down in the last 14 days before registration closes (`set_camp_countdown`, audit: Closing countdown shown or hidden) |
| runs | `true` by default. `false` means the edition does not hold this camp (for example only MYA runs). A camp that doesn't run is left out of the welcome page, its registration address answers "MYF isn't running this time" (not a 404), and it leaves the dashboard tabs, Registration, Discounts and Payments and their camp filters; past records stay in Reports. The server refuses to switch a camp off while anyone is registered for it, or if it would leave the edition with no camp (409) |
| last_saved_by, last_saved_at | shown as "Last saved by" and linked to the audit log |

**welcome_content** (what the public welcome page shows; one row per camp, kept across editions)
| column | notes |
|---|---|
| camp_id | |
| description | max 114 characters |
| image | file reference, or null for the default image |
| bring, expect, know | lists, one item per line (store as rows in a child table or JSON) |

**settings** also holds `registration_look` (`classic` or `soft`, default `soft`): the look of the public registration pages, saved by `save_registration_look` (Super admin only, audit action Registration pages look changed), read by staff in `camp_setup_state` and by visitors as `registrationLook` in `public_camps`. It also holds `poster_image`: the public address (camp-images bucket) of the plain poster the camper's name is printed on, shared by MYF and MYA; empty means the poster built into the public site. Saved by `save_poster_image` (audit action Poster saved); read by staff directly and by visitors as `poster` in `public_camps`.

**Each camp has one permanent registration address** (`/register/myf`, `/register/mya`, on the public site), the same in every edition, so links shared in WhatsApp groups or printed on posters keep working. There is no per-edition link and no slug to store. The page sends the camper to the open edition's settings, and says "Registration closed", "Opens 1 Oct", "paused" or "isn't running this time" when that applies. The welcome page address is permanent and shows whichever editions are open.

**Length limits** (enforce them in the API too): first, last and emergency-contact names 30 characters; church or organisation 60; names of campuses, networks, roles and editions 40; medical and special needs 40.

**Required fields.** Every field on a camper or facilitator registration is required (name, age, gender, phone, baptism choice, campus or church, emergency contact name, phone and relationship) **except the one medical or special needs note**, which is optional. The facilitator link is the existing facilitator registration; it needs no extra link and follows the same rule. Phone numbers are 10 digits starting with 07 or 01.

**Camps don't overlap.** MYF and MYA of an edition run one after the other. Camp setup warns when their dates overlap (the save is still allowed). Because they never overlap, a facilitator who chose Both really does use a spot in each camp, so **spots used** per camp counts campers plus every facilitator serving that camp (Both included), while people totals count each person once.

**Duplicates.** Reject a second registration of the same person in one edition (camper or facilitator): same full name and phone, or same name, age and campus (case and spacing ignored). The same phone under another name, or the same name and campus with a different age or phone, is allowed but returned as a warning staff must confirm (families share phones). Do this on every path: the camp links, the facilitator link, walk-ins and waivers. The portal checks `mpesa_code` uniqueness before verifying too.

**Facilitators register afresh every edition.** A facilitator belongs to one edition only: nobody carries over to the next edition's roster, payments or reports. A returning facilitator registers again through the facilitator page, which creates a new `facilitator_registrations` row (new team, camp, fee payment and emergency contact), reusing the same `people` row if the person is already known. The duplicate check only looks inside the open edition, so someone who served last time is not a duplicate. Nothing is pre-filled from the earlier edition.

**Facilitators.** They are chosen offline: people who attend training are added to a WhatsApp group, and the facilitator registration link is shared only there. There is no portal action to change a camper into a facilitator.

### Places

**networks** (id, name), **campuses** (id, name, network_id, deleted_at). Names are unique within their table. **A campus is never hard-deleted once a registration refers to it:** set `deleted_at` instead. Deleted campuses are left out of the lists people choose from, kept on every existing registration, and shown in reports as "<name> (deleted)". One with no registrations may be erased. Reports group by the campus's current `network_id`. Campus is chosen from one A to Z list on every form and filter.

### Staff

**permissions** (id, label, group, sensitive): a fixed list the code knows (register, edit-campers, cancel-registrations, check-in, check-out, issue-discounts, verify-payments, view-records, print-records, export-records, view-medical, edit-camp-setup, manage-campuses, manage-users, view-audit-log, download-backup, manage-discount-codes, manage-tribes).
**roles** (id, name, description, can_sign_in, locked). Roles that can't sign in are the **facilitator teams** (Kitchen crew, Security, ...). The system must always have at least **two active Super admins** (enforce on every user change). `Super admin` is locked.
**role_permissions** (role_id, permission_id).
**staff** (id, first_name, last_name, email unique, phone, role_id, camp_access `both|myf|mya`, status `active|inactive|pending`, invited_at, password_changed_at (0095: when they last changed their password, shown only to them)). `id` is the Supabase Auth user's id; passwords, sessions and reset links are kept by Supabase Auth, never in our tables. A pending invite may have no name yet.

**Sign-in and email.** Only staff have accounts, created by **Invite user**: the person gets an emailed link, sets their own password and confirms their name and phone (nobody else ever sees a password). Facilitators never sign in. The emails (invite, password reset) are sent by Supabase Auth through Resend; there is no screen showing whether each one arrived.

### People and registrations

The front end currently flattens a person and their registration into one "camper" object (`lib/records.ts`). In the database split them, so a returning camper is one person across editions:

**people** (campers and facilitators): id, first_name, last_name, gender `male|female`, phone (required), from_mavuno, campus_id, church (required when not from Mavuno). **Anyone not from Mavuno gets the system campus `Invited`** as their `campus_id`, whatever church they type (the typed church stays in `church`), so one campus filter brings up all outside campers. `Invited` is a reserved row in `campuses` that users can't choose, rename or delete. **Facilitators are always from Mavuno**: they have no "from Mavuno" question, no church, and a real campus, never `Invited` (the server should reject a facilitator registration with an outside church).

**registrations** (a camper in one edition)
| column | notes |
|---|---|
| id, edition_id, person_id, camp_id | |
| age | age at registration (the form asks for age, not birth date) |
| channel | `online` (self-service through the camp link) or `walk_in` (captured by staff in the portal) |
| registered_by | `staff.id`, null for online self-service |
| payment_id | null for waivers |
| baptism_requested | |
| medical_details | max 40 characters (it prints on lists); empty when none. There is no separate special needs column (dropped in migration 0088). |
| contact_first_name, contact_last_name, contact_phone, contact_relationship | emergency contact; relationship is one of Parent, Legal Guardian, Sibling, Relative, Other (the same list for every camp and for facilitators) |
| created_at | when the registration was made; Reports shows it as the optional Reg date column (`registeredAt`) |

Status (Registered, Checked in, Checked out) is **not a column**: it comes from `attendance_events`.

**payments** (one M-Pesa code, which can cover several campers, or one facilitator's fee)
| column | notes |
|---|---|
| id, edition_id | |
| mpesa_code | unique; 10 characters, upper case letters and digits |
| amount_on_sms | typed in by hand from the M-Pesa message; null until typed |
| status | `pending`, `verified`, `flagged` |
| verified_by, verified_at, flagged_by, flagged_at | |

Payments are verified by hand against the Paybill (number and account are settings, below). The **expected** amount is worked out, never stored: the sum over the registrations on the code of the camp's `online_fee` or `walk_in_fee` (0 for a waiver), plus the edition's `facilitator_fee` for each facilitator on the code (0 when waived). Payments verifies camper and facilitator payments the same way; the screen shows a Type (Camper or Facilitator). The Check column (Enter amount, Matched, Short N, Over N) is `amount_on_sms` against expected. One campus per code: the camp and campus shown are those of the campers on it.

**waivers** (a registration whose fee is waived in full, a 100% discount; the table keeps this name on purpose): registration_id (primary key), source `walk_in|in_advance`, issued_by, issued_at. Waivers are given **by code only** (migrations 0021 to 0028): a camper registers with a discount code and, at 100%, gets a `waivers` row with source `in_advance` (every active 100% registration has one, including the legacy CAMPMBSA / CAMPKSMU codes, migration 0027). Nobody issues a waiver at the desk any more: `submit_waiver_registration` was revoked (0025) and removed (0062), and `issue-discounts` (called `issue-waivers` until migration 0042) is a Super admin permission, marked sensitive (0025). A waived camper has no payment and an expected amount of KES 0, so Payments hides them.

**attendance_events** (the camper's journey, append only): id, registration_id, type `check_in|check_in_undone|exit_permit|check_out`, at, by_user_id, note. A camper's status is the latest meaningful event (no event: Registered). The dashboard counts and the roster read from here.

**facilitator_registrations** (a facilitator in one edition, with a `payment_id` for their fee; null when the fee is waived): id, edition_id, person_id, team_role_id (a role with `can_sign_in = false`), camp `myf|mya|both` (chosen when registering: Both serves MYF and MYA and counts in each camp's number and once in the total), campus_id, emergency contact columns as above, medical and special-needs details, fee_waived. Their attendance uses the same events table (a `facilitator_registration_id` column, or one shared `attendees` id).

### Audit

**audit_log** (append only; nobody can edit or delete, including the Super admin): id, at, user_id plus a name snapshot (removed users keep their name with "(removed)"), action (a fixed list, e.g. "Checked in", "Edition closed"), area (`users|roles|camp_setup|campuses|campers|waivers_payments|sensitive|sign_in`), edition_id (null for global actions), camp_id (null when it applies to neither), subject_type, subject_id, subject_label snapshot, summary, changes (list of label, from, to). Every action that changes data, or opens sensitive records (print, export, medical details), writes a row. The audit screen filters by camp, edition, area, date and search. `edition_id` has no foreign key to editions (migration 0057): an entry may name an edition that has since been deleted, and its `subject_label` keeps the name. Entries about campers, waivers, payments, sensitive records and camp setup carry an `edition_id`; users, roles, campuses and sign-in do not.

### Settings (small key and value table)

`paybill_number`, `paybill_account`, `medical_max_chars` (40), `online_registration_batch_max` (10 campers per code), `undo_window_seconds` (5). Facilitator fee lives on `editions`.

## What is worked out (do not store)

| shown on screen | how |
|---|---|
| Registered, walk-in, online checked in, pending arrivals, present on site, checked out, male and female on site, baptism requests, total facilitators | counts over `registrations`, `attendance_events` and `facilitator_registrations` for the chosen edition and camp. `lib/dashboard-stats.ts` already works them out from the sample records, as a model of these queries |
| Spots used and spots left | registered campers plus every facilitator serving the camp (including "Both"), against `camper_limit` |
| Edition dates | min `camp_start`, max `camp_end` of its camps |
| Payment expected, Check, Matched, Short, Over | see payments |
| Camp label "MYF (14 - 18)" | from `camps.age_min` and `age_max` |
| Link status (Active, Scheduled, Closed, Paused) | from the registration dates, today and `paused` |
| Campus camper counts in the delete warning | count of registrations by campus |

## One source per fact (which screens read which table)

| fact | table | read by |
|---|---|---|
| Person: name, age, gender, phone, campus, medical or special needs, emergency contact | people, registrations | Dashboard roster, Reports (all three tabs), Waivers, Payments, Edit camper, Registration |
| Status and check-in times | attendance_events | Dashboard, Reports, Discounts (Arrival) |
| M-Pesa code, amount, verification | payments | Payments, Reports (Payment column and filter), Dashboard check-in lookup |
| Fees, limit, dates, link, paused | edition_camps | Camp setup, Registration (fee and spots), Discounts, Welcome page |
| Age limits and camp names | camps | Registration validation, Reports age groups, tabs everywhere |
| Edition list and open or closed | editions | Reports filter, Camp setup, the Registration, Discounts and Payments guard |
| Campus and network lists | campuses, networks | Registration, Reports, Payments, Discounts, Campuses and networks |
| Staff names ("Registered by", "Issued by", audit user, current user) | staff | Payments, Discounts, Audit log, Account, sidebar |
| Roles, permissions, facilitator teams | roles, role_permissions | Users and roles, Reports Team filter, route guards |
| Welcome page text and image | welcome_content | Camp setup, public welcome page, Preview |
| Plain poster for campers' posters | settings (`poster_image`) | Camp setup (Camper poster), the public site's poster |

## Main flows (what the screens do)

1. **Set up a camp run.** Camp setup, Camp editions: create an edition (name only). Set each camp's dates, fees, limit and registration window in its card, then the welcome page content. The camp's link goes live between its opening and closing dates unless paused.
2. **Camper registers (online).** From the camp link: camper details, emergency contact, M-Pesa code for the Paybill payment (one code can cover up to 10 campers). A registration is created with channel `online`, payment `pending`, status Registered.
3. **Verify payment.** A staff member reads the amount from the M-Pesa message and types it in. Matched: **Verify** (confirmation shows the code, campers and amount). Otherwise **Flag**. Verified and Flagged can be reopened. Flagged payments are followed up from Reports.
4. **Arrival.** Dashboard: look up by name, M-Pesa code or phone and check in (undoable for 5 seconds). Walk-ins are checked in as soon as their payment is verified. An exit permit marks an early departure; check-out follows.
5. **Walk-in and waivers.** Registration (staff) captures a walk-in with a higher fee. A free registration comes only from a waiver code typed in the waiver box on the public form. The Discounts screen has two tabs: **Discounted campers** (`waived_campers()`, needs `view-records`; the code itself only for `manage-discount-codes`) and **Discount codes** (Super admins only). A waiver code typed in the M-Pesa box is refused (`waiver_code_in_mpesa`, 0028).
6. **Reports.** Pick edition (one or several to combine), camp, campus and the other filters; choose a template and columns; edit the title; print or export. Every print and export is audited.
7. **Close the edition.** (Nothing happens automatically when a camp ends or its registration window closes: the link just stops taking sign-ups after `registration_closes`, and a Super admin closes the edition by hand. The Camp setup screen reminds them once every camp's `camp_end` has passed.) Close it in Camp setup: Registration, Discounts, Payments and check-in stop for it, the link stops taking sign-ups, records remain in Reports. It can be reopened.

## Status: everything is real

Nothing in the portal is sample data any more. Every read and write goes to Supabase through the functions in `api-endpoints.md`: sign-in and sessions (Supabase Auth), roles and permissions (checked in the database with `has_permission`, and again in the screens with `can(permission)` in `lib/session.ts`), the open-edition rule, the audit log (written by the database functions themselves), and invite and reset emails. The sample files in `lib/` (`records.ts`, `staff.ts`, `camp-data.ts` and so on) now hold the types, the derived values and the demo data used only when the Supabase variables are empty (see the portal README).

**Tests.** `pnpm test` in each app checks the rules both sides depend on: phone, email and M-Pesa formats, the duplicate rule, the dashboard counts, the expected payment amount and Matched, Short and Over, role permissions, CSV safety, camp overlap, and that the typed function lists, the shared copies and the real schema agree (`apps/welcome/tests/rpc-schema.test.ts`).

## Decisions (confirmed)

1. Welcome page content is stored **per camp** and carries across editions. It can be edited at any time.
2. A **person** is one record. In an edition they are registered either as a camper or as a facilitator, never both, so they are counted once. A facilitator who was a camper before is the same person (same `people` row) with a facilitator registration in the new edition.
3. **One edition is open at a time.** Opening or creating an edition while another is open closes the other (the portal asks for confirmation). Enforce it in the API too.
4. M-Pesa codes are generated by Safaricom and never repeat, so `mpesa_code` is **unique across all editions**. Reject a code that was already used.
5. Records are kept **indefinitely**. No deletion job; keep access to medical details and exports under the permissions in Users and roles, and log it in the audit log.
6. The facilitator fee is **per edition** (a column on `editions`).

**Rules shared with the public site.** The staff portal and the public registration site (`campfearless-welcome`) keep their own copy of the input rules, the relationship list, the camp age limits, the campus list and the facilitator teams. `tests/shared-rules.test.ts` in each project asserts the same values, and the portal's copy also compares directly with the public site when the two folders sit side by side. `lib/validation.ts` is the same file in both. When the real server serves these lists, both sites should read them from it and these copies go away.

**discount_codes** (id, batch_id, edition_id, campus_id (null for a facilitator code), kind `camper|facilitator`, code (8 characters, unique), percent 1-100, created_by, created_at, voided_at, used_at, used_registration_id): made by `create_discount_codes(campus, quantity, percent)` (permission `manage-discount-codes`), listed by `discount_codes_state()`, voided by `void_discount_code(code_id)`. `check_discount_code(code, campus)` is open to the registration page and answers only the percentage. `registrations` gains `discount_code_id` and `discount_percent` (0 when no code). See migration 0023. Facilitator codes (0045): `create_facilitator_discount_codes(quantity, percent)`, `check_facilitator_discount_code(code)` (open to the facilitator page, rate limited), and `facilitator_registrations` gains `discount_code_id` and `discount_percent`; `submit_facilitator_registration` accepts `discountCode`.

**Saving data (migrations 0030 to 0032).** `setup_version()` is one small number that moves when Camp setup, Users and roles or Campuses and networks change; the portal keeps those lists and downloads them again only when it changes. `records_for_editions(editions uuid[])` returns what `all_records()` does for only the editions asked for: the open edition at start, a closed one when someone picks it in Reports. Waivers and Payments keep their list in the browser for a short time and page it. `waived_campers()` (0026) lists the open edition's campers who registered with a code.

**What the audit log does not hold.** A camper using a discount code is not logged ("Discount code used" was removed in 0031; Waived campers and Codes already show it). Changing your own photo is not logged (0029). The audit log is append only, so rows already written stay unless a Super admin removes them in the database by hand.

**Security helpers (0043).** `rate_hits` (bucket, at) backs a rate limit on wrong discount-code guesses (10 per visitor and 300 overall in 10 minutes); `client_key()`, `rate_blocked()`, `rate_note()` and `caller_is_super_admin()` are internal and not callable from outside. Only a Super admin can give someone the Super admin role or tick `manage-users` on a role (`set_staff_role`, `save_role`; the invite route applies the same rule). Discount codes are made from a cryptographically random source.

**Find my poster (0044, 0045).** `find_poster` also finds facilitators (by M-Pesa code, or the facilitator discount code when the fee was waived, plus their own or their emergency contact's phone); a facilitator serving Both camps gets one answer, camp `Both`.

**Closed helper tables.** `site_key` (0046: one row holding a scrambled copy of the registration site key; empty means the check is off) and `poster_lookups` (0036: the visitor and a hash of each "Find my poster" try, for the try limits) have no policies and no grants: only database functions touch them. So does `session_places` (0094: sign-in id, person, city and country Cloudflare reported for that sign-in), written by `note_session_place` and read by `my_sessions()`; it is left out of the complete backup because it only describes sign-ins that end.

**Tribes (0063).** `tribes` (id, edition_id, camp_id, name, colour `#rrggbb`, position; names and colours are unique within an edition and camp, 2 to 6 per camp) and `tribe_settings` (edition_id, camp_id, spread_campuses, spread_siblings). `registrations.tribe_id` points at a tribe (null until the camper has one) and `tribe_pinned` marks a camper moved by hand, whom planning leaves alone. Placement balances girls and boys separately (a tribe's count differs from another's by at most 1), then keeps families apart (same emergency contact phone), then campuses, then the age half (younger or older than the camp's middle age, worked out by `tribe_age_break`; there is no setting for it), then the smallest tribe overall. **What planning does (`plan_tribes`):** it first empties the tribe of every camper of that camp who is still Registered (never checked in, or check-in undone) and was not moved by hand (cancelled campers are ignored), then places everyone left without a tribe, the biggest campuses first, by the order above. So before anyone has arrived it re-spreads everyone except the campers moved by hand (some land in the same tribe, some in another). Once people have arrived, those checked in or out and those moved by hand stay put and still count in the balance, and all the others are re-spread. It is not only a fill-in of campers with no tribe. There is no undo: the earlier placement is not kept, and the audit entry "Tribes rebalanced (until 0076: Tribes planned)" only records how many campers were placed or moved. `apply` false runs the same steps and undoes them, so the preview changes nothing. A trigger on `attendance_events` gives anyone who arrives without a tribe one (walk-ins, late registrants). **Since 0074** a trigger on `registrations` places every new camper as they register, and another re-spreads the camp (`rebalance_tribes`, the same steps as planning without the preview) after a cancellation or un-cancellation, a change of gender, age, campus, contact phone or camp, and `save_tribes` does it when the tribes or the spreading switches change. A cancelled camper holds no tribe. Automatic placements write no audit entry. An undo of a camp-day tribe removal can only put back campers who are still where the removal put them, so campers re-spread since keep their new tribe. Permission `manage-tribes`: Super admin and Lead registrar. Facilitators are not in tribes.

`tribe_removals` (id, edition_id, camp_id, tribe_id, name, colour, position, moves, removed_by, created_at, dismissed_at, undone_at) keeps a tribe removed on camp day, with where each camper moved, so the removal can be undone or dismissed (`remove_tribe`, `undo_tribe_removal`, `dismiss_tribe_removal`).

**Backup and restore (0064, 0065).** No table of its own. `backup_tables()` lists every table in loading order and `backup_table(name)` (or `backup_table_for_job(name)` for the server job) returns all rows of one; a test fails if a new table is not in the list. `restore_prepare`, `restore_table` and `restore_finish` load a zip into an empty project and run only with the service key. See `docs/backup-and-restore.md`.
