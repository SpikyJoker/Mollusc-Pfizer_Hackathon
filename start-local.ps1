param([switch]$DownloadModel)

$ErrorActionPreference = 'Stop'
$projectDirectory = $PSScriptRoot
$pythonExecutable = Join-Path $projectDirectory '.venv/Scripts/python.exe'
$logsDirectory = Join-Path $projectDirectory 'logs'

Push-Location $projectDirectory
try {
    if (-not (Test-Path -LiteralPath $pythonExecutable)) {
        python -m venv .venv
        if ($LASTEXITCODE -ne 0) { throw 'Could not create the Python environment.' }
    }
    & $pythonExecutable -c 'import fastapi, uvicorn, httpx, tzlocal' 2>$null
    if ($LASTEXITCODE -ne 0) {
        & $pythonExecutable -m pip install -r backend/requirements.txt
        if ($LASTEXITCODE -ne 0) { throw 'Could not install backend dependencies.' }
    }

    # The host backend owns port 8177 and reads the signed-in user's folders.
    docker compose stop backend ollama
    if ($LASTEXITCODE -ne 0) { throw 'Could not stop the container backend.' }
    docker compose up -d --build --no-deps frontend
    if ($LASTEXITCODE -ne 0) { throw 'Could not start the frontend.' }

    $ollamaExecutable = Get-Command ollama -ErrorAction SilentlyContinue
    if ($ollamaExecutable) {
        $ollamaAddress = if ($env:OLLAMA_BASE_URL) { $env:OLLAMA_BASE_URL.TrimEnd('/') } else { 'http://127.0.0.1:11434' }
        try {
            $installedModels = Invoke-RestMethod "$ollamaAddress/api/tags" -TimeoutSec 3
        }
        catch {
            New-Item -ItemType Directory -Force -Path $logsDirectory | Out-Null
            Start-Process -FilePath $ollamaExecutable.Source -ArgumentList 'serve' -WindowStyle Hidden `
                -RedirectStandardOutput (Join-Path $logsDirectory 'ollama.stdout.log') `
                -RedirectStandardError (Join-Path $logsDirectory 'ollama.stderr.log') | Out-Null
            for ($attempt = 0; $attempt -lt 20; $attempt++) {
                Start-Sleep -Milliseconds 500
                try {
                    $installedModels = Invoke-RestMethod "$ollamaAddress/api/tags" -TimeoutSec 2
                    break
                }
                catch { }
            }
        }
        $modelName = if ($env:OLLAMA_MODEL) { $env:OLLAMA_MODEL } else { 'mistral' }
        $modelNames = @($installedModels.models | ForEach-Object { $_.name })
        if ($modelName -notin $modelNames -and "$($modelName):latest" -notin $modelNames) {
            if ($DownloadModel) {
                & $ollamaExecutable.Source pull $modelName
                if ($LASTEXITCODE -ne 0) { throw "Could not download $modelName." }
            }
            else {
                Write-Warning "The $modelName model is missing. Run 'ollama pull $modelName' before scanning, or start with -DownloadModel."
            }
        }
    }
    else {
        Write-Warning 'Install Ollama and the mistral model to process discovered files.'
    }

    try {
        $runningBackend = Invoke-RestMethod 'http://127.0.0.1:8177/scan-capabilities' -TimeoutSec 3
    }
    catch { $runningBackend = $null }
    if ($runningBackend.platform -eq 'windows') {
        Write-Host 'Frontend is available at http://localhost:3000. The Windows backend is already running.'
    }
    else {
        Write-Host 'Frontend is available at http://localhost:3000. Keep this terminal open for the Windows backend.'
        & $pythonExecutable -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8177
        if ($LASTEXITCODE -ne 0) { throw 'The host backend could not start.' }
    }
}
finally {
    Pop-Location
}
