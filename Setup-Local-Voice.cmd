@echo off
cd /d "%~dp0"
docker info >nul 2>&1
if errorlevel 1 (
 echo Open Docker Desktop and wait until it is ready, then run this again.
 pause
 exit /b 1
)
docker container inspect spectr-kokoro >nul 2>&1
if errorlevel 1 (
 echo Downloading Kokoro with local model files. First setup needs internet and disk space.
 docker run -d --name spectr-kokoro --restart unless-stopped -p 127.0.0.1:8880:8880 ghcr.io/remsky/kokoro-fastapi-cpu:latest
 if errorlevel 1 (
  echo Setup failed. Check the Docker error above.
  pause
  exit /b 1
 )
) else (
 docker start spectr-kokoro
 if errorlevel 1 (
  echo Could not start the existing voice container.
  pause
  exit /b 1
 )
)
echo Kokoro is starting. First startup may take a while.
echo Check readiness at http://127.0.0.1:8880/docs
echo Then launch SPECTR normally.
pause
