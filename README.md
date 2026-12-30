# Kampung Pisang: Angler's Legend (Batu Gajah, Perak)

Permainan simulasi memancing 3D berbahasa Malaysia yang memaparkan 8 lokasi Kampung Pisang, 45+ spesies ikan air tawar Asia & Malaysia serta 5 *Haiwan Ajaib* bonus, halangan dasar/arus sungai, sistem pemain tersuai (nama & avatar/muat naik gambar), dan **Carta Ranking** dalam talian menggunakan Firebase Firestore dengan sandaran automatik ke `localStorage`.

## Ciri Utama
- **Profil Pemancing Tersuai**: Pemain bebas menaip nama sendiri, memilih salah satu daripada 8 avatar sedia ada, atau memuat naik gambar profil sendiri (dimampatkan automatik ke JPEG Base64 ringkas).
- **Carta Ranking (Leaderboard)**: Memaparkan kedudukan penangkap teratas mengikut jumlah **Mata (Skor)**, gambar/avatar, bilangan tangkapan, dan ikan terberat.
- **Integrasi Firebase & Sandaran Tempatan**: Menggunakan Firebase Firestore + Log Masuk Google untuk berkongsi skor secara global. Jika Firebase belum dikonfigurasikan atau pemain di luar talian, game tetap berfungsi sepenuhnya menggunakan `localStorage`.

## Struktur Fail Utama
- `src/App.tsx` — Pengurusan skrin, modal, pemarkahan, dan penyegerakan profil/ranking.
- `src/components/LeaderboardModal.tsx` — Paparan Carta Ranking.
- `src/components/ProfileModal.tsx` — Suntingan nama, pilihan avatar, muat naik gambar, dan log masuk Google.
- `src/firebase/` — Konfigurasi Firebase (`config.ts`), pengendalian ralat (`errors.ts`), dan servis Firestore/Auth (`service.ts`).
- `src/game/avatars.ts` — 8 avatar SVG terbina dalam & pemampat gambar profil.
- `src/game/leaderboardLocal.ts` — Sandaran Carta Ranking dalam `localStorage`.
- `src/game/scoring.ts` — Pengiraan Mata (Skor) bagi setiap tangkapan.
- `firestore.rules` — Peraturan keselamatan Firestore.
- `firebase-blueprint.json` — Skema koleksi Firestore (`/leaderboard/{userId}` & `/players/{userId}`).

## Menjalankan Secara Tempatan
```bash
npm install
npm run dev
```

## Menyambungkan Projek Firebase Anda (Untuk Hosting GitHub)
1. Cipta projek di [Firebase Console](https://console.firebase.google.com/), aktifkan **Authentication (Google)** dan **Cloud Firestore**.
2. Salin `.env.example` kepada `.env` dan isi nilai projek anda:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_FIREBASE_DATABASE_ID` (`(default)` atau ID pangkalan data anda)
3. Muat naik peraturan keselamatan dalam `firestore.rules` melalui Firebase Console (Firestore > Rules) atau Firebase CLI:
   ```bash
   firebase deploy --only firestore:rules
   ```
4. Tambahkan domain GitHub Pages anda ke **Authentication > Settings > Authorized domains**.

## Hosting melalui GitHub
- Tolak repositori ini ke GitHub.
- Untuk bina produksi (`npm run build`), tetapkan pemboleh ubah `VITE_FIREBASE_*` sebagai **GitHub Repository Secrets / Environment Variables** jika menggunakan GitHub Actions, Vercel, atau Netlify.
- Pastikan fail `.env` sebenar tidak pernah dimasukkan ke dalam Git.
