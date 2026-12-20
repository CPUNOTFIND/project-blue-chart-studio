$ErrorActionPreference = 'Stop'
$studioRoot = Split-Path -Parent $PSScriptRoot
$studioNode = Join-Path $studioRoot 'runtime\node.exe'
if (-not (Test-Path -LiteralPath $studioNode)) {
    $studioNode = (Get-Command node -ErrorAction SilentlyContinue).Source
}
try {
    if (-not $studioNode) { throw '未找到运行环境。请下载包含runtime目录的独立写谱器压缩包。' }
    & $studioNode (Join-Path $PSScriptRoot 'launch.mjs')
    if ($LASTEXITCODE -eq 2) { throw '旧版写谱器服务仍在运行。请保存工程，关闭旧版写谱器并重启电脑一次，再打开新版。' }
    if ($LASTEXITCODE -ne 0) { throw '写谱器未能启动，请检查端口4617是否被占用。' }
} catch {
    Add-Type -AssemblyName PresentationFramework
    [System.Windows.MessageBox]::Show($_.Exception.Message, '蔚蓝计划写谱器') | Out-Null
}
