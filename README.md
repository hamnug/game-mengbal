# MENGBAL

Sepak bola jalanan 3D arcade di browser. Semua model, tekstur, dan suara dibuat lewat kode (tanpa aset pihak ketiga, kecuali font berlisensi OFL dari Fontsource).

Main online: https://hamnug.github.io/game-mengbal/

## Menjalankan

    npm install
    npm run dev        # http://localhost:5173, untuk pengembangan
    npm run hp         # versi jadi untuk HP di Wi-Fi yang sama, port 4173
    npm run build      # hasil di dist/
    npm test           # simulasi laga penuh AI vs AI + uji kontrol

## Arsitektur

| Folder | Isi |
| --- | --- |
| `src/game/match` | `MatchEngine`: simulasi 60 Hz tanpa React, bisa diuji di Node |
| `src/game/physics` | Dunia Rapier: bola, dinding, gawang, kapsul pemain |
| `src/game/ball` | Jenis tendangan, balistik, prediksi lintasan |
| `src/game/ai` | Peran menyerang, bertahan, mengejar bola, kiper |
| `src/game/controls` | Keyboard, gamepad, dan sentuhan menjadi satu `HumanInput` |
| `src/game/animation` | Kerangka, clip aksi, pencampuran dengan lokomosi |
| `src/systems` | Audio sintesis, skill moves, combo, statistik, latihan, turnamen, misi |
| `src/data` | Tim, pemain, stadion |
| `src/components` | Scene 3D, HUD, menu |

Engine mengirim `MatchEvent`; audio, efek, dan HUD hanya mendengarkan. Desktop dan HP memakai engine yang sama.

## Status

- [x] Phase 1: core gameplay
- [x] Phase 2: skill moves, combo, bicycle kick
- [x] Phase 3: 8 tim, 5 stadion, turnamen, tarkam challenge, kustomisasi pemain
- [x] Phase 4: polish
