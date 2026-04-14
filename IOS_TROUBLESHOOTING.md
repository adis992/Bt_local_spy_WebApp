# 🍎 iOS Safari - Troubleshooting Guide

## ❌ Problem: "navigator.mediaDevices undefined" ili "TypeError"

### Razlog:
iOS Safari ima stroža WebRTC ograničenja od drugih browsera.

---

## ✅ Rješenje 1: Provjeri Safari Settings

### Na iPhone-u:
1. Otvori **Settings** (Postavke)
2. Scroll down do **Safari**
3. U **Privacy & Security** sekciji provjeri:
   - ✅ **Camera** - Should be **enabled**
   - ✅ **Microphone** - Should be **enabled**
   - ✅ **Location Services** (optional)

4. **Restart Safari** nakon promjena

---

## ✅ Rješenje 2: Koristi HTTPS (Za produkciju)

iOS Safari zahtijeva **HTTPS** za WebRTC na pravim URL-ovima.

**Localhost i LAN IP su OK** za testiranje, ali ako koristiš external domain, **mora biti HTTPS**.

### Quick HTTPS setup:

```bash
# Generate self-signed certificate
openssl req -nodes -new -x509 -keyout server.key -out server.cert -days 365

# Use with Node.js
# (Check server.js for HTTPS setup)
```

---

## ✅ Rješenje 3: Permission Dialog

Kada klikneš **"Allow Camera & Microphone"** na device page:

1. **Safari će show-ati popup:**
   - "website.com would like to access the camera" 
   - **Klikni: "Allow"** ✅

2. **Drugi popup:**
   - "website.com would like to access the microphone"
   - **Klikni: "Allow"** ✅

3. **Ako ne vidiš popup:**
   - Možda si denial ranije
   - Settings → Safari → Website Settings → Camera/Microphone
   - Find your site → Change to **Allow**

---

## ✅ Rješenje 4: Clear Safari Cache & Reload

```
Settings → Safari → Clear History and Website Data
```

Onda ponovo otvori device URL i pokušaj opet.

---

## ✅ Rješenje 5: Koristi Latest Safari

Provjeri da li je iOS updated:
- Settings → General → Software Update
- Update na najnoviju verziju iOS-a

**Minimum:** iOS 14.3+ za punu WebRTC podršku

---

## 🧪 Test Permissions

Otvori na iPhone Safari:

```
https://webrtc.github.io/samples/src/content/getusermedia/gum/
```

1. Klikni **"Open camera"**
2. Allow kada se pojavi prompt
3. Ako vidiš svoju kameru = **WebRTC radi!** ✅

---

## 📋 Common Errors & Solutions

### Error: "NotAllowedError" ili "User denied"
**Fix:** Klikni **Allow** na permission popup-u

### Error: "NotFoundError" ili "No camera found"  
**Fix:** iPhone nema kameru (rijetko) ili je hardware issue

### Error: "NotSupportedError"
**Fix:** Browser nije updated - update iOS

### Error: "TypeError" ili "undefined is not an object"
**Fix:** 
1. Check Safari Settings → Camera/Mic enabled
2. Use **latest iOS version**
3. Clear cache and reload

---

## 🚀 Proper Workflow (iOS)

1. **PC Admin Panel:** Open `http://localhost:3000`

2. **iPhone:** Open `http://YOUR_IP:3000/device` (Safari only!)

3. **Register Device:**
   - Name: "My iPhone"
   - Type: Mobile Phone
   - Click **Connect**

4. **When "Start Sharing" button appears:**
   - **CLICK IT!** (Required for iOS)
   - Safari will ask for Camera → **Allow**
   - Safari will ask for Microphone → **Allow**

5. **On PC:** You should see iPhone camera feed! ✅

---

## 🔒 Important iOS Notes

1. **Screen Share NOT possible on iOS**
   - iOS Safari doesn't support `getDisplayMedia()`
   - App uses **Camera** instead (back or front)
   - This is iOS limitation, not app bug

2. **Permissions asked every time**
   - iOS security: permissions not saved
   - Must click "Allow" each session
   - Normal behavior for iOS Safari

3. **Background limitations**
   - iOS suspends tabs in background
   - Keep Safari in foreground for streaming
   - Lock screen will pause camera

4. **Battery consideration**
   - Streaming camera + mic = battery drain
   - Use charger for long monitoring sessions

---

## 💡 Best Practices for iOS

✅ **DO:**
- Use Safari browser (not Chrome iOS)
- Keep iPhone unlocked during streaming
- Grant permissions when asked
- Use back camera for better quality
- Connect to charger for long sessions

❌ **DON'T:**
- Don't lock iPhone (camera stops)
- Don't switch apps (tab suspended)
- Don't use Chrome iOS (uses Safari engine anyway)
- Don't expect screen share (iOS limitation)

---

## 🆘 Still Not Working?

1. **Check Console:**
   - Safari → Develop → Show Web Inspector → Console
   - Look for error messages

2. **Try Different Network:**
   - Switch WiFi network
   - Some corporate WiFi blocks WebRTC

3. **Restart iPhone:**
   - Sometimes fixes stubborn permission issues

4. **Test on different iPhone:**
   - Confirm if hardware or software issue

---

**Created for iOS Safari compatibility issues** 🍎
