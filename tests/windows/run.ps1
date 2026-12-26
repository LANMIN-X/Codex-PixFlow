param(
  [Parameter(Mandatory=$true)][string]$Resources,
  [string]$Harness
)
$ErrorActionPreference = 'Stop'
$project = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$qa = Join-Path $project 'dist\qa\offline-service'
if (!$Harness) { $Harness = Join-Path $qa 'serve.exe' }
$exe = (Resolve-Path $Harness).Path
$root = (Resolve-Path $Resources).Path
if (!(Test-Path -PathType Leaf (Join-Path $root 'resources-lock.json'))) {
  throw 'Point -Resources at the Resources directory of the extracted Windows app.'
}
$vars = @('TMP','TEMP','TMPDIR','FLOW_DATA')
$prior = @{}
foreach ($key in $vars) { $prior[$key] = [Environment]::GetEnvironmentVariable($key, 'Process') }
try {
  New-Item -ItemType Directory -Force -Path $qa | Out-Null
  foreach ($key in $vars) { [Environment]::SetEnvironmentVariable($key, $qa, 'Process') }
  & $exe --resources $root --check
  if ($LASTEXITCODE -ne 0) { throw "Offline service checks failed with status $LASTEXITCODE" }
} finally {
  foreach ($key in $vars) { [Environment]::SetEnvironmentVariable($key, $prior[$key], 'Process') }
}
