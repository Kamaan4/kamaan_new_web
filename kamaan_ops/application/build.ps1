# Stop a running build so PyInstaller can replace dist\ActivityTracker.exe
$ErrorActionPreference = "Continue"
Get-Process -Name "ActivityTracker" -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Milliseconds 400

$pyinstaller = Join-Path $PSScriptRoot ".venv\Scripts\pyinstaller.exe"
if (-not (Test-Path $pyinstaller)) {
    Write-Error "Run: python -m venv .venv; .\.venv\Scripts\pip install -r requirements.txt"
    exit 1
}
& $pyinstaller $PSScriptRoot\activity-tracker.spec
