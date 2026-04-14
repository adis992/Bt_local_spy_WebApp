class AdminController {
    constructor() {
        this.ws = null;
        this.controllerId = null;
        this.currentDeviceId = null;
        this.peerConnection = null;
        this.devices = [];
        this.mediaRecorder = null;
        this.recordedChunks = [];
        
        this.init();
    }

    init() {
        this.connectWebSocket();
        this.setupEventListeners();
        this.setupTabSwitching();
        this.showNetworkInfo();
    }

    showNetworkInfo() {
        // Show device connection URL
        const protocol = window.location.protocol;
        const hostname = window.location.hostname;
        const port = window.location.port;
        const deviceUrl = `${protocol}//${hostname}${port ? ':' + port : ''}/device`;
        
        document.getElementById('deviceUrl').textContent = deviceUrl;
        document.getElementById('networkInfo').style.display = 'block';
        
        document.getElementById('copyUrlBtn').addEventListener('click', () => {
            navigator.clipboard.writeText(deviceUrl).then(() => {
                const btn = document.getElementById('copyUrlBtn');
                const originalText = btn.textContent;
                btn.textContent = '✓ Copied!';
                setTimeout(() => {
                    btn.textContent = originalText;
                }, 2000);
            });
        });
    }

    connectWebSocket() {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${protocol}//${window.location.host}`;
        
        this.ws = new WebSocket(wsUrl);

        this.ws.onopen = () => {
            console.log('WebSocket connected');
            this.updateStatus('connected', 'Connected to server');
            this.registerController();
        };

        this.ws.onmessage = (event) => {
            this.handleMessage(JSON.parse(event.data));
        };

        this.ws.onclose = () => {
            console.log('WebSocket disconnected');
            this.updateStatus('disconnected', 'Reconnecting...');
            setTimeout(() => this.connectWebSocket(), 3000);
        };

        this.ws.onerror = (error) => {
            console.error('WebSocket error:', error);
        };
    }

    registerController() {
        this.send({ type: 'register_controller' });
        // Request device list immediately after registering
        setTimeout(() => {
            this.send({ type: 'get_device_list' });
        }, 500);
    }

    handleMessage(data) {
        console.log('Received:', data);

        switch(data.type) {
            case 'registered':
                this.controllerId = data.controllerId;
                console.log('Registered as controller:', this.controllerId);
                break;

            case 'device_list':
                this.updateDeviceList(data.devices);
                break;

            case 'connected_to_device':
                this.onDeviceConnected(data.deviceId);
                break;

            case 'device_disconnected':
                this.onDeviceDisconnected();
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
        
        indicator.className = `status-indicator ${status}`;
        statusText.textContent = text;
    }

    updateDeviceList(devices) {
        this.devices = devices;
        console.log('📱 Updating device list:', devices.length, 'devices', devices);
        const container = document.getElementById('deviceListContainer');
        
        if (devices.length === 0) {
            container.innerHTML = '<p class="empty-state">No devices connected</p>';
            return;
        }

        container.innerHTML = devices.map(device => {
            const isOnline = device.online !== false;
            const statusLabel = !isOnline ? 'Offline' : (device.controlledBy ? 'In Use' : 'Available');
            const statusClass = !isOnline ? 'offline' : (device.controlledBy ? 'controlled' : 'online');
            return `
            <div class="device-item ${device.id === this.currentDeviceId ? 'active' : ''} ${!isOnline ? 'device-offline' : ''}" 
                 data-device-id="${device.id}" style="${!isOnline ? 'opacity:0.5;' : ''}">
                <h3>${device.name} ${!isOnline ? '<small style="color:#f97316">(Offline)</small>' : ''}</h3>
                <p>Type: ${device.type}</p>
                <span class="device-status ${statusClass}">
                    ${statusLabel}
                </span>
            </div>`;
        }).join('');

        // Add click listeners (only for online devices)
        document.querySelectorAll('.device-item:not(.device-offline)').forEach(item => {
            item.addEventListener('click', () => {
                const deviceId = item.dataset.deviceId;
                this.selectDevice(deviceId);
            });
        });
    }

    selectDevice(deviceId) {
        if (this.currentDeviceId) {
            this.disconnectFromDevice();
        }

        this.currentDeviceId = deviceId;
        const device = this.devices.find(d => d.id === deviceId);
        
        if (device) {
            document.getElementById('noDeviceSelected').style.display = 'none';
            document.getElementById('deviceControls').style.display = 'block';
            document.getElementById('selectedDeviceName').textContent = device.name;
            
            this.send({
                type: 'connect_to_device',
                deviceId: deviceId
            });
        }
    }

    onDeviceConnected(deviceId) {
        console.log('Connected to device:', deviceId);
        this.setupPeerConnection();
    }

    disconnectFromDevice() {
        if (this.peerConnection) {
            this.peerConnection.close();
            this.peerConnection = null;
        }

        if (this.currentDeviceId) {
            this.send({
                type: 'disconnect_from_device'
            });
        }

        this.currentDeviceId = null;
        document.getElementById('noDeviceSelected').style.display = 'block';
        document.getElementById('deviceControls').style.display = 'none';
        
        const remoteVideo = document.getElementById('remoteVideo');
        remoteVideo.srcObject = null;
    }

    onDeviceDisconnected() {
        alert('Device disconnected');
        this.disconnectFromDevice();
    }

    async setupPeerConnection() {
        const configuration = {
            iceServers: [
                { urls: 'stun:stun.l.google.com:19302' },
                { urls: 'stun:stun1.l.google.com:19302' }
            ]
        };

        this.peerConnection = new RTCPeerConnection(configuration);

        this.peerConnection.ontrack = (event) => {
            console.log('Received track:', event.track.kind);
            const remoteVideo = document.getElementById('remoteVideo');
            const remoteAudio = document.getElementById('remoteAudio');
            
            if (event.track.kind === 'video') {
                remoteVideo.srcObject = event.streams[0];
                document.getElementById('stopScreenBtn').style.display = 'inline-block';
                document.getElementById('screenshotBtn').style.display = 'inline-block';
                document.getElementById('startScreenBtn').style.display = 'none';
            } else if (event.track.kind === 'audio') {
                remoteAudio.srcObject = event.streams[0];
                document.getElementById('stopAudioBtn').style.display = 'inline-block';
                document.getElementById('recordBtn').style.display = 'inline-block';
                document.getElementById('startAudioBtn').style.display = 'none';
                this.setupAudioVisualizer(event.streams[0]);
            }
        };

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

    setupEventListeners() {
        document.getElementById('disconnectBtn').addEventListener('click', () => {
            this.disconnectFromDevice();
        });

        document.getElementById('startScreenBtn').addEventListener('click', () => {
            this.requestScreenShare();
        });

        document.getElementById('stopScreenBtn').addEventListener('click', () => {
            this.stopStream('video');
        });

        document.getElementById('startAudioBtn').addEventListener('click', () => {
            this.requestAudioShare();
        });

        document.getElementById('stopAudioBtn').addEventListener('click', () => {
            this.stopStream('audio');
        });

        document.getElementById('screenshotBtn').addEventListener('click', () => {
            this.takeScreenshot();
        });

        document.getElementById('recordBtn').addEventListener('click', () => {
            this.toggleRecording();
        });
    }

    async requestScreenShare() {
        // Signal device to start screen sharing
        this.send({
            type: 'request_screen_share'
        });
    }

    async requestAudioShare() {
        // Signal device to start audio sharing
        this.send({
            type: 'request_audio_share'
        });
    }

    stopStream(kind) {
        if (this.peerConnection) {
            const senders = this.peerConnection.getSenders();
            senders.forEach(sender => {
                if (sender.track && sender.track.kind === kind) {
                    sender.track.stop();
                    this.peerConnection.removeTrack(sender);
                }
            });
        }

        if (kind === 'video') {
            document.getElementById('remoteVideo').srcObject = null;
            document.getElementById('stopScreenBtn').style.display = 'none';
            document.getElementById('screenshotBtn').style.display = 'none';
            document.getElementById('startScreenBtn').style.display = 'inline-block';
        } else if (kind === 'audio') {
            document.getElementById('remoteAudio').srcObject = null;
            document.getElementById('stopAudioBtn').style.display = 'none';
            document.getElementById('recordBtn').style.display = 'none';
            document.getElementById('startAudioBtn').style.display = 'inline-block';
        }
    }

    takeScreenshot() {
        const video = document.getElementById('remoteVideo');
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas.getContext('2d').drawImage(video, 0, 0);
        
        canvas.toBlob((blob) => {
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `screenshot-${Date.now()}.png`;
            a.click();
            URL.revokeObjectURL(url);
        });
    }

    toggleRecording() {
        const btn = document.getElementById('recordBtn');
        
        if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
            this.mediaRecorder.stop();
            btn.textContent = '⏺️ Record';
        } else {
            this.startRecording();
            btn.textContent = '⏹️ Stop Recording';
        }
    }

    startRecording() {
        const audio = document.getElementById('remoteAudio');
        if (!audio.srcObject) return;

        this.recordedChunks = [];
        this.mediaRecorder = new MediaRecorder(audio.srcObject);

        this.mediaRecorder.ondataavailable = (event) => {
            if (event.data.size > 0) {
                this.recordedChunks.push(event.data);
            }
        };

        this.mediaRecorder.onstop = () => {
            const blob = new Blob(this.recordedChunks, { type: 'audio/webm' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `recording-${Date.now()}.webm`;
            a.click();
            URL.revokeObjectURL(url);
        };

        this.mediaRecorder.start();
    }

    setupAudioVisualizer(stream) {
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const analyser = audioContext.createAnalyser();
        const source = audioContext.createMediaStreamSource(stream);
        
        source.connect(analyser);
        analyser.fftSize = 256;
        
        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        
        const canvas = document.getElementById('audioVisualizer');
        const ctx = canvas.getContext('2d');
        
        const draw = () => {
            requestAnimationFrame(draw);
            
            analyser.getByteFrequencyData(dataArray);
            
            ctx.fillStyle = '#1f2937';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            const barWidth = (canvas.width / bufferLength) * 2.5;
            let barHeight;
            let x = 0;
            
            for (let i = 0; i < bufferLength; i++) {
                barHeight = (dataArray[i] / 255) * canvas.height;
                
                const gradient = ctx.createLinearGradient(0, canvas.height - barHeight, 0, canvas.height);
                gradient.addColorStop(0, '#667eea');
                gradient.addColorStop(1, '#764ba2');
                
                ctx.fillStyle = gradient;
                ctx.fillRect(x, canvas.height - barHeight, barWidth, barHeight);
                
                x += barWidth + 1;
            }
        };
        
        draw();
    }

    setupTabSwitching() {
        const tabs = document.querySelectorAll('.tab-btn');
        const contents = document.querySelectorAll('.tab-content');

        tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                const targetTab = tab.dataset.tab;

                tabs.forEach(t => t.classList.remove('active'));
                contents.forEach(c => c.classList.remove('active'));

                tab.classList.add('active');
                document.getElementById(`${targetTab}Tab`).classList.add('active');
            });
        });
    }
}

// Initialize
const admin = new AdminController();
