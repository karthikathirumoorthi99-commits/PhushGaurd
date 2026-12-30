
document.addEventListener("DOMContentLoaded", () => {
  const startButton = document.getElementById("startScan");
  const stopButton = document.getElementById("stopScan");
  const scanResult = document.getElementById("scanResult");
  const riskResult = document.getElementById("riskResult");

  const stickerAmountInput = document.getElementById("stickerAmount");
  const compareButton = document.getElementById("compareAmount");
  const comparisonResult = document.getElementById("comparisonResult");

  const stickerImageInput = document.getElementById("stickerImage");
  const detectStickerButton = document.getElementById("detectStickerAmount");
  const ocrResult = document.getElementById("ocrResult");

  if (
    !startButton || !stopButton || !scanResult ||
    !riskResult || !stickerAmountInput || !compareButton ||
    !comparisonResult || !stickerImageInput ||
    !detectStickerButton || !ocrResult
  ) {
    console.error("PhishGuard: Required HTML elements are missing.");
    return;
  }

  let scanner = null;
  let isScanning = false;
  let qrAmount = null;
  let baseRisk = "UNKNOWN";
  let worker = null;

  function normalizeQR(value) {
    return typeof value === "string" ? value.trim() : "";
  }

  // Normalize UPI QR for duplicate comparison
  function getComparableQR(value) {
    const text = normalizeQR(value);

    if (!/^upi:\/\/pay\?/i.test(text)) return text;

    try {
      const params = new URLSearchParams(text.split("?")[1] || "");
      const normalized = {};

      ["pa", "pn", "am", "cu"].forEach(key => {
        normalized[key] = (params.get(key) || "").trim();
      });

      return JSON.stringify(normalized);
    } catch (error) {
      console.error("UPI normalization error:", error);
      return text;
    }
  }

  // Check previously reported QR codes
  async function checkPreviousReports(qrText) {
    if (typeof window.getReportedQRs !== "function") {
      console.warn("Firebase report function is not available.");
      return;
    }

    try {
      const reports = await window.getReportedQRs();

      if (!Array.isArray(reports)) return;

      const scannedQR = normalizeQR(qrText);
      const scannedComparable = getComparableQR(qrText);

      const alreadyReported = reports.some(report => {
        const previousQR = normalizeQR(
          report.document?.fields?.qrText?.stringValue
        );

        return previousQR !== "" && (
          previousQR === scannedQR ||
          getComparableQR(previousQR) === scannedComparable
        );
      });

      if (alreadyReported) {
        riskResult.textContent +=
          "\n⚠️ This QR was previously reported by a user.";
        riskResult.style.color = "red";
      }
    } catch (error) {
      console.error("Firebase report error:", error);
    }
  }

  // QR risk analysis
  function checkQRRisk(qrText) {
    let risk = "LOW";
    const reasons = [];

    if (/^upi:\/\/pay\?/i.test(qrText)) {
      const params = new URLSearchParams(qrText.split("?")[1] || "");
      const upiId = params.get("pa") || "";
      const receiver = params.get("pn") || "";

      if (!upiId || !/^[^@\s]+@[^@\s]+$/.test(upiId)) {
        risk = "HIGH";
        reasons.push("Invalid or missing UPI ID format.");
      }

      if (!receiver) {
        if (risk !== "HIGH") risk = "MEDIUM";
        reasons.push("Receiver name is missing.");
      }
    } else if (/^https?:\/\//i.test(qrText)) {
      risk = "MEDIUM";
      reasons.push("QR contains a website link. Verify the domain.");
    } else {
      risk = "UNKNOWN";
      reasons.push("Unrecognised QR format.");
    }

    baseRisk = risk;

    riskResult.textContent =
      "Risk Level: " + risk +
      (reasons.length ? "\n" + reasons.join("\n") : "");

    riskResult.style.color =
      risk === "HIGH" ? "red" :
      risk === "MEDIUM" ? "orange" :
      risk === "LOW" ? "green" : "gray";
  }

  // Process scanned QR
  async function inspectQR(decodedText) {
    scanResult.textContent = "";
    comparisonResult.textContent = "";
    stickerAmountInput.value = "";
    qrAmount = null;

    const qrText = normalizeQR(decodedText);

    checkQRRisk(qrText);
    await checkPreviousReports(qrText);

    if (/^upi:\/\/pay\?/i.test(qrText)) {
      const params = new URLSearchParams(qrText.split("?")[1] || "");

      const upiId = params.get("pa") || "Not found";
      const receiver = params.get("pn") || "Not provided";
      const amount = params.get("am");

      if (
        amount !== null &&
        amount.trim() !== "" &&
        Number.isFinite(Number(amount)) &&
        Number(amount) > 0
      ) {
        qrAmount = Number(amount);
      }

      scanResult.textContent =
        "UPI QR Detected\n\n" +
        "UPI ID: " + upiId + "\n" +
        "Receiver: " + receiver + "\n" +
        "Amount: " +
        (qrAmount !== null ? "₹" + qrAmount.toFixed(2) : "Not specified");
    } else {
      scanResult.textContent =
        "QR content detected:\n" + qrText;

      comparisonResult.textContent =
        "This QR does not contain a recognised UPI payment link.";
    }
  }

  // Start camera scanner
  startButton.addEventListener("click", async () => {
    if (isScanning) return;

    try {
      scanResult.textContent = "Detecting available cameras...";

      scanner = new Html5Qrcode("qr-reader");

      const cameras = await Html5Qrcode.getCameras();

      if (!cameras || cameras.length === 0) {
        throw new Error("No camera detected.");
      }

      await scanner.start(
        cameras[0].id,
        {
          fps: 10,
          qrbox: { width: 250, height: 250 }
        },
        async decodedText => {
          if (!isScanning) return;

          isScanning = false;

          try {
            await scanner.stop();
          } catch (error) {
            console.error("Scanner stop error:", error);
          }

          await inspectQR(decodedText);
        },
        () => {}
      );

      isScanning = true;
      scanResult.textContent = "Camera started. Scan a QR code.";

    } catch (error) {
      isScanning = false;
      scanResult.textContent = "Camera error: " + error.message;
      console.error("Camera error:", error);
    }
  });

  // Stop scanner
  stopButton.addEventListener("click", async () => {
    if (scanner && isScanning) {
      try {
        await scanner.stop();
        isScanning = false;
        scanResult.textContent = "Scanner stopped.";
      } catch (error) {
        console.error("Scanner stop error:", error);
      }
    }
  });

  // Compare sticker amount with QR amount
  compareButton.addEventListener("click", () => {
    const stickerValue = stickerAmountInput.value.trim();

    if (qrAmount === null) {
      comparisonResult.textContent =
        "Please scan a UPI QR containing a valid amount first.";
      comparisonResult.style.color = "orange";
      return;
    }

    if (
      stickerValue === "" ||
      !Number.isFinite(Number(stickerValue)) ||
      Number(stickerValue) < 0
    ) {
      comparisonResult.textContent =
        "Please enter a valid sticker amount.";
      comparisonResult.style.color = "orange";
      return;
    }

    const stickerAmount = Number(stickerValue);

    if (Math.abs(qrAmount - stickerAmount) > 0.001) {
      comparisonResult.textContent =
        "⚠️ AMOUNT MISMATCH DETECTED!\n" +
        "QR Amount: ₹" + qrAmount.toFixed(2) + "\n" +
        "Sticker Amount: ₹" + stickerAmount.toFixed(2);

      comparisonResult.style.color = "red";

      riskResult.textContent =
        "Risk Level: HIGH\n" +
        "⚠️ QR and sticker amounts do not match!";

      riskResult.style.color = "red";
    } else {
      comparisonResult.textContent =
        "✅ AMOUNT MATCH!\n" +
        "QR Amount: ₹" + qrAmount.toFixed(2) + "\n" +
        "Sticker Amount: ₹" + stickerAmount.toFixed(2);

      comparisonResult.style.color = "green";

      riskResult.textContent =
        "Risk Level: " + baseRisk +
        "\nAmount comparison: MATCH";

      riskResult.style.color =
        baseRisk === "HIGH" ? "red" :
        baseRisk === "MEDIUM" ? "orange" :
        baseRisk === "LOW" ? "green" : "gray";
    }
  });

  // OCR sticker amount detection
  detectStickerButton.addEventListener("click", async () => {
    const imageFile = stickerImageInput.files[0];

    if (!imageFile) {
      ocrResult.textContent = "Please upload a sticker image first.";
      return;
    }

    try {
      detectStickerButton.disabled = true;
      ocrResult.textContent = "Reading sticker amount... Please wait.";

      worker = await Tesseract.createWorker("eng", 1, {
        workerPath: chrome.runtime.getURL("worker.min.js"),
        corePath: chrome.runtime.getURL("tesseract-core.wasm.js"),
        langPath: chrome.runtime.getURL("tessdata/"),
        workerBlobURL: false
      });

      const result = await worker.recognize(imageFile);
      const recognisedText = result.data.text;

      await worker.terminate();
      worker = null;

      const amountMatch = recognisedText.match(
        /(?:₹|Rs\.?|INR)?\s*([0-9]+(?:\.[0-9]{1,2})?)/i
      );

      if (amountMatch) {
        const detectedAmount = Number(amountMatch[1]);

        stickerAmountInput.value = detectedAmount;

        ocrResult.textContent =
          "Detected sticker amount: ₹" + detectedAmount +
          "\nClick Compare Amount to verify.";
      } else {
        ocrResult.textContent =
          "Amount not detected. Try a clearer image.";
      }

    } catch (error) {
      console.error("OCR Error:", error);
      ocrResult.textContent = "OCR error: " + error.message;

      if (worker) {
        try {
          await worker.terminate();
        } catch (e) {
          console.error(e);
        }
        worker = null;
      }
    } finally {
      detectStickerButton.disabled = false;
    }
  });

});
