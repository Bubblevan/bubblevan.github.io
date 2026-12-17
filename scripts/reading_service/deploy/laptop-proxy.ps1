param([string]$ConfigPath = "", [switch]$Force)
$ErrorActionPreference = "Stop"
if (-not $ConfigPath) { $ConfigPath = Join-Path $PSScriptRoot "../../../data/intelligence/private/reading-proxy.json" }
$config = Get-Content -LiteralPath $ConfigPath -Raw -Encoding UTF8 | ConvertFrom-Json
$sshOptions = @("-i", $config.keyPath, "-o", "BatchMode=yes", "-o", "ConnectTimeout=10", "-o", "StrictHostKeyChecking=yes", "-o", "UserKnownHostsFile=$($config.knownHosts)")
$target = "$($config.user)@$($config.host)"
$remotePrefix = "cd /opt/bubblevan-reading/current && runuser -u bubblevan-reading -- /opt/bubblevan-reading/venv/bin/python -m scripts.reading_service.cli"
$forceArg = if ($Force) { " --force" } else { "" }
$mutex = New-Object System.Threading.Mutex($false, "Local\BubblevanReadingProxy")
if (-not $mutex.WaitOne(0)) { exit 0 }
$tunnel = $null
try {
    $demandText = & ssh @sshOptions $target "$remotePrefix proxy-needed --root /var/lib/bubblevan-reading$forceArg"
    if ($LASTEXITCODE -ne 0) { throw "Cannot check reading proxy demand" }
    $demand = $demandText | ConvertFrom-Json
    if (-not $demand.needed) { Write-Output "No fallback needed; tunnel remains closed."; exit 0 }
    $probe = New-Object System.Net.Sockets.TcpClient
    try { $probe.Connect("127.0.0.1", [int]$config.localPort) } finally { $probe.Dispose() }
    $arguments = @($sshOptions) + @("-N", "-o", "ExitOnForwardFailure=yes", "-o", "ServerAliveInterval=15", "-o", "ServerAliveCountMax=2", "-R", "127.0.0.1:18792:127.0.0.1:$($config.localPort)", $target)
    # Process arguments contain paths only; no password, API token, or proxy credentials.
    $quoted = $arguments | ForEach-Object { '"' + ($_ -replace '"','\"') + '"' }
    $tunnel = Start-Process -FilePath "ssh.exe" -ArgumentList ($quoted -join " ") -PassThru -WindowStyle Hidden
    $ready = $false
    for ($i=0; $i -lt 10; $i++) {
        Start-Sleep -Seconds 1
        $tunnel.Refresh()
        if ($tunnel.HasExited) { throw "SSH reverse forwarding failed" }
        $check = & ssh @sshOptions $target "python3 -c 'import socket;s=socket.create_connection((`"127.0.0.1`",18792),2);s.close()'" 2>$null
        if ($LASTEXITCODE -eq 0) { $ready = $true; break }
    }
    if (-not $ready) { throw "Reverse tunnel not ready" }
    $reply = (& ssh @sshOptions $target "$remotePrefix proxy-retry --root /var/lib/bubblevan-reading$forceArg") | ConvertFrom-Json
    if (-not $reply.job_id) { Write-Output "No retry needed."; exit 0 }
    for ($i=0; $i -lt 180; $i++) {
        Start-Sleep -Seconds 1
        if (($i % 3) -ne 0) { continue }
        $status = (& ssh @sshOptions $target "$remotePrefix job-status --root /var/lib/bubblevan-reading --job-id $($reply.job_id)") | ConvertFrom-Json
        if ($status.status -in @("succeeded", "failed")) { Write-Output "Fallback job $($status.status); closing tunnel."; break }
    }
} finally {
    if ($tunnel -and -not $tunnel.HasExited) { Stop-Process -Id $tunnel.Id -ErrorAction SilentlyContinue }
    $mutex.ReleaseMutex()
    $mutex.Dispose()
}
