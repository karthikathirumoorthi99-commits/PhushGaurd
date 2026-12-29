
const urlInput = document.getElementById("urlInput");
const checkButton = document.getElementById("checkButton");
const currentButton = document.getElementById("currentButton");
const result = document.getElementById("result");

function checkURL(value) {
  result.textContent = "";

  if (!value) {
    result.textContent = "Please enter a URL.";
    result.style.color = "orange";
    return;
  }

  let url;

  try {
    url = new URL(
      /^https?:\/\//i.test(value)
        ? value
        : "https://" + value
    );

    if (!["http:", "https:"].includes(url.protocol)) {
      throw new Error("Invalid protocol");
    }
  } catch {
    result.textContent = "Invalid URL format.";
    result.style.color = "red";
    return;
  }

  const host = url.hostname.toLowerCase();
  const fullURL = url.href.toLowerCase();
  const warnings = [];

  // 1. HTTPS check
  if (url.protocol !== "https:") {
    warnings.push("Website does not use HTTPS.");
  }

  // 2. Encoded domain check
  if (host.includes("xn--")) {
    warnings.push("Encoded domain detected.");
  }

  // 3. IP address check
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    warnings.push("Website uses an IP address.");
  }

  // 4. Embedded credentials check
  if (url.username || url.password) {
    warnings.push("Embedded credentials detected.");
  }

  // 5. Shortened URL check
  const shorteners = [
    "bit.ly",
    "tinyurl.com",
    "t.co",
    "shorturl.at"
  ];

  if (shorteners.some(domain => host === domain || host.endsWith("." + domain))) {
    warnings.push("Shortened URL detected.");
  }

  // 6. Suspicious keyword detection
  const suspiciousKeywords = [
    "login-verify",
    "account-update",
    "free-gift",
    "claim-prize",
    "urgent-payment",
    "verify-account",
    "password-reset",
    "bank-alert"
  ];

  const foundKeywords = suspiciousKeywords.filter(keyword =>
    fullURL.includes(keyword)
  );

  if (foundKeywords.length > 0) {
    warnings.push(
      "Suspicious keywords detected: " + foundKeywords.join(", ")
    );
  }

  // 7. Possible brand typo detection
  // These patterns check common misspellings, not genuine brand names.
  const suspiciousDomainPatterns = [
    /paypa1|paypai/,
    /g00gle|g0ogle|goog1e|go0gle/,
    /amaz0n|arnazon/,
    /faceb00k|faceb0ok|facebo0k/
  ];

  if (suspiciousDomainPatterns.some(pattern => pattern.test(host))) {
    warnings.push("Possible brand impersonation detected.");
  }

  // 8. Multiple hyphens check
  if ((host.match(/-/g) || []).length >= 3) {
    warnings.push("Domain contains multiple hyphens.");
  }

  // 9. Unusually long domain check
  if (host.length > 40) {
    warnings.push("Unusually long domain name.");
  }

  // 10. Risk level calculation
  if (warnings.length >= 2) {
    result.textContent =
      "🔴 HIGH RISK\n\n" + warnings.join("\n");
    result.style.color = "red";

  } else if (warnings.length === 1) {
    result.textContent =
      "🟠 MEDIUM RISK\n\n" + warnings.join("\n");
    result.style.color = "orange";

  } else {
    result.textContent =
      "🟢 LOW RISK\n\n" +
      "No obvious warning signs detected. Verify before proceeding.";
    result.style.color = "green";
  }
}

// Manual URL checking
checkButton.addEventListener("click", () => {
  checkURL(urlInput.value.trim());
});

// Current website checking
currentButton.addEventListener("click", async () => {
  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true
    });

    if (!tab || !tab.url || !/^https?:\/\//i.test(tab.url)) {
      result.textContent = "Cannot check this browser page.";
      result.style.color = "orange";
      return;
    }

    urlInput.value = tab.url;
    checkURL(tab.url);

  } catch (error) {
    console.error("PhishGuard Error:", error);
    result.textContent = "Unable to read current website.";
    result.style.color = "red";
  }
});
const openQRScanner = document.getElementById("openQRScanner");

openQRScanner.addEventListener("click", () => {
  chrome.tabs.create({
    url: chrome.runtime.getURL("qr-scanner.html")
  });
});