# KPSS Kocu - yerel sunucu
# Kullanim: sag tik -> "PowerShell ile calistir"  (veya: powershell -ExecutionPolicy Bypass -File serve.ps1)
# Ayni wifi'deki telefondan asagida yazan adresi tarayiciya yazip acabilirsin.

$port = 8123
Set-Location -Path $PSScriptRoot

$ips = Get-NetIPAddress -AddressFamily IPv4 |
  Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } |
  Select-Object -ExpandProperty IPAddress

Write-Host ''
Write-Host '  KPSS Ortaogretim Kocu - yerel sunucu' -ForegroundColor Cyan
Write-Host '  ------------------------------------' -ForegroundColor DarkGray
Write-Host "  Bu bilgisayardan : http://localhost:$port" -ForegroundColor White
foreach ($ip in $ips) {
  Write-Host "  Telefondan       : http://$ip`:$port" -ForegroundColor Green
}
Write-Host ''
Write-Host '  Telefon ve bilgisayar ayni wifi agina bagli olmali.' -ForegroundColor DarkGray
Write-Host '  Kapatmak icin bu pencerede Ctrl+C.' -ForegroundColor DarkGray
Write-Host ''

# Windows Guvenlik Duvari ilk seferde izin isteyebilir -> "Ozel aglar" secenegine izin ver.
python -m http.server $port --bind 0.0.0.0
