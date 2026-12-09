# Inicia o Backend (FastAPI) e o Frontend (Next.js) da KT.artes em janelas separadas
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$shellExe = if (Get-Command pwsh -ErrorAction SilentlyContinue) { "pwsh" } else { "powershell.exe" }

Write-Host "Iniciando Backend FastAPI (http://127.0.0.1:8000)..." -ForegroundColor Cyan
Start-Process $shellExe -ArgumentList "-NoExit", "-Command", "Set-Location '$root\backend'; .\.venv\Scripts\uvicorn.exe app.main:app --reload --host 127.0.0.1 --port 8000"

Write-Host "Iniciando Frontend Next.js (http://localhost:3000)..." -ForegroundColor Green
Start-Process $shellExe -ArgumentList "-NoExit", "-Command", "Set-Location '$root\frontend'; npm run dev"

Write-Host ""
Write-Host "KT.artes em execucao!" -ForegroundColor Yellow
Write-Host "  Loja Virtual:  http://localhost:3000"
Write-Host "  Painel Admin:  http://localhost:3000/admin"
Write-Host "  API Swagger:   http://localhost:8000/docs"
