# 🚀 Quick Start Guide

## Najbrže pokretanje (samo 3 koraka!)

### 1️⃣ Pokreni server
```bash
./start.sh
```
ili
```bash
npm start
```

### 2️⃣ Otvori Admin Panel
Na računaru:
```
http://localhost:3000
```

### 3️⃣ Poveži uređaj (telefon)
Na telefonu, otvori browser i upiši:
```
http://YOUR_LOCAL_IP:3000/device
```

**Kako naći Local IP:**
```bash
hostname -I | awk '{print $1}'
```

---

## 🎉 NOVO: Auto-Permission System!

### **PRVI PUT:**
1. Registruj device (ime + tip)
2. Klikni "Allow Camera & Microphone"
3. Safari → Allow × 2 (Camera + Microphone)
4. ✅ **Gotovo! App zapamtio tvoju permisiju!**

### **SVI SLEDEĆI PUTA:**
1. Otvori stranicu
2. **Auto-registers device** ✅
3. **Button se SAM KLIKNE!** ✅
4. Ti samo: Allow × 2 na Safari popup-ove
5. ✅ **STREAMING!**

**Ne moraš više manual klikati button svaki put!** 🎉

Vidi detalje: [AUTO_PERMISSION_SYSTEM.md](AUTO_PERMISSION_SYSTEM.md)

---

## 📱 Korištenje

### Na Admin Panelu (Računar):
1. Pričekaj da se uređaj pojavi u listi
2. Klikni na uređaj
3. Klikni "Request Screen Share" ili "Start Audio Monitor"
4. Vidi ekran ili slušaj audio s telefona!

### Na Uređaju (Telefon):
1. Upiši ime uređaja (npr. "iPhone 13")
2. Odaberi tip uređaja
3. Klikni "Connect to Server"
4. Odobri permisije kad se pojave (screen, mikrofon)
5. GOTOVO! Admin može vidjeti tvoj ekran

---

## ⚡ Glavne funkcije

### Screen Sharing 📱
- Real-time prikaz ekrana uređaja
- Visok kvalitet videa
- Niska latencija (WebRTC)

### Audio Monitoring 🎤
- Sluša mikrofon uređaja
- Audio visualizer
- Snimanje audio zapisa

### Recording & Screenshots 📸
- Snimaj ekran u bilo kojem trenutku (Screenshot)
- Snimi audio (Record button)
- Automatsko spremanje fajlova

### Multi-Device Support 🔄
- Poveži više uređaja odjednom
- Vidi listu svih povezanih
- Prebacuj se između uređaja

---

## 🔧 Troubleshooting

### Uređaj se ne pojavljuje?
- Provjeri da su oba uređaja na istom WiFi/LAN-u
- Provjeri firewall (port 3000)
- Osvježi stranicu na Adminu

### Nema dozvole za screen/audio?
- HTTPS je potreban za WebRTC
- Na mobitelu, mora bit HTTPS ili localhost
- Safari ima posebne restrikcije

### Connection failed?
- Server mora biti pokrenut (`npm start`)
- Provjeri IP adresu (mora biti tačna)
- Provjeri konzolu u browseru za greške

---

## 🛡️ SIGURNOST

⚠️ **OVO JE ZA LOKALNI NETWORK SAMO!**

- ✅ Koristi samo na svojim uređajima
- ✅ Potrebna je dozvola korisnika (permission)
- ✅ Radi samo na lokalnoj mreži (LAN)
- ❌ NEMOJ eksponirati na internet bez SSL
- ❌ NEMOJ koristiti na tuđim uređajima bez dozvole

---

## 🌐 Za produkciju (HTTPS)

Za full funkcionalnost na mobitelu, trebaš HTTPS:

1. Generiši SSL certifikat:
```bash
openssl req -nodes -new -x509 -keyout server.key -out server.cert
```

2. Update `server.js` za HTTPS

3. Otvori preko `https://YOUR_IP:3000/device`

---

## 💡 Tipovi uređaja podržani

- 📱 iOS (iPhone, iPad) - Safari
- 🤖 Android - Chrome
- 💻 Desktop/Laptop - Chrome, Firefox, Edge
- 📟 Tablet - svi moderni browseri

---

## ❓ Pitanja?

Provjeri `README.md` za detaljnije info!

---

**Gotovo! Sad možeš monitorisati svoje uređaje preko LAN-a!** 🎉
