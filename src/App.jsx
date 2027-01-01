
import React, { useState, useCallback, useEffect } from "react";
import LiveQRScanner from "./LiveQRScanner";
import UrlChecker from "./UrlChecker";
import StickerOCR from "./StickerOCR";
import PaymentScreenshotChecker from "./PaymentScreenshotChecker";
import { saveQRReport, checkDuplicateQR } from "./firebase";
import "./App.css";

const translations = {
  en: {
    home: "SMART PAYMENT SECURITY",
    title: "Scan. Verify. Protect.",
    description: "Protect yourself from suspicious QR codes and fake websites.",
    scanner: "Live QR Payment Scanner",
    start: "Start Live Scanner",
    stop: "Stop Scanner",
    result: "QR Scan Result",
    history: "Scan & Report History",
    url: "Fake URL Detector",
    sticker: "Sticker Amount Detection",
    screenshot: "Fake Payment Screenshot Awareness",
    quiz: "Fraud Awareness Quiz",
    report: "Report this QR as suspicious",
    newScan: "Scan Another QR",
    download: "Print PDF Report",
    safe: "No obvious risk signals",
    warning: "Review carefully",
    high: "High risk signals",
    amount: "QR Amount",
    detected: "Detected Sticker Amount",
    mismatch: "Amount mismatch detected!",
    match: "Amounts match.",
    noAmount: "Unable to compare amounts.",
    total: "Total Reports",
    disclaimer: "This is a preliminary security check, not proof of fraud or genuineness."
  },
  ta: {
    home: "பாதுகாப்பான டிஜிட்டல் பணப்பரிவர்த்தனை",
    title: "ஸ்கேன் செய். சரிபார். பாதுகாப்பாக இரு.",
    description: "சந்தேகமான QR குறியீடுகள் மற்றும் போலி இணையதளங்களிலிருந்து பாதுகாப்பாக இருங்கள்.",
    scanner: "நேரடி QR ஸ்கேனர்",
    start: "ஸ்கேனரை தொடங்கு",
    stop: "ஸ்கேனரை நிறுத்து",
    result: "QR ஸ்கேன் முடிவு",
    history: "ஸ்கேன் மற்றும் புகார் வரலாறு",
    url: "போலி URL கண்டறிதல்",
    sticker: "ஸ்டிக்கர் தொகை கண்டறிதல்",
    screenshot: "போலி Payment Screenshot விழிப்புணர்வு",
    quiz: "மோசடி விழிப்புணர்வு வினாடி வினா",
    report: "இந்த QR-ஐ புகாரளி",
    newScan: "மீண்டும் ஸ்கேன் செய்",
    download: "PDF அறிக்கை அச்சிடு",
    safe: "வெளிப்படையான ஆபத்து அறிகுறிகள் இல்லை",
    warning: "கவனமாக சரிபார்க்கவும்",
    high: "அதிக ஆபத்து அறிகுறிகள்",
    amount: "QR தொகை",
    detected: "கண்டறியப்பட்ட ஸ்டிக்கர் தொகை",
    mismatch: "தொகை வேறுபாடு கண்டறியப்பட்டது!",
    match: "இரண்டு தொகைகளும் ஒன்றாக உள்ளன.",
    noAmount: "தொகையை ஒப்பிட முடியவில்லை.",
    total: "மொத்த புகார்கள்",
    disclaimer: "இது ஆரம்பநிலை பாதுகாப்பு சோதனை மட்டுமே. மோசடி அல்லது உண்மைத்தன்மைக்கான உறுதி அல்ல."
  }
};

const quizQuestions = [
  {
    question: "Someone sends a screenshot as payment proof. What should you do?",
    options: [
      "Trust the screenshot",
      "Check your own payment app transaction history",
      "Share your OTP"
    ],
    answer: 1
  },
  {
    question: "A QR code asks you to enter your UPI PIN to receive money. What should you do?",
    options: [
      "Enter the PIN",
      "Stop and verify",
      "Share your PIN"
    ],
    answer: 1
  },
  {
    question: "What should you do before opening a suspicious link?",
    options: [
      "Check the website address carefully",
      "Enter your password immediately",
      "Share the link with everyone"
    ],
    answer: 0
  }
];

