if (-not (Test-Path "package.json")) {
  Write-Host "Please run this script inside D:\games\disorder (where package.json is)." -ForegroundColor Red
  return
}

$root = (Resolve-Path ".").Path.TrimEnd('\')
$tmp  = Join-Path $env:TEMP "disorder-ui-audit"
$zip  = Join-Path $root "disorder-ui-audit.zip"

if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
if (Test-Path $zip) { Remove-Item $zip -Force }
New-Item -ItemType Directory -Path $tmp | Out-Null

$files = New-Object 'System.Collections.Generic.HashSet[string]'
function Add-RelFile([string]$fullPath) {
  if ($fullPath -and (Test-Path $fullPath -PathType Leaf)) {
    [void]$files.Add((Resolve-Path $fullPath).Path)
  }
}

$fixed = @(
  "index.html",
  "package.json",
  "capacitor.config.json",
  "capacitor.config.ts",
  "src\App.tsx",
  "src\index.css",
  "src\App.css",
  "src\utils\nativeBridge.ts",
  "android\variables.gradle",
  "android\app\build.gradle",
  "android\app\src\main\AndroidManifest.xml",
  "android\app\src\main\res\layout\activity_main.xml"
)
foreach ($p in $fixed) { Add-RelFile (Join-Path $root $p) }

if (Test-Path (Join-Path $root "src\styles")) {
  Get-ChildItem -Path (Join-Path $root "src\styles") -Recurse -File | ForEach-Object { Add-RelFile $_.FullName }
}
if (Test-Path (Join-Path $root "android\app\src\main\res")) {
  Get-ChildItem -Path (Join-Path $root "android\app\src\main\res") -Recurse -File -Filter "*style*.xml" | ForEach-Object { Add-RelFile $_.FullName }
}
if (Test-Path (Join-Path $root "android\app\src\main\java")) {
  Get-ChildItem -Path (Join-Path $root "android\app\src\main\java") -Recurse -File -Include *.java,*.kt | ForEach-Object { Add-RelFile $_.FullName }
}

if (Test-Path (Join-Path $root "src")) {
  $srcFiles = Get-ChildItem -Path (Join-Path $root "src") -Recurse -File -Include *.tsx,*.ts,*.css
  foreach ($f in $srcFiles) {
    if ($f.Name -match '(?i)(top|header|hud|nav|bottom|footer|action|bar|pager|turn|market|law|layout|shell|status|native|theme)') {
      Add-RelFile $f.FullName
    }
  }
  $srcFiles | Select-String -Pattern 'Pager|\+1 Day|safe-area|StatusBar|overlaysWebView|MobileBottomNav|TopBar' -List -ErrorAction SilentlyContinue | ForEach-Object {
    Add-RelFile $_.Path
  }
}

foreach ($full in $files) {
  $rel  = $full.Substring($root.Length).TrimStart('\')
  $dest = Join-Path $tmp $rel
  $dir  = Split-Path $dest -Parent
  if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
  Copy-Item $full $dest -Force
}

if (Test-Path (Join-Path $root "src")) {
  Get-ChildItem -Path (Join-Path $root "src") -Recurse -File |
    ForEach-Object { $_.FullName.Substring($root.Length).TrimStart('\') } |
    Set-Content -Path (Join-Path $tmp "FILE_TREE.txt") -Encoding UTF8
}

Compress-Archive -Path (Join-Path $tmp "*") -DestinationPath $zip -Force
Remove-Item $tmp -Recurse -Force

Write-Host ("Done! Created zip with " + $files.Count + " files: " + $zip) -ForegroundColor Green
explorer.exe "/select,$zip"