#!/bin/bash

# Native installation script for ccpan-open-debug
# Run with: sudo ./install_native.sh

set -e

echo "=== Installing ccpan-open-debug dependencies natively ==="

# Check if running as root
if [ "$EUID" -ne 0 ]; then
    echo "Please run as root: sudo ./install_native.sh"
    exit 1
fi

echo ""
echo "=== Installing system packages ==="
apt-get update
apt-get install -y \
    python3 \
    python3-flask \
    python3-socketio \
    python3-eventlet \
    python3-ptyprocess \
    xvfb \
    x11vnc \
    websockify \
    tmux \
    xterm \
    x11-apps \
    xdotool

echo ""
echo "=== Installation complete ==="
echo ""
echo "To run the server:"
echo "  python3 server.py"
echo ""
echo "Or with debug mode:"
echo "  python3 server.py --debug"
echo ""
echo "Then open http://localhost:5000 in your browser"
