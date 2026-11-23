$ErrorActionPreference = 'Stop'
Write-Host 'Preparing SPECTR sandbox. Docker Desktop must be running with Linux containers.'
$os = docker info --format '{{.OSType}}'
if ($LASTEXITCODE -ne 0 -or $os -ne 'linux') { throw 'Start Docker Desktop using Linux containers, then run this setup again.' }
docker pull python:3.12-alpine
if ($LASTEXITCODE -ne 0) { throw 'Python image download failed. Existing workspace settings were not changed.' }
docker pull node:22-alpine
if ($LASTEXITCODE -ne 0) { throw 'Node image download failed. Existing workspace settings were not changed.' }
docker build -t spectr-native:1 -f "$PSScriptRoot/sandbox/Dockerfile.native" "$PSScriptRoot/sandbox"
if ($LASTEXITCODE -ne 0) { throw 'C/C++ compiler image build failed.' }
docker build -t spectr-science:1 -f "$PSScriptRoot/sandbox/Dockerfile.science" "$PSScriptRoot/sandbox"
if ($LASTEXITCODE -ne 0) { throw 'Science image build failed. Previously installed runtimes remain usable.' }
Write-Host 'Sandbox runtimes ready. Open Sandbox in SPECTR and choose Check availability.'
