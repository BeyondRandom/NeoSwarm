param([string]$Electron, [switch]$Remove, [switch]$CheckOnly)
$codexCommand = Get-Command codex.exe -ErrorAction SilentlyContinue
$codex = if ($env:NEOSWARM_CODEX) { $env:NEOSWARM_CODEX } else { $codexCommand.Source }
if (!$codex) {
    $desktop = Get-AppxPackage -Name OpenAI.Codex -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($desktop.InstallLocation) {
        $desktopBinary = Join-Path $desktop.InstallLocation 'app/resources/codex.exe'
        if (Test-Path -LiteralPath $desktopBinary) { $codex = $desktopBinary }
    }
}
$codexRoot = if ($env:CODEX_HOME) { $env:CODEX_HOME } else { Join-Path ([Environment]::GetFolderPath('UserProfile')) '.codex' }
$skill = Join-Path $codexRoot 'skills/neoswarm'
$marker = Join-Path $skill '.neoswarm-installer'
$skillSource = Join-Path $PSScriptRoot 'skills/neoswarm/SKILL.md'
if (!(Test-Path -LiteralPath $skillSource)) {
    $skillSource = Join-Path $PSScriptRoot '../.agents/skills/neoswarm/SKILL.md'
}
$bridge = Join-Path $PSScriptRoot 'mcp.cjs'
if ($CheckOnly) {
    if (!$codex -or !(Test-Path -LiteralPath $codex)) { Write-Output 'Codex executable unavailable'; exit 2 }
    if (!$Electron) { $Electron = Join-Path $PSScriptRoot '../../NeoSwarm.exe' }
    $env:ELECTRON_RUN_AS_NODE = '1'
    $env:NEOSWARM_CODEX = $codex
    # Use the bundled runtime. Only return a status, never thread contents.
    $check = Start-Process -FilePath $Electron -ArgumentList ('"' + (Join-Path $PSScriptRoot 'check.cjs') + '"') -WindowStyle Hidden -Wait -PassThru
    if ($check.ExitCode -ne 0) { Write-Output 'Codex observer unavailable'; exit 3 }
    $config = & $codex mcp get neoswarm --json 2>$null | ConvertFrom-Json -ErrorAction SilentlyContinue
    if (!($config.transport.args -contains $bridge) -or $config.enabled -eq $false -or !(Test-Path -LiteralPath (Join-Path $skill 'SKILL.md'))) {
        Write-Output 'Observer ready. Check the optional MCP entry and skill.'; exit 4
    }
    Write-Output 'Codex observer, MCP and skill ready.'; exit 0
}
if ($Remove) {
    if (Test-Path -LiteralPath $marker) {
        Remove-Item -LiteralPath (Join-Path $skill 'SKILL.md'),$marker -ErrorAction SilentlyContinue
    }
    if ($codex) {
        $config = & $codex mcp get neoswarm --json 2>$null | ConvertFrom-Json -ErrorAction SilentlyContinue
        if ($config.transport.args -contains $bridge) { & $codex mcp remove neoswarm }
    }
    return
}
$skillFile = Join-Path $skill 'SKILL.md'
if (!(Test-Path -LiteralPath $skillFile) -or (Test-Path -LiteralPath $marker)) {
    New-Item -ItemType Directory -Path $skill -Force | Out-Null
    Copy-Item -LiteralPath $skillSource -Destination $skillFile -ErrorAction Stop
    Set-Content -LiteralPath $marker -Value 'NeoSwarm'
}
if (!$codex) { Write-Output 'Codex unavailable. Install Codex and run setup again.'; exit 2 }
$config = & $codex mcp get neoswarm --json 2>$null | ConvertFrom-Json -ErrorAction SilentlyContinue
if ($config) { Write-Output 'An existing neoswarm MCP entry was preserved.'; return }
if (!$Electron -and (Test-Path -LiteralPath (Join-Path $PSScriptRoot '../../NeoSwarm.exe'))) { $Electron = (Resolve-Path (Join-Path $PSScriptRoot '../../NeoSwarm.exe')).Path }
if ($Electron) {
    & $codex mcp add neoswarm --env ELECTRON_RUN_AS_NODE=1 -- $Electron $bridge
} else {
    $node = Get-Command node.exe -ErrorAction Stop
    & $codex mcp add neoswarm -- $node.Source $bridge
}
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
