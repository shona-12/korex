# KOREX Flask Backend

This backend connects the existing KOREX HTML/CSS/JavaScript frontend to MySQL.

## 1. Install Python

Install Python 3.10 or newer. Open PowerShell in `KOREX_FRONTEND_COMPLETE`.

## 2. Create and activate a virtual environment

```powershell
cd .\KOREX_BACKEND
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
```

If `python -m venv .venv` was interrupted with `KeyboardInterrupt`, the
environment setup was stopped before completion; this does not indicate a
backend code error. If `.venv\Scripts\python.exe` already exists, verify it
with `.\.venv\Scripts\python.exe --version` and use that environment rather
than creating it again. Otherwise, rerun the `py -m venv .venv` command and
allow it to finish before installing dependencies.

If PowerShell blocks activation, run:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
```

## 3. Configure the existing MySQL connection

The backend connects to the existing `korex_db` database. It does not create,
drop, or recreate the database. Copy `.env.example` only if `.env` is absent:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Edit `.env`. Generate a strong application key without printing or sharing it:

```powershell
python -c "import secrets; from pathlib import Path; p=Path('.env'); lines=p.read_text().splitlines(); lines=[('SECRET_KEY='+secrets.token_urlsafe(48) if line.startswith('SECRET_KEY=') and not line.partition('=')[2] else line) for line in lines]; p.write_text('\n'.join(lines)+'\n')"
```

Set `DATABASE_URL` using this masked PowerShell prompt. It URL-encodes special
characters and updates only that key in `.env` without printing the password:

```powershell
$secret = Read-Host "MySQL root password" -AsSecureString
$pointer = [IntPtr]::Zero
try {
    $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
    $plain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
    $encoded = [Uri]::EscapeDataString($plain)
    $databaseUrl = "mysql+pymysql://<db_user>:<db_password>@localhost:3306/korex_db"
    $found = $false
    $lines = foreach ($line in Get-Content .env) {
        if ($line -match '^\s*DATABASE_URL\s*=') {
            $found = $true
            "DATABASE_URL=$databaseUrl"
        } else {
            $line
        }
    }
    if (-not $found) { $lines += "DATABASE_URL=$databaseUrl" }
    [IO.File]::WriteAllLines((Join-Path $PWD '.env'), [string[]]$lines, [Text.UTF8Encoding]::new($false))
} finally {
    if ($pointer -ne [IntPtr]::Zero) {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
    }
    if ($secret) { $secret.Dispose() }
    $plain = $null
    $encoded = $null
    $databaseUrl = $null
}
```

Never share `.env` or commit it. The checked-in `.env.example` contains
placeholders only.

## 4. Test the MySQL connection (before creating tables)

Start the backend from `KOREX_BACKEND`:

```powershell
.\.venv\Scripts\python.exe app.py
```

In development (`APP_ENV=development`), this enables Flask debug mode by
default. Set `FLASK_DEBUG=false` in `.env` to turn it off. Debug mode is always
disabled outside development; never expose Flask's development server or
debugger to a public network.

In another PowerShell window, run:

```powershell
.\.venv\Scripts\python.exe test_db.py
```

This runs `SELECT DATABASE()` and confirms the result is `korex_db`. Then open
`http://127.0.0.1:5000/api/health`. The health route checks the selected
database, not merely whether a TCP connection can be opened. It does not create
tables. If credentials or permissions are incorrect, the API returns a safe
503 response and technical details stay in the local server log.

For Gmail OTP delivery, configure `MAIL_USERNAME`, `MAIL_PASSWORD`, and
`MAIL_DEFAULT_SENDER` using an SMTP app password. This is separate from the
MySQL connection test.

## 5. Rate-limit configuration

`RATELIMIT_STORAGE_URI=memory://` is for local development only. It avoids a
Redis dependency while developing, but counters are lost on restart and are
not shared across workers. For production, install/run Redis and configure
`RATELIMIT_STORAGE_URI=redis://localhost:6379/0` (use a protected Redis URL in
deployment). `APP_ENV=production` refuses to start with in-memory rate-limit
storage. Public form submissions and password recovery have endpoint-specific
limits; authenticated admin reads are not subject to a shared hourly IP limit.

## 6. Production deployment

The Flask server started by `python app.py` is for local development only; its
development-server warning is expected. On Windows, use Waitress:

```powershell
.\.venv\Scripts\waitress-serve.exe --listen=127.0.0.1:5000 --call app:create_app
```

Use HTTPS behind a production reverse proxy, set `APP_ENV=production`, configure
a persistent Redis URL, strong secrets, production `CORS_ORIGINS`, SMTP, and
`SESSION_COOKIE_SECURE=true` (it is forced on in production). On Linux, deploy
with a WSGI server such as Gunicorn behind a reverse proxy.

