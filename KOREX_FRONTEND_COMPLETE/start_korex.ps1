$ErrorActionPreference = "Stop"

$projectRoot = $PSScriptRoot
$backendRoot = Join-Path $projectRoot "KOREX_BACKEND"
$frontendRoot = Join-Path $projectRoot "KOREX_FRONTEND"
$python = Join-Path $backendRoot ".venv\Scripts\python.exe"
$apiBase = "http://127.0.0.1:5000/api"
$apiOrigin = "http://127.0.0.1:5000"
$frontendUrl = "http://127.0.0.1:5500/index.html"

foreach ($requiredPath in @(
    (Join-Path $backendRoot "app.py"),
    (Join-Path $backendRoot "requirements.txt"),
    (Join-Path $frontendRoot "index.html"),
    (Join-Path $frontendRoot "services.html"),
    (Join-Path $frontendRoot "careers.html"),
    $python
)) {
    if (-not (Test-Path -LiteralPath $requiredPath)) {
        throw "Required KOREX file was not found: $requiredPath"
    }
}

$databaseUrlConfigured = [bool]($env:DATABASE_URL -and $env:DATABASE_URL.Trim())
$envFile = Join-Path $backendRoot ".env"
if (-not $databaseUrlConfigured -and (Test-Path -LiteralPath $envFile)) {
    foreach ($line in Get-Content -LiteralPath $envFile) {
        if ($line -match '^\s*DATABASE_URL\s*=\s*(.*?)\s*$') {
            $candidate = $matches[1]
            $databaseUrlConfigured = [bool]$candidate -and $candidate -notmatch "URL_ENCODED_MYSQL_PASSWORD|YOUR_"
            break
        }
    }
}
if (-not $databaseUrlConfigured) {
    Write-Warning "DATABASE_URL is not configured in KOREX_BACKEND\.env. The website will open, but database-backed API requests will fail until MySQL is configured."
}

function Test-KorexBackend {
    try {
        $response = Invoke-RestMethod -Uri "$apiOrigin/" -TimeoutSec 2
        return $response.message -eq "Welcome to the KOREX backend."
    } catch {
        return $false
    }
}

if (-not (Test-KorexBackend)) {
    Write-Host "Starting Flask backend with KOREX_BACKEND\.venv..."
    Start-Process -FilePath $python -ArgumentList @("app.py") -WorkingDirectory $backendRoot

    $backendReady = $false
    for ($attempt = 0; $attempt -lt 30; $attempt++) {
        if (Test-KorexBackend) {
            $backendReady = $true
            break
        }
        Start-Sleep -Seconds 1
    }
    if (-not $backendReady) {
        throw "Flask did not start at $apiOrigin. Check the backend window for errors or whether port 5000 is already in use."
    }
} else {
    Write-Host "KOREX Flask backend is already running."
}

Write-Host "Checking public API endpoints at $apiBase..."
try {
    $health = Invoke-RestMethod -Uri "$apiBase/health" -TimeoutSec 5
    if ($health.status -eq "success") {
        Write-Host "GET /api/health: connected to $($health.database)"
    } else {
        Write-Warning "GET /api/health: $($health.message)"
    }
} catch {
    Write-Warning "GET /api/health failed. Check DATABASE_URL, MySQL availability, and the backend window."
}

foreach ($endpoint in @("services", "projects", "careers")) {
    try {
        $result = Invoke-RestMethod -Uri "$apiBase/$endpoint" -TimeoutSec 5
        $count = @($result.items).Count
        Write-Host "GET /api/${endpoint}: OK ($count public record(s))"
    } catch {
        Write-Warning "GET /api/$endpoint failed. Check the database schema and backend window."
    }
}

function Test-KorexFrontendPage([string]$url) {
    try {
        $page = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 2
        return $page.StatusCode -eq 200 -and $page.Content -match '<title>\s*KOREX\s*\|'
    } catch {
        return $false
    }
}

$frontendReady = Test-KorexFrontendPage $frontendUrl
if (-not $frontendReady) {
    $nestedFrontendUrl = "http://127.0.0.1:5500/KOREX_FRONTEND/index.html"
    if (Test-KorexFrontendPage $nestedFrontendUrl) {
        $frontendUrl = $nestedFrontendUrl
        $frontendReady = $true
    }
}

if (-not $frontendReady) {
    Write-Host "Starting local frontend server on port 5500..."
    Start-Process -FilePath $python `
        -ArgumentList @("-m", "http.server", "5500", "--bind", "127.0.0.1", "--directory", $frontendRoot) `
        -WorkingDirectory $frontendRoot

    for ($attempt = 0; $attempt -lt 15; $attempt++) {
        if (Test-KorexFrontendPage $frontendUrl) {
            $frontendReady = $true
            break
        }
        Start-Sleep -Seconds 1
    }
}
if (-not $frontendReady) {
    throw "Frontend did not start on port 5500. Check whether that port is already in use."
}

Write-Host "Opening $frontendUrl"
Start-Process $frontendUrl
