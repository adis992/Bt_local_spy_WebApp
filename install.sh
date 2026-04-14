#!/bin/bash

# BT Local Device Manager - Installation Script
# This script will install all dependencies and setup the application

set -e

echo "=========================================="
echo "BT Local Device Manager - Installation"
echo "=========================================="
echo ""

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed!"
    echo "Please install Node.js 14 or higher from https://nodejs.org/"
    exit 1
fi

echo "✅ Node.js version: $(node --version)"

# Check if npm is installed
if ! command -v npm &> /dev/null; then
    echo "❌ npm is not installed!"
    exit 1
fi

echo "✅ npm version: $(npm --version)"
echo ""

# Install dependencies
echo "📦 Installing Node.js dependencies..."
npm install

echo ""
echo "✅ Installation completed successfully!"
echo ""
echo "=========================================="
echo "Usage Instructions:"
echo "=========================================="
echo ""
echo "1. Start the server:"
echo "   npm start"
echo ""
echo "2. Open admin panel (Controller):"
echo "   http://localhost:3000"
echo ""
echo "3. Open device client on your phone/device:"
echo "   http://YOUR_LOCAL_IP:3000/device"
echo ""
echo "   To find your local IP:"
echo "   - Linux/Mac: ifconfig | grep 'inet '"
echo "   - Windows: ipconfig"
echo ""
echo "4. Register your device and start monitoring!"
echo ""
echo "=========================================="
echo "Security Notes:"
echo "=========================================="
echo ""
echo "⚠️  This application is for LOCAL NETWORK use only!"
echo "⚠️  Only use on devices you own"
echo "⚠️  Requires user permission for camera/microphone/screen"
echo ""
echo "For HTTPS/production use, you'll need to:"
echo "1. Generate SSL certificates"
echo "2. Update server.js to use HTTPS"
echo "3. Configure firewall rules"
echo ""
echo "=========================================="
