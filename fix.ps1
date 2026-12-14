$p = "src\components\TopBar.tsx"
$raw = Get-Content $p -Raw
$lines = $raw -split "`r?`n"
if ($lines[733].Trim() -eq "</div>") {
  $list = [System.Collections.Generic.List[string]]$lines
  $list.RemoveAt(733)
  $fixed = $list -join "`n"
  $marker = "          {/* Row 2: 3-Column Financial Ticker (Dirty | Clean | Debt/NetWorth) */}"
  $idx = $fixed.IndexOf($marker)
  if ($idx -ge 0) {
    $fixed = $fixed.Insert($idx, "        </div>`n`n")
  }
  [System.IO.File]::WriteAllText((Resolve-Path $p), $fixed, [System.Text.UTF8Encoding]::new($false))
}