// QR analysis
function analyzeScannedQR(data) {
  const reasons = [];
  let upiId = "";
  let receiver = "";
  let amount = null;
  let type = "UNKNOWN";

  try {
    if (/^upi:\/\/pay/i.test(data)) {
      type = "UPI";

      const parsed = new URL(data);
      upiId = parsed.searchParams.get("pa") || "";
      receiver = parsed.searchParams.get("pn") || "";

      const amountText = parsed.searchParams.get("am");

      if (!upiId || !/^[^@\s]+@[^@\s]+$/.test(upiId)) {
        reasons.push("UPI ID is missing or has an unusual format.");
      }

      if (amountText !== null && amountText !== "") {
        if (/^\d+(\.\d{1,2})?$/.test(amountText)) {
          const numericAmount = Number(amountText);

          if (Number.isFinite(numericAmount) && numericAmount > 0) {
            amount = numericAmount;
          } else {
            reasons.push("Invalid encoded payment amount.");
          }
        } else {
          reasons.push("Unusual encoded amount format.");
        }
      }
    } else if (/^https?:\/\//i.test(data)) {
      type = "URL";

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
        reasons.push("URL contains embedded credentials.");
      }

      const shorteners = [
        "bit.ly",
        "tinyurl.com",
        "t.co",
        "shorturl.at"
      ];

      if (shorteners.includes(host)) {
        reasons.push("Shortened URL detected.");
      }

      if (host.split(".").length > 4) {
        reasons.push("Unusually complex subdomain structure.");
      }
    } else {
      reasons.push("Unsupported QR format.");
    }
  } catch {
    reasons.push("QR information could not be analysed.");
  }

  let risk = "LOW";

  if (reasons.length >= 2) {
    risk = "HIGH";
  } else if (reasons.length === 1) {
    risk = "MEDIUM";
  }

  if (type === "UNKNOWN") {
    risk = "UNKNOWN";
  }

  return {
    type,
    risk,
    reasons,
    upiId,
    receiver,
    amount
  };
}

// AI-assisted explanation using security signals
function generateAIExplanation(result, language) {
  if (!result) return "";

  if (language === "ta") {
    if (result.risk === "HIGH") {
      return "பல பாதுகாப்பு எச்சரிக்கைகள் கண்டறியப்பட்டுள்ளன. இந்த QR தகவலை கவனமாக சரிபார்க்கவும். உறுதி செய்யாமல் பணம் செலுத்த வேண்டாம்.";
    }

    if (result.risk === "MEDIUM") {
      return "சில சந்தேகமான அறிகுறிகள் உள்ளன. பணம் செலுத்துவதற்கு முன்பு பெறுநர் விவரங்களையும் தொகையையும் சரிபார்க்கவும்.";
    }

    if (result.risk === "UNKNOWN") {
      return "இந்த QR வடிவத்தை முழுமையாக ஆய்வு செய்ய முடியவில்லை. நம்பகமான Payment App மூலம் விவரங்களைச் சரிபார்க்கவும்.";
    }

    return "கிடைத்த தகவல்களில் வெளிப்படையான ஆபத்து அறிகுறிகள் இல்லை. இருந்தாலும் பணம் செலுத்தும் முன் விவரங்களைச் சரிபார்க்கவும்.";
  }

  if (result.risk === "HIGH") {
    return "Multiple warning signals were detected. Carefully review the QR information and do not proceed without independent verification.";
  }

  if (result.risk === "MEDIUM") {
    return "Some unusual signals were found. Verify the receiver details and payment amount before proceeding.";
  }

  if (result.risk === "UNKNOWN") {
    return "This QR format could not be fully analysed. Verify the details using a trusted payment application.";
  }

  return "No obvious warning signals were found in the available information. Always verify payment details before proceeding.";
}

