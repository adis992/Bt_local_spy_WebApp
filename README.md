# BT Local Device Manager

WebRTC-based local network device monitoring and remote access system. Monitor and control your own devices over LAN with screen sharing, audio streaming, and remote control capabilities.

## 🚀 Features

- **Screen Sharing**: View device screen in real-time
- **Audio Monitoring**: Listen to device microphone
- **Remote Control**: Control devices from admin dashboard
- **WebRTC-Based**: Low-latency peer-to-peer connection
- **LAN-Only**: Secure local network operation
- **Multi-Device**: Support multiple devices simultaneously
- **Recording**: Capture screenshots and record audio
- **Real-time Dashboard**: Monitor all connected devices
- **🆕 Auto-Permission Request**: After first grant, automatically requests permissions on return visits
- **🆕 Permanent Device Memory**: Register once, auto-connects forever (localStorage)

## 📋 Requirements

- Node.js 14 or higher
- Modern web browser with WebRTC support
- Local network (LAN) connection
- HTTPS for production use (required for WebRTC permissions)

## 🔧 Installation

1. **Clone or download this repository**

2. **Run the installation script:**
   ```bash
   chmod +x install.sh
   ./install.sh
   ```

   Or install manually:
   ```bash
   npm install
   ```

## 🎮 Usage

### 1. Start the Server

```bash
npm start
```

The server will start on `http://0.0.0.0:3000`

### 2. Open Admin Panel (Controller)

On your computer, open:
```
http://localhost:3000
```

### 3. Open Device Client

On the device you want to monitor (phone, tablet, etc.), open:
```
http://YOUR_LOCAL_IP:3000/device
```

To find your local IP:
- **Linux/Mac**: `ifconfig | grep "inet "`
- **Windows**: `ipconfig`
- Look for something like `192.168.1.xxx`

### 4. Register Device

1. On the device client, enter a device name
2. Select device type
3. Click "Connect to Server"
4. Grant permissions when prompted (screen, microphone, camera)

### 5. Monitor Device

1. In the admin panel, you'll see your device listed
2. Click on the device to connect
3. Request screen share or audio monitoring
4. Use controls to record, screenshot, etc.

## 📁 Project Structure

```
Bt_local_spy_WebApp/
├── server.js              # WebSocket signaling server
├── package.json           # Node.js dependencies
├── install.sh            # Installation script
├── public/
│   ├── admin.html        # Admin dashboard
│   ├── device.html       # Device client
│   ├── css/
│   │   ├── admin.css     # Admin styles
│   │   └── device.css    # Device styles
│   └── js/
│       ├── admin.js      # Admin controller logic
│       └── device.js     # Device client logic
└── README.md             # This file
```

## 🔒 Security Notes

**⚠️ IMPORTANT SECURITY INFORMATION:**

1. **Local Network Only**: This app is designed for LOCAL NETWORK use only
2. **Own Devices**: Only use on devices you own and control
3. **User Consent**: Always requires explicit user permission for camera/mic/screen
4. **HTTPS Required**: For production, you MUST use HTTPS (WebRTC requirement)
5. **No Internet Exposure**: Do NOT expose this server to the internet without proper security measures

### For Production/HTTPS:

1. Generate SSL certificates:
   ```bash
   openssl req -nodes -new -x509 -keyout server.key -out server.cert
   ```

2. Update `server.js` to use HTTPS:
   ```javascript
   const https = require('https');
   const fs = require('fs');
   
   const options = {
     key: fs.readFileSync('server.key'),
     cert: fs.readFileSync('server.cert')
   };
   
   const server = https.createServer(options, app);
   ```

3. Access via `https://YOUR_IP:3000`

## 🛠️ Configuration

### Change Port

Edit `server.js` and change:
```javascript
const PORT = process.env.PORT || 3000;
```

Or set environment variable:
```bash
PORT=8080 npm start
```

### STUN/TURN Servers

Edit the WebRTC configuration in `admin.js` and `device.js`:
```javascript
const configuration = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        // Add your own TURN server for better connectivity
    ]
};
```

## 🐛 Troubleshooting

### Device not showing up?
- Check that both devices are on the same network
- Verify firewall isn't blocking port 3000
- Check WebSocket connection in browser console

### Can't get screen/audio permissions?
- HTTPS is required for WebRTC permissions
- Check browser console for errors
- Ensure browser supports WebRTC

### Connection issues?
- Check that server is running
- Verify local IP address is correct
- Try adding TURN server for NAT traversal

## 📱 Supported Browsers

- ✅ Chrome/Chromium 74+
- ✅ Firefox 66+
- ✅ Safari 12.1+
- ✅ Edge 79+
- ✅ Mobile browsers with WebRTC support

## 🔧 Development

### Run in development mode (with auto-restart):

```bash
npm run dev
```

### Debug mode:

Enable verbose logging in browser console

## 📄 License

MIT License - Use at your own risk

## ⚠️ Legal Disclaimer

This software is provided for educational and personal use only. Users are responsible for:
- Ensuring they have proper authorization for devices being monitored
- Complying with local privacy and surveillance laws
- Obtaining proper consent from device users
- Securing the application properly

**Misuse of this software may be illegal in your jurisdiction.**

## 🤝 Contributing

This is a personal project. Feel free to fork and modify for your own use.

## 📞 Support

For issues:
1. Check the troubleshooting section
2. Verify all requirements are met
3. Check browser console for errors

---

**Made for local network device management between your own devices. Always respect privacy and follow local laws.**
