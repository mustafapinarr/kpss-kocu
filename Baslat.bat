@echo off
rem Cift tiklayarak yerel sunucuyu baslatir.
rem Pencerede yazan http://192.168.x.x:8123 adresini telefonun tarayicisina yaz.
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve.ps1"
pause