// Amount comparison
function compareAmounts(qrAmount, stickerAmount) {
  if (
    qrAmount === null ||
    stickerAmount === "" ||
    stickerAmount === null ||
    stickerAmount === undefined
  ) {
    return "unknown";
  }

  const qrValue = Number(qrAmount);
  const stickerValue = Number(stickerAmount);

  if (
    !Number.isFinite(qrValue) ||
    !Number.isFinite(stickerValue) ||
    qrValue <= 0 ||
    stickerValue <= 0
  ) {
    return "unknown";
  }

  return Math.round(qrValue * 100) === Math.round(stickerValue * 100)
    ? "match"
    : "mismatch";
}

function App() {
  const [language, setLanguage] = useState("en");
  const [largeMode, setLargeMode] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);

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

  const [quizIndex, setQuizIndex] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);

  const t = translations[language];

  useEffect(() => {
    localStorage.setItem(
      "phishguardHistory",
      JSON.stringify(history)
    );
  }, [history]);

  const speak = (message) => {
    if (!("speechSynthesis" in window)) {
      alert("Voice guidance is not supported in this browser.");
      return;
    }

    window.speechSynthesis.cancel();

    const speech = new SpeechSynthesisUtterance(message);
    speech.lang = language === "ta" ? "ta-IN" : "en-IN";
    speech.rate = 0.9;

    window.speechSynthesis.speak(speech);
  };

  const toggleVoice = () => {
    const next = !voiceEnabled;
    setVoiceEnabled(next);

    if (next) {
      speak(
        language === "ta"
          ? "பிஷ்கார்டுக்கு வரவேற்கிறோம். உங்கள் QR குறியீட்டை பாதுகாப்பாக சரிபார்க்கவும்."
          : "Welcome to PhishGuard. Check your QR code carefully."
      );
    } else {
      window.speechSynthesis?.cancel();
    }
  };

  const addHistory = (record) => {
    setHistory((previous) => [
      record,
      ...previous
    ].slice(0, 100));
  };

  const analyzeQR = useCallback((data) => {
    const result = analyzeScannedQR(data);

    setQrText(data);
    setQrRisk(result);
    setScanning(false);
    setStickerAmount("");

    addHistory({
      id: Date.now(),
      type: "QR Scan",
      date: new Date().toLocaleString(),
      risk: result.risk,
      receiver: result.receiver,
      upiId: result.upiId,
      amount: result.amount
    });

    if (voiceEnabled) {
      speak(
        language === "ta"
          ? "QR ஸ்கேன் முடிந்தது. முடிவை திரையில் சரிபார்க்கவும்."
          : "QR scan completed. Please review the result."
      );
    }
  }, [voiceEnabled, language]);

  const handleLiveScan = useCallback(
    (decodedText) => {
      analyzeQR(decodedText);
    },
    [analyzeQR]
  );

  const riskScore = qrRisk
    ? qrRisk.risk === "HIGH"
      ? 80
      : qrRisk.risk === "MEDIUM"
      ? 45
      : qrRisk.risk === "UNKNOWN"
      ? 60
      : 10
    : 0;

  const amountComparison = compareAmounts(
    qrRisk?.amount ?? null,
    stickerAmount
  );

  const aiExplanation = generateAIExplanation(
    qrRisk,
    language
  );

  const reportQR = async () => {
    if (!qrText || !qrRisk) return;

    try {
      const duplicate = await checkDuplicateQR(qrText);

      if (duplicate) {
        alert("Warning: This QR was previously reported.");
        return;
      }

      const saved = await saveQRReport(qrText);

      if (saved) {
        addHistory({
          id: Date.now(),
          type: "Community Report",
          qrText,
          date: new Date().toLocaleString(),
          risk: qrRisk.risk
        });

        alert("Community report submitted successfully.");
      } else {
        alert("Unable to save report.");
      }
    } catch (error) {
      console.error(error);
      alert("Unable to submit report. Please try again.");
    }
  };

  const startNewScan = () => {
    setQrText("");
    setQrRisk(null);
    setStickerAmount("");
    setScanning(true);
  };

  const answerQuiz = (selected) => {
    const current = quizQuestions[quizIndex];

    if (selected === current.answer) {
      setQuizScore((previous) => previous + 1);
    }

    if (quizIndex + 1 < quizQuestions.length) {
      setQuizIndex((previous) => previous + 1);
    } else {
      setQuizFinished(true);
    }
  };

  const resetQuiz = () => {
    setQuizIndex(0);
    setQuizScore(0);
    setQuizFinished(false);
  };

  const clearHistory = () => {
    if (window.confirm("Clear all local scan history?")) {
      setHistory([]);
    }
  };

  return (
    <div className={`app ${largeMode ? "accessibility-mode" : ""}`}>
      <header className="navbar">
        <div className="logo-container">
          <img
            src="/phishguard-logo.png"
            alt="PhishGuard Logo"
            className="logo"
          />
          <h2>PhishGuard</h2>
        </div>

        <div className="settings">
          <button onClick={() => setLanguage("en")}>
            English
          </button>

          <button onClick={() => setLanguage("ta")}>
            தமிழ்
          </button>

          <button onClick={toggleVoice}>
            {voiceEnabled ? "🔊 Voice ON" : "🔇 Voice OFF"}
          </button>

          <button onClick={() => setLargeMode(!largeMode)}>
            {largeMode ? "Normal Mode" : "A+ Accessibility"}
          </button>
        </div>
      </header>

      <main className="container">
        <section className="hero">
          <p className="tagline">{t.home}</p>
          <h1>{t.title}</h1>
          <p>{t.description}</p>
        </section>

        <section className="scanner-card">
          <h2>📷 {t.scanner}</h2>

          {!scanning && (
            <button onClick={startNewScan}>
              {t.start}
            </button>
          )}

          {scanning && (
            <>
              <div className="camera-area">
                <LiveQRScanner onScan={handleLiveScan} />
              </div>

              <button
                className="stop-button"
                onClick={() => setScanning(false)}
              >
                {t.stop}
              </button>
            </>
          )}
        </section>

        {qrRisk && (
          <section className="result-card">
            <h2>🔍 {t.result}</h2>

            <div className={`risk ${qrRisk.risk.toLowerCase()}`}>
              {qrRisk.risk === "HIGH" && `🚨 ${t.high}`}
              {qrRisk.risk === "MEDIUM" && `⚠️ ${t.warning}`}
              {qrRisk.risk === "LOW" && `✓ ${t.safe}`}
              {qrRisk.risk === "UNKNOWN" && "Unknown QR format"}
            </div>

            <h3>Risk Score: {riskScore}/100</h3>

            <div className="risk-meter">
              <div
                className="risk-meter-fill"
                style={{ width: `${riskScore}%` }}
              />
            </div>

            {qrRisk.upiId && (
              <p><b>UPI ID:</b> {qrRisk.upiId}</p>
            )}

            {qrRisk.receiver && (
              <p><b>Receiver:</b> {qrRisk.receiver}</p>
            )}

            <h3>Security Checks</h3>

            {qrRisk.reasons.length > 0 ? (
              qrRisk.reasons.map((reason, index) => (
                <p key={index}>⚠️ {reason}</p>
              ))
            ) : (
              <p>{t.safe}</p>
            )}

            <div className="page-card ai-card">
              <h3>🤖 AI Security Assistant</h3>

              <p>{aiExplanation}</p>

              <h4>Recommended Safety Actions</h4>

              <ul>
                <li>Verify the receiver name in your payment app.</li>
                <li>Check the amount before confirming payment.</li>
                <li>Never enter your UPI PIN to receive money.</li>
                <li>Do not proceed if the payment details look unusual.</li>
              </ul>

              <small>
                AI-style explanation based on locally detected security signals.
                This is not a live AI model assessment.
              </small>
            </div>

            <div className="page-card">
              <h3>{t.sticker}</h3>

              <StickerOCR
                onAmountDetected={setStickerAmount}
              />

              <div className="amount-comparison">
                <p>
                  <b>QR Amount:</b>{" "}
                  {qrRisk.amount !== null
                    ? `₹${qrRisk.amount}`
                    : "No fixed amount encoded"}
                </p>

                <p>
                  <b>Detected Sticker Amount:</b>{" "}
                  {stickerAmount !== ""
                    ? `₹${stickerAmount}`
                    : "Not detected yet"}
                </p>
              </div>

              {amountComparison === "mismatch" && (
                <p className="alert-message">
                  🚨 {t.mismatch}
                </p>
              )}

              {amountComparison === "match" && (
                <p>✓ {t.match}</p>
              )}

              {amountComparison === "unknown" && (
                <p>{t.noAmount}</p>
              )}
            </div>

            <button
              className="report-button"
              onClick={reportQR}
            >
              {t.report}
            </button>

            <button onClick={startNewScan}>
              {t.newScan}
            </button>

            <button onClick={() => window.print()}>
              {t.download}
            </button>

            <p className="disclaimer">
              {t.disclaimer}
            </p>
          </section>
        )}

        <section className="history-card">
          <h2>🗂️ {t.history}</h2>

          <h3>{t.total}: {history.length}</h3>

          {history.length === 0 ? (
            <p>No scan records saved yet.</p>
          ) : (
            history.map((item) => (
              <div className="history-item" key={item.id}>
                <p><b>{item.type || "QR Scan"}</b></p>
                <p>Risk: {item.risk}</p>

                {item.receiver && (
                  <p>Receiver: {item.receiver}</p>
                )}

                {item.upiId && (
                  <p>UPI ID: {item.upiId}</p>
                )}

                {item.amount !== null && item.amount !== undefined && (
                  <p>Amount: ₹{item.amount}</p>
                )}

                <small>{item.date}</small>
              </div>
            ))
          )}

          <button onClick={clearHistory}>
            Clear History
          </button>
        </section>

        <section className="url-section">
          <h2>🌐 {t.url}</h2>
          <p>Analyze suspicious website addresses before visiting.</p>
          <UrlChecker />
        </section>

        {/* Payment Screenshot Checker */}
        <section className="page-card">
          <h2>🧾 {t.screenshot}</h2>
          <PaymentScreenshotChecker />
        </section>

        {/* Fraud Awareness Quiz */}
        <section className="page-card">
          <h2>🧠 {t.quiz}</h2>

          {!quizFinished ? (
            <>
              <p>
                Question {quizIndex + 1} of {quizQuestions.length}
              </p>

              <h3>{quizQuestions[quizIndex].question}</h3>

              {quizQuestions[quizIndex].options.map((option, index) => (
                <button
                  className="quiz-option"
                  key={index}
                  onClick={() => answerQuiz(index)}
                >
                  {option}
                </button>
              ))}
            </>
          ) : (
            <>
              <h3>Quiz completed!</h3>
              <p>
                Your score: {quizScore}/{quizQuestions.length}
              </p>

              <button onClick={resetQuiz}>
                Try Again
              </button>
            </>
          )}
        </section>

        <p className="disclaimer">
          PhishGuard checks encoded QR information and risk signals.
          It does not execute payments or verify actual bank transactions.
          A low-risk result does not guarantee that a QR code is safe.
        </p>
      </main>

      <footer>
        PhishGuard © 2026 | Stay Alert. Stay Protected.
      </footer>
    </div>
  );
}

export default App;
