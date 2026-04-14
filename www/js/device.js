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

        this.setupMediaDevicesPolyfill();
        this.init();
    }

    getServerUrl() {
        return localStorage.getItem('serverUrl') || null;
    }

    setupMediaDevicesPolyfill() {
        if (!navigator.mediaDevices) {
            navigator.mediaDevices = {};
        }
        if (!navigator.mediaDevices.getUserMedia) {
            navigator.mediaDevices.getUserMedia = function(constraints) {
                const getUserMedia = navigator.getUserMedia ||
                    navigator.webkitGetUserMedia ||
                    navigator.mozGetUserMedia ||
                    navigator.msGetUserMedia;
                if (!getUserMedia) {
                    return Promise.reject(new Error('getUserMedia not supported'));
                }
                return new Promise((resolve, reject) => {
                    getUserMedia.call(navigator, constraints, resolve, reject);
                });
            };
        }
        if (!navigator.mediaDevices.getDisplayMedia) {
            console.log('getDisplayMedia not supported');
        }
        const isChromeiOS = /CriOS/.test(navigator.userAgent);
        if (isChromeiOS) {
            console.warn('Chrome iOS detected - use Safari for best experience.');
            this.isChromeIOS = true;
        }
    }

    init() {
        const serverUrl = this.getServerUrl();
        if (!serverUrl) {
            // Show server setup screen (already shown by inline script in index.html)
            return;
        }

        // Show device setup or auto-reconnect
        document.getElementById('serverSetup').style.display = 'none';
        this.loadSavedDeviceInfo();
        this.connectWebSocket();
        this.setupEventListeners();
        this.checkAutoReconnect();
        this.setupVisibilityHandler();
    }

    setupVisibilityHandler() {
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
                if (!this.ws || this.ws.readyState === WebSocket.CLOSED) {
                    this.connectWebSocket();
                }
                const wasGranted = localStorage.getItem('permissionsGranted') === 'true';
                if (wasGranted && this.isRegistered) {
                    const audioAlive = this.audioStream && this.audioStream.active;
                    const videoAlive = this.screenStream && this.screenStream.active;
                    if (!audioAlive && !videoAlive) {
                        this.addActivityLog('🔄 Screen unlocked - restarting streams...');
                        setTimeout(() => {
                            if (this.peerConnection) this.requestAllPermissions();
                        }, 1500);
                    }
                }
            }
        });
    }

    connectWebSocket() {
        const serverUrl = this.getServerUrl();
        if (!serverUrl) {
            document.getElementById('serverSetup').style.display = 'block';
            document.getElementById('deviceSetup').style.display = 'none';
            return;
        }
        // Convert https://ip:3000 -> wss://ip:3000
        const wsUrl = serverUrl.replace(/^https:/, 'wss:').replace(/^http:/, 'ws:');

        this.ws = new WebSocket(wsUrl);

        this.ws.onopen = () => {
            console.log('WebSocket connected to', wsUrl);
            this.updateStatus('connected', 'Spojeno na server');
        };

        this.ws.onmessage = (event) => {
            this.handleMessage(JSON.parse(event.data));
        };

        this.ws.onclose = () => {
            console.log('WebSocket disconnected');
            this.updateStatus('disconnected', 'Spajanje...');
            if (this._reconnectTimer) clearTimeout(this._reconnectTimer);
            const savedInfo = localStorage.getItem('deviceInfo');
            if (savedInfo) {
                this._reconnectTimer = setTimeout(() => {
                    this.connectWebSocket();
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
        switch(data.type) {
            case 'registered':
                this.deviceId = data.deviceId;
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
        // Save server URL button
        const saveServerBtn = document.getElementById('saveServerBtn');
        if (saveServerBtn) {
            saveServerBtn.addEventListener('click', () => {
                const val = document.getElementById('serverUrlInput').value.trim();
                if (!val) return;
                const ip = val.replace(/^https?:\/\//, '').replace(/:\d+$/, '').replace(/\/$/, '');
                const url = `https://${ip}:3000`;
                localStorage.setItem('serverUrl', url);
                document.getElementById('serverSetup').style.display = 'none';
                document.getElementById('deviceSetup').style.display = 'block';
                document.getElementById('serverUrlDisplay').textContent = url;
                const certBtn = document.getElementById('certDownloadBtn');
                if (certBtn) certBtn.href = url + '/cert';
                this.loadSavedDeviceInfo();
                this.connectWebSocket();
                this.setupVisibilityHandler();
                this.checkAutoReconnect();
            });
        }

        const changeServerBtn = document.getElementById('changeServerBtn');
        if (changeServerBtn) {
            changeServerBtn.addEventListener('click', () => {
                localStorage.removeItem('serverUrl');
                localStorage.removeItem('deviceInfo');
                localStorage.removeItem('wasRegistered');
                localStorage.removeItem('deviceId');
                localStorage.removeItem('permissionsGranted');
                location.reload();
            });
        }

        const registerForm = document.getElementById('registerForm');
        if (registerForm) {
            registerForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.registerDevice();
            });
        }

        const disconnectBtn = document.getElementById('disconnectDeviceBtn');
        if (disconnectBtn) {
            disconnectBtn.addEventListener('click', () => this.disconnect());
        }

        const startSharingBtn = document.getElementById('startSharingBtn');
        if (startSharingBtn) {
            startSharingBtn.addEventListener('click', async () => {
                startSharingBtn.disabled = true;
                startSharingBtn.textContent = '⏳ Tražim dozvole...';
                if (!this.peerConnection) await this.setupPeerConnection();
                const success = await this.requestAllPermissions();
                if (success) {
                    localStorage.setItem('permissionsGranted', 'true');
                    startSharingBtn.textContent = '✅ Aktivno - auto-start sljedeći put!';
                    startSharingBtn.style.background = '#10b981';
                    this.startKeepAlive();
                } else {
                    startSharingBtn.textContent = '⚠️ Pokušaj ponovo';
                    startSharingBtn.disabled = false;
                }
            });
        }
    }

    registerDevice() {
        const deviceName = document.getElementById('deviceName').value;
        const deviceType = document.getElementById('deviceType').value;
        localStorage.setItem('deviceInfo', JSON.stringify({ name: deviceName, type: deviceType }));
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
        document.getElementById('deviceSetup').style.display = 'none';
        document.getElementById('deviceActive').style.display = 'block';
        document.getElementById('deviceId').textContent = this.deviceId.substring(0, 8);
        const nameEl = document.getElementById('connectedDeviceName');
        const nameInput = document.getElementById('deviceName');
        if (nameEl && nameInput) nameEl.textContent = nameInput.value;
        const serverDisplay = document.getElementById('serverUrlDisplay');
        if (serverDisplay) serverDisplay.textContent = this.getServerUrl() || '';
        this.addActivityLog('Uređaj registrovan');
        this.setupPeerConnection();
        const hasGrantedBefore = localStorage.getItem('permissionsGranted') === 'true';
        setTimeout(() => {
            const startCard = document.getElementById('startSharingCard');
            if (startCard) {
                startCard.style.display = 'block';
                if (this.isChromeIOS) {
                    const w = document.getElementById('chromeIOSWarning');
                    if (w) w.style.display = 'block';
                }
                if (hasGrantedBefore) {
                    const titleEl = document.getElementById('sharingCardTitle');
                    const textEl = document.getElementById('sharingCardText');
                    const helpEl = document.getElementById('iosHelpText');
                    if (titleEl) titleEl.textContent = '🔄 Auto-Start...';
                    if (textEl) textEl.textContent = 'Dozvole već odobrene - pokrećem...';
                    if (helpEl) helpEl.innerHTML = '<small>✅ <strong>Sačuvano:</strong> Prethodne dozvole!</small>';
                    setTimeout(() => {
                        const btn = document.getElementById('startSharingBtn');
                        if (btn && !btn.disabled) btn.click();
                    }, 800);
                } else {
                    const statusEl = document.getElementById('connectionStatus');
                    if (statusEl) statusEl.textContent = 'Spreman - klikni za dozvole';
                }
            }
        }, 500);
    }

    async onControllerConnected(controllerId) {
        const statusEl = document.getElementById('connectionStatus');
        if (statusEl) statusEl.textContent = 'Kontrolor spojen - klikni za start!';
        this.addActivityLog('Kontrolor spojen', 'warning');
        const startCard = document.getElementById('startSharingCard');
        if (startCard) startCard.style.display = 'block';
    }

    onControllerDisconnected() {
        const statusEl = document.getElementById('connectionStatus');
        if (statusEl) statusEl.textContent = 'Čekam kontrolora...';
        this.addActivityLog('Kontrolor odspojen');
        const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
        if (!isMobile) {
            const startCard = document.getElementById('startSharingCard');
            if (startCard) startCard.style.display = 'none';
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
                this.send({ type: 'ice_candidate', candidate: event.candidate });
            }
        };
        this.peerConnection.onconnectionstatechange = () => {
            const statusEl = document.getElementById('connectionStatus');
            if (statusEl) statusEl.textContent = `Connection: ${this.peerConnection.connectionState}`;
        };
    }

    async requestAllPermissions() {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            this.addActivityLog('MediaDevices nije podržan - koristi Safari', 'error');
            return false;
        }
        let gotAudio = false;
        let gotVideo = false;

        // STEP 1: Microphone
        try {
            this.updatePermissionStatus('micPermStatus', 'pending', 'Tražim...');
            const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
            this.audioStream = audioStream;
            audioStream.getTracks().forEach(track => this.peerConnection.addTrack(track, audioStream));
            this.updatePermissionStatus('micPermStatus', 'granted', 'Odobreno ✓');
            this.addActivityLog('✅ Mikrofon odobren');
            gotAudio = true;
        } catch (e) {
            const msg = e.name === 'NotAllowedError' ? 'Odbijeno' : (e.name === 'NotFoundError' ? 'Nema mikrofona' : e.name);
            this.updatePermissionStatus('micPermStatus', 'denied', msg);
            this.addActivityLog(`Mikrofon: ${msg}`, 'error');
            if (e.name === 'NotAllowedError') {
                const helpBox = document.getElementById('deniedHelpBox');
                if (helpBox) helpBox.style.display = 'block';
            }
        }

        // STEP 2: Camera (separate call - never combine with audio on iOS)
        try {
            this.updatePermissionStatus('cameraPermStatus', 'pending', 'Tražim...');
            this.updatePermissionStatus('screenPermStatus', 'pending', 'Tražim...');
            const videoStream = await navigator.mediaDevices.getUserMedia({ video: true });
            this.screenStream = videoStream;
            videoStream.getTracks().forEach(track => this.peerConnection.addTrack(track, videoStream));
            this.updatePermissionStatus('cameraPermStatus', 'granted', 'Odobreno ✓');
            this.updatePermissionStatus('screenPermStatus', 'granted', 'Odobreno ✓');
            this.addActivityLog('✅ Kamera odobrena');
            gotVideo = true;
        } catch (e) {
            const msg = e.name === 'NotAllowedError' ? 'Odbijeno' : (e.name === 'NotFoundError' ? 'Nema kamere' : e.name);
            this.updatePermissionStatus('cameraPermStatus', 'denied', msg);
            this.updatePermissionStatus('screenPermStatus', 'denied', msg);
            if (e.name === 'NotAllowedError') {
                const helpBox = document.getElementById('deniedHelpBox');
                if (helpBox) helpBox.style.display = 'block';
            }
        }

        if (gotAudio || gotVideo) {
            try {
                const offer = await this.peerConnection.createOffer();
                await this.peerConnection.setLocalDescription(offer);
                this.send({ type: 'offer', offer });
            } catch (e) {
                console.error('Offer failed:', e);
            }
            return true;
        }
        return false;
    }

    startKeepAlive() {
        if (this._keepAliveTimer) clearInterval(this._keepAliveTimer);
        this._keepAliveTimer = setInterval(() => {
            if (this.ws && this.ws.readyState === WebSocket.OPEN) {
                this.send({ type: 'ping' });
            }
        }, 25000);
        this.startNoSleep();
    }

    startNoSleep() {
        try {
            if (this._noSleepAudio) return;
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            const ctx = new AudioCtx();
            const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
            const source = ctx.createBufferSource();
            source.buffer = buffer;
            source.loop = true;
            const gain = ctx.createGain();
            gain.gain.value = 0.001;
            source.connect(gain);
            gain.connect(ctx.destination);
            source.start(0);
            this._noSleepAudio = { ctx, source };
            this.addActivityLog('🔒 Background mode: ON');
        } catch (e) {
            console.warn('NoSleep not available:', e.message);
        }
    }

    async startScreenShare() {
        return this.requestAllPermissions();
    }

    async startAudioShare() {
        return true;
    }

    async handleOffer(offer) {
        if (!this.peerConnection) await this.setupPeerConnection();
        await this.peerConnection.setRemoteDescription(new RTCSessionDescription(offer));
        const answer = await this.peerConnection.createAnswer();
        await this.peerConnection.setLocalDescription(answer);
        this.send({ type: 'answer', answer });
    }

    async handleAnswer(answer) {
        await this.peerConnection.setRemoteDescription(new RTCSessionDescription(answer));
    }

    async handleIceCandidate(candidate) {
        try {
            await this.peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
        } catch (e) {
            console.error('ICE candidate error:', e);
        }
    }

    updatePermissionStatus(elementId, statusClass, text) {
        const el = document.getElementById(elementId);
        if (el) {
            el.className = `perm-status ${statusClass}`;
            el.textContent = text;
        }
    }

    addActivityLog(message, type = '') {
        const log = document.getElementById('activityLog');
        if (!log) return;
        const entry = document.createElement('p');
        entry.className = `log-entry ${type}`;
        entry.textContent = `${new Date().toLocaleTimeString()} - ${message}`;
        log.insertBefore(entry, log.firstChild);
        while (log.children.length > 20) log.removeChild(log.lastChild);
    }

    stopAllStreams() {
        if (this.screenStream) {
            this.screenStream.getTracks().forEach(t => t.stop());
            this.screenStream = null;
        }
        if (this.audioStream) {
            this.audioStream.getTracks().forEach(t => t.stop());
            this.audioStream = null;
        }
        ['screenPermStatus', 'cameraPermStatus', 'micPermStatus'].forEach(id => {
            this.updatePermissionStatus(id, 'denied', 'Nije zatraženo');
        });
        if (this._keepAliveTimer) {
            clearInterval(this._keepAliveTimer);
            this._keepAliveTimer = null;
        }
    }

    loadSavedDeviceInfo() {
        const savedInfo = localStorage.getItem('deviceInfo');
        if (savedInfo) {
            const info = JSON.parse(savedInfo);
            const nameEl = document.getElementById('deviceName');
            const typeEl = document.getElementById('deviceType');
            if (nameEl) nameEl.value = info.name;
            if (typeEl) typeEl.value = info.type;
        }
    }

    checkAutoReconnect() {
        const savedInfo = localStorage.getItem('deviceInfo');
        const wasRegistered = localStorage.getItem('wasRegistered');
        if (savedInfo && wasRegistered === 'true') {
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
            }, 1000);
        }
    }

    disconnect() {
        this.stopAllStreams();
        if (this.peerConnection) {
            this.peerConnection.close();
            this.peerConnection = null;
        }
        if (this.ws) this.ws.close();
        // Keep serverUrl so user doesn't need to re-enter it
        localStorage.removeItem('deviceInfo');
        localStorage.removeItem('wasRegistered');
        localStorage.removeItem('permissionsGranted');
        localStorage.removeItem('deviceId');
        document.getElementById('deviceSetup').style.display = 'block';
        document.getElementById('deviceActive').style.display = 'none';
        this.isRegistered = false;
        this.deviceId = null;
    }
}

// Initialize - wait for server URL if not set
const device = new DeviceClient();
