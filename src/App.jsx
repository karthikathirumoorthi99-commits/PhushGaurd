
import React, { useState } from "react";
import {
  Routes,
  Route,
  Link,
  Navigate,
  useLocation
} from "react-router-dom";

import {
  saveQRReport,
  checkDuplicateQR
} from "./firebase";

import LiveQRScanner from "./LiveQRScanner";
import UrlChecker from "./UrlChecker";
import StickerOCR from "./StickerOCR";
import "./App.css";

function App() {
  const location = useLocation();

  const [history, setHistory] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem("phishguardHistory") || "[]"
      );
    } catch {
      return [];
    }
  });

  const [stickerAmount, setStickerAmount] = useState("");

  // QR REPORT + DUPLICATE CHECK
  const saveReport = async (report) => {
    try {
      const isDuplicate = await checkDuplicateQR(report.value);

      if (isDuplicate) {
        alert("⚠️ Warning! This QR was previously reported!");
        return;
      }

      const saved = await saveQRReport(report.value);

      if (saved) {
        const updated = [report, ...history];

        setHistory(updated);

        localStorage.setItem(
          "phishguardHistory",
          JSON.stringify(updated)
        );

        alert("QR report saved successfully!");
      } else {
        alert("Firebase save failed!");
      }
    } catch (error) {
      console.error("QR report error:", error);
      alert("Unable to check QR report. Please try again.");
    }
  };

  return (
    <div className="app">

      {/* NAVBAR */}
      <header className="navbar">
        <Link to="/" className="brand">
          <img
            src="/phishguard-logo.png"
            alt="PhishGuard Logo"
            className="logo"
          />
          <span className="brand-name">PhishGuard</span>
        </Link>

        <nav className="nav-links">
          <Link
            to="/"
            className={location.pathname === "/" ? "active" : ""}
          >
            Home
          </Link>

          <Link
            to="/qr-scanner"
            className={location.pathname === "/qr-scanner" ? "active" : ""}
          >
            QR Scanner
          </Link>

          <Link
            to="/url-scanner"
            className={location.pathname === "/url-scanner" ? "active" : ""}
          >
            URL Checker
          </Link>

          <Link
            to="/history"
            className={location.pathname === "/history" ? "active" : ""}
          >
            History
          </Link>
        </nav>
      </header>

      {/* SEPARATE PAGES */}
      <Routes>

        <Route
          path="/"
          element={<Home firebaseStatus="Connected" />}
        />

        <Route
          path="/qr-scanner"
          element={
            <main className="page-content">
              <h1>QR Payment Scanner</h1>
              <p>Scan QR codes and inspect payment details.</p>

              <div className="page-card">
                <LiveQRScanner
                  onScan={(value) => {
                    saveReport({
                      id: Date.now(),
                      value,
                      date: new Date().toLocaleString()
                    });
                  }}
                />
              </div>

              <div className="page-card">
                <h2>Sticker Amount Detection</h2>

                <StickerOCR
                  onAmountDetected={setStickerAmount}
                />

                {stickerAmount && (
                  <p>
                    Detected Sticker Amount: ₹{stickerAmount}
                  </p>
                )}
              </div>
            </main>
          }
        />

        <Route
          path="/url-scanner"
          element={
            <main className="page-content">
              <h1>Fake URL Detector</h1>
              <p>Check suspicious website links.</p>

              <div className="page-card">
                <UrlChecker />
              </div>
            </main>
          }
        />

        <Route
          path="/history"
          element={
            <main className="page-content">
              <h1>Scan History</h1>

              {history.length === 0 ? (
                <div className="page-card">
                  No scan reports yet.
                </div>
              ) : (
                history.map((item) => (
                  <div className="page-card" key={item.id}>
                    <p>{item.value}</p>
                    <small>{item.date}</small>
                  </div>
                ))
              )}
            </main>
          }
        />

        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />

      </Routes>

      <footer className="site-footer">
        PhishGuard © 2026 | Stay Alert. Stay Protected.
      </footer>

    </div>
  );
}

// HOME PAGE
function Home({ firebaseStatus }) {
  return (
    <section className="landing-page">

      <div className="landing-hero">
        <div className="shield-icon">
          <img
            src="/phishguard-logo.png"
            alt="PhishGuard Protection"
            className="hero-logo"
          />
        </div>

        <p className="landing-tagline">
          SMART DIGITAL FRAUD PROTECTION
        </p>

        <h1>
          Your Digital Payments.
          <span>Your Protection.</span>
        </h1>

        <p className="landing-description">
          Protect yourself from suspicious QR codes and fake
          payment links. Scan, verify and stay protected
          with PhishGuard.
        </p>

        <div className="firebase-badge">
          <span className="status-dot"></span>
          Firebase: {firebaseStatus}
        </div>

        <div className="landing-buttons">
          <Link to="/qr-scanner" className="primary-btn">
            📷 Start QR Scan
          </Link>

          <Link to="/url-scanner" className="secondary-btn">
            🌐 Check URL
          </Link>
        </div>
      </div>

      <div className="landing-features">

        <div className="landing-feature">
          <span>📷</span>
          <h3>Smart QR Scanning</h3>
          <p>Analyse QR payment information.</p>
        </div>

        <div className="landing-feature">
          <span>🔍</span>
          <h3>URL Protection</h3>
          <p>Identify suspicious website signals.</p>
        </div>

        <div className="landing-feature">
          <span>💜</span>
          <h3>Payment Awareness</h3>
          <p>Compare displayed and encoded amounts.</p>
        </div>

      </div>

    </section>
  );
}

export default App;
