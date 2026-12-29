import { useState } from "react";

function UrlChecker() {
  const [url, setUrl] = useState("");
  const [result, setResult] = useState(null);

  function analyzeURL() {
    setResult(null);

    let address = url.trim();

    if (!address) {
      setResult({
        status: "INVALID",
        reasons: ["Please enter a website URL."]
      });
      return;
    }

    if (!/^https?:\/\//i.test(address)) {
      address = "https://" + address;
    }

    let parsed;

    try {
      parsed = new URL(address);
    } catch {
      setResult({
        status: "INVALID",
        reasons: ["Invalid URL format."]
      });
      return;
    }

    if (!["http:", "https:"].includes(parsed.protocol)) {
      setResult({
        status: "INVALID",
        reasons: ["Only HTTP and HTTPS URLs are supported."]
      });
      return;
    }

    const host = parsed.hostname.toLowerCase();
    const fullURL = parsed.href.toLowerCase();

    const reasons = [];

    if (parsed.username || parsed.password) {
      reasons.push("URL contains hidden login credentials.");
    }

    if (host.includes("xn--")) {
      reasons.push("Domain contains internationalized characters.");
    }

    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
      reasons.push("Website uses an IP address instead of a domain name.");
    }

    if (host.split(".").length > 4) {
      reasons.push("URL contains an unusually deep subdomain structure.");
    }

    if (/(login|verify|secure|account|update|payment|bank)/.test(host)) {
      reasons.push("Domain contains sensitive login or payment-related words.");
    }

    if (/(bit\.ly|tinyurl\.com|t\.co|shorturl\.at)/.test(host)) {
      reasons.push("Shortened URL hides the final destination.");
    }

    if (parsed.protocol !== "https:") {
      reasons.push("Website does not use HTTPS.");
    }

    if (/@/.test(parsed.pathname + parsed.search)) {
      reasons.push("URL contains an unusual @ character.");
    }

    if (fullURL.length > 200) {
      reasons.push("URL is unusually long.");
    }

    let status = "NO KNOWN SUSPICIOUS SIGNALS";

    if (reasons.length >= 2) {
      status = "HIGH RISK SIGNALS";
    } else if (reasons.length === 1) {
      status = "SUSPICIOUS";
    }

    setResult({
      status,
      reasons
    });
  }

  return (
    <section className="analyzer url-section">

      <h2>🌐 Fake URL Detector</h2>

      <p className="subtitle">
        Analyze suspicious website addresses before visiting.
      </p>

      <label>Enter Website URL</label>

      <input
        type="text"
        placeholder="https://example.com"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
      />

      <button onClick={analyzeURL}>
        Analyze Website →
      </button>

      {result && (
        <div className={`result ${
          result.status === "HIGH RISK SIGNALS" ||
          result.status === "INVALID"
            ? "danger"
            : result.status === "SUSPICIOUS"
            ? "warning"
            : "safe"
        }`}>

          <h3>{result.status}</h3>

          {result.reasons.length > 0 ? (
            <ul>
              {result.reasons.map((reason, index) => (
                <li key={index}>{reason}</li>
              ))}
            </ul>
          ) : (
            <p>
              No suspicious patterns were detected by the basic checks.
            </p>
          )}

          <p>
            This result is a preliminary URL analysis,
            not a confirmed phishing verdict.
          </p>

        </div>
      )}

    </section>
  );
}

export default UrlChecker;