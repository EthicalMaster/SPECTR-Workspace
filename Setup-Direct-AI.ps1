$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (!(Test-Path '.env')) { throw 'Create your SPECTR .env first.' }
function Read-Secret($label) {
  $secret = Read-Host $label -AsSecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
  try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr); $secret.Dispose() }
}
$names = @('AI_DIRECT_PROVIDERS','AI_DIRECT_GROQ_KEY','AI_DIRECT_CF_ACCOUNT_ID','AI_DIRECT_CF_TOKEN')
$previous = @{}
foreach ($name in $names) { $previous[$name] = [Environment]::GetEnvironmentVariable($name,'Process') }
try {
  $env:AI_DIRECT_PROVIDERS = '1'
  $env:AI_DIRECT_GROQ_KEY = Read-Secret 'Groq API key (gsk_..., hidden)'
  if ($env:AI_DIRECT_GROQ_KEY -notmatch '^gsk_[A-Za-z0-9_-]+$') { throw 'Expected a Groq API key, not a router key.' }
  $env:AI_DIRECT_CF_ACCOUNT_ID = (Read-Host 'Cloudflare account ID (32 characters; Enter to configure Groq only)').Trim()
  $env:AI_DIRECT_CF_TOKEN = ''
  if ($env:AI_DIRECT_CF_ACCOUNT_ID) { $env:AI_DIRECT_CF_TOKEN = Read-Secret 'Cloudflare Workers AI API token (hidden)' }
  node scripts/setup-direct-ai.mjs
  if ($LASTEXITCODE -ne 0) { throw 'Connection check failed. Existing settings were not changed.' }
} finally {
  foreach ($name in $names) { [Environment]::SetEnvironmentVariable($name,$previous[$name],'Process') }
}
