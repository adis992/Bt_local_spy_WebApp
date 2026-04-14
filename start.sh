#!/bin/bash

# Quick Start Script
echo "🚀 Starting BT Local Device Manager (HTTPS)..."
echo ""

LOCAL_IP=$(hostname -I | awk '{print $1}')

echo "📋 Access Points (HTTPS - required for camera/mic on iOS):"
echo "   Admin Panel:   https://$LOCAL_IP:3000"
echo "   Device Client: https://$LOCAL_IP:3000/device"
echo ""
echo "⚠️  IMPORTANT - First time setup:"
echo "   1. Open https://$LOCAL_IP:3000 in browser"
echo "   2. Click 'Advanced' -> 'Proceed anyway' (self-signed cert)"
echo "   3. Do the SAME on iPhone before opening device URL!"
echo "   4. On iPhone open: https://$LOCAL_IP:3000/device"
echo ""
echo "Press Ctrl+C to stop the server"
echo "=========================================="
echo ""

npm start
