# Vibe Coding for Business Leaders - laptop checker (Windows PowerShell 5.1 or later).
# Read-only: it installs nothing and changes nothing. It only looks and prints what to fix.
# Usage: irm https://hizocar.github.io/vibe_coding_mba/check.ps1 | iex

$script:ok = 0
$script:bad = 0
$yes = "[OK]"
$no = "[X] "

function Show-Ok([string]$text) {
    Write-Host ("  " + $yes + "  " + $text) -ForegroundColor Green
    $script:ok++
}
function Show-Bad([string]$text, [string]$fix) {
    Write-Host ("  " + $no + "  " + $text) -ForegroundColor Red
    Write-Host ("       Fix: " + $fix)
    $script:bad++
}
function Test-Cmd([string]$name) {
    return [bool](Get-Command $name -ErrorAction SilentlyContinue)
}

Write-Host ""
Write-Host "Checking your laptop for Day 1 ..."
Write-Host ""

# 1. VS Code command
if (Test-Cmd "code") {
    $v = (code --version 2>$null | Select-Object -First 1)
    Show-Ok ("VS Code command 'code' (" + $v + ")")
} else {
    Show-Bad "VS Code command 'code' not found" "reinstall VS Code from https://code.visualstudio.com and keep 'Add to PATH' ticked, then reopen the terminal."
}

# 2. Git and the Git email
if (Test-Cmd "git") {
    Show-Ok ("Git (" + (git --version 2>$null) + ")")
    $email = (git config --global user.email 2>$null)
    if ($email) {
        Show-Ok ("Git email: " + $email + " (it must be the email of your GitHub account)")
    } else {
        Show-Bad "Git email not set" 'git config --global user.email "the-email-of-your-github-account"'
    }
} else {
    Show-Bad "Git not found" "install from https://git-scm.com/download/win with the default options, then reopen the terminal."
}

# 3. Node.js 22 or higher
if (Test-Cmd "node") {
    $nv = (node -v 2>$null)
    $major = 0
    if ($nv -match '^v(\d+)') { $major = [int]$Matches[1] }
    if ($major -ge 22) {
        Show-Ok ("Node.js " + $nv)
    } else {
        Show-Bad ("Node.js " + $nv + " is older than 22") "install the LTS version from https://nodejs.org, then close and reopen VS Code."
    }
} else {
    Show-Bad "Node.js not found" "install the LTS version from https://nodejs.org, then close and reopen VS Code."
}

# 4. npm can run (execution policy)
if (Test-Cmd "node") {
    $policy = Get-ExecutionPolicy -Scope CurrentUser
    $machine = Get-ExecutionPolicy -Scope LocalMachine
    if (($policy -eq "Restricted") -or (($policy -eq "Undefined") -and (($machine -eq "Restricted") -or ($machine -eq "Undefined")))) {
        Show-Bad "PowerShell blocks scripts such as npm" "Set-ExecutionPolicy -Scope CurrentUser RemoteSigned   (answer Y), then reopen the terminal."
    } else {
        Show-Ok ("PowerShell lets npm run (policy: " + $policy + ")")
    }
}

# 5. Claude Code
$localBin = Join-Path $env:USERPROFILE ".local\bin"
if (Test-Cmd "claude") {
    $cv = (claude --version 2>$null | Select-Object -First 1)
    Show-Ok ("Claude Code (" + $cv + ")")
} elseif (Test-Path (Join-Path $localBin "claude.exe")) {
    Show-Bad "Claude Code is installed but the terminal cannot see it" ("add this folder to your PATH: " + $localBin + "   (Start > 'Edit environment variables for your account' > Path > New > paste > OK), then reopen the terminal.")
} else {
    Show-Bad "Claude Code not found" "run:  irm https://claude.ai/install.ps1 | iex   then reopen the terminal."
}

# 6. Where projects live
$proj = Join-Path $HOME "Proyectos"
if (Test-Path $proj) {
    Show-Ok ("Folder " + $proj + " exists")
} else {
    Show-Bad ("Folder " + $proj + " not found") ("run:  mkdir " + $proj)
}

Write-Host ""
if ($script:bad -eq 0) {
    Write-Host ("All " + $script:ok + " checks passed. Next: the dress rehearsal in the setup guide.") -ForegroundColor Green
} else {
    Write-Host ($script:bad.ToString() + " to fix. Apply each fix, close and reopen the terminal, and run the checker again.") -ForegroundColor Yellow
}
Write-Host "Setup guide: https://hizocar.github.io/vibe_coding_mba/setup.html"
Write-Host ""
