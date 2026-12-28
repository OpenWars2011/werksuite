# Nur für GitHub: installiert das Paket auf dem Bau-Computer und startet Programme wie aus dem Startmenü
$ErrorActionPreference = 'Stop'
reg add HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\AppModelUnlock /t REG_DWORD /f /v AllowDevelopmentWithoutDevLicense /d 1 | Out-Null
Add-AppxPackage -Register "$PSScriptRoot\dist\paket\AppxManifest.xml"
$k = Get-Content "$PSScriptRoot\store.json" -Raw -Encoding UTF8 | ConvertFrom-Json
$p = Get-AppxPackage -Name $k.name; if (-not $p) { throw 'Paket nicht installiert' }
$ids = @((Get-AppxPackageManifest $p).Package.Applications.Application | ForEach-Object { $_.Id }); "Installiert: $($p.PackageFullName), $($ids.Count) Programme"
if ($ids.Count -ne 25) { throw 'Es fehlen Programme' }
$gut = $true
foreach ($n in 'WerkSuite', 'PDFWerk', 'TextWerk', 'SpielWerk') {
  Start-Process explorer.exe "shell:AppsFolder\$($p.PackageFamilyName)!$n"; $da = $false
  foreach ($i in 1..60) { Start-Sleep -Milliseconds 500; $t = @(Get-Process WerkSuite -ErrorAction SilentlyContinue | ForEach-Object { $_.MainWindowTitle }) -join '|'; if ($t -match $n) { $da = $true; break } }
  "$(if ($da) {'ok    '} else {'FEHLER'}) $n  [$t]"; if (-not $da) { $gut = $false }
  Get-Process WerkSuite -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 2
}
Remove-AppxPackage $p.PackageFullName
if (-not $gut) { exit 1 }
