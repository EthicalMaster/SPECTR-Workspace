param([switch]$Phone)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if ((-not (Test-Path -LiteralPath '.env')) -or (Select-String -LiteralPath '.env' -Pattern '^SPECTR_WIZARD=["'']?1' -Quiet)) {
    & npm.cmd start
    exit $LASTEXITCODE
}
$containerName = 'freellmapi-freellmapi-1'
function DockerReady {
    & docker info --format '{{.ServerVersion}}' 2>$null | Out-Null
    return $LASTEXITCODE -eq 0
}
try {
    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { throw 'Docker Desktop is not installed or docker is not in PATH.' }
    if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Node.js is not installed or node is not in PATH.' }
    # Windows PowerShell treats native stderr as an error under Stop.
    $ErrorActionPreference = 'Continue'
    $ready = DockerReady
    $ErrorActionPreference = 'Stop'
    if (-not $ready) {
        $desktop = Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe'
        if (-not (Test-Path $desktop)) { throw 'Open Docker Desktop, then run this launcher again.' }
        Write-Host 'Starting Docker Desktop...'
        Start-Process $desktop
        $deadline = (Get-Date).AddSeconds(120)
        do {
            Start-Sleep -Seconds 2
            $ErrorActionPreference = 'Continue'
            $ready = DockerReady
            $ErrorActionPreference = 'Stop'
        } until ($ready -or (Get-Date) -gt $deadline)
        if (-not $ready) { throw 'Docker did not become ready within two minutes. Check Docker Desktop.' }
    }
    & docker inspect $containerName 2>$null | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Container $containerName was not found. No new container was created." }
    & docker start $containerName | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'FreeLLMAPI container could not start.' }
    Write-Host 'Waiting for FreeLLMAPI on port 3001...'
    $deadline = (Get-Date).AddSeconds(90)
    $ready = $false
    do {
        $client = New-Object System.Net.Sockets.TcpClient
        try {
            $pending = $client.ConnectAsync('127.0.0.1',3001)
            if ($pending.Wait(1000) -and $client.Connected) { $ready = $true }
        } catch {} finally { $client.Dispose() }
        if (-not $ready) { Start-Sleep -Seconds 2 }
    } until ($ready -or (Get-Date) -gt $deadline)
    if (-not $ready) { throw 'FreeLLMAPI port is not responding. Check its Docker logs.' }
    $listener = New-Object System.Net.Sockets.TcpClient
    try { $listener.Connect('127.0.0.1',3000); $inUse = $true } catch { $inUse = $false } finally { $listener.Dispose() }
    if ($inUse) { throw 'Port 3000 is already in use. Stop the previous SPECTR terminal before running this launcher.' }
    $bindAddress = '127.0.0.1'
    if ($Phone) {
        $bindAddress = '0.0.0.0'
        Write-Host 'Phone mode: connect both devices to your trusted home Wi-Fi.'
        Get-NetIPAddress -AddressFamily IPv4 | Where-Object {
            $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' -and $_.InterfaceAlias -notmatch 'vEthernet|Docker|Loopback'
        } | ForEach-Object { Write-Host ("Possible phone address ({0}): http://{1}:3000" -f $_.InterfaceAlias,$_.IPAddress) }
        Write-Host 'Use your Wi-Fi address. Laptop must stay on. Allow Node on Private networks if Windows asks.'
    }
    $voiceContainer = & docker ps -a --filter 'name=^/spectr-kokoro$' --format '{{.Names}}'
    if ($voiceContainer -eq 'spectr-kokoro') {
        & docker start spectr-kokoro | Out-Null
        Write-Host 'Waiting for local Kokoro voice...'
        $voiceReady = $false
        $voiceDeadline = (Get-Date).AddSeconds(120)
        do {
            try {
                $voiceResponse = Invoke-WebRequest 'http://127.0.0.1:8880/v1/audio/voices' -UseBasicParsing -TimeoutSec 3
                $voiceReady = $voiceResponse.StatusCode -eq 200
            } catch {}
            if (-not $voiceReady) { Start-Sleep -Seconds 2 }
        } until ($voiceReady -or (Get-Date) -gt $voiceDeadline)
        if (-not $voiceReady) { Write-Host 'Voice is not ready yet. Text chat remains available. Check docker logs spectr-kokoro.' }
    } else { Write-Host 'For Bella and Onyx, run Setup-Local-Voice.cmd once.' }
    $searchContainer = & docker ps -a --filter 'name=^/spectr-search$' --format '{{.Names}}'
    if ($searchContainer -eq 'spectr-search') {
        & docker start spectr-search | Out-Null
        if ($LASTEXITCODE -ne 0) { Write-Host 'Web search could not start. Check docker logs spectr-search.' }
    }
    Write-Host 'Starting SPECTR. Keep this window open; Ctrl+C stops SPECTR.'
    $browserJob = Start-Job {
        for ($attempt=0; $attempt -lt 30; $attempt++) {
            try {
                $response = Invoke-WebRequest 'http://127.0.0.1:3000/' -UseBasicParsing -TimeoutSec 2
                if ($response.StatusCode -eq 200) { Start-Process 'http://127.0.0.1:3000/'; break }
            } catch {}
            Start-Sleep -Seconds 1
        }
    }
    try { & node --env-file-if-exists=.env server.mjs --host $bindAddress --port 3000 }
    finally { Stop-Job $browserJob; Remove-Job $browserJob }
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
}
