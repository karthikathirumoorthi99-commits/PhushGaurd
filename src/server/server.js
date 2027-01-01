
import express from "express";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config({ path: "../.env" });
console.log("Loaded API key:", !!process.env.GOOGLE_SAFE_BROWSING_API_KEY);

const app = express();
const PORT = 5000;

app.use(cors());
app.use(express.json());

// Backend test route
app.get("/", (req, res) => {
  res.json({
    message: "PhishGuard Backend is running!",
    version: "Google Safe Browsing"
  });
});

// Website safety checker with Google Safe Browsing
app.post("/api/check-url", async (req, res) => {
  const { url } = req.body;

  if (!url || typeof url !== "string") {
    return res.status(400).json({
      status: "INVALID",
      reasons: ["Please enter a valid website URL."]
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

  // Preliminary URL checks

  // Known URL shortener domains
  const shortenerDomains = [
    "bit.ly",
    "tinyurl.com",
    "t.co",
    "shorturl.at"
  ];

  if (
    shortenerDomains.some(
      domain => host === domain || host.endsWith(`.${domain}`)
    )
  ) {
    reasons.push("Shortened URL hides the final destination.");
  }

  // Encoded international characters
  if (host.includes("xn--")) {
    reasons.push("Domain contains encoded international characters.");
  }

  // IP address instead of domain
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    reasons.push("Website uses an IP address instead of a domain name.");
  }

  // Deep subdomain check
  if (host.split(".").length > 4) {
    reasons.push("Unusually deep subdomain structure detected.");
  }

  // HTTPS check
  if (parsedURL.protocol !== "https:") {
    reasons.push("Website does not use HTTPS.");
  }

  // Get API key from .env

  const apiKey = process.env.GOOGLE_SAFE_BROWSING_API_KEY;
  console.log("API key loaded in server:", !!process.env.GOOGLE_SAFE_BROWSING_API_KEY);

  if (!apiKey) {
    return res.status(500).json({
      status: "API_NOT_CONFIGURED",
      reasons: ["Google Safe Browsing API key is missing."]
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

      console.error(
        "Google API error:",
        response.status,
        errorDetails
      );

      return res.status(502).json({
        status: "API_ERROR",
        reasons: [
          "Google Safe Browsing could not complete the check."
        ]
      });
    }

    const data = await response.json();
    const threats = data.threats || [];

    // Known threat detected
    if (threats.length > 0) {
      const threatTypes = threats.flatMap(
        item => item.threatTypes || []
      );

      return res.json({
        status: "KNOWN THREAT FOUND",
        reasons: [...reasons, ...threatTypes],
        checkedDomain: host,
        source: "Google Safe Browsing",
        message: "A known threat match was found."
      });
    }

    // No known threat detected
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
      message:
        "No known threat match was returned. This does not guarantee the website is safe."
    });

  } catch (error) {
    console.error("URL check error:", error);

    return res.status(502).json({
      status: "API_ERROR",
      reasons: [
        "Unable to connect to Google Safe Browsing."
      ]
    });
  }
});

// Start backend
const server = app.listen(PORT, () => {
  console.log(
    `PhishGuard Google Safe Browsing backend running at http://localhost:${PORT}`
  );
});

server.on("close", () => {
  console.log("Backend server closed.");
});

server.on("error", (error) => {
  console.error("Server error:", error);
});
