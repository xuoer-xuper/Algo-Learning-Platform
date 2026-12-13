[CmdletBinding()]
param([Parameter(Mandatory = $true)][string]$RunDirectory)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath($RunDirectory)
$expectedParent = [IO.Path]::GetFullPath((Join-Path (Get-Location).Path 'tmp/recovery-scratch-native'))
if ([IO.Path]::GetDirectoryName($root) -ine $expectedParent -or
    [IO.Path]::GetFileName($root) -notmatch '^case-[A-Za-z0-9]+$') {
    throw 'Lock helper requires its fresh owned test directory'
}
$current = $root
while ($current) {
    $item = Get-Item -LiteralPath $current -Force
    if (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) {
        throw "Refusing linked lock helper path: $current"
    }
    $parent = [IO.Path]::GetDirectoryName($current)
    if ($parent -eq $current) { break }
    $current = $parent
}
$scratch = Join-Path $root 'scratch'
$file = Join-Path $scratch 'zz-held.txt'
foreach ($candidate in @($scratch, $file)) {
    if (((Get-Item -LiteralPath $candidate -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) {
        throw "Refusing linked lock helper target: $candidate"
    }
}
$arm = Join-Path $root 'arm'
$release = Join-Path $root 'release'
$retryRelease = Join-Path $root 'retry-release'
$clock = [Diagnostics.Stopwatch]::StartNew()
$script:sequence = 0
$stream = $null

function Write-Event([string]$Name, [string]$Reason) {
    $script:sequence += 1
    $entry = [ordered]@{
        event = $Name
        reason = $Reason
        sequence = $script:sequence
        pid = $PID
        utc = [DateTime]::UtcNow.ToString('o')
        elapsedTicks = $clock.ElapsedTicks.ToString()
        tickFrequency = [Diagnostics.Stopwatch]::Frequency.ToString()
        handleOpen = ($null -ne $stream)
    }
    [Console]::Out.WriteLine(($entry | ConvertTo-Json -Compress))
    [Console]::Out.Flush()
}

try {
    # Read/write sharing deliberately excludes Delete; this is an OS handle, not an rm mock.
    $stream = [IO.FileStream]::new($file, [IO.FileMode]::Open, [IO.FileAccess]::ReadWrite, [IO.FileShare]::ReadWrite)
    Write-Event 'ready' 'no-delete-handle-held'
    $armed = $false
    while ($true) {
        if ([IO.File]::Exists($release)) {
            $stream.Dispose()
            $stream = $null
            Write-Event 'released' 'parent-cleanup'
            break
        }
        if (-not $armed -and [IO.File]::Exists($arm)) {
            if ([IO.File]::Exists($retryRelease)) { throw 'Retry release signal preceded arming' }
            $armed = $true
            Write-Event 'armed' 'waiting-for-observed-native-retry'
        }
        if ($armed -and [IO.File]::Exists($retryRelease)) {
            Write-Event 'retry-release-observed' 'actual-native-retry-scheduled'
            $stream.Dispose()
            $stream = $null
            Write-Event 'released' 'actual-native-retry-scheduled'
            break
        }
        if ($clock.Elapsed.TotalSeconds -gt 30) { throw 'Lock helper handshake deadline exceeded' }
        # Polling interval only; no timed release or claimed native retry duration.
        [Threading.Thread]::Sleep(1)
    }
} finally {
    if ($null -ne $stream) {
        $stream.Dispose()
        $stream = $null
        Write-Event 'released' 'helper-finally'
    }
}
