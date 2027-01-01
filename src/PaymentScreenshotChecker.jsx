
import { useState, useEffect } from "react";
import { createWorker } from "tesseract.js";

function PaymentScreenshotChecker() {
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState("");
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState(null);

  useEffect(() => {
    if (!image) {
      setPreview("");
      return;
    }

    const url = URL.createObjectURL(image);
    setPreview(url);

    return () => URL.revokeObjectURL(url);
  }, [image]);

  const handleImage = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setResult("Please select a valid image.");
      setImage(null);
      setAnalysis(null);
      return;
    }

    setImage(file);
    setResult("");
    setAnalysis(null);
  };

  const getFingerprint = async (file) => {
    const buffer = await file.arrayBuffer();
    const hash = await crypto.subtle.digest("SHA-256", buffer);

    return Array.from(new Uint8Array(hash))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  };

  const checkScreenshot = async () => {
    if (!image) {
      setResult("Please upload a payment screenshot first.");
      return;
    }

    setLoading(true);
    setResult("");
    setAnalysis(null);

    let worker;

    try {
      const fingerprint = await getFingerprint(image);

      const previousHashes = JSON.parse(
        localStorage.getItem("phishguardScreenshotHashes") || "[]"
      );

      const isDuplicate = previousHashes.includes(fingerprint);

      if (!isDuplicate) {
        previousHashes.push(fingerprint);

        localStorage.setItem(
          "phishguardScreenshotHashes",
          JSON.stringify(previousHashes.slice(-100))
        );
      }

      worker = await createWorker("eng");

      const { data } = await worker.recognize(image);
      const extractedText = data.text.trim();
      const text = extractedText.toLowerCase();

      // Payment status
      let paymentStatus = "Not detected";

      if (
        /\b(payment successful|paid successfully|transaction successful|successfully paid|success)\b/i.test(text)
      ) {
        paymentStatus = "Success message detected";
      } else if (
        /\b(payment pending|pending|processing)\b/i.test(text)
      ) {
        paymentStatus = "Pending message detected";
      } else if (
        /\b(payment failed|transaction failed|failed|declined|unsuccessful)\b/i.test(text)
      ) {
        paymentStatus = "Failed message detected";
      }

      // Amount extraction
      const amountMatches = [
        ...extractedText.matchAll(
          /(?:₹|Rs\.?|INR)\s*([0-9,]+(?:\.\d{1,2})?)/gi
        )
      ];

      const amounts = [
        ...new Set(
          amountMatches.map((match) =>
            Number(match[1].replace(/,/g, ""))
          ).filter((value) => Number.isFinite(value) && value > 0)
        )
      ];

      // Transaction reference extraction
      const transactionMatch = extractedText.match(
        /(?:UTR|UPI Ref(?:erence)? No\.?|Transaction ID|Txn ID|Reference No\.?)\s*[:#-]?\s*([A-Z0-9]{6,})/i
      );

      const transactionId = transactionMatch
        ? transactionMatch[1]
        : "Not detected";

      // Date extraction
      const dateMatch = extractedText.match(
        /\b(?:\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{1,2}\s+[A-Za-z]{3,9}\s+\d{2,4})\b/
      );

      const date = dateMatch ? dateMatch[0] : "Not detected";

      // Risk indicators
      const reasons = [];

      if (paymentStatus === "Not detected") {
        reasons.push("Payment success or failure status was not clearly detected.");
      }

      if (amounts.length === 0) {
        reasons.push("No payment amount was detected.");
      }

      if (transactionId === "Not detected") {
        reasons.push("Transaction reference number was not detected.");
      }

      if (date === "Not detected") {
        reasons.push("Transaction date was not detected.");
      }

      if (isDuplicate) {
        reasons.push("This exact image file was uploaded previously.");
      }

      if (!extractedText) {
        reasons.push("No readable text was found.");
      }

      let risk = "Needs Verification";

      if (isDuplicate || !extractedText) {
        risk = "High Attention";
      } else if (reasons.length >= 3) {
        risk = "Suspicious Indicators";
      } else if (reasons.length > 0) {
        risk = "Some Details Missing";
      }

      setAnalysis({
        paymentStatus,
        amount: amounts.length
          ? amounts.map((value) => `₹${value}`).join(", ")
          : "Not detected",
        transactionId,
        date,
        risk,
        reasons,
        isDuplicate
      });

      setResult(
        extractedText || "No readable text found in this image."
      );

    } catch (error) {
      console.error("Screenshot analysis error:", error);
      setResult("Unable to analyse the screenshot. Please try again.");
    } finally {
      if (worker) {
        await worker.terminate();
      }

      setLoading(false);
    }
  };

  return (
    <div className="payment-checker">
      <h2>🔍 Fake Payment Screenshot Detector</h2>

      <p>
        Upload a payment screenshot to extract visible payment
        details and identify missing or repeated information.
      </p>

      <input
        type="file"
        accept="image/*"
        onChange={handleImage}
      />

      {preview && (
        <div style={{ marginTop: "15px" }}>
          <p><strong>Screenshot Preview</strong></p>
          <img
            src={preview}
            alt="Uploaded payment screenshot"
            style={{
              width: "100%",
              maxWidth: "300px",
              borderRadius: "10px"
            }}
          />
        </div>
      )}

      <button
        onClick={checkScreenshot}
        disabled={loading || !image}
      >
        {loading ? "Analysing Screenshot..." : "Analyse Payment Screenshot"}
      </button>

      {analysis && (
        <div className="screenshot-result">
          <h3>📊 Screenshot Analysis Result</h3>

          <h2>{analysis.risk}</h2>

          <p>
            <strong>Payment Status:</strong>{" "}
            {analysis.paymentStatus}
          </p>

          <p>
            <strong>Detected Amount:</strong>{" "}
            {analysis.amount}
          </p>

          <p>
            <strong>Transaction ID:</strong>{" "}
            {analysis.transactionId}
          </p>

          <p>
            <strong>Date:</strong> {analysis.date}
          </p>

          <p>
            <strong>Duplicate Check:</strong>{" "}
            {analysis.isDuplicate
              ? "Previously uploaded exact image"
              : "No exact file match in local history"}
          </p>

          <h4>⚠️ Detection Indicators</h4>

          {analysis.reasons.length > 0 ? (
            <ul>
              {analysis.reasons.map((reason, index) => (
                <li key={index}>{reason}</li>
              ))}
            </ul>
          ) : (
            <p>
              No missing-detail indicators were detected.
            </p>
          )}

          <p>
            <strong>Important:</strong> These results do not
            establish whether a screenshot is fake or genuine.
            OCR can make mistakes, and a convincing fake may
            contain all the expected details.
          </p>
        </div>
      )}

      {result && (
        <div className="screenshot-result">
          <h3>📝 Extracted Screenshot Text</h3>
          <pre style={{ whiteSpace: "pre-wrap" }}>
            {result}
          </pre>
        </div>
      )}

      <p>
        Always verify payment directly in your own bank or UPI
        app. PhishGuard cannot authenticate a bank transaction.
      </p>
    </div>
  );
}

export default PaymentScreenshotChecker;
