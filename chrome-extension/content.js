
(() => {
  // Avoid showing duplicate warnings
  if (document.getElementById("phishguard-warning")) return;

  const hostname = window.location.hostname.toLowerCase();
  const fullURL = window.location.href.toLowerCase();

  const warnings = [];

  // Suspicious keyword detection
  const suspiciousKeywords = [
    "login-verify",
    "account-update",
    "free-gift",
    "claim-prize",
    "urgent-payment",
    "verify-account",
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

  // Suspicious domain pattern detection
  const suspiciousPatterns = [
    /paypa1|paypai/,
    /g00gle|g0ogle|goog1e|go0gle/,
    /amaz0n|arnazon/,
    /faceb00k|faceb0ok|facebo0k/
  ];

  if (suspiciousPatterns.some(pattern => pattern.test(hostname))) {
    warnings.push("Possible brand impersonation detected.");
  }

  // Multiple hyphens
  if ((hostname.match(/-/g) || []).length >= 3) {
    warnings.push("Domain contains multiple hyphens.");
  }

  // Encoded domain
  if (hostname.includes("xn--")) {
    warnings.push("Encoded domain detected.");
  }

  if (warnings.length === 0) return;

  const riskLevel = warnings.length >= 2
    ? "HIGH RISK"
    : "MEDIUM RISK";

  // Main warning container
  const banner = document.createElement("div");
  banner.id = "phishguard-warning";

  Object.assign(banner.style, {
    position: "fixed",
    top: "15px",
    left: "50%",
    transform: "translateX(-50%)",
    width: "min(500px, 90%)",
    padding: "20px",
    background: "#fff5f5",
    color: "#222",
    border: "2px solid #dc2626",
    borderRadius: "12px",
    boxShadow: "0 5px 25px rgba(0,0,0,0.25)",
    fontFamily: "Arial, sans-serif",
    zIndex: "2147483647",
    boxSizing: "border-box"
  });

  const heading = document.createElement("h3");
  heading.textContent = "🛡️ PhishGuard Security Alert";

  Object.assign(heading.style, {
    margin: "0 0 10px",
    color: "#991b1b",
    fontSize: "18px"
  });

  const risk = document.createElement("p");
  risk.textContent = "⚠️ " + riskLevel;

  Object.assign(risk.style, {
    fontWeight: "bold",
    color: "#dc2626",
    fontSize: "16px"
  });

  const reasonTitle = document.createElement("p");
  reasonTitle.textContent = "Detected warning signs:";

  const reasonList = document.createElement("ul");

  warnings.forEach(message => {
    const item = document.createElement("li");
    item.textContent = message;
    item.style.marginBottom = "6px";
    reasonList.appendChild(item);
  });

  const advice = document.createElement("p");
  advice.textContent =
    "Be careful. Verify the website before entering personal or banking details.";

  advice.style.fontSize = "13px";

  const closeButton = document.createElement("button");
  closeButton.textContent = "Close Warning";

  Object.assign(closeButton.style, {
    padding: "10px 16px",
    background: "#991b1b",
    color: "white",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
    fontWeight: "bold"
  });

  closeButton.addEventListener("click", () => {
    banner.remove();
  });

  banner.append(
    heading,
    risk,
    reasonTitle,
    reasonList,
    advice,
    closeButton
  );

  document.documentElement.appendChild(banner);
})();
