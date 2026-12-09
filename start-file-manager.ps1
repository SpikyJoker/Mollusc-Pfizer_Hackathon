$ErrorActionPreference = 'Stop'
$pythonExecutable = Join-Path $PSScriptRoot '.venv/Scripts/python.exe'
if (-not (Test-Path -LiteralPath $pythonExecutable)) { throw 'Run start-local.ps1 once to install the Python environment.' }
Write-Host 'Mollusc file-manager helper is running. Keep this terminal open.'
& $pythonExecutable -m uvicorn app.host_file_manager:app --app-dir (Join-Path $PSScriptRoot 'backend') --host 127.0.0.1 --port 8178
