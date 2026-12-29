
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

  // BASIC NORMALIZATION
  function normalizeQR(value) {
    return typeof value === "string" ? value.trim() : "";
  }

  // NORMALIZE UPI QR PARAMETERS
  function getComparableQR(value) {

    const text = normalizeQR(value);

    if (!text) return "";

    if (/^upi:\/\/pay\?/i.test(text)) {

      try {

        const query = text.substring(text.indexOf("?") + 1);
        const params = new URLSearchParams(query);

        const importantFields = ["pa", "pn", "am", "cu"];

        const normalized = {};

        importantFields.forEach(key => {
          normalized[key] = (params.get(key) || "").trim();
        });

        return JSON.stringify(normalized);

      } catch (error) {
        console.error("UPI normalization error:", error);
        return text;
      }
    }

    return text;
  }

  // FIREBASE: CHECK PREVIOUSLY REPORTED QR CODES
  async function checkPreviousReports(qrText) {

    if (typeof window.getReportedQRs !== "function") {
      console.warn("Firebase report function is not available.");
      return;
    }

    try {

      const reports = await window.getReportedQRs();

      if (!Array.isArray(reports)) {
        console.error("Invalid Firebase reports response:", reports);
        return;
      }

      console.log("Total Firebase Reports:", reports.length);

      const scannedQR = normalizeQR(qrText);
      const scannedComparable = getComparableQR(qrText);

      const alreadyReported = reports.some((report, index) => {

        const previousQR = normalizeQR(
          report.document?.fields?.qrText?.stringValue
        );

        const previousComparable = getComparableQR(previousQR);

        const exactMatch = previousQR === scannedQR;

        const normalizedMatch =
          previousComparable !== "" &&
          previousComparable === scannedComparable;

        console.log("Report Comparison:", {
          reportNumber: index + 1,
          savedQRFound: previousQR.length > 0,
          scannedLength: scannedQR.length,
          savedLength: previousQR.length,
          exactMatch,
          normalizedMatch
        });

        return previousQR !== "" && (exactMatch || normalizedMatch);
      });

      if (alreadyReported) {

        riskResult.textContent +=
          "\n⚠️ This QR was previously reported by a user.";

        riskResult.style.color = "red";

        console.log("Previously reported QR detected.");

      } else {

        console.log("No matching previous QR report found.");

      }

    } catch (error) {

      console.error("Firebase report error:", error);

    }
  }

  // QR RISK DETECTION
  function checkQRRisk(qrText) {

    let risk = "LOW";
    let reasons = [];

    if (/^upi:\/\/pay\?/i.test(qrText)) {

      const params = new URLSearchParams(qrText.split("?")[1] || "");
      const upiId = params.get("pa") || "";
      const receiver = params.get("pn") || "";

      if (!upiId.includes("@")) {
        risk = "HIGH";
        reasons.push("Invalid UPI ID format");
      }

      if (!receiver) {
        if (risk !== "HIGH") risk = "MEDIUM";
        reasons.push("Receiver name is missing");
      }

    } else if (/^https?:\/\//i.test(qrText)) {

      risk = "MEDIUM";
      reasons.push("QR contains a website link. Verify the domain.");

    } else {

      risk = "UNKNOWN";
      reasons.push("Unrecognised QR format");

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

  // PROCESS SCANNED QR
  async function inspectQR(decodedText) {

    scanResult.textContent = "";
    comparisonResult.textContent = "";
    stickerAmountInput.value = "";

    const qrText = decodedText.trim();

    checkQRRisk(qrText);

    await checkPreviousReports(qrText);

    const upiMatch = qrText.match(/^upi:\/\/pay\?(.*)$/i);

    if (upiMatch) {

      const params = new URLSearchParams(upiMatch[1]);

      const upiId = params.get("pa") || "Not found";
      const receiver = params.get("pn") || "Not provided";
      const amount = params.get("am");

      qrAmount =
        amount !== null && amount.trim() !== ""
          ? Number(amount)
          : null;

      scanResult.textContent =
        "UPI QR Detected\n" +
        "UPI ID: " + upiId + "\n" +
        "Receiver: " + receiver + "\n" +
        "Amount: " +
        (qrAmount !== null && Number.isFinite(qrAmount)
          ? "₹" + qrAmount
          : "Not specified");

    } else {

      qrAmount = null;

      scanResult.textContent =
        "QR content detected:\n" + qrText;

      comparisonResult.textContent =
        "This QR does not contain a recognised UPI payment link.";
    }
  }

  // START SCANNER
  startButton.addEventListener("click", async () => {

    if (isScanning) return;

    try {

      scanResult.textContent = "Detecting available cameras...";

      scanner = new Html5Qrcode("qr-reader");

      const cameras = await Html5Qrcode.getCameras();

      console.log("Available cameras:", cameras);

      if (!cameras || cameras.length === 0) {
        throw new Error("No camera detected.");
      }

      await scanner.start(
        cameras[0].id,
        {
          fps: 10,
          qrbox: { width: 250, height: 250 }
        },
        async (decodedText) => {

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

      scanResult.textContent =
        "Camera error: " + error.message;

      console.error("Camera error:", error);
    }
  });

  // STOP SCANNER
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

  // COMPARE STICKER AND QR AMOUNTS
  compareButton.addEventListener("click", () => {

    const stickerValue = stickerAmountInput.value.trim();

    if (qrAmount === null || !Number.isFinite(qrAmount)) {

      comparisonResult.textContent =
        "Please scan a UPI QR containing an amount first.";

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
        "QR Amount: ₹" + qrAmount + "\n" +
        "Sticker Amount: ₹" + stickerAmount;

      comparisonResult.style.color = "red";

      riskResult.textContent =
        "Risk Level: HIGH\n" +
        "⚠️ QR and sticker amounts do not match!";

      riskResult.style.color = "red";

    } else {

      comparisonResult.textContent =
        "✅ AMOUNT MATCH!\n" +
        "QR Amount: ₹" + qrAmount + "\n" +
        "Sticker Amount: ₹" + stickerAmount;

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

  // OCR: AUTOMATIC STICKER AMOUNT DETECTION
  detectStickerButton.addEventListener("click", async () => {

    const imageFile = stickerImageInput.files[0];

    if (!imageFile) {

      ocrResult.textContent =
        "Please upload a sticker image first.";

      return;
    }

    try {

      detectStickerButton.disabled = true;

      ocrResult.textContent =
        "Reading sticker amount... Please wait.";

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

      ocrResult.textContent =
        "OCR error: " + error.message;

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
