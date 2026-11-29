$ErrorActionPreference = "Stop"

$port = 5436
$pgRoot = Join-Path $env:ProgramFiles "PostgreSQL"
$requiredTools = @("pg_ctl.exe", "createdb.exe", "psql.exe")
$initializedInstallations = @()

$versionDirectories = @(Get-ChildItem -LiteralPath $pgRoot -Directory -ErrorAction SilentlyContinue |
  Where-Object { $_.Name -match '^\d+$' } |
  Sort-Object { [int]$_.Name } -Descending)

foreach ($candidate in $versionDirectories) {
  $candidateBin = Join-Path $candidate.FullName "bin"
  $toolsAvailable = $true
  foreach ($tool in $requiredTools) {
    if (-not (Test-Path (Join-Path $candidateBin $tool))) {
      $toolsAvailable = $false
      break
    }
  }
  if (-not $toolsAvailable) { continue }

  $candidateData = Join-Path $env:LOCALAPPDATA ("Moji\PostgreSQL{0}-5436" -f $candidate.Name)
  if (Test-Path (Join-Path $candidateData "PG_VERSION")) {
    $initializedInstallations += [pscustomobject]@{
      Version = $candidate.Name
      Bin = $candidateBin
      DataDirectory = $candidateData
    }
  }
}

if ($initializedInstallations.Count -eq 0) {
  throw "No initialized PostgreSQL cluster was found. Run setup-local-postgres.ps1 once first."
}

$postgresInstallation = $initializedInstallations | Select-Object -First 1
$pgBin = $postgresInstallation.Bin
$dataDirectory = $postgresInstallation.DataDirectory
$pgCtl = Join-Path $pgBin "pg_ctl.exe"
$psql = Join-Path $pgBin "psql.exe"
$createdb = Join-Path $pgBin "createdb.exe"
$envPath = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot "..\.env"))

if (-not (Test-Path -LiteralPath $envPath)) {
  throw "Cannot find backend/.env. Copy .env.example to .env first."
}

& $pgCtl -D $dataDirectory status *> $null
if ($LASTEXITCODE -ne 0) {
  & $pgCtl -D $dataDirectory -l (Join-Path $dataDirectory "server.log") start -w
  if ($LASTEXITCODE -ne 0) {
    throw "Could not start PostgreSQL on port $port. Check whether port $port is already in use."
  }
}

$securePassword = Read-Host "Enter the PostgreSQL password for this local cluster" -AsSecureString
$pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
try {
  $password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
  $securePassword.Dispose()
}

try {
  $env:PGPASSWORD = $password
  $databaseEncodingOutput = & $psql -h 127.0.0.1 -p $port -U postgres -d postgres --no-password -tAc "SELECT pg_encoding_to_char(encoding) FROM pg_database WHERE datname = 'moji_utf8'"
  if ($LASTEXITCODE -ne 0) {
    throw "Could not check PostgreSQL. Verify the password and that the local cluster is running."
  }

  $databaseEncoding = [string]::Join("", [string[]]@($databaseEncodingOutput))
  if ([string]::IsNullOrWhiteSpace($databaseEncoding)) {
    & $createdb -h 127.0.0.1 -p $port -U postgres --no-password --encoding=UTF8 --template=template0 moji_utf8
    if ($LASTEXITCODE -ne 0) {
      throw "Could not create moji_utf8. Check the PostgreSQL server log and database locale/encoding."
    }
  } elseif ($databaseEncoding.Trim() -ne "UTF8") {
    throw "moji_utf8 already exists but does not use UTF8. No existing database was modified."
  }

  $envText = [IO.File]::ReadAllText($envPath)
  $encodedPassword = [Uri]::EscapeDataString($password)
  $databaseUrl = "DATABASE_URL=postgresql://postgres:$encodedPassword@127.0.0.1:$port/moji_utf8"
  $databaseUrlPattern = [regex]::new("(?m)^\s*DATABASE_URL=.*$")
  if ($databaseUrlPattern.IsMatch($envText)) {
    $envText = $databaseUrlPattern.Replace($envText, $databaseUrl, 1)
  } else {
    if ($envText.Length -gt 0 -and -not $envText.EndsWith([Environment]::NewLine)) { $envText += [Environment]::NewLine }
    $envText += $databaseUrl + [Environment]::NewLine
  }
  [IO.File]::WriteAllText($envPath, $envText, [Text.UTF8Encoding]::new($false))

  Write-Output "Database moji_utf8 (UTF8) is ready. backend/.env was updated; the password was not printed."
} finally {
  Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
  $password = $null
}