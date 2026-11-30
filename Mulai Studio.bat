@echo off
REM Klik dua kali file ini untuk menyalakan Devotional Studio.
REM Dua jendela hitam akan terbuka (worker dan dashboard) - JANGAN ditutup selama bekerja.
REM Untuk mematikan: tutup kedua jendela hitam itu.

cd /d "%~dp0"
start "Worker - 3 Minutes With God (jangan ditutup)" cmd /k "cd /d "%~dp0worker" && npm run dev"
start "Dashboard - 3 Minutes With God (jangan ditutup)" cmd /k "cd /d "%~dp0dashboard" && npm run dev"

echo Menyalakan studio... browser akan terbuka sebentar lagi.
timeout /t 10 /nobreak >nul
start "" http://localhost:5173
exit
