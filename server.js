const express = require('express');
const http = require('http');
const https = require('https');
const fs = require('fs');
const WebSocket = require('ws');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const cors = require('cors');

const app = express();

// HTTPS with self-signed cert (required for camera/mic on Safari/iOS)
let server;
const certPath = path.join(__dirname, 'certs', 'cert.pem');
const keyPath = path.join(__dirname, 'certs', 'key.pem');
if (fs.existsSync(certPath) && fs.existsSync(keyPath)) {
    server = https.createServer({
        cert: fs.readFileSync(certPath),
        key: fs.readFileSync(keyPath)
    }, app);
    console.log('✅ HTTPS mode (SSL certificate found)');
} else {
    server = http.createServer(app);
    console.log('⚠️  HTTP mode (no SSL cert - camera may not work on iOS Safari)');
}

const wss = new WebSocket.Server({ server });

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Store connected devices and controllers
const devices = new Map(); // device_id -> { ws, info, controllerId }
const controllers = new Map(); // controller_id -> { ws, deviceId }

// Serve admin panel
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

// Serve device client
app.get('/device', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'device.html'));
});

// Serve certificate for iOS trust installation
app.get('/cert', (req, res) => {
    const certFile = path.join(__dirname, 'certs', 'cert.pem');
    res.setHeader('Content-Type', 'application/x-x509-ca-cert');
    res.setHeader('Content-Disposition', 'attachment; filename="trust.crt"');
    res.sendFile(certFile);
});

// API endpoints
app.get('/api/devices', (req, res) => {
    const deviceList = Array.from(devices.entries()).map(([id, data]) => ({
        id,
        name: data.info.name,
        type: data.info.type,
        connected: data.ws.readyState === WebSocket.OPEN,
        controlledBy: data.controllerId || null
    }));
    res.json(deviceList);
});

wss.on('connection', (ws, req) => {
    console.log('New WebSocket connection');
    
    let clientId = null;
    let clientType = null;

    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);
            
            switch(data.type) {
                case 'register_device':
                    // Restore same deviceId if client sends one (reconnect after disconnect)
                    if (data.deviceId && devices.has(data.deviceId)) {
                        const existing = devices.get(data.deviceId);
                        // Cancel any pending deletion timer
                        if (existing._deleteTimer) {
                            clearTimeout(existing._deleteTimer);
                        }
                        // Restore with new ws connection
                        existing.ws = ws;
                        existing.online = true;
                        existing.info.name = data.name || existing.info.name;
                        clientId = data.deviceId;
                        console.log(`Device RECONNECTED (same ID): ${clientId}`);
                    } else {
                        clientId = uuidv4();
                        devices.set(clientId, {
                            ws,
                            online: true,
                            info: {
                                name: data.name || 'Unknown Device',
                                type: data.deviceType || 'unknown',
                                userAgent: data.userAgent
                            },
                            controllerId: null
                        });
                        console.log(`Device registered: ${clientId}`);
                    }
                    clientType = 'device';
                    ws.send(JSON.stringify({
                        type: 'registered',
                        deviceId: clientId
                    }));
                    broadcastDeviceList();
                    break;

                case 'register_controller':
                    clientId = uuidv4();
                    clientType = 'controller';
                    controllers.set(clientId, {
                        ws,
                        deviceId: null
                    });
                    ws.send(JSON.stringify({
                        type: 'registered',
                        controllerId: clientId
                    }));
                    console.log(`Controller registered: ${clientId}`);
                    // Send current device list immediately to new controller
                    broadcastDeviceList();
                    break;

                case 'connect_to_device':
                    if (clientType === 'controller') {
                        const targetDevice = devices.get(data.deviceId);
                        if (targetDevice && targetDevice.ws.readyState === WebSocket.OPEN) {
                            controllers.get(clientId).deviceId = data.deviceId;
                            targetDevice.controllerId = clientId;
                            
                            // Notify device of controller connection
                            targetDevice.ws.send(JSON.stringify({
                                type: 'controller_connected',
                                controllerId: clientId
                            }));
                            
                            ws.send(JSON.stringify({
                                type: 'connected_to_device',
                                deviceId: data.deviceId
                            }));
                        }
                    }
                    break;

                case 'disconnect_from_device':
                    if (clientType === 'controller') {
                        const controller = controllers.get(clientId);
                        if (controller && controller.deviceId) {
                            const device = devices.get(controller.deviceId);
                            if (device) {
                                device.controllerId = null;
                                device.ws.send(JSON.stringify({
                                    type: 'controller_disconnected'
                                }));
                            }
                            controller.deviceId = null;
                        }
                    }
                    break;

                case 'get_device_list':
                    // Manual request for device list
                    broadcastDeviceList();
                    break;

                case 'request_screen_share':
                case 'request_audio_share':
                    // Forward to device
                    if (clientType === 'controller') {
                        const controller = controllers.get(clientId);
                        if (controller && controller.deviceId) {
                            const device = devices.get(controller.deviceId);
                            if (device && device.ws.readyState === WebSocket.OPEN) {
                                device.ws.send(JSON.stringify(data));
                            }
                        }
                    }
                    break;

                // WebRTC signaling
                case 'offer':
                case 'answer':
                case 'ice_candidate':
                    handleSignaling(data, clientId, clientType);
                    break;

                case 'ping':
                    // Keep-alive ping from device - mark as online
                    if (clientType === 'device' && clientId && devices.has(clientId)) {
                        const dev = devices.get(clientId);
                        if (!dev.online) {
                            dev.online = true;
                            broadcastDeviceList();
                        }
                    }
                    ws.send(JSON.stringify({ type: 'pong' }));
                    break;

                default:
                    console.log('Unknown message type:', data.type);
            }
        } catch (err) {
            console.error('Error parsing message:', err);
        }
    });

    ws.on('close', () => {
        console.log('Client disconnected');
        if (clientType === 'device' && clientId) {
            const device = devices.get(clientId);
            if (device) {
                // Mark offline ONLY - NEVER delete from list!
                device.online = false;
                console.log(`Device offline (kept in list): ${clientId}`);
                broadcastDeviceList();
            }
        } else if (clientType === 'controller' && clientId) {
            // Notify device if connected
            const controller = controllers.get(clientId);
            if (controller && controller.deviceId) {
                const device = devices.get(controller.deviceId);
                if (device) {
                    device.ws.send(JSON.stringify({
                        type: 'controller_disconnected'
                    }));
                    device.controllerId = null;
                }
            }
            controllers.delete(clientId);
        }
    });
});

