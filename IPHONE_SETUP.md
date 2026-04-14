# iPhone Setup Upute

## Korak 1 - Instaliraj certifikat (jednom zauvijek)

1. Na iPhoneu u **Safari** otvori:
   ```
   https://192.168.1.108:3000/cert
   ```
2. Pojavi se poruka "Profile Downloaded" → klikni **Zatvori**
3. Idi na **Postavke**
4. Skroz gore vidiš **"Profil preuzet"** → klikni
5. Klikni **Instaliraj** (gore desno)
6. Unesi PIN telefona
7. Klikni **Instaliraj** ponovo → **Gotovo**

## Korak 2 - Aktiviraj puno povjerenje certifikatu

1. Idi na **Postavke → Općenito → O uređaju**
2. Skrozi do dna → klikni **Postavke pouzdanosti certifikata**
3. Nađi certifikat (vidjet ćeš IP adresu npr. `192.168.1.108`)
4. Uključi **toggle** pored njega
5. Klikni **Nastavi** na upozorenju

## Korak 3 - Dozvoli kameru i mikrofon u Safari

1. Idi na **Postavke → Safari**
2. Skrozi do sekcije **Postavke za web stranice**
3. Klikni **Kamera** → odaberi **"Dozvoli"** ili **"Pitaj"**
4. Klikni **Mikrofon** → odaberi **"Dozvoli"** ili **"Pitaj"**

## Korak 4 - Dodaj na početni ekran (važno za pozadinu!)

Ovo omogućava rad u pozadini kad se ekran zaključa:

1. U Safariju otvori `https://192.168.1.108:3000/device`
2. Klikni **Share** dugme (kvadrat sa strelicom gore)
3. Odaberi **"Dodaj na početni ekran"**
4. Klikni **Dodaj**
5. Otvori app sa početnog ekrana (ne iz Safarija!)

## Korak 5 - Prva konekcija

1. Otvori app sa početnog ekrana
2. Unesi ime i klikni **Connect**
3. Klikni **Allow Camera & Microphone**
4. Na popup-u klikni **Dozvoli** (za mikrofon)
5. Na drugom popup-u klikni **Dozvoli** (za kameru)
6. Gotovo - ovo se sprema zauvijek!

## Rad u pozadini / zaključan ekran

App koristi audio session trik da ostane aktivan:

- **Safari u pozadini** (drugi app otvoren): ✅ radi automatski
- **Ekran zaključan**: ✅ radi ako je mikrofon bio aktivan (vidiš zelenu mikrofon ikonu u status baru)
- **Safari potpuno zatvoren**: ❌ ne radi (moraš ponovo otvoriti)

**Savjet:** Ako želiš da uvijek radi, ostavi ekran na minimalnoj osvjetljenosti umjesto kompletnog zaključavanja - ili koristi "Guided Access" u pristupačnosti.

## Troubleshooting

### "Veza nije sigurna" - Safari
→ Nisi uradio Korak 1-2. Certifikat nije instaliran/aktiviran.

### "User denied" odmah bez popup-a
→ Idi na **Postavke → Safari → Kamera** i **Mikrofon** → postavi na **"Pitaj"**

### Nema slike na admin panelu
→ Admin mora biti na `https://192.168.1.108:3000` (ne http!)

### iPhone nestaje sa liste kad se zaključa
→ Normalno - WebSocket se prekida. Kad otvoriš ekran, automatski se reconektuje.
