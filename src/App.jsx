
import { useState, useEffect, useCallback } from "react";

import {
  collection,
  addDoc,
  getDocs,
  query,
  where
} from "firebase/firestore";

import { auth, db, signInAnonymously } from "./firebase";

import LiveQRScanner from "./LiveQRScanner";
import UrlChecker from "./UrlChecker";
import StickerOCR from "./StickerOCR";

import "./App.css";

function App() {
  const [qrText, setQrText] = useState("");
  const [qrRisk, setQrRisk] = useState(null);
  const [scanning, setScanning] = useState(false);

  const [stickerAmount, setStickerAmount] = useState("");
  const [history, setHistory] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem("phishguardHistory") || "[]"
      );
    } catch {
      return [];
    }
  });

  const [firebaseStatus, setFirebaseStatus] =
    useState("Connecting...");

  const [checkingQR, setCheckingQR] = useState(false);

  // Firebase Authentication
  useEffect(() => {
    signInAnonymously(auth)
      .then(() => {
        setFirebaseStatus("Connected");
      })
      .catch((error) => {
        console.error("Firebase Auth Error:", error);
        setFirebaseStatus("Connection failed");
      });
  }, []);

  // QR Analysis and Shared Report Check
  const analyzeScannedQR = useCallback(async (data) => {
    setQrText(data);
    setQrRisk(null);
    setScanning(false);
    setCheckingQR(true);

    const reasons = [];
    let risk = "LOW";

    let upiId = "";
    let receiver = "";
    let amount = "";

    try {
      if (/^upi:\/\/pay/i.test(data)) {
        const parsed = new URL(data);

        upiId = parsed.searchParams.get("pa") || "";
        receiver = parsed.searchParams.get("pn") || "";
        amount = parsed.searchParams.get("am") || "";

        if (!upiId || !/^[^@\s]+@[^@\s]+$/.test(upiId)) {
          reasons.push("UPI ID format is missing or unusual.");
        }

        if (!amount) {
          reasons.push("QR does not contain a fixed payment amount.");
        } else if (
          !Number.isFinite(Number(amount)) ||
          Number(amount) <= 0
        ) {
          reasons.push("QR contains an invalid payment amount.");
        }
      } else if (/^https?:\/\//i.test(data)) {
        const parsed = new URL(data);
        const host = parsed.hostname.toLowerCase();

        if (parsed.protocol !== "https:") {
          reasons.push("Website does not use HTTPS.");
        }

        if (host.includes("xn--")) {
          reasons.push("Encoded domain name detected.");
        }

        if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
          reasons.push("Website uses an IP address.");
        }

        if (parsed.username || parsed.password) {
          reasons.push("URL contains hidden credentials.");
        }

        if (
          ["bit.ly", "tinyurl.com", "t.co", "shorturl.at"].includes(host)
        ) {
          reasons.push("Shortened URL detected.");
        }
      } else {
        risk = "UNKNOWN";
        reasons.push("Unsupported QR format.");
      }
    } catch {
      risk = "UNKNOWN";
      reasons.push("QR data could not be analysed.");
    }

    // Local history check
    const previous = history.find(
      (item) => item.qrText === data
    );

    if (previous) {
      risk = "HIGH";
      reasons.push("This QR was previously reported on this device.");
    }

    // Shared Firestore report check
    try {
      if (auth.currentUser) {
        const reportsRef = collection(db, "qrReports");

        const existingReport = query(
          reportsRef,
          where("qrText", "==", data)
        );

        const snapshot = await getDocs(existingReport);

        if (!snapshot.empty) {
          risk = "HIGH";
          reasons.push("This QR has previously been reported by a user.");
        }
      }
    } catch (error) {
      console.error("Shared QR Check Error:", error);
      reasons.push("Could not check shared reports.");
    }

    if (risk !== "HIGH" && risk !== "UNKNOWN") {
      if (reasons.length >= 2) {
        risk = "HIGH";
      } else if (reasons.length === 1) {
        risk = "MEDIUM";
      }
    }

    setQrRisk({
      risk,
      reasons,
      upiId,
      receiver,
      amount
    });

    setCheckingQR(false);
  }, [history]);

  const handleLiveScan = useCallback((decodedText) => {
    analyzeScannedQR(decodedText);
  }, [analyzeScannedQR]);

  // Save QR report to Firestore
  const reportQR = async () => {
    if (!qrText || !qrRisk) return;

    try {
      const user = auth.currentUser;

      if (!user) {
        alert("Firebase authentication is not ready. Try again.");
        return;
      }

      const reportsRef = collection(db, "qrReports");

      const existingReport = query(
        reportsRef,
        where("qrText", "==", qrText)
      );

      const snapshot = await getDocs(existingReport);

      if (!snapshot.empty) {
        alert("This QR has already been reported.");
        return;
      }

      const record = {
        qrText,
        date: new Date().toLocaleString(),
        reporterUid: user.uid,
        status: "user-reported"
      };

      const docRef = await addDoc(reportsRef, record);

      const localRecord = {
        id: docRef.id,
        qrText,
        date: record.date
      };

      const updated = [...history, localRecord];

      setHistory(updated);

      localStorage.setItem(
        "phishguardHistory",
        JSON.stringify(updated)
      );

      setQrRisk((previous) => ({
        ...previous,
        risk: "HIGH",
        reasons: [
          ...previous.reasons,
          "Reported by a user."
        ]
      }));

      alert("QR report successfully saved to Firebase!");

    } catch (error) {
      console.error("QR Report Error:", error);
      alert("Could not save report. Please try again.");
    }
  };

  const startNewScan = () => {
    setQrText("");
    setQrRisk(null);
    setStickerAmount("");
    setScanning(true);
  };

  // Amount comparison
  const stickerValue = Number(stickerAmount);
  const qrValue = Number(qrRisk?.amount);

  const validSticker =
    stickerAmount.trim() !== "" &&
    Number.isFinite(stickerValue) &&
    stickerValue > 0;

  const validQRAmount =
    qrRisk?.amount !== "" &&
    qrRisk?.amount != null &&
    Number.isFinite(qrValue) &&
    qrValue > 0;

  const amountMismatch =
    validSticker &&
    validQRAmount &&
    Math.abs(stickerValue - qrValue) > 0.001;

  return (
    <div className="app">

      <nav className="navbar">
        <h2>🛡️ PhishGuard</h2>
        <span>Digital Fraud Protection</span>
      </nav>

      <header className="hero">
        <h1>Smart QR & UPI Protection</h1>

        <p>
          Scan QR codes and check suspicious payment links.
        </p>

        <p>Firebase Status: {firebaseStatus}</p>
      </header>

      <main className="container">

        <section className="scanner-card">
          <h2>📷 Live QR Scanner</h2>

          {!scanning ? (
            <button onClick={startNewScan}>
              Start QR Scan
            </button>
          ) : (
            <>
              <LiveQRScanner onScan={handleLiveScan} />

              <button onClick={() => setScanning(false)}>
                Stop Scan
              </button>
            </>
          )}

          {checkingQR && (
            <p>Checking QR security and shared reports...</p>
          )}
        </section>

        {qrRisk && (
          <section className="result-card">

            <h2>QR Analysis Result</h2>

            <p>
              <strong>Risk Level:</strong>{" "}
              <span className={`risk-${qrRisk.risk.toLowerCase()}`}>
                {qrRisk.risk}
              </span>
            </p>

            {qrRisk.upiId && (
              <p>
                <strong>UPI ID:</strong> {qrRisk.upiId}
              </p>
            )}

            {qrRisk.receiver && (
              <p>
                <strong>Receiver:</strong> {qrRisk.receiver}
              </p>
            )}

            {qrRisk.amount && (
              <p>
                <strong>QR Amount:</strong> ₹{qrRisk.amount}
              </p>
            )}

            <h3>Security Checks</h3>

            {qrRisk.reasons.length === 0 ? (
              <p>No obvious warning signs detected.</p>
            ) : (
              <ul>
                {qrRisk.reasons.map((reason, index) => (
                  <li key={index}>{reason}</li>
                ))}
              </ul>
            )}

            <p>
              Note: This is an automated preliminary check.
              A LOW risk result does not guarantee that a QR
              code or payment receiver is legitimate.
            </p>

            <button onClick={reportQR}>
              Report Suspicious QR
            </button>

          </section>
        )}

        <StickerOCR
          onAmountDetected={setStickerAmount}
        />

        <section className="amount-card">
          <h3>💰 Sticker & QR Amount Comparison</h3>

          <label>Sticker Amount (₹)</label>

          <input
            type="number"
            min="0"
            value={stickerAmount}
            onChange={(event) =>
              setStickerAmount(event.target.value)
            }
            placeholder="Enter sticker amount"
          />

          {validSticker && validQRAmount && (
            <p>
              {amountMismatch ? (
                <strong>
                  ⚠️ Amount mismatch! Check before making payment.
                </strong>
              ) : (
                <strong>
                  Amounts match. Still verify payment details.
                </strong>
              )}
            </p>
          )}
        </section>

        <UrlChecker />

        <section className="history-card">
          <h2>📋 Report History</h2>

          {history.length === 0 ? (
            <p>No QR reports on this device.</p>
          ) : (
            history.map((item, index) => (
              <div key={item.id || index}>
                <p>Report {index + 1}</p>
                <p>{item.date}</p>
                <p>
                  {item.qrText.slice(0, 80)}
                </p>
              </div>
            ))
          )}
        </section>

      </main>

      <footer>
        <p>
          PhishGuard – Smart Digital Fraud Awareness
        </p>
        <p>
          Always verify receiver details in your payment app.
        </p>
      </footer>

    </div>
  );
}

export default App;
