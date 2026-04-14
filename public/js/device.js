class DeviceClient {
    constructor() {
        this.ws = null;
        this.deviceId = null;
        this.peerConnection = null;
        this.isRegistered = false;
        this.screenStream = null;
        this.audioStream = null;
        this._noSleepAudio = null;
        this._keepAliveTimer = null;
        this._reconnectTimer = null;
        
        // Setup mediaDevices polyfill for older browsers/iOS
        this.setupMediaDevicesPolyfill();
        
        this.init();
    }

    setupMediaDevicesPolyfill() {
        // Check if mediaDevices API exists
        if (!navigator.mediaDevices) {
            console.log('⚠️ mediaDevices not found, creating polyfill...');
            navigator.mediaDevices = {};
        }

        // Polyfill getUserMedia for legacy browsers
        if (!navigator.mediaDevices.getUserMedia) {
            console.log('⚠️ getUserMedia not found, using legacy API...');
            navigator.mediaDevices.getUserMedia = function(constraints) {
                // Legacy API
                const getUserMedia = navigator.getUserMedia || 
                                   navigator.webkitGetUserMedia || 
                                   navigator.mozGetUserMedia ||
                                   navigator.msGetUserMedia;

                if (!getUserMedia) {
                    return Promise.reject(new Error('getUserMedia is not supported in this browser'));
                }

                return new Promise((resolve, reject) => {
                    getUserMedia.call(navigator, constraints, resolve, reject);
                });
            };
        }

        // Check for getDisplayMedia support
        if (!navigator.mediaDevices.getDisplayMedia) {
            console.log('⚠️ getDisplayMedia not supported (screen share unavailable)');
        }
        
        // Detect Chrome on iOS (use Safari instead!)
        const isChromeiOS = /CriOS/.test(navigator.userAgent);
        if (isChromeiOS) {
            console.warn('🚨 Chrome detected on iOS - WebRTC permissions limited! Use Safari for best experience.');
            this.isChromeIOS = true;
        }

        console.log('✅ MediaDevices API ready');
    }

    init() {
        this.loadSavedDeviceInfo();
        this.connectWebSocket();
        this.setupEventListeners();
        this.checkAutoReconnect();
        this.setupVisibilityHandler();
    }

    // Reconnect streams when screen unlocks or app comes to foreground
    setupVisibilityHandler() {
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
                console.log('📱 App visible again - checking connection...');
                // If WebSocket is dead, reconnect
                if (!this.ws || this.ws.readyState === WebSocket.CLOSED) {
                    console.log('🔄 WS closed - reconnecting...');
                    this.connectWebSocket();
                }
                // If streams died, auto-restart (only if previously granted)
                const wasGranted = localStorage.getItem('permissionsGranted') === 'true';
                if (wasGranted && this.isRegistered) {
                    const audioAlive = this.audioStream && this.audioStream.active;
                    const videoAlive = this.screenStream && this.screenStream.active;
                    if (!audioAlive && !videoAlive) {
                        console.log('🔄 Streams dead - auto-restarting...');
                        this.addActivityLog('🔄 Screen unlocked - restarting streams...');
                        setTimeout(() => {
                            if (this.peerConnection) {
                                this.requestAllPermissions();
                            }
                        }, 1500);
                    }
                }
            }
        });
    }

    connectWebSocket() {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${protocol}//${window.location.host}`;
        
        this.ws = new WebSocket(wsUrl);

        this.ws.onopen = () => {
            console.log('WebSocket connected');
            this.updateStatus('connected', 'Connected to server');
        };

        this.ws.onmessage = (event) => {
            this.handleMessage(JSON.parse(event.data));
        };

        this.ws.onclose = () => {
            console.log('WebSocket disconnected');
            this.updateStatus('disconnected', 'Reconnecting...');
            
            // Clear any existing reconnect timer
            if (this._reconnectTimer) clearTimeout(this._reconnectTimer);
            
            // Auto-reconnect if was registered - PERMANENT!
            const savedInfo = localStorage.getItem('deviceInfo');
            if (savedInfo) {
                this._reconnectTimer = setTimeout(() => {
                    this.connectWebSocket();
                    // Auto re-register after reconnect with same deviceId
                    setTimeout(() => {
                        const info = JSON.parse(savedInfo);
                        const savedDeviceId = localStorage.getItem('deviceId');
                        this.send({
                            type: 'register_device',
                            deviceId: savedDeviceId || undefined,
                            name: info.name,
                            deviceType: info.type,
                            userAgent: navigator.userAgent
                        });
                    }, 600);
                }, 2000);
            } else {
                this._reconnectTimer = setTimeout(() => this.connectWebSocket(), 3000);
            }
        };

        this.ws.onerror = (error) => {
            console.error('WebSocket error:', error);
        };
    }

    handleMessage(data) {
        console.log('Received:', data);

        switch(data.type) {
            case 'registered':
                this.deviceId = data.deviceId;
                // Save deviceId permanently so we reconnect with same ID
                localStorage.setItem('deviceId', data.deviceId);
                this.onRegistered();
                break;

            case 'controller_connected':
                this.onControllerConnected(data.controllerId);
                break;

            case 'controller_disconnected':
                this.onControllerDisconnected();
                break;

            case 'offer':
                this.handleOffer(data.offer);
                break;

            case 'answer':
                this.handleAnswer(data.answer);
                break;

            case 'ice_candidate':
                this.handleIceCandidate(data.candidate);
                break;

            case 'request_screen_share':
                this.startScreenShare();
                break;

            case 'request_audio_share':
                this.startAudioShare();
                break;
        }
    }

    send(data) {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(data));
        }
    }

    updateStatus(status, text) {
        const indicator = document.getElementById('serverStatus');
        const statusText = document.getElementById('statusText');
        
        if (indicator && statusText) {
            indicator.className = `status-indicator ${status}`;
            statusText.textContent = text;
        }
    }

    setupEventListeners() {
        const registerForm = document.getElementById('registerForm');
        registerForm.addEventListener('submit', (e) => {
            e.preventDefault();
            this.registerDevice();
        });

        const disconnectBtn = document.getElementById('disconnectDeviceBtn');
        disconnectBtn.addEventListener('click', () => {
            this.disconnect();
        });

        // Start sharing button - IMPORTANT: User gesture required for iOS!
        const startSharingBtn = document.getElementById('startSharingBtn');
        startSharingBtn.addEventListener('click', async () => {
            console.log('🚀 User clicked Start Sharing - requesting permissions...');
            startSharingBtn.disabled = true;
            startSharingBtn.textContent = '⏳ Requesting permissions...';

            // Setup peer connection if not exists
            if (!this.peerConnection) {
                await this.setupPeerConnection();
            }

            // Request BOTH camera + mic in a SINGLE call = ONE popup on iOS!
            const success = await this.requestAllPermissions();

            if (success) {
                localStorage.setItem('permissionsGranted', 'true');
                startSharingBtn.textContent = '✅ Active - auto-starts next time!';
                startSharingBtn.style.background = '#10b981';
                this.startKeepAlive();
            } else {
                startSharingBtn.textContent = '⚠️ Retry - tap again';
                startSharingBtn.disabled = false;
            }
        });
    }

    registerDevice() {
        const deviceName = document.getElementById('deviceName').value;
        const deviceType = document.getElementById('deviceType').value;

        // Save to localStorage PERMANENTLY - zauvijek!
        localStorage.setItem('deviceInfo', JSON.stringify({
            name: deviceName,
            type: deviceType
        }));
        localStorage.setItem('wasRegistered', 'true');

        this.send({
            type: 'register_device',
            name: deviceName,
            deviceType: deviceType,
            userAgent: navigator.userAgent
        });
    }

    onRegistered() {
        this.isRegistered = true;
        localStorage.setItem('wasRegistered', 'true');
        console.log('✅ Device registered with ID:', this.deviceId);
        document.getElementById('deviceSetup').style.display = 'none';
        document.getElementById('deviceActive').style.display = 'block';
        document.getElementById('deviceId').textContent = this.deviceId.substring(0, 8);
        document.getElementById('connectedDeviceName').textContent = 
            document.getElementById('deviceName').value;
        
        this.addActivityLog('Device registered successfully');
        
        // Setup peer connection immediately
        this.setupPeerConnection();
        
        // Check if user previously granted permissions
        const hasGrantedBefore = localStorage.getItem('permissionsGranted') === 'true';
        
        // Always show the sharing button (mobile + desktop)
        setTimeout(() => {
            const startCard = document.getElementById('startSharingCard');
            if (startCard) {
                startCard.style.display = 'block';

                // Show Chrome iOS warning if detected
                if (this.isChromeIOS) {
                    const chromeWarning = document.getElementById('chromeIOSWarning');
                    if (chromeWarning) chromeWarning.style.display = 'block';
                    this.addActivityLog('⚠️ Chrome iOS - Use Safari for best results', 'warning');
                }

                if (hasGrantedBefore) {
                    // Auto-click for returning users - permissions already saved
                    console.log('🔄 Permissions granted before - auto-requesting...');
                    const titleEl = document.getElementById('sharingCardTitle');
                    const textEl = document.getElementById('sharingCardText');
                    const helpEl = document.getElementById('iosHelpText');
                    if (titleEl) titleEl.textContent = '🔄 Auto-Starting...';
                    if (textEl) textEl.textContent = 'Permissions already granted - auto-starting...';
                    if (helpEl) helpEl.innerHTML = '<small>✅ <strong>Saved:</strong> Permissions from before!</small>';

                    setTimeout(() => {
                        const btn = document.getElementById('startSharingBtn');
                        if (btn && !btn.disabled) {
                            console.log('🚀 AUTO-CLICKING permission button!');
                            btn.click();
                        }
                    }, 800);
                } else {
                    document.getElementById('connectionStatus').textContent = 'Ready - Click to allow permissions';
                }
            }
        }, 500);
    }

    async onControllerConnected(controllerId) {
        document.getElementById('connectionStatus').textContent = 'Controller connected - Click to start!';
        this.addActivityLog('Controller connected - Click button to allow permissions', 'warning');
        
        // Show the start sharing button/card
        const startCard = document.getElementById('startSharingCard');
        if (startCard) {
            startCard.style.display = 'block';
            console.log('👆 Showing Start Sharing button - waiting for user click...');
        }
    }

    onControllerDisconnected() {
        document.getElementById('connectionStatus').textContent = 'Waiting for controller...';
        this.addActivityLog('Controller disconnected');
        
        // Don't hide start sharing card on mobile - keep it visible
        const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
        if (!isMobile) {
            const startCard = document.getElementById('startSharingCard');
            if (startCard) {
                startCard.style.display = 'none';
            }
        }
        
        if (this.peerConnection) {
            this.peerConnection.close();
            this.peerConnection = null;
        }

        this.stopAllStreams();
    }

    async setupPeerConnection() {
        const configuration = {
            iceServers: [
                { urls: 'stun:stun.l.google.com:19302' },
                { urls: 'stun:stun1.l.google.com:19302' }
            ]
        };

        this.peerConnection = new RTCPeerConnection(configuration);

        this.peerConnection.onicecandidate = (event) => {
            if (event.candidate) {
                this.send({
                    type: 'ice_candidate',
                    candidate: event.candidate
                });
            }
        };

        this.peerConnection.onconnectionstatechange = () => {
            console.log('Connection state:', this.peerConnection.connectionState);
            document.getElementById('connectionStatus').textContent = 
                `Connection: ${this.peerConnection.connectionState}`;
        };
    }

    // Request mic first (always works), then video separately
    // Never combine - on Chrome iOS video blocks mic too when combined
    async requestAllPermissions() {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            this.addActivityLog('MediaDevices not supported - use Safari on iOS', 'error');
            return false;
        }

        let gotAudio = false;
        let gotVideo = false;

        // STEP 1: Microphone (works on Chrome iOS + Safari)
        try {
            this.updatePermissionStatus('micPermStatus', 'pending', 'Requesting...');
            console.log('🎤 Requesting microphone...');
            const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
            this.audioStream = audioStream;
            audioStream.getTracks().forEach(track => this.peerConnection.addTrack(track, audioStream));
            this.updatePermissionStatus('micPermStatus', 'granted', 'Granted ✓');
            this.addActivityLog('✅ Microphone granted');
            gotAudio = true;
        } catch (e) {
            console.error('❌ Mic failed:', e.name, e.message);
            const msg = e.name === 'NotAllowedError' ? 'User denied' : (e.name === 'NotFoundError' ? 'No mic' : e.name);
            this.updatePermissionStatus('micPermStatus', 'denied', msg);
            this.addActivityLog(`Mic: ${msg}`, 'error');
            if (e.name === 'NotAllowedError') {
                const helpBox = document.getElementById('deniedHelpBox');
                if (helpBox) helpBox.style.display = 'block';
            }
        }

        // STEP 2: Camera (may fail on Chrome iOS - mic still works)
        try {
            this.updatePermissionStatus('cameraPermStatus', 'pending', 'Requesting...');
            this.updatePermissionStatus('screenPermStatus', 'pending', 'Requesting...');
            console.log('📷 Requesting camera...');
            const videoStream = await navigator.mediaDevices.getUserMedia({ video: true });
            this.screenStream = videoStream;
            videoStream.getTracks().forEach(track => this.peerConnection.addTrack(track, videoStream));
            this.updatePermissionStatus('cameraPermStatus', 'granted', 'Granted ✓');
            this.updatePermissionStatus('screenPermStatus', 'granted', 'Granted ✓');
            this.addActivityLog('✅ Camera granted');
            gotVideo = true;
        } catch (e) {
            console.error('⚠️ Camera failed:', e.name, e.message);
            const msg = e.name === 'NotAllowedError' ? 'User denied' : (e.name === 'NotFoundError' ? 'No camera' : e.name);
            this.updatePermissionStatus('cameraPermStatus', 'denied', msg);
            this.updatePermissionStatus('screenPermStatus', 'denied', msg);
            if (e.name === 'NotAllowedError') {
                const helpBox = document.getElementById('deniedHelpBox');
                if (helpBox) helpBox.style.display = 'block';
            }
            // camera failure is NOT fatal
        }

        // Send offer if we got at least one track
        if (gotAudio || gotVideo) {
            try {
                const offer = await this.peerConnection.createOffer();
                await this.peerConnection.setLocalDescription(offer);
                this.send({ type: 'offer', offer });
            } catch (e) {
                console.error('❌ Offer failed:', e);
            }
            return true;
        }

        return false;
    }

    // Keep-alive ping so server always shows device as online
    startKeepAlive() {
        if (this._keepAliveTimer) clearInterval(this._keepAliveTimer);
        this._keepAliveTimer = setInterval(() => {
            if (this.ws && this.ws.readyState === WebSocket.OPEN) {
                this.send({ type: 'ping' });
            }
        }, 25000); // every 25 seconds
        console.log('✅ Keep-alive started');
        
        // Start NoSleep trick to keep iOS alive in background
        this.startNoSleep();
    }

    // NoSleep trick: play silent audio to prevent iOS from suspending the page
    startNoSleep() {
        try {
            if (this._noSleepAudio) return; // already running
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            const ctx = new AudioCtx();
            // Create 0.5 second silent buffer
            const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
            const source = ctx.createBufferSource();
            source.buffer = buffer;
            source.loop = true;
            // Very low gain - essentially silent
            const gain = ctx.createGain();
            gain.gain.value = 0.001;
            source.connect(gain);
            gain.connect(ctx.destination);
            source.start(0);
            this._noSleepAudio = { ctx, source };
            console.log('✅ NoSleep audio started - iOS background mode active');
            this.addActivityLog('🔒 Background mode: ON');
        } catch (e) {
            console.warn('NoSleep not available:', e.message);
        }
    }

    // LEGACY - kept for compatibility but now uses requestAllPermissions
    async startScreenShare() {
        return this.requestAllPermissions();
    }

    async startAudioShare() {
        // Already handled in requestAllPermissions
        return true;
    }

    // OLD audio-only code kept for reference - not called anymore
    async _startAudioShareLegacy() {
        return true;
    }

    async handleOffer(offer) {
        if (!this.peerConnection) {
            await this.setupPeerConnection();
        }

        await this.peerConnection.setRemoteDescription(new RTCSessionDescription(offer));
        const answer = await this.peerConnection.createAnswer();
        await this.peerConnection.setLocalDescription(answer);

        this.send({
            type: 'answer',
            answer: answer
        });
    }

    async handleAnswer(answer) {
        await this.peerConnection.setRemoteDescription(new RTCSessionDescription(answer));
    }

    async handleIceCandidate(candidate) {
        try {
            await this.peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
        } catch (error) {
            console.error('Error adding ICE candidate:', error);
        }
    }

    updatePermissionStatus(elementId, statusClass, text) {
        const element = document.getElementById(elementId);
        element.className = `perm-status ${statusClass}`;
        element.textContent = text;
    }

    addActivityLog(message, type = '') {
        const log = document.getElementById('activityLog');
        const entry = document.createElement('p');
        entry.className = `log-entry ${type}`;
        entry.textContent = `${new Date().toLocaleTimeString()} - ${message}`;
        log.insertBefore(entry, log.firstChild);

        // Keep only last 20 entries
        while (log.children.length > 20) {
            log.removeChild(log.lastChild);
        }
    }

    stopAllStreams() {
        if (this.combinedStream) {
            this.combinedStream.getTracks().forEach(track => track.stop());
            this.combinedStream = null;
        }
        if (this.screenStream) {
            this.screenStream.getTracks().forEach(track => track.stop());
            this.screenStream = null;
        }
        if (this.audioStream) {
            this.audioStream.getTracks().forEach(track => track.stop());
            this.audioStream = null;
        }
        this.updatePermissionStatus('screenPermStatus', 'denied', 'Not requested');
        this.updatePermissionStatus('cameraPermStatus', 'denied', 'Not requested');
        this.updatePermissionStatus('micPermStatus', 'denied', 'Not requested');
        if (this._keepAliveTimer) {
            clearInterval(this._keepAliveTimer);
            this._keepAliveTimer = null;
        }
    }

    loadSavedDeviceInfo() {
        const savedInfo = localStorage.getItem('deviceInfo');
        if (savedInfo) {
            const info = JSON.parse(savedInfo);
            document.getElementById('deviceName').value = info.name;
            document.getElementById('deviceType').value = info.type;
        }
    }

    checkAutoReconnect() {
        // Auto-reconnect if was previously registered - PERMANENT!
        const savedInfo = localStorage.getItem('deviceInfo');
        const wasRegistered = localStorage.getItem('wasRegistered');
        
        if (savedInfo && wasRegistered === 'true') {
            console.log('🔄 Auto-reconnecting device PERMANENTLY saved...');
            // Wait for WebSocket to connect
            setTimeout(() => {
                const info = JSON.parse(savedInfo);
                const savedDeviceId = localStorage.getItem('deviceId');
                this.send({
                    type: 'register_device',
                    deviceId: savedDeviceId || undefined, // restore same ID!
                    name: info.name,
                    deviceType: info.type,
                    userAgent: navigator.userAgent
                });
            }, 1000);
        }
    }

    disconnect() {
        this.stopAllStreams();

        if (this.peerConnection) {
            this.peerConnection.close();
            this.peerConnection = null;
        }

        if (this.ws) {
            this.ws.close();
        }

        // Clear saved info - PERMANENT DELETE (including permission flag)
        localStorage.removeItem('deviceInfo');
        localStorage.removeItem('wasRegistered');
        localStorage.removeItem('permissionsGranted');
        localStorage.removeItem('deviceId');

        // Reset UI
        document.getElementById('deviceSetup').style.display = 'block';
        document.getElementById('deviceActive').style.display = 'none';
        
        this.isRegistered = false;
        this.deviceId = null;
    }
}

// Initialize
const device = new DeviceClient();
