# Run as the intended Windows user, without elevation. No UI or auto-launch.
[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
if ($env:OS -ne 'Windows_NT' -or ![Environment]::Is64BitOperatingSystem) {
    throw 'NeoSwarm requires 64-bit Windows.'
}
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$ProgressPreference = 'SilentlyContinue'
$repo = 'BeyondRandom/NeoSwarm'
$release = Invoke-RestMethod "https://api.github.com/repos/$repo/releases/latest"
if ($release.tag_name -notmatch '^v\d+\.\d+\.\d+$') { throw 'Unexpected release tag.' }
$name = 'NeoSwarm-Windows-x64.exe'
$asset = $release.assets | Where-Object { $_.name -eq $name }
if (!$asset) { throw 'Missing Windows installer.' }
$base = "https://github.com/$repo/releases/download/$($release.tag_name)"
$dir = Join-Path ([IO.Path]::GetTempPath()) ('NeoSwarm-' + [guid]::NewGuid())
New-Item -ItemType Directory -Path $dir | Out-Null
$exe = Join-Path $dir $name
$sums = Join-Path $dir 'SHA256SUMS.txt'
try {
    Invoke-WebRequest -UseBasicParsing "$base/SHA256SUMS.txt" -OutFile $sums
    $match = Select-String -LiteralPath $sums -Pattern '^([a-fA-F0-9]{64})  NeoSwarm-Windows-x64\.exe$'
    if (@($match).Count -ne 1) { throw 'Missing or ambiguous checksum.' }
    Invoke-WebRequest -UseBasicParsing "$base/$name" -OutFile $exe
    $hash = (Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash
    if ($hash -ne $match.Matches[0].Groups[1].Value -or ($asset.digest -and $asset.digest -ne "sha256:$hash")) {
        throw 'Installer checksum mismatch. Nothing was run.'
    }
    $setup = Start-Process -FilePath $exe -ArgumentList '/S' -WindowStyle Hidden -Wait -PassThru
    if ($setup.ExitCode -ne 0) { throw "Setup failed ($($setup.ExitCode))." }
    $app = Join-Path $env:LOCALAPPDATA 'Programs\NeoSwarm'
    $version = [version](Get-Item -LiteralPath "$app\NeoSwarm.exe").VersionInfo.ProductVersion
    if ('v' + $version.ToString(3) -ne $release.tag_name) { throw 'Installed version mismatch.' }
    Write-Output "Installed NeoSwarm $($release.tag_name)."
    & powershell.exe -NonInteractive -NoProfile -ExecutionPolicy Bypass -File "$app\resources\integrations\Install-Codex.ps1" -CheckOnly
    exit $LASTEXITCODE
} finally {
    Remove-Item -LiteralPath $exe,$sums -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $dir -ErrorAction SilentlyContinue
}
