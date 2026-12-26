# Relay Console

Relay Console is a multi-user WhatsApp operations platform. It gives each account a private workspace for linked WhatsApp lines, and it gives administrators a single desk for users, devices, messages, and policy.

The product is built for support teams, operators, and small organisations that need more than a shared phone: controlled linking, contact and language rules, a durable record of activity, and a clear split between day-to-day users and system administrators.

## What the project is

WhatsApp is often run from one handset or one browser session. That model does not scale when several people need their own lines, when unwanted contacts must be ignored, or when certain language must be stopped, warned, or redacted.

Relay Console solves that by treating each linked WhatsApp account as a managed device:

- A user signs in, links one or more WhatsApp lines, and works only inside that account.
- Incoming traffic is evaluated against the device blocklist and against word rules.
- Operators can send, template, and schedule outbound messages from a connected line.
- Every relevant event is logged so the team can review what happened later.
- Administrators can supervise the whole estate without sharing a single WhatsApp login.

The console is an operations layer on top of WhatsApp Web. It is not the official WhatsApp Business Cloud API. Sessions run through `whatsapp-web.js` in a long-lived Node.js process with Chrome or Chromium.

## Who it is for

| Audience | What they use the console for |
| --- | --- |
| End users and operators | Link lines, set filters, send messages, and review their own history |
| Administrators | Manage accounts, inspect every device, apply global word rules, and audit actions |
| Super administrators | Change roles, delete users, and own the system configuration |

Signed-out visitors see the public landing page. After authentication, users are taken to `/dashboard` and administrators to `/admin`.

## How the product works

### Account workspace

Each registered user receives an isolated workspace. Devices, blocklists, templates, schedules, message logs, and notifications belong to that account. One user cannot operate another user's line unless they hold an administrator role.

Registration can be opened or closed by an administrator. Device limits, message logging, and log retention are also system settings.

### Device linking

A device is a named WhatsApp session. The user creates the device, then links it in one of two ways:

1. **Pairing code.** Enter the WhatsApp number, then on the phone open WhatsApp → Settings → Linked devices → Link a device → Link with phone number instead.
2. **QR code.** Scan the live code from the same Linked devices screen.

The console keeps the page open while WhatsApp starts, then records connection status, phone number, and last-seen time. Sessions are stored on disk so a previously linked line can be restored when the server restarts.

### Inbound control

When a message arrives, the engine applies policy in a fixed order:

```text
WhatsApp message
  → ignore the sender if the number is blocklisted
  → match device rules and global administrator rules
  → block, warn, or replace according to the matching rule
  → write the event to the log and notify the console
```

Contact rules:

- A **blocked number** is ignored. The message is not processed as a normal conversation event.
- An **exception** allows a previously blocked number through.
- Contacts can be added one at a time or imported from CSV.

Word rules:

- **Block** stops the message and sends the blocked notice to the sender.
- **Warn** delivers the message and sends a warning notice.
- **Replace** keeps the conversation, but stores a censored copy.

Device notices override the system defaults. Notices may include `{word}` and `{time}`.

Default warning notice:

> Message received  
> This conversation does not allow the term "{word}". Please avoid using it in future messages.  
> Time: {time}

Default blocked notice:

> Warning  
> Please be advised that messages containing "{word}" are not permitted in this conversation.  
> Time: {time}  
> Kindly refrain from using this language in future messages.

### Outbound operations

A connected device can send a message to a single recipient. Users can save templates and schedule later sends. Each device is rate-limited. Pending schedules can be cancelled before they run.

### Administration

The admin console is the supervisory layer:

- **Overview** shows users, devices, message volume, and recent activity.
- **Users** supports search, activation, role changes, and per-user device and activity review.
- **Activity** merges messages, filter events, and device status across every account.
- **Devices**, **Blocked words**, **Messages**, **Monitoring**, **Audit log**, and **Settings** cover fleet control, global filters, logs, runtime health, and default notices.

Only a super administrator can change roles or delete users. Administrative actions are written to the audit log.

## Capabilities

### User console

- Registration, sign-in, profile management, and password changes
- WhatsApp linking by pairing code or QR code
- Per-device blocklists, exceptions, bulk actions, and CSV import or export
- Blocked-word rules with block, warn, and replace actions
- Message sending, templates, and scheduled delivery
- Message history, warnings, activity, and notifications

### Admin console

- System overview and live operational counts
- User lifecycle management and per-user activity
- Cross-account activity with search and filters
- Device monitoring, restart, disconnect, and removal
- Global blocked-word policy
- Message and filter-event logs
- Audit history, runtime monitoring, and default notices

## Architecture

