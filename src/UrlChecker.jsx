
import { useState } from "react";

function UrlChecker() {
  const [url, setUrl] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  async function analyzeURL() {
    setResult(null);

    if (!url.trim()) {
      setResult({
        status: "INVALID",
        reasons: ["Please enter a website URL."]
      });
      return;
    }

    try {
      setLoading(true);

      const response = await fetch(
        "http://localhost:5000/api/check-url",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ url })
        }
      );

      const data = await response.json();

      setResult(data);

    } catch (error) {
      setResult({
        status: "ERROR",
        reasons: [
          "Unable to connect to PhishGuard backend. Please check whether the server is running."
        ]
      });
    } finally {
      setLoading(false);
    }
  }

  const isDanger =
    result?.status === "KNOWN THREAT FOUND" ||
    result?.status === "HIGH RISK SIGNALS" ||
    result?.status === "INVALID" ||
    result?.status === "ERROR";

  const isWarning = result?.status === "SUSPICIOUS";

  return (
    <section className="analyzer url-section">

      <h2>🌐 Website Safety Checker</h2>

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

      <button onClick={analyzeURL} disabled={loading}>
        {loading ? "Analyzing..." : "Analyze Website →"}
      </button>

      {result && (
        <div
          className={`result ${
            isDanger
              ? "danger"
              : isWarning
              ? "warning"
              : "safe"
          }`}
        >

          {result.status === "KNOWN THREAT FOUND" ? (
            <>
              <h3>🚨 DANGER! KNOWN THREAT FOUND</h3>
              <p>
                This website is reported as a phishing or other
                security threat. Do not visit or enter personal details.
              </p>
            </>
          ) : (
            <h3>
              {result.status === "NO KNOWN THREAT FOUND"
                ? "✅ NO KNOWN THREAT FOUND"
                : result.status === "SUSPICIOUS"
                ? "⚠️ SUSPICIOUS WEBSITE"
                : result.status}
            </h3>
          )}

          {result.checkedDomain && (
            <p>
              <strong>Domain:</strong> {result.checkedDomain}
            </p>
          )}

          {result.reasons?.length > 0 && (
            <ul>
              {result.reasons.map((reason, index) => (
                <li key={index}>{reason}</li>
              ))}
            </ul>
          )}

          {result.message && (
            <p>{result.message}</p>
          )}

          {result.source && (
            <p>
              <strong>Checked using:</strong> {result.source}
            </p>
          )}

          {result.status === "NO KNOWN THREAT FOUND" && (
            <p>
              No known threat match was found. This does not
              guarantee that the website is completely safe.
            </p>
          )}

        </div>
      )}

    </section>
  );
}

export default UrlChecker;
