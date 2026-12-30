@echo off
setlocal
chcp 65001 >nul
set "S=%~dp0server.py"
set "OPTS=--port 8766 --open"

rem 1) 随包携带的便携 Python（优先，换任何 Windows 电脑都能用）
if exist "%~dp0runtime\python\python.exe" (
  "%~dp0runtime\python\python.exe" -X utf8 -B "%S%" %OPTS%
  goto :end
)

rem 2) 本机常见安装目录
for %%D in ("%LOCALAPPDATA%\Programs\Python\Python3*" "%ProgramFiles%\Python3*" "C:\Python3*") do (
  if exist "%%~D\python.exe" (
    "%%~D\python.exe" -X utf8 -B "%S%" %OPTS%
    goto :end
  )
)

rem 3) WorkBuddy 内置 Python
for /d %%D in ("%USERPROFILE%\.workbuddy\binaries\python\versions\*") do (
  if exist "%%~D\python.exe" (
    "%%~D\python.exe" -X utf8 -B "%S%" %OPTS%
    goto :end
  )
)

rem 4) py 启动器
py -3 -c "import sys" >nul 2>nul
if not errorlevel 1 (
  py -3 -X utf8 -B "%S%" %OPTS%
  goto :end
)

rem 5) PATH 里的 python
python -c "import sys" >nul 2>nul
if not errorlevel 1 (
  python -X utf8 -B "%S%" %OPTS%
  goto :end
)

echo 未找到可用的 Python，且随包的 runtime\python 缺失。请确保解压了完整的 inkflow 文件夹。
pause
exit /b 1

:end
if errorlevel 1 pause
