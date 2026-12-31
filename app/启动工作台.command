#!/bin/bash
# Inkflow 工作台 — macOS 启动脚本
# Windows 的 .cmd 在 Mac 上不能运行，请双击本文件（.command）。
# 若提示没有执行权限，在终端执行：chmod +x "启动工作台.command"
cd "$(dirname "$0")" || exit 1
HERE="$(pwd)"
SERVER="$HERE/server.py"
PORT="${INKFLOW_PORT:-8766}"

pause() { echo; read -r -n 1 -p "按任意键关闭窗口…"; echo; }

if [ ! -f "$SERVER" ]; then
  echo "找不到 server.py：$SERVER"
  echo "请确认本文件和 server.py 在同一个文件夹里（即完整的 app 文件夹）。"
  pause; exit 1
fi

# 判断解释器是否可用，且版本 >= 3.10（代码用到 zip(strict=True)）
ok() {
  [ -n "$1" ] && [ -x "$1" ] || return 1
  "$1" -c 'import sys; sys.exit(0 if sys.version_info >= (3,10) else 1)' >/dev/null 2>&1
}

PY=""
try() { if [ -z "$PY" ] && ok "$1"; then PY="$1"; fi; }

# 1) 随包携带的 macOS 便携 Python（若以后把 mac 版放入 runtime/python）
try "$HERE/runtime/python/bin/python3"
try "$HERE/runtime/python/bin/python"

# 2) WorkBuddy 内置 Python（macOS 版）
for c in "$HOME"/.workbuddy/binaries/python/versions/*/bin/python3; do try "$c"; done

# 3) Homebrew / python.org 安装（Apple Silicon 与 Intel 路径）
try /opt/homebrew/bin/python3
for c in /opt/homebrew/bin/python3.1[0-9] /usr/local/bin/python3.1[0-9]; do try "$c"; done
try /usr/local/bin/python3
for c in /opt/homebrew/opt/python@3.*/bin/python3.*; do try "$c"; done

# 4) 系统自带 python3（需已装 Xcode 命令行工具；未装则跳过，避免弹出系统安装框）
if command -v xcode-select >/dev/null 2>&1 && xcode-select -p >/dev/null 2>&1; then
  try /usr/bin/python3
fi

# 5) 其它常见位置与 PATH
try "$HOME/.local/bin/python3"
try "$HOME/.pyenv/shims/python3"
for n in python3 python; do
  c="$(command -v "$n" 2>/dev/null)" && try "$c"
done

if [ -z "$PY" ]; then
  echo "没有找到 Python 3.10 或更高版本（macOS 自带的 /usr/bin/python3 常为 3.9，会因版本过低被跳过）。"
  echo "请任选一种方式安装后，重新双击本文件："
  echo "  1) 官网下载 macOS 安装包：https://www.python.org/downloads/macos/"
  echo "  2) 终端执行：brew install python"
  echo "  3) 终端执行：xcode-select --install（自带版本若仍低于 3.10，请改用前两种）"
  pause; exit 1
fi

echo "Python：$PY（$("$PY" -V 2>&1)）"
echo "正在启动 Inkflow 工作台：http://127.0.0.1:$PORT/"
echo "（关闭本窗口或按 Ctrl+C 即停止服务）"
echo
"$PY" -X utf8 -B "$SERVER" --port "$PORT" --open
code=$?
if [ "$code" -ne 0 ]; then
  echo
  echo "工作台已退出（退出码 $code）。"
  pause
fi
