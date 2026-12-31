
import express from "express";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 5000;

app.use(cors());
app.use(express.json());

// Test backend
app.get("/", (req, res) => {
  res.json({
    message: "PhishGuard Backend is running!",
    version: "Google Safe Browsing"
  });
});

// URL Safety Checker
app.post("/api/check-url", async (req, res) => {
  const { url } = req.body;

  if (!url || typeof url !== "string") {
    return res.status(400).json({
      status: "INVALID",
      reasons: ["Please enter a website URL."]
    });
  }

  let parsedURL;

  try {
    const address = /^https?:\/\//i.test(url.trim())
      ? url.trim()
      : `https://${url.trim()}`;

    parsedURL = new URL(address);
  } catch {
    return res.status(400).json({
      status: "INVALID",
      reasons: ["Invalid URL format."]
    });
  }

  if (!["http:", "https:"].includes(parsedURL.protocol)) {
    return res.status(400).json({
      status: "INVALID",
      reasons: ["Only HTTP and HTTPS URLs are supported."]
    });
  }

  const host = parsedURL.hostname.toLowerCase();
  const reasons = [];

  if (parsedURL.username || parsedURL.password) {
    reasons.push("URL contains hidden login credentials.");
  }

  if (host.includes("xn--")) {
    reasons.push("Encoded international characters detected.");
  }

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    reasons.push("Website uses an IP address instead of a domain.");
  }

  if (host.split(".").length > 4) {
    reasons.push("Unusually deep subdomain structure detected.");
  }

  if (/(bit\.ly|tinyurl\.com|t\.co|shorturl\.at)/i.test(host)) {
    reasons.push("Shortened URL detected.");
  }

  if (parsedURL.protocol !== "https:") {
    reasons.push("Website does not use HTTPS.");
  }

  const apiKey = process.env.GOOGLE_SAFE_BROWSING_API_KEY;

  if (!apiKey) {
    return res.status(500).json({
      status: "API_NOT_CONFIGURED",
      reasons: ["Google API key is missing."]
    });
  }

  try {
    const apiURL = new URL(
      "https://safebrowsing.googleapis.com/v5/urls:search"
    );

    apiURL.searchParams.set("key", apiKey);
    apiURL.searchParams.set("alt", "json");
    apiURL.searchParams.append("urls", parsedURL.href);

    const response = await fetch(apiURL);

    if (!response.ok) {
      const errorDetails = await response.text();
      console.error("Google API error:", response.status, errorDetails);

      return res.status(502).json({
        status: "API_ERROR",
        reasons: ["Google Safe Browsing API request failed."]
      });
    }

    const data = await response.json();
    const threats = data.threats || [];

    if (threats.length > 0) {
      return res.json({
        status: "KNOWN THREAT FOUND",
        reasons: [
          ...reasons,
          ...threats.flatMap(item => item.threatTypes || [])
        ],
        checkedDomain: host,
        source: "Google Safe Browsing",
        message: "A known threat match was found."
      });
    }

    let status = "NO KNOWN THREAT FOUND";

    if (reasons.length >= 2) {
      status = "HIGH RISK SIGNALS";
    } else if (reasons.length === 1) {
      status = "SUSPICIOUS";
    }

    return res.json({
      status,
      reasons,
      checkedDomain: host,
      source: "Google Safe Browsing",
      message: "No known threat match found. This does not guarantee safety."
    });

  } catch (error) {
    console.error("Safe Browsing error:", error);

    return res.status(502).json({
      status: "API_ERROR",
      reasons: ["Unable to connect to Google Safe Browsing."]
    });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(
    `PhishGuard Google Safe Browsing backend running at http://localhost:${PORT}`
  );
});
