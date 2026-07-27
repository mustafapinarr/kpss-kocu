# Tum sekmelerin ekran goruntusunu alir (gelistirme amacli).
# Onkosul: serve.ps1 ile sunucu ayakta olmali.
param([int]$Port = 8123, [int]$W = 520, [int]$H = 1700)

$brave = "C:\Program Files\BraveSoftware\Brave-Browser\Application\brave.exe"
$root = Split-Path $PSScriptRoot -Parent
$dir = Join-Path $root "_shots"
New-Item -ItemType Directory -Force -Path $dir | Out-Null

foreach ($tab in @('bugun', 'plan', 'dersler', 'deneme', 'ayarlar')) {
  $hash = if ($tab -eq 'bugun') { '' } else { "#$tab" }
  $out = Join-Path $dir "$tab.png"
  & $brave --headless=new --disable-gpu --no-sandbox --hide-scrollbars `
    --window-size=$W,$H --virtual-time-budget=9000 --screenshot="$out" `
    "http://127.0.0.1:$Port/index.html$hash" 2>&1 | Out-Null
  Write-Host "$tab -> $out"
}
