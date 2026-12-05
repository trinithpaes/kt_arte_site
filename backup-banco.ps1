# Faz backup seguro do banco PostgreSQL da KT.artes em .\backups\
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$envFile = Join-Path $root "backend\.env"
$backupDir = Join-Path $root "backups"

if (-not (Test-Path $envFile)) {
    Write-Error "Arquivo backend\.env nao encontrado."
    exit 1
}

$vars = @{}
Get-Content $envFile | ForEach-Object {
    $line = $_.Trim()
    if ($line -and -not $line.StartsWith("#") -and $line.Contains("=")) {
        $parts = $line.Split("=", 2)
        $vars[$parts[0].Trim()] = $parts[1].Trim()
    }
}

$pgDump = Get-Command pg_dump -ErrorAction SilentlyContinue
if (-not $pgDump) {
    $candidates = Get-ChildItem "C:\Program Files\PostgreSQL\*\bin\pg_dump.exe" -ErrorAction SilentlyContinue | Sort-Object FullName -Descending
    if ($candidates) {
        $pgDumpPath = $candidates[0].FullName
    } else {
        Write-Error "pg_dump.exe nao encontrado. Verifique a instalacao do PostgreSQL."
        exit 1
    }
} else {
    $pgDumpPath = $pgDump.Source
}

New-Item -ItemType Directory -Force -Path $backupDir | Out-Null
$timestamp = Get-Date -Format "yyyy-MM-dd_HH-mm-ss"
$outFile = Join-Path $backupDir "kt_artes_$timestamp.sql"

$env:PGPASSWORD = $vars["DB_PASSWORD"]
try {
    & $pgDumpPath -h $vars["DB_HOST"] -p $vars["DB_PORT"] -U $vars["DB_USER"] -d $vars["DB_NAME"] -f $outFile
    if ($LASTEXITCODE -eq 0) {
        $sizeKB = [math]::Round((Get-Item $outFile).Length / 1KB, 1)
        Write-Host "Backup criado com sucesso: $outFile ($sizeKB KB)" -ForegroundColor Green
    } else {
        Write-Error "Falha ao executar pg_dump (exit code $LASTEXITCODE)."
        exit 1
    }
} finally {
    Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
}