function handleSignaling(data, senderId, senderType) {
    if (senderType === 'controller') {
        const controller = controllers.get(senderId);
        if (controller && controller.deviceId) {
            const device = devices.get(controller.deviceId);
            if (device && device.ws.readyState === WebSocket.OPEN) {
                device.ws.send(JSON.stringify(data));
            }
        }
    } else if (senderType === 'device') {
        const device = devices.get(senderId);
        if (device && device.controllerId) {
            const controller = controllers.get(device.controllerId);
            if (controller && controller.ws.readyState === WebSocket.OPEN) {
                controller.ws.send(JSON.stringify(data));
            }
        }
    }
}

function broadcastDeviceList() {
    const deviceList = Array.from(devices.entries()).map(([id, data]) => ({
        id,
        name: data.info.name,
        type: data.info.type,
        online: data.online !== false, // true unless explicitly false
        connected: data.ws && data.ws.readyState === WebSocket.OPEN,
        controlledBy: data.controllerId || null
    }));

    console.log(`Broadcasting device list: ${deviceList.length} devices`);
    
    controllers.forEach((controller) => {
        if (controller.ws.readyState === WebSocket.OPEN) {
            controller.ws.send(JSON.stringify({
                type: 'device_list',
                devices: deviceList
            }));
        }
    });
}

const PORT = process.env.PORT || 3000;
const isHTTPS = fs.existsSync(path.join(__dirname, 'certs', 'cert.pem'));
const proto = isHTTPS ? 'https' : 'http';
server.listen(PORT, '0.0.0.0', () => {
    const { networkInterfaces } = require('os');
    const nets = networkInterfaces();
    let localIP = 'localhost';
    for (const name of Object.keys(nets)) {
        for (const net of nets[name]) {
            if (net.family === 'IPv4' && !net.internal) {
                localIP = net.address;
            }
        }
    }
    console.log(`\n🚀 Server running on ${proto}://0.0.0.0:${PORT}`);
    console.log(`📺 Admin panel:   ${proto}://${localIP}:${PORT}`);
    console.log(`📱 Device client: ${proto}://${localIP}:${PORT}/device`);
    if (isHTTPS) {
        console.log(`\n⚠️  Self-signed cert - accept the browser warning on first visit!`);
    }
});
