$ErrorActionPreference = "Stop"

$pgBin = "C:\Program Files\PostgreSQL\16\bin"
$port = 5436
$dataDirectory = Join-Path $env:LOCALAPPDATA "Moji\PostgreSQL16-5436"
$postgresqlConf = Join-Path $dataDirectory "postgresql.conf"
$passwordFile = Join-Path $env:TEMP ("moji-pg-init-" + [guid]::NewGuid().ToString("N") + ".txt")

foreach ($tool in @("initdb.exe", "pg_ctl.exe", "createdb.exe", "psql.exe")) {
  if (-not (Test-Path (Join-Path $pgBin $tool))) {
    throw "Cannot find $tool in $pgBin."
  }
}
if (-not (Test-Path (Join-Path $PSScriptRoot "..\.env"))) {
  throw "Cannot find backend/.env. Create the .env file before running this script."
}

$dataVersion = Join-Path $dataDirectory "PG_VERSION"
$pgCtl = Join-Path $pgBin "pg_ctl.exe"
$isInitialized = Test-Path $dataVersion
$isRunning = $false
if ($isInitialized) {
  & $pgCtl -D $dataDirectory status *> $null
  $isRunning = $LASTEXITCODE -eq 0
}

if (-not $isRunning) {
  $probe = $null
  try {
    $probe = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $port)
    $probe.Start()
  } catch {
    throw "Port $port is already in use. No existing PostgreSQL server was changed."
  } finally {
    if ($probe) { $probe.Stop() }
  }
}

if (-not $isInitialized) {
  if (Test-Path $dataDirectory) {
    $existingItems = Get-ChildItem -Force -LiteralPath $dataDirectory
    if ($existingItems.Count -gt 0) {
      throw "The data directory exists but is not initialized: $dataDirectory. No data was deleted."
    }
  } else {
    New-Item -ItemType Directory -Path $dataDirectory -Force | Out-Null
  }

  $passwordOne = Read-Host "Create a password for Fabae PostgreSQL (at least 12 characters)" -AsSecureString
  $passwordTwo = Read-Host "Enter the password again" -AsSecureString
  if ($passwordOne.Length -lt 12) { throw "The password must be at least 12 characters." }

  $ptrOne = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($passwordOne)
  $ptrTwo = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($passwordTwo)
  try {
    $password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptrOne)
    $passwordCheck = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptrTwo)
    if ($password -cne $passwordCheck) { throw "The passwords do not match." }
  } finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptrOne)
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptrTwo)
    $passwordCheck = $null
  }

  try {
    Set-Content -LiteralPath $passwordFile -Value $password -Encoding Ascii -NoNewline
    & (Join-Path $pgBin "initdb.exe") -D $dataDirectory -U postgres --encoding=UTF8 --auth-local=scram-sha-256 --auth-host=scram-sha-256 --pwfile=$passwordFile
    if ($LASTEXITCODE -ne 0) { throw "initdb could not initialize the Fabae PostgreSQL instance." }
  } finally {
    Remove-Item -LiteralPath $passwordFile -Force -ErrorAction SilentlyContinue
  }
} else {
  $password = Read-Host "Nhập mật khẩu PostgreSQL riêng của Fabae" -AsSecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($password)
  try { $password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}

try {
  $config = Get-Content -Raw -LiteralPath $postgresqlConf
  $portPattern = [regex]::new("(?m)^\s*#?\s*port\s*=.*$")
  $listenPattern = [regex]::new("(?m)^\s*#?\s*listen_addresses\s*=.*$")
  if (-not $portPattern.IsMatch($config) -or -not $listenPattern.IsMatch($config)) {
    throw "Could not find the port/listen_addresses settings in postgresql.conf."
  }
  $config = $portPattern.Replace($config, "port = $port", 1)
  $config = $listenPattern.Replace($config, "listen_addresses = '127.0.0.1'", 1)
  [IO.File]::WriteAllText($postgresqlConf, $config, [Text.UTF8Encoding]::new($false))

  & $pgCtl -D $dataDirectory status *> $null
  if ($LASTEXITCODE -ne 0) {
    & $pgCtl -D $dataDirectory -l (Join-Path $dataDirectory "server.log") start -w
    if ($LASTEXITCODE -ne 0) { throw "Could not start PostgreSQL on port $port." }
  }

  $env:PGPASSWORD = $password
  $databaseEncoding = & (Join-Path $pgBin "psql.exe") -h 127.0.0.1 -p $port -U postgres -d postgres --no-password -tAc "SELECT pg_encoding_to_char(encoding) FROM pg_database WHERE datname = 'moji_utf8'"
  if ($LASTEXITCODE -ne 0) { throw "Could not check the moji_utf8 database encoding." }
  # psql emits no output when the database does not exist; normalize null before Trim().
  $databaseEncoding = ([string]$databaseEncoding).Trim()
  if ($databaseEncoding -and $databaseEncoding -ne "UTF8") {
    throw "moji_utf8 already exists with a non-UTF8 encoding. No database was modified."
  }
  if (-not $databaseEncoding) {
    & (Join-Path $pgBin "createdb.exe") -h 127.0.0.1 -p $port -U postgres --no-password --encoding=UTF8 --template=template0 moji_utf8
    if ($LASTEXITCODE -ne 0) { throw "Could not create the moji_utf8 database." }
  }

  $envPath = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot "..\.env"))
  $envText = [IO.File]::ReadAllText($envPath)
  $encodedPassword = [Uri]::EscapeDataString($password)
  $databaseUrl = "DATABASE_URL=postgresql://postgres:$encodedPassword@127.0.0.1:$port/moji_utf8"
  $databaseUrlPattern = [regex]::new("(?m)^\s*DATABASE_URL=.*$")
  if ($databaseUrlPattern.IsMatch($envText)) {
    $envText = $databaseUrlPattern.Replace($envText, $databaseUrl, 1)
  } else {
    if ($envText.Length -gt 0 -and -not $envText.EndsWith("`n")) { $envText += "`r`n" }
    $envText += "$databaseUrl`r`n"
  }
  [IO.File]::WriteAllText($envPath, $envText, [Text.UTF8Encoding]::new($false))

  Write-Output "Fabae PostgreSQL is running on 127.0.0.1:$port. Database moji_utf8 is ready."
  Write-Output "Data directory: $dataDirectory"
  Write-Output "DATABASE_URL was updated in backend/.env. The password was not printed."
} finally {
  Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
  $password = $null
}
