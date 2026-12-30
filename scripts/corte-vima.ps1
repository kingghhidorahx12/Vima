# Informe privado. Usa la sesión SSH de Railway sin descargar credenciales del servicio.
[CmdletBinding()]
param([switch]$SinAbrir)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$railway = (Get-Command railway.cmd -ErrorAction Stop).Source
$project = 'ccb266b6-8ede-4fc1-911f-95d23d5cf79f'
$service = 'd17b5fe0-2aca-4d14-8382-76542b72f879'
$folder = Join-Path $env:LOCALAPPDATA 'Vima\Informes'
[void][System.IO.Directory]::CreateDirectory($folder)
$destination = Join-Path $folder ('Corte-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff') + '.html')
$ready = Invoke-RestMethod -Uri 'https://vima-gateway-product-production.up.railway.app/ready' -TimeoutSec 45
if ($ready.status -ne 'ready') { throw 'Vima no está disponible.' }
$report = & $railway ssh -p $project -s $service -e production node scripts/driver-admin.cjs operations |
    Where-Object { $_ -match '^\{"generatedAt"' }
if ($LASTEXITCODE -ne 0 -or @($report).Count -ne 1) { throw 'No se obtuvo el corte del Gateway.' }
$report | node (Join-Path $root 'scripts/operations-report.cjs') $destination
if ($LASTEXITCODE -ne 0) { throw 'No se pudo verificar el informe.' }
Write-Output $destination
if (-not $SinAbrir) { Invoke-Item -LiteralPath $destination }
