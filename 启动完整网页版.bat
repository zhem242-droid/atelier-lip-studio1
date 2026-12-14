@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 正在启动 Atelier Studio 完整版网页服务器（含全脸彩妆 + 3D 穿搭）...
node scripts\serve-web.mjs dist-web 4173
pause
