KOREX WEBSITE
=============

The public website and admin portal use the Flask API in KOREX_BACKEND. They
do not use the old browser-only demo data, and there is no default admin
account.

START THE CONNECTED WEBSITE
---------------------------
1. Configure the MySQL DATABASE_URL in KOREX_BACKEND\.env. Follow the
   database setup and masked password instructions in
   KOREX_BACKEND\README.md. Never put database credentials in frontend files.
2. From the project root, run:

       npm start

   This runs start_korex.ps1, starts the backend and local static frontend,
   checks database health and the public services/projects/careers endpoints,
   then opens the site. The frontend uses http://127.0.0.1:5000/api by default.
3. If the launcher reports a database/API error, resolve the MySQL URL,
   server, and schema issue in the backend instructions. The website can open
   while the database is unavailable, but database-backed content and forms
   will not work until the health check succeeds.

If PowerShell says the backend virtual environment is missing, see the
virtual-environment instructions in KOREX_BACKEND\README.md. If
KOREX_BACKEND\.venv\Scripts\python.exe already exists, use that environment
instead of creating it again.

PUBLIC PAGES
------------
- index.html: homepage, service highlights, published projects, contact form
- services.html: service catalogue, published project showcase and careers link
- careers.html: active openings and application links
- application.html: job application form
- about.html: company information

ADMIN
-----
The admin portal is at admin.html. It requires a database-backed administrator;
there are no demo credentials. Configure ADMIN_EMAIL and
ADMIN_INITIAL_PASSWORD in KOREX_BACKEND\.env, prepare the database schema as
described in the backend README, then run the documented seed-admin command.

The frontend API client is js/api.js. Its default API base is
http://127.0.0.1:5000/api. For a different deployment, configure
window.KOREX_API_BASE_URL before loading js/api.js or add a
korex-api-base meta element to each page. Configure the matching exact frontend
origin in the backend CORS_ORIGINS setting. Do not open the site using file://.
