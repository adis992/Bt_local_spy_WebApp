# Capacitor iOS Build Guide

## Šta je ovo?
Native iOS `.ipa` app koji radi u pozadini kao WhatsApp/Viber.  
Kad je instaliran, kamera/mikrofon rade **čak i kad je ekran zaključan**.

---

## Zahtjevi (potreban Mac!)
- **macOS** računar (MacBook, iMac, Mac Mini...)
- **Xcode** 15+ (besplatno iz App Store)
- **Apple ID** (besplatni - dovoljno za AltStore sideload)
- **Node.js** 18+ instaliran na Mac-u
- **AltStore** ili **Sideloadly** za instalaciju bez plaćene Apple Developer licence

---

## Korak 1: Preniesi projekt na Mac

```bash
# Opcija A: USB/AirDrop - kopiraj cijeli folder
# Opcija B: Git
git init && git add . && git push origin main
# pa na Macu: git clone ...

# Opcija C: SCP (ako ste na istoj mreži)
scp -r /home/noname/Desktop/Bt_local_spy_WebApp user@mac:/Users/user/Desktop/
```

---

## Korak 2: Instaliraj dependencies na Macu

```bash
cd Bt_local_spy_WebApp
npm install
```

---

## Korak 3: Dodaj iOS platform

```bash
npx cap add ios
npx cap sync
```

Ovo kreira `ios/` folder sa Xcode projektom unutra.

---

## Korak 4: Konfiguriši Background Mode u Xcode

```bash
npx cap open ios
```

U Xcode-u:
1. Klikni na **App** projekat (lijevo, plava ikona)
2. Odaberi **Target** → **DeviceMonitor**
3. Tab **Signing & Capabilities**
4. Klikni **+ Capability**
5. Dodaj **Background Modes**
6. Uključi checkboxove:
   - ✅ Audio, AirPlay, and Picture in Picture
   - ✅ Voice over IP

Ovo omogućava da app drži audio session aktivan u pozadini!

---

## Korak 5: Podesi Signing

U Xcode → **Signing & Capabilities**:
- **Team**: Odaberi tvoj Apple ID (dodaj ga ako nije → Add Account)
- **Bundle Identifier**: `com.btlocal.devicemonitor` (ili bilo šta único)
- Xcode će automatski kreirati provisioning profile

---

## Korak 6: Build i instalacija

### Opcija A: Direktno na telefon (USB)
1. Spoji iPhone USB kablom
2. Xcode → Odaberi tvoj iPhone kao target (gore lijevo)
3. Klikni ▶ Play dugme
4. Na iPhoneu: **Postavke → Opće → VPN i upravljanje uređajem** → Trust developer

### Opcija B: AltStore (bez Mac-a svaki put)
1. Instaliraj [AltStore](https://altstore.io) na Mac + iPhone
2. U Xcode: **Product → Archive**
3. Distribute App → Ad Hoc → Export `.ipa`
4. U AltStore-u: **+** → odaberi `.ipa` file

### Opcija C: Sideloadly
1. Preuzmi [Sideloadly](https://sideloadly.io)
2. Export `.ipa` iz Xcode
3. Sideloadly: prevuci `.ipa`, unesi Apple ID, Install

---

## Info.plist (automatski se dodaje via Capacitor)

Capacitor automatski dodaje potrebne permissije, ali provjeri da `ios/App/App/Info.plist` sadrži:

```xml
<key>NSCameraUsageDescription</key>
<string>Potreban pristup kameri za streaming</string>
<key>NSMicrophoneUsageDescription</key>
<string>Potreban pristup mikrofonu za audio streaming</string>
<key>UIBackgroundModes</key>
<array>
    <string>audio</string>
    <string>voip</string>
</array>
```

---

## Kako app radi

1. **Prvo pokretanje**: App traži IP adresu servera (tvoj računar, npr. `192.168.1.108`)
2. App se spaja na `wss://192.168.1.108:3000`
3. Traži dozvole za kameru/mikrofon (samo jednom)
4. **Ostaje živ u pozadini** zahvaljujući Background Audio mode
5. Kontroler (browser na računaru) vidi uređaj i može pristupiti kamerom/mikrofonom

---

## Troubleshooting

**"Untrusted Developer" na iPhoneu:**  
Postavke → Opće → VPN i upravljanje uređajem → odaberi tvoj email → Trust

**App expirira za 7 dana (besplatni Apple ID):**  
Reinstaliraj iz Xcode ili AltStore-a. Plaćeni Apple Developer account ($99/god) daje 1 godinu.

**Kamera ne radi u pozadini:**  
WKWebView ne daje pristup kamerom u pozadini - to je iOS ograničenje čak i za native appove.  
Mikrofon i WebSocket veza RADE u pozadini.

**Server nedostupan:**  
- Provjeri da su iPhone i računar na istoj WiFi mreži
- Provjeri da server radi: `node server.js` na računaru
- U app-u pritisni "Promijeni server adresu" i unesi novi IP

---

## Alternativa: TestFlight (za dijeljenje s drugima)

Zahtijeva plaćeni Apple Developer Program ($99/god):
```bash
# U Xcode: Product → Archive → Distribute → App Store Connect
# Pa u App Store Connect: TestFlight → Add testers
```
