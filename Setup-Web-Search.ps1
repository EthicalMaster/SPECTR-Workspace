$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
try {
    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { throw 'Install and open Docker Desktop first.' }
    $ErrorActionPreference = 'Continue'
    & docker info --format '{{.ServerVersion}}' 2>$null | Out-Null
    $ready = $LASTEXITCODE -eq 0
    $ErrorActionPreference = 'Stop'
    if (-not $ready) { throw 'Open Docker Desktop, wait until ready, then run this setup again.' }
    $existing = & docker ps -a --filter 'name=^/spectr-search$' --format '{{.Names}}'
    if ($LASTEXITCODE -ne 0) { throw 'Could not list Docker containers.' }
    if ($existing -eq 'spectr-search') {
        & docker start spectr-search | Out-Null
        if ($LASTEXITCODE -ne 0) { throw 'Could not start spectr-search.' }
    } else {
        $configDir = Join-Path $PSScriptRoot 'data\search\config'
        $cacheDir = Join-Path $PSScriptRoot 'data\search\cache'
        New-Item -ItemType Directory -Force $configDir,$cacheDir | Out-Null
        $settings = Join-Path $configDir 'settings.yml'
        if (-not (Test-Path $settings)) {
            $bytes = New-Object byte[] 32
            $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
            try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
            $secret = [BitConverter]::ToString($bytes).Replace('-','').ToLowerInvariant()
            $yaml = "use_default_settings: true`nserver:`n  secret_key: '$secret'`n  limiter: false`nsearch:`n  formats:`n    - html`n    - json`n"
            [System.IO.File]::WriteAllText($settings,$yaml,(New-Object System.Text.UTF8Encoding($false)))
        }
        Write-Host 'Downloading SearXNG once. Later launches reuse the installed container.'
        & docker run -d --name spectr-search --restart unless-stopped -p '127.0.0.1:8870:8080' -v "${configDir}:/etc/searxng" -v "${cacheDir}:/var/cache/searxng" docker.io/searxng/searxng:latest
        if ($LASTEXITCODE -ne 0) { throw 'Search setup failed. Check Docker output above.' }
    }
    Write-Host 'Waiting for search...'
    $deadline = (Get-Date).AddSeconds(90)
    $ready = $false
    do {
        try {
            $result = Invoke-RestMethod 'http://127.0.0.1:8870/search?q=SearXNG&format=json' -TimeoutSec 15
            $ready = $null -ne $result.results
        } catch {}
        if (-not $ready) { Start-Sleep -Seconds 2 }
    } until ($ready -or (Get-Date) -gt $deadline)
    if (-not $ready) { throw 'Search is not ready. Run: docker logs spectr-search' }
    Write-Host 'Search API is responding. Results depend on upstream search engines.'
    Write-Host 'In .env set AI_TOOLS=1 and WEB_SEARCH=1. Restart SPECTR, then enable Public web research in Connectors.'
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
}
