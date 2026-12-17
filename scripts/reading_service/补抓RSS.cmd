@echo off
powershell.exe -NoLogo -NoProfile -File "%~dp0deploy\laptop-proxy.ps1" %*
pause
