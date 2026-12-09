param([switch]$Cpu, [switch]$Samples, [switch]$Demo, [switch]$ResetDemo)

$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
$previousLibraryDirectory = $env:MOLLUSC_LIBRARY_DIR
$previousLibraryRoot = $env:MOLLUSC_LIBRARY_ROOT
try {
    if ($ResetDemo) { $Demo = $true }
    if ($Demo -and $Samples) { throw 'Choose -Demo or -Samples, not both.' }
    $metadataDirectory = Join-Path $PSScriptRoot '.mollusc'
    New-Item -ItemType Directory -Force -Path $metadataDirectory | Out-Null
    # Verify the engine AND image store before a demo reset changes any preset files.
    foreach ($dockerCheckArguments in @(@('info', '--format', '{{.ServerVersion}}'), @('image', 'ls', '--quiet'))) {
        $checkOutput = Join-Path $metadataDirectory 'docker-preflight.log'
        $checkError = Join-Path $metadataDirectory 'docker-preflight-errors.log'
        $engineCheck = Start-Process -FilePath 'docker' -ArgumentList $dockerCheckArguments -WindowStyle Hidden -PassThru -RedirectStandardOutput $checkOutput -RedirectStandardError $checkError
        if (-not $engineCheck.WaitForExit(15000)) {
            Stop-Process -Id $engineCheck.Id -Force -ErrorAction SilentlyContinue
            throw 'Docker Desktop did not respond within 15 seconds. Restart Docker Desktop and retry. Demo files have not been reset.'
        }
        if ($engineCheck.ExitCode -ne 0) {
            $dockerFailure = (Get-Content -LiteralPath $checkError -Raw).Trim()
            throw ('Docker Desktop Linux engine or image store is unavailable. Restart Docker Desktop and retry. Demo files have not been reset. Details: ' + $dockerFailure)
        }
    }
    $pythonExecutable = Join-Path $PSScriptRoot '.venv/Scripts/python.exe'
    if (-not (Test-Path -LiteralPath $pythonExecutable)) {
        $pythonCommand = Get-Command python -ErrorAction SilentlyContinue
        $pythonExecutable = if ($pythonCommand) { $pythonCommand.Source } else { $null }
    }
    if ($Demo) {
        if ($env:OS -ne 'Windows_NT') { throw 'The demo launcher currently requires Windows.' }
        if (-not $pythonExecutable) { throw 'Python is required to create the demo dataset.' }
        $demoInbox = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Mollusc demo'
        $demoWork = Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'Work/Mollusc demo'
        $demoPersonal = Join-Path $env:USERPROFILE 'Downloads/Mollusc demo'
        $env:MOLLUSC_LIBRARY_DIR = Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'Mollusc/.demo/library'
        $env:MOLLUSC_LIBRARY_ROOT = $env:MOLLUSC_LIBRARY_DIR
        $seedArguments = @((Join-Path $PSScriptRoot 'backend/seed_demo.py'), '--notes-directory', $demoInbox, '--work-directory', $demoWork, '--personal-directory', $demoPersonal, '--library-directory', $env:MOLLUSC_LIBRARY_DIR, '--state-file', (Join-Path $metadataDirectory 'demo-seed.json'))
        if ($ResetDemo) { $seedArguments += '--reset' }
        & $pythonExecutable @seedArguments
        if ($LASTEXITCODE -ne 0) { throw 'Could not create the Manav demonstration files.' }
        $demoSeed = Get-Content -LiteralPath (Join-Path $metadataDirectory 'demo-seed.json') -Raw | ConvertFrom-Json
        $env:MOLLUSC_LIBRARY_DIR = $demoSeed.libraryDirectory
        $env:MOLLUSC_LIBRARY_ROOT = $demoSeed.libraryDirectory
        if ($ResetDemo -or ([DateTimeOffset]$demoSeed.createdAt).UtcDateTime -gt [DateTime]::UtcNow.AddMinutes(-1)) {
            foreach ($demoFile in $demoSeed.files | Where-Object { $_.path -notlike ($demoSeed.libraryDirectory + '*') }) {
                if (Test-Path -LiteralPath $demoFile.path) { [System.IO.File]::SetCreationTimeUtc($demoFile.path, ([DateTimeOffset]$demoSeed.createdAt).UtcDateTime) }
            }
        }
    }
    $composeArguments = @('-f', 'docker-compose.yml')
    $gpuAvailable = $false
    $nvidiaCommand = Get-Command nvidia-smi -ErrorAction SilentlyContinue
    if (-not $Cpu -and $nvidiaCommand) {
        $gpuNames = & $nvidiaCommand.Source --query-gpu=name --format=csv,noheader 2>$null
        $gpuAvailable = $LASTEXITCODE -eq 0 -and !!$gpuNames
    }
    if ($gpuAvailable) {
        $composeArguments += @('-f', 'docker-compose.gpu.yml')
        Write-Host 'Starting Ollama with NVIDIA GPU access.'
    }
    else {
        Write-Warning 'Starting Ollama on CPU. Document inference may take several minutes per file.'
    }
    if ($Samples) {
        # Docker bind mounts omit Windows birth times; preserve them for relative appointments.
        $creationDates = @{}
        foreach ($sampleMount in @(@('sample-data/files', '/sample-data'), @('sample-data/distributed files', '/distributed-data'))) {
            $sampleRoot = Join-Path $PSScriptRoot $sampleMount[0]
            if (Test-Path -LiteralPath $sampleRoot) {
                Get-ChildItem -LiteralPath $sampleRoot -File -Recurse | ForEach-Object {
                    $relativeName = $_.FullName.Substring($sampleRoot.Length).Replace('\', '/')
                    $creationDates[$sampleMount[1] + $relativeName] = ([DateTimeOffset]$_.CreationTimeUtc).ToUnixTimeSeconds()
                }
            }
        }
        $creationDates | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $PSScriptRoot 'sample-data/.creation-times.json') -Encoding utf8
        $composeArguments += @('-f', 'docker-compose.samples.yml')
    }
    elseif ($env:OS -eq 'Windows_NT') {
        $metadataDirectory = Join-Path $PSScriptRoot '.mollusc'
        New-Item -ItemType Directory -Force -Path $metadataDirectory | Out-Null
        $manifestPath = Join-Path $metadataDirectory 'host-discovery.json'
        $pythonExecutable = Join-Path $PSScriptRoot '.venv/Scripts/python.exe'
        if (-not (Test-Path -LiteralPath $pythonExecutable)) {
            $pythonCommand = Get-Command python -ErrorAction SilentlyContinue
            $pythonExecutable = if ($pythonCommand) { $pythonCommand.Source } else { $null }
        }
        if ($pythonExecutable) {
            $baseConfiguration = (& docker compose -f docker-compose.yml config --format json | ConvertFrom-Json)
            if ($LASTEXITCODE -ne 0) { throw 'Could not resolve Docker settings.' }
            $exportMount = @($baseConfiguration.services.backend.volumes | Where-Object { $_.target -eq '/exports' })[0]
            $profileMount = @($baseConfiguration.services.backend.volumes | Where-Object { $_.target -eq '/host' })[0]
            & $pythonExecutable (Join-Path $PSScriptRoot 'backend/export_host_sources.py') --output $manifestPath --export-directory $exportMount.source --profile-directory $profileMount.source
            if ($LASTEXITCODE -ne 0) { throw 'Could not prepare host drive and application history metadata.' }
        }
        else {
            $driveRoots = @([System.IO.DriveInfo]::GetDrives() | Where-Object { $_.IsReady -and $_.DriveType -in @('Fixed', 'Removable') } | ForEach-Object {
                @{hostPath=$_.RootDirectory.FullName; containerPath=('/drives/' + $_.Name.Substring(0,1))}
            })
            @{roots=$driveRoots; files=@(); excludedPaths=@(); warnings=@('Application history is unavailable: install Python or use the native backend.')} | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $manifestPath -Encoding utf8
        }
        $hostManifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
        $driveVolumes = @($hostManifest.roots | ForEach-Object { @{type='bind'; source=$_.hostPath; target=$_.containerPath; read_only=$true} })
        $driveVolumes += @{type='bind'; source=$metadataDirectory; target='/host-discovery'; read_only=$true}
        $libraryDirectory = if ($env:MOLLUSC_LIBRARY_DIR) { $env:MOLLUSC_LIBRARY_DIR } else { Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'Mollusc' }
        New-Item -ItemType Directory -Force -Path $libraryDirectory | Out-Null
        $driveVolumes += @{type='bind'; source=$libraryDirectory; target='/library'; read_only=$false}
        $hostOverride = @{services=@{backend=@{environment=@{MOLLUSC_HISTORY_MANIFEST='/host-discovery/host-discovery.json'}; volumes=$driveVolumes}}}
        if ($Demo) {
            function ConvertTo-DemoContainerPath([string]$localPath) {
                $resolvedPath = [System.IO.Path]::GetFullPath($localPath)
                $mount = @($hostManifest.roots | Where-Object { $resolvedPath.StartsWith($_.hostPath, [StringComparison]::OrdinalIgnoreCase) })[0]
                if (-not $mount) { throw ('No drive mount is available for demo path: ' + $resolvedPath) }
                return $mount.containerPath + '/' + $resolvedPath.Substring($mount.hostPath.Length).Replace('\', '/')
            }
            $demoRoots = @($demoSeed.scanDirectories)
            $hostOverride.services.backend.environment.MOLLUSC_DOCUMENT_ROOTS = (@($demoRoots | ForEach-Object { ConvertTo-DemoContainerPath $_ }) -join ':')
            $demoCreationDates = @{}
            foreach ($demoRoot in $demoRoots) {
                Get-ChildItem -LiteralPath $demoRoot -File -Recurse | ForEach-Object {
                    $demoCreationDates[(ConvertTo-DemoContainerPath $_.FullName)] = ([DateTimeOffset]$_.CreationTimeUtc).ToUnixTimeSeconds()
                }
            }
            $demoCreationDates | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $metadataDirectory 'demo-creation-times.json') -Encoding utf8
            $hostOverride.services.backend.environment.MOLLUSC_CREATION_METADATA = '/host-discovery/demo-creation-times.json'
            $demoStateName = if ($demoSeed.runId) { 'manav-demo-' + $demoSeed.runId } else { 'manav-demo' }
            $hostOverride.services.backend.environment.MOLLUSC_STATE_DIR = '/state/' + $demoStateName
        }
        $hostOverridePath = Join-Path $metadataDirectory 'docker-compose.host.json'
        $hostOverride | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $hostOverridePath -Encoding utf8
        $composeArguments += @('-f', $hostOverridePath)
        Write-Host ('Including ' + @($hostManifest.roots).Count + ' local drives (read-only) and recent-document history.')
    }
    & docker compose @composeArguments up -d --build
    if ($LASTEXITCODE -ne 0) {
        throw 'Docker Compose failed; see the Docker error above. HTTP 500 or dockerDesktopLinuxEngine errors indicate a Docker Desktop engine/image-store problem, not evidence of a GPU problem. Restart Docker Desktop and retry with -Demo to resume the prepared run.'
    }
    if ($IsWindows -or $env:OS -eq 'Windows_NT') {
        if (-not $Samples -and $pythonExecutable) {
            $helperListener = Get-NetTCPConnection -LocalPort 8178 -State Listen -ErrorAction SilentlyContinue
            $helperLibraryFile = Join-Path $metadataDirectory 'file-helper-library.txt'
            $helperLibrary = if (Test-Path -LiteralPath $helperLibraryFile) { (Get-Content -LiteralPath $helperLibraryFile -Raw).Trim() } else { '' }
            if ($helperListener -and $helperLibrary -ne $libraryDirectory) {
                $helperProcess = Get-CimInstance Win32_Process -Filter ('ProcessId = ' + @($helperListener)[0].OwningProcess)
                if ($helperProcess.CommandLine -like '*app.host_file_manager:app*') {
                    Stop-Process -Id $helperProcess.ProcessId -Force
                    $helperListener = $null
                }
                else { Write-Warning 'Port 8178 belongs to another process; the file helper could not switch libraries.' }
            }
            if (-not $helperListener) {
                $env:MOLLUSC_LIBRARY_ROOT = $libraryDirectory
                $helperArguments = @('-m', 'uvicorn', 'app.host_file_manager:app', '--app-dir', ('"' + (Join-Path $PSScriptRoot 'backend') + '"'), '--host', '127.0.0.1', '--port', '8178')
                Start-Process -FilePath $pythonExecutable -ArgumentList $helperArguments -WindowStyle Hidden -RedirectStandardOutput (Join-Path $metadataDirectory 'file-helper.log') -RedirectStandardError (Join-Path $metadataDirectory 'file-helper-errors.log') | Out-Null
                Set-Content -LiteralPath $helperLibraryFile -Value $libraryDirectory -Encoding utf8
                Write-Host 'Started the local file helper for reviewed cleanup and library retention.'
            }
        }
    }
}
finally {
    $env:MOLLUSC_LIBRARY_DIR = $previousLibraryDirectory
    $env:MOLLUSC_LIBRARY_ROOT = $previousLibraryRoot
    Pop-Location
}
