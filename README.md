# WhatsApp Bot Manager

Relay Console is a multi-user WhatsApp operations app. Each account can link WhatsApp lines, apply blocklists and word filters, send or schedule messages, and review activity. Administrators can manage every user, device, and activity stream from one console.

## Summary

The app replaces a single shared inbox with per-account workspaces:

- Users register, link WhatsApp by pairing code or QR code, and manage their own devices.
- Incoming messages are checked against blocked numbers and blocked-word rules.
- Word rules can **block** a message, **warn** the sender, or **replace** the stored copy.
- Warn notices tell the sender that the recipient has forbidden those words and asks them not to resend.
- Admins oversee all accounts, devices, messages, filter events, and activity.

The runtime is a Next.js App Router UI on top of a custom Node server. WhatsApp sessions run in `whatsapp-web.js`. Data lives in Supabase Postgres, and live status updates use Supabase Realtime.

## Project workflow

### 1. Start the console

1. Install dependencies and copy `.env.example` to `.env`.
2. Apply the Supabase migrations and run `npm run seed` to create the first super admin.
3. Start the server with `npm run dev`.
4. Open `http://localhost:3000`.

Signed-out visitors see the landing page. After login, users go to `/dashboard` and admins go to `/admin`.

### 2. User workflow

1. **Create an account** at `/register`, or sign in at `/login`.
2. **Link a WhatsApp line** from Devices → Link device.
   - Enter the WhatsApp phone number to get a pairing code, or switch to QR code.
   - On the phone: WhatsApp → Settings → Linked devices → Link a device.
3. **Set contact rules** on the device Blocklist tab. Blocked numbers are ignored. Exceptions let a previously blocked number through.
4. **Set word rules** on the Blocked words tab:
   - **Block**: stop the message and send the blocked notice.
   - **Warn**: deliver the message and send the warning notice.
   - **Replace**: keep the conversation, but censor the stored copy.
5. **Operate the line**: send messages, save templates, schedule sends, and review message logs, warnings, and activity.

Incoming message path:

```text
WhatsApp message
  → ignore if the sender is blocklisted
  → match device rules and global admin rules
  → block / warn / replace as configured
  → log the event and notify the console
```

### 3. Admin workflow

1. Sign in with an admin or super admin account.
2. Use **Overview** to see users, devices, message volume, and recent activity.
3. Use **Users** to search accounts, activate or deactivate access, change roles, and open a user's devices and activity.
4. Use **Activity** to review messages, filter events, and device status across every account.
5. Use **Devices**, **Blocked words**, **Messages**, **Monitoring**, **Audit log**, and **Settings** for fleet control, global filters, logs, health, and default notices.

Only a super admin can change roles or delete users. Admin actions are written to the audit log.

### 4. Filter notice workflow

When a warn rule matches, the sender receives the device warning notice, or the system default if the device notice is empty:

> The recipient has forbidden the use of such words ("example"). Please do not resend this message.

`{word}` and `{time}` can be used in warning and blocked notices. Device settings override the defaults in Admin → Settings.

## Features

### User console

- Registration, login, profile, and password changes
- Device linking by pairing code or QR code
- Per-device blocklists, exceptions, and CSV import
- Blocked-word rules with block, warn, and replace actions
- Message sending, templates, and schedules
- Message history, warnings, activity, and notifications

### Admin console

- System overview with users, devices, and recent activity
- User management and per-user activity
- Cross-account activity feed with user and type filters
- Device monitoring and control
- Global blocked words
- Message and filter-event logs
- Audit log, runtime monitoring, and default notices

## Tech stack

- **App**: Next.js App Router with a custom Node server (`server.ts`)
- **Database**: Supabase Postgres
- **Realtime**: Supabase Realtime with row-level security
- **Auth**: Auth.js credentials provider and bcrypt password hashes
- **WhatsApp**: whatsapp-web.js
- **QR codes**: qrcode

## Prerequisites

- Node.js 20.9 or higher
- A Supabase project, hosted or local
- Chrome or Chromium for WhatsApp Web sessions

## Setup

### 1. Install

```bash
git clone https://github.com/pchukwuemeka424/whatsapp-bot.git
cd whatsapp-bot
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Fill in `.env`:

| Variable | Purpose |
| --- | --- |
| `SUPABASE_URL` | Project Settings > API > Project URL |
| `SUPABASE_ANON_KEY` | Public anon key, used by the browser for Realtime |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key; never expose it to the browser |
| `SUPABASE_JWT_SECRET` | Signs short-lived Realtime tokens |
| `AUTH_SECRET` | Session signing secret (`openssl rand -base64 32`) |
| `ADMIN_EMAIL` / `ADMIN_USERNAME` / `ADMIN_PASSWORD` | First super admin, created by `npm run seed` |
| `PUPPETEER_EXECUTABLE_PATH` | Optional path to system Chrome or Chromium |

### 3. Create the database

Apply every file in `supabase/migrations/`, either with the CLI:

```bash
npx supabase link --project-ref <your-project-ref>
npx supabase db push
```

or by running the SQL files in order in the Supabase SQL editor.

Then create or promote the super admin:

```bash
npm run seed
```

`npm run seed` creates the admin if the email is new. If the account already exists, it only ensures the super admin role.

### 4. Run the app

```bash
npm run dev      # development
npm run build    # production build
npm start        # production server
```

Open [http://localhost:3000](http://localhost:3000).

Useful checks:

```bash
npm run lint
npm run typecheck
npm test
```

## Project structure

```text
whatsapp-bot/
├── server.ts                 # Custom Next.js + WhatsApp server
├── scripts/seed.ts           # Super admin bootstrap
├── src/app/                  # Pages and API routes
│   ├── (auth)/               # Login and registration
│   ├── (app)/                # User console
│   ├── admin/                # Admin console
│   └── api/                  # Authenticated API handlers
├── src/components/           # UI for users, devices, and admin
├── src/lib/whatsapp/         # Session engine and word filters
├── src/lib/services/         # Users, logs, activity, schedules
├── supabase/migrations/      # Schema, views, RLS, and realtime
└── sessions/                 # Local WhatsApp auth data (gitignored)
```

## Live updates

The server writes device status and QR changes to Postgres. The browser requests a short-lived token from `/api/realtime/token` and subscribes to `postgres_changes`. Users receive events for their own devices. Admins receive events for every device. The service role key stays on the server.

## Troubleshooting

**Cannot reach Supabase**
- Check `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
- Confirm all migrations have been applied.

**Admin login fails after changing `.env`**
- `npm run seed` does not reset an existing admin password.
- Change the password from the admin profile, or update the stored password hash.

**Pairing code or QR code does not appear**
- Keep the device overview open while WhatsApp starts.
- Confirm Chrome or Chromium is available to Puppeteer.

**Device stays disconnected**
- Confirm the phone still lists the linked device.
- Reconnect from the device overview and scan or pair again.

**Filters do not fire**
- Confirm the device is connected.
- Check device rules and global admin rules.
- Use the blocked-words test box with a sample message.

## Disclaimer

Use this project only for legitimate account management and in line with WhatsApp's terms and applicable law.
