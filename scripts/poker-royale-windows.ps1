#requires -Version 5.1
# Poker Royale: isolated Windows launcher, Node + Python + Cloudflare Quick Tunnel
param([ValidateSet("publico","local")][string]$Modo="local",[switch]$Recompilar)
$ErrorActionPreference="Stop"
$root=(Resolve-Path (Join-Path $PSScriptRoot "..")).Path
Push-Location $root
$serverProcess=$null
try {
  Write-Host "POKER ROYALE - PC + CLOUDFLARE" -ForegroundColor Yellow
  if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    throw "Instale Node.js 24+: https://nodejs.org/"
  }
  $nodeVersion=[version]((& node -p "process.versions.node").Trim())
  if($nodeVersion.Major -lt 24){throw "Node.js 24+ necessario. Atual: $nodeVersion"}
  $pythonOk=$false
  foreach($candidate in @("py","python")){
    if(Get-Command $candidate -ErrorAction SilentlyContinue){
      try {
        if($candidate -eq "py"){& py -3 -c "import sys;sys.exit(sys.version_info < (3,11))" 2>$null}
        else {& python -c "import sys;sys.exit(sys.version_info < (3,11))" 2>$null}
        if($LASTEXITCODE -eq 0){$pythonOk=$true;break}
      } catch {}
    }
  }
  if(-not $pythonOk){throw "Instale Python 3.11+: https://www.python.org/"}
  $env:HOST="127.0.0.1"
  $env:PORT="4190"
  $dataDir=Join-Path $root "data"
  New-Item -ItemType Directory -Force -Path $dataDir | Out-Null
  # Unique local database; existing remote PostgreSQL takes priority if DATABASE_URL
  # is configured inside this repository's private .env.
  if(-not $env:DATA_FILE){$env:DATA_FILE=Join-Path $dataDir "poker-royale-pc.sqlite"}
  if(-not (Test-Path (Join-Path $root "node_modules"))){
    Write-Host "Instalando dependencias..." -ForegroundColor Cyan
    & npm.cmd ci
    if($LASTEXITCODE -ne 0){throw "npm ci falhou"}
    $Recompilar=$true
  }
  # Rebuild only when source/configuration changes; avoid expensive recompiles
  # on every launch while still rejecting a stale dist from an older ZIP.
  $tracked=@("src","public","server","index.html","package.json","package-lock.json","vite.config.ts","tsconfig.json","bundle.mjs")
  $items=foreach($entry in $tracked){
    $p=Join-Path $root $entry
    if(Test-Path $p -PathType Leaf){Get-Item $p}
    elseif(Test-Path $p -PathType Container){Get-ChildItem $p -File -Recurse}
  }
  $latestSource=($items | Measure-Object LastWriteTimeUtc -Maximum).Maximum
  $builtFile=Join-Path $root "dist/index.html"
  $needsBuild=$Recompilar -or -not (Test-Path $builtFile)
  if(-not $needsBuild){
    $needsBuild=((Get-Item $builtFile).LastWriteTimeUtc -lt $latestSource)
  }
  if($needsBuild){
    Write-Host "Compilando a versao atual (sem reutilizar dist antigo)..." -ForegroundColor Cyan
    & npm.cmd run build
    if($LASTEXITCODE -ne 0){throw "npm run build falhou"}
  }
  $busy=$false
  try {
    $check=Invoke-RestMethod -Uri "http://127.0.0.1:4190/health" -TimeoutSec 2
    if($check.ok){$busy=$true}
  } catch {}
  if($busy){throw "Porta 4190 ja ocupada: encerre a instancia ANTERIOR do Poker Royale"}
  $logDir=Join-Path $root "data/logs"
  New-Item -ItemType Directory -Force -Path $logDir | Out-Null
  $stdout=Join-Path $logDir "poker-royale-servidor.log"
  $stderr=Join-Path $logDir "poker-royale-erros.log"
  # Capture startup failures instead of hiding the root cause in another window.
  $serverProcess=Start-Process -FilePath (Get-Command node).Source -ArgumentList @("server/start.mjs") -WorkingDirectory $root -PassThru -RedirectStandardOutput $stdout -RedirectStandardError $stderr
  $healthy=$false
  for($i=0;$i -lt 35;$i++){
    Start-Sleep -Milliseconds 700
    if($serverProcess.HasExited){
      Write-Host "ERRO REAL DO SERVIDOR:" -ForegroundColor Red
      if(Test-Path $stderr){Get-Content $stderr -Tail 45 | Write-Host}
      if(Test-Path $stdout){Get-Content $stdout -Tail 25 | Write-Host}
      throw "Servidor encerrou ao iniciar. Logs em data/logs/"
    }
    try {
      $res=Invoke-RestMethod -Uri "http://127.0.0.1:4190/health" -TimeoutSec 2
      if($res.ok -and $res.active){$healthy=$true;break}
    } catch {}
  }
  if(-not $healthy){
    Write-Host "LOG DE ERROS DO SERVIDOR:" -ForegroundColor Red
    if(Test-Path $stderr){Get-Content $stderr -Tail 45 | Write-Host}
    if(Test-Path $stdout){Get-Content $stdout -Tail 25 | Write-Host}
    throw "Servidor nao ficou ativo na porta 4190. Logs em data/logs/"
  }
  Write-Host "Servidor online: http://127.0.0.1:4190" -ForegroundColor Green
  if($Modo -eq "local"){
    Start-Process "http://127.0.0.1:4190" -ErrorAction SilentlyContinue
    Write-Host "O jogo foi aberto no navegador. Mantenha esta janela aberta. Pressione ENTER para encerrar."
    [void][Console]::ReadLine()
  } else {
    $cloudflared=Get-Command cloudflared -ErrorAction SilentlyContinue
    $bin=if($cloudflared){$cloudflared.Source}else{Join-Path $root "tools/cloudflared.exe"}
    if(-not (Test-Path $bin)){
      throw "Instale Cloudflared: winget install --id Cloudflare.cloudflared -e. Reabra o terminal; ou coloque cloudflared.exe em tools/cloudflared.exe"
    }
    Write-Host "Procure a URL HTTPS trycloudflare.com na mensagem abaixo." -ForegroundColor Green
    Write-Host "Deixe esta janela aberta durante as partidas. CTRL+C encerra o tunel." -ForegroundColor Yellow
    & $bin tunnel --url http://127.0.0.1:4190
    if($LASTEXITCODE -ne 0){throw "Tunnel encerrou com codigo $LASTEXITCODE"}
  }
} catch {
  Write-Host ("ERRO: "+$_.Exception.Message) -ForegroundColor Red
  Write-Host "Instrucoes: docs/HOSPEDAGEM-CLOUDFLARE-PC.md" -ForegroundColor Yellow
  exit 1
} finally {
  if($serverProcess -and -not $serverProcess.HasExited){
    Stop-Process -Id $serverProcess.Id -ErrorAction SilentlyContinue
  }
  Pop-Location
}
