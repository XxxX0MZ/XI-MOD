# XI MOD - rebuild the Windows launcher with .NET Framework 4.x csc.exe
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$csc = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $csc)) { throw "csc.exe not found: $csc (Windows + .NET Framework 4.x required)" }
$src = Join-Path $root 'launcher\ViceModLauncher.cs'
$out = Join-Path $root 'XI MOD.exe'
$wv = Join-Path $root 'runtime\webview2'
$ico = Join-Path $root 'public\favicon.ico'
foreach ($dll in @('Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll')) {
  if (-not (Test-Path (Join-Path $wv $dll))) { throw "WebView2 SDK missing: runtime\webview2\$dll" }
}
if (-not (Test-Path $ico)) { throw "app icon missing: $ico" }
Push-Location $root
try {
  $cscArgs = @('/nologo', '/target:winexe', '/optimize+',
    '/r:System.Windows.Forms.dll', '/r:System.Drawing.dll',
    "/r:$(Join-Path $wv 'Microsoft.Web.WebView2.Core.dll')",
    "/r:$(Join-Path $wv 'Microsoft.Web.WebView2.WinForms.dll')",
    "/win32icon:$ico",
    "/out:$out", $src)
  & $csc @cscArgs
  if ($LASTEXITCODE -ne 0) { throw "launcher build failed (exit $LASTEXITCODE)" }
  Write-Host "built: $out"
} finally { Pop-Location }