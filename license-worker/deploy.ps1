$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

Write-Host "=== Atelier Studio · Cloudflare Workers + D1 一键部署 ===" -ForegroundColor Cyan

if (!(Test-Path ".\node_modules\.bin\wrangler.cmd")) {
  Write-Host "[1/6] 安装 Wrangler CLI..." -ForegroundColor Yellow
  npm install
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

$wrangler = ".\node_modules\.bin\wrangler.cmd"

Write-Host "[2/6] 检查 Cloudflare 登录状态..." -ForegroundColor Yellow
& $wrangler whoami 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) {
  Write-Host "即将打开浏览器登录 Cloudflare，请在浏览器点击 Authorize 授权..." -ForegroundColor Cyan
  & $wrangler login
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

Write-Host "[3/6] 创建或绑定 D1 数据库 (atelier-licenses)..." -ForegroundColor Yellow
$d1ListRaw = (& $wrangler d1 list --json 2>$null) -join "`n"
$dbId = $null
if ($d1ListRaw) {
  try {
    $dbs = $d1ListRaw | ConvertFrom-Json
    $match = $dbs | Where-Object { $_.name -eq "atelier-licenses" } | Select-Object -First 1
    if ($match) { $dbId = $match.uuid }
  } catch {}
}

if (-not $dbId) {
  $createOut = (& $wrangler d1 create atelier-licenses 2>&1) -join "`n"
  Write-Host $createOut
  if ($createOut -match 'database_id\s*=\s*"([0-9a-fA-F-]+)"') {
    $dbId = $Matches[1]
  } else {
    $d1ListRetry = (& $wrangler d1 list --json) -join "`n"
    $dbs = $d1ListRetry | ConvertFrom-Json
    $match = $dbs | Where-Object { $_.name -eq "atelier-licenses" } | Select-Object -First 1
    if ($match) { $dbId = $match.uuid }
  }
}

if (-not $dbId) {
  Write-Error "未能获取 D1 database_id，请检查 Cloudflare 账号权限后重试。"
  exit 1
}

$toml = Get-Content -Raw ".\wrangler.toml"
$toml = [regex]::Replace($toml, 'database_id\s*=\s*"[^"]*"', "database_id = `"$dbId`"")
Set-Content -Path ".\wrangler.toml" -Value $toml -Encoding UTF8
Write-Host "已绑定 D1 数据库 ID: $dbId" -ForegroundColor Green

Write-Host "[4/6] 初始化 D1 远程数据表结构..." -ForegroundColor Yellow
& $wrangler d1 execute atelier-licenses --remote --file=./schema.sql
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "[5/6] 上传 Ed25519 私钥/公钥与管理员密码到 Worker Secrets..." -ForegroundColor Yellow
$keysDir = Resolve-Path "..\license-server\data\keys" -ErrorAction SilentlyContinue
if (-not $keysDir -or !(Test-Path "$keysDir\ed25519-private.pem")) {
  Write-Host "未找到本地密钥，正在调用 crypto.mjs 自动生成..." -ForegroundColor Cyan
  node -e "import('../license-server/crypto.mjs').then(m => m.ensureCryptoKeys('../license-server/data'));"
  $keysDir = Resolve-Path "..\license-server\data\keys"
}

function Set-WorkerSecretFromValue([string]$name, [string]$value) {
  $value | & $wrangler secret put $name | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "上传 Secret $name 失败" }
}

Set-WorkerSecretFromValue "ED25519_PRIVATE_KEY_PEM" (Get-Content -Raw "$keysDir\ed25519-private.pem").Trim()
Set-WorkerSecretFromValue "ED25519_PUBLIC_KEY_PEM" (Get-Content -Raw "$keysDir\ed25519-public.pem").Trim()
Set-WorkerSecretFromValue "KEY_PEPPER" (Get-Content -Raw "$keysDir\server-pepper.key").Trim()
Set-WorkerSecretFromValue "SESSION_SECRET" (Get-Content -Raw "$keysDir\session-secret.key").Trim()

$adminPass = $env:ADMIN_PASSWORD
if ([string]::IsNullOrWhiteSpace($adminPass)) {
  $sec = Read-Host "请设置发卡管理后台登录密码 (至少 6 位，输入时不可见)" -AsSecureString
  $bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
  try {
    $adminPass = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
  } finally {
    [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  }
}
if ([string]::IsNullOrWhiteSpace($adminPass) -or $adminPass.Trim().Length -lt 6) {
  Write-Error "ADMIN_PASSWORD 长度不能少于 6 位。"
  exit 1
}
Set-WorkerSecretFromValue "ADMIN_PASSWORD" $adminPass.Trim()
$adminPass = $null

Write-Host "[6/6] 发布 Cloudflare Worker..." -ForegroundColor Yellow
$deployOut = (& $wrangler deploy 2>&1) -join "`n"
Write-Host $deployOut
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

if ($deployOut -match 'https://[a-zA-Z0-9.-]+\.workers\.dev') {
  $workerUrl = $Matches[0]
  Write-Host "`n验证公网健康检查接口: $workerUrl/api/v1/health" -ForegroundColor Cyan
  $health = Invoke-RestMethod -Uri "$workerUrl/api/v1/health" -TimeoutSec 15
  Write-Host "响应结果: $($health | ConvertTo-Json -Compress)" -ForegroundColor Green
  Write-Host "`n部署完成！请记住以下地址：" -ForegroundColor Green
  Write-Host "  发卡后台: $workerUrl/admin"
  Write-Host "  API 地址: $workerUrl/api/v1"
}
