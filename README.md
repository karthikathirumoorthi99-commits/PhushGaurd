# 🛡️ PhishGuard – Smart Payment Security

**Scan. Verify. Protect.**

PhishGuard is a digital payment fraud awareness project designed to help users identify suspicious UPI QR codes and potentially unsafe payment links before proceeding.

It provides QR scanning, QR risk checks, duplicate report detection, URL checking, and scan history.

## 🚀 Live Demo

[Visit PhishGuard](https://phush-gaurd.vercel.app)

## ✨ Features

- **Live QR Scanner:** Scan UPI QR codes using your device camera.
- **QR Risk Analysis:** Inspect encoded UPI payment details and identify potential warning signals.
- **Duplicate QR Detection:** Check whether a QR code has previously been reported.
- **Sticker OCR:** Read displayed amount information from payment stickers.
- **Fake URL Detector:** Check URLs for suspicious patterns.
- **Scan History:** View previously scanned QR records.
- **Chrome Extension:** Provides additional QR fraud-awareness functionality through a browser extension.

## 🛠️ Technologies Used

- React.js
- Vite
- JavaScript
- CSS
- Firebase Firestore
- HTML5 QR Code Scanner

## 📂 Project Structure

```text
PhishGuard/
├── public/
│   └── phishguard-logo.png
├── src/
│   ├── App.jsx
│   ├── App.css
│   ├── firebase.js
│   └── components/
├── chrome-extension/
├── index.html
├── package.json
└── README.md
```

## 💻 Run Locally

1. Clone the repository:

```bash
git clone https://github.com/karthikathirumoorthi99-commits/PhushGaurd.git
```

2. Open the project folder:

```bash
cd PhushGaurd
```

3. Install dependencies:

```bash
npm install
```

4. Configure your Firebase project in the appropriate configuration file.

5. Start the development server:

```bash
npm run dev
```

6. Open the local URL displayed in your terminal.

## 🔥 Firebase Integration

PhishGuard uses Firebase Firestore for storing and checking previously reported QR information.

Configure your own Firebase project and keep credentials and sensitive configuration details out of public repositories.

## 🌐 Chrome Extension

The project also includes a Chrome extension inside the `chrome-extension` folder.

To test it, open Chrome's Extensions page, enable Developer mode, and load the extension folder using **Load unpacked**, provided it contains a valid extension manifest.

## ⚠️ Disclaimer

PhishGuard is an educational fraud-awareness tool. It analyses QR-encoded information and selected risk signals. It does not verify actual bank transactions, confirm the identity of a payment recipient, or guarantee that a QR code or URL is safe.

Always verify payment details through your trusted banking or payment application before making a payment.

## 🎯 Project Goal

To promote digital payment awareness and help users recognise potential UPI-related fraud risks.

---

**PhishGuard © 2026 | Stay Alert. Stay Protected.**
