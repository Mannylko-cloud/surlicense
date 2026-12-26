# SurLicense — Novex & PPL Music License Guide + Auto Drive Sorter

A bilingual (**Hinglish / English**) **Progressive Web App (PWA)** installable on both **laptop and mobile**, built to help DJs, event planners, hotels, cafes, and wedding organizers understand **Novex**, **PPL India**, **IPRS**, and **Section 52(1)(za)** — and automatically separate songs into license folders inside **Google Drive** or **Local Folders**.

## Download & Install

- **Android:** [Download APK](https://github.com/Mannylko-cloud/surlicense/releases/download/android-latest/SurLicense-android.apk) — direct test build. Allow "install unknown apps" if your phone asks. Play Store release comes later.
- **Windows:** Open the live app in Edge or Chrome, click the Install icon in the address bar, then click **Install**.
- **Apple (iPhone / iPad):** Open the live app in Safari, tap **Share**, then **Add to Home Screen**. On Mac: Safari, then **File → Add to Dock**.

Live app: https://mannylko-cloud.github.io/surlicense/

## Features

- **Complete License Guide** (`Guide`): Accurate overview of Novex Communications, PPL India, IPRS, RMPL, side-by-side comparison table, interactive event/venue license checker, Section 52(1)(za) wedding exemption explainer + real-world venue note, Saregama catalog shift notice, FAQs, and official verification links.
- **Label & Song Database** (`Database`): Searchable built-in directory of major Indian & international labels (Saregama, Zee Music, YRF, Tips, Shemaroo, T-Series, Sony, Universal, Warner, Times Music, etc.), popular sample tracks, **Add Custom Rule**, **Import CSV/JSON** (with downloadable template), and **Export CSV**.
- **Auto Drive & Folder Sorter** (`Sorter`):
  - **Local Folder Mode**: Real browser File System Access API (`showDirectoryPicker`) to read ID3v2/ID3v1/M4A metadata (`TPUB`, `TCOP`, Title, Artist, Album, Comment), create subfolders, and **Copy** or **Move** audio files. Includes a **mobile fallback** with multi-file/folder picker and **Organized ZIP download** (including `SurLicense_Report.csv`).
  - **Google Drive Mode**: Client-side **Google OAuth 2.0 + Drive REST API v3** integration. Browse Drive folders, scan audio tracks, create license subfolders, **Copy** or **Move** files directly in Drive, and **Undo** moves.
  - **Demo Sandbox Mode**: Test classification on 16 realistic Indian DJ tracks with zero setup.
  - **Safe Preview-First Workflow**: Review every match with confidence level and exact reason, override any track manually, rename destination folders, filter by license, and export CSV reports.
- **Installable Offline PWA**: Includes Web App Manifest, Service Worker caching (`sw.js`), and crisp SVG/PNG icons (`192x192` & `512x512`).

## Run Locally

```bash
pnpm install
pnpm dev
```

## Build for Production

```bash
pnpm build
pnpm preview
```

Deploy the `dist/` folder to any HTTPS host (Vercel, Netlify, Cloudflare Pages, GitHub Pages) to install it as a PWA on Android, iOS, Windows, and macOS and enable Google Drive OAuth login.

## Disclaimer

Neither Novex nor PPL provides a free public API for automated bulk track lookup. SurLicense is an organizational and educational tool — always verify disputed, remix, mashup, or "Verify" tracks on official portals (`novex.in` and `pplindia.org/songs`) before commercial events.