Relay Console is a Next.js application with a custom Node server. The web console and authenticated APIs live in the App Router. WhatsApp sessions live only in `server.ts`, because they need a persistent process, a writable session directory, and a local Chrome or Chromium binary.

```text
Browser console
    → Auth.js session
    → Next.js pages and API routes
    → Supabase Postgres
    → custom Node server
        → WhatsApp engine (whatsapp-web.js + Puppeteer)
        → local session files
```

Live status uses Supabase Realtime. The browser receives a short-lived token from `/api/realtime/token`. Row-level security limits events to the signed-in owner, or to administrators. The service-role key remains on the server.

The application must be started with `npm run dev` or `npm start`. `next dev` alone does not start the WhatsApp engine. Serverless hosts cannot keep these sessions alive.

## Technology

- **Application:** Next.js App Router, React, TypeScript
- **Runtime:** custom Node.js server
- **Database:** Supabase Postgres
- **Realtime:** Supabase Realtime with row-level security
- **Authentication:** Auth.js credentials and bcrypt password hashes
- **WhatsApp:** whatsapp-web.js
- **Browser automation:** Puppeteer with Chrome or Chromium

## Requirements

- Node.js 20.9 or later
- A Supabase project, hosted or local
- Chrome or Chromium for WhatsApp Web sessions

## Setup

### 1. Install

```bash
git clone https://github.com/pchukwuemeka424/whatsapp-bot.git
cd whatsapp-bot
npm install
```

### 2. Configure the environment

```bash
cp .env.example .env
```

| Variable | Purpose |
| --- | --- |
| `SUPABASE_URL` | Project Settings → API → Project URL |
| `SUPABASE_ANON_KEY` | Public anon key, used by the browser for Realtime |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key; never expose it to the browser |
| `SUPABASE_JWT_SECRET` | Signs short-lived Realtime tokens |
| `AUTH_SECRET` | Session signing secret (`openssl rand -base64 32`) |
| `ADMIN_EMAIL` / `ADMIN_USERNAME` / `ADMIN_PASSWORD` | First super administrator, created by `npm run seed` |
| `PUPPETEER_EXECUTABLE_PATH` | Optional path to system Chrome or Chromium |

### 3. Create the database

Apply every file in `supabase/migrations/`, either with the CLI:

```bash
npx supabase link --project-ref <your-project-ref>
npx supabase db push
```

or by running the SQL files in order in the Supabase SQL editor.

Then create or promote the super administrator:

```bash
npm run seed
```

`npm run seed` creates the administrator if the email is new. If the account already exists, it only ensures the super administrator role. It does not reset an existing password.

### 4. Run the console

```bash
npm run dev      # development
npm run build    # production build
npm start        # production server
```

Open [http://localhost:3000](http://localhost:3000).

Administrators sign in at [http://localhost:3000/login](http://localhost:3000/login) and continue to [http://localhost:3000/admin](http://localhost:3000/admin).

Useful checks:

```bash
npm run lint
npm run typecheck
npm test
```

## Repository layout

```text
whatsapp-bot/
├── server.ts                 # Custom Next.js and WhatsApp server
├── scripts/seed.ts           # Super administrator bootstrap
├── src/app/                  # Pages and API routes
│   ├── (auth)/               # Login and registration
│   ├── (app)/                # User console
│   ├── admin/                # Admin console
│   └── api/                  # Authenticated API handlers
├── src/components/           # Interface for users, devices, and administration
├── src/lib/whatsapp/         # Session engine and word filters
├── src/lib/services/         # Users, logs, activity, and schedules
├── supabase/migrations/      # Schema, views, RLS, and realtime
└── sessions/                 # Local WhatsApp auth data (gitignored)
```

## Operating notes

**The console cannot reach Supabase**
- Confirm `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
- Confirm every migration has been applied.

**Administrator sign-in fails after `.env` was changed**
- `npm run seed` does not reset an existing password.
- Change the password from the profile page, or update the stored password hash.

**A pairing code or QR code does not appear**
- Keep the device overview open while WhatsApp starts.
- Confirm Chrome or Chromium is available to Puppeteer.
- Start the app with `npm run dev` or `npm start`, not `next dev`.

**A device stays disconnected**
- Confirm the phone still lists the linked device.
- Reconnect from the device overview and scan or pair again.
- Keep the Node server running; WhatsApp sessions stop when that process stops.

**Filters do not fire**
- Confirm the device is connected.
- Check device rules and global administrator rules.
- Use the blocked-words test box with a sample message.

## Disclaimer

Use this project only for legitimate account management, and only in line with WhatsApp's terms and applicable law.