## 7. Start the existing frontend

From the project root, run `npm start` (or `.\start_korex.ps1`) to start the
backend with the existing `KOREX_BACKEND\.venv`, start a local frontend server,
check the public API endpoints, and open the site. Configure `DATABASE_URL` in
`KOREX_BACKEND\.env` first; the script does not create, drop, or seed database
data. It reports database/API failures without claiming the site is connected.

Alternatively, open `KOREX_FRONTEND` in VS Code and use Live Server. The shared
frontend client is `KOREX_FRONTEND/js/api.js`; on localhost it uses the same
loopback hostname as the frontend (localhost or 127.0.0.1) on port 5000. Use
the same hostname for both frontend and backend so browser session cookies work.
For another backend URL, set
`window.KOREX_API_BASE_URL` before loading `js/api.js`, or add a
`<meta name="korex-api-base" content="https://your-api.example/api">` element
to each page's `<head>`. If Live Server uses another origin, add that exact
origin to `CORS_ORIGINS` and restart Flask.

Do not open the frontend through `file://`; browser cookie and CORS behavior may not work.
The admin dashboard bundles ExcelJS locally for authenticated workbook exports.
Its activity worksheet contains only the latest 10 entries because that is the
limit of the existing dashboard API response; the export report identifies this
limitation.

## 8. Login and testing

Login:

```powershell
curl.exe -i -c cookies.txt -H "Content-Type: application/json" -d "{\"email\":\"YOUR_ADMIN_EMAIL\",\"password\":\"YOUR_ADMIN_PASSWORD\"}" http://127.0.0.1:5000/api/auth/login
```

Public services:

```powershell
curl.exe http://127.0.0.1:5000/api/services
```

Public jobs:

```powershell
curl.exe http://127.0.0.1:5000/api/jobs
```

Create a contact message (phone is optional):

```powershell
curl.exe -H "Content-Type: application/json" -d "{\"name\":\"Test User\",\"phone\":\"+1 555 0100\",\"email\":\"test@example.com\",\"subject\":\"Hello\",\"message\":\"Test message\"}" http://127.0.0.1:5000/api/messages
```

The admin portal has no browser-side demo account. After the database schema is
ready, set `ADMIN_EMAIL` and `ADMIN_INITIAL_PASSWORD` only in the local `.env`,
then create/update the administrator with:

```powershell
.\.venv\Scripts\flask.exe --app app seed-admin
```

The password is hashed by Flask-Bcrypt. Login uses an HTTP-only session cookie;
the CSRF token is held in page memory and is not stored in `localStorage`.

## Database schema note

The contact form now accepts an optional phone number. The `ContactMessage`
model stores it in a nullable `phone` column. The initial Alembic migration in
`migrations/versions/` was reviewed and applied to the previously empty
`korex_db`; it creates the 11 application tables without dropping or
recreating anything. It does not add sample services, projects, job openings,
or an administrator. Add real content through the admin portal after setting
`ADMIN_EMAIL` and `ADMIN_INITIAL_PASSWORD` in the local `.env`, then running
the documented `seed-admin` command.

## API overview

- Public: `GET /api/services`, `GET /api/projects`, `GET /api/careers` (also `/api/jobs`), `GET /api/settings`
- Contact: `POST /api/messages` (also `/api/contact`)
- Applications: `POST /api/applications`
- Authentication: `/api/auth/login`, `/api/auth/logout`, `/api/auth/forgot-password/*`
- Admin: `/api/admin/services`, `/api/admin/projects`, `/api/admin/careers` (also `/api/admin/jobs`), `/api/admin/applications`, `/api/admin/messages`, `/api/admin/settings`, `/api/dashboard` (also `/api/admin/dashboard`)

Every POST, PUT, PATCH or DELETE admin request requires a logged-in session and the `X-CSRF-Token` value returned by login.

## Security notes

- Set `SESSION_COOKIE_SECURE=true` when the site is deployed with HTTPS.
- Set a strong `SECRET_KEY` in `.env`.
- Store resumes and project files outside the public frontend.
- The private resume download endpoint requires an admin session.
- SMTP credentials must remain in `.env`.
- The initial migration has already been applied to the local empty database.
  For future schema changes, generate a revision and inspect both its
  `upgrade()` and `downgrade()` operations before applying it:

  ```powershell
  .\.venv\Scripts\flask.exe --app app db migrate -m "Sync KOREX schema"
  ```

  Reject any unintended drop or recreate operations. After review, apply it
  with
  `.\.venv\Scripts\flask.exe --app app db upgrade`. Never drop or recreate
  `korex_db`.
