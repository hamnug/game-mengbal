# Mengizinkan HP di Wi-Fi yang sama membuka MENGBAL (port 4173). Jalankan sebagai Administrator.
# Batalkan dengan: izinkan-hp.ps1 -Batal
param([switch]$Batal)
$ErrorActionPreference = 'Stop'
$name = 'MENGBAL untuk HP'
try {
  $net = Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway } | Select-Object -First 1
  if (-not $net) { throw 'Tidak ada jaringan yang tersambung.' }
  Get-NetFirewallRule -DisplayName $name -ErrorAction SilentlyContinue | Remove-NetFirewallRule
  if ($Batal) {
    Set-NetConnectionProfile -InterfaceIndex $net.InterfaceIndex -NetworkCategory Public
    Write-Host 'Izin dicabut. Jaringan ini kembali berstatus Public.'
  } else {
    Set-NetConnectionProfile -InterfaceIndex $net.InterfaceIndex -NetworkCategory Private
    New-NetFirewallRule -DisplayName $name -Direction Inbound -Action Allow -Protocol TCP -LocalPort 4173 -Profile Private -RemoteAddress LocalSubnet | Out-Null
    Write-Host "Selesai. Jalankan 'npm run hp', lalu buka di HP: http://$($net.IPv4Address[0].IPAddress):4173"
  }
} catch { Write-Host "Gagal: $($_.Exception.Message)" }
Read-Host 'Tekan Enter untuk menutup'
