
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

const envPath = fileURLToPath(new URL("../.env", import.meta.url));
dotenv.config({ path: envPath });

const app = express();
const PORT = 5000;

app.use(cors());
app.use(express.json());

console.log(
  "API key loaded:",
  Boolean(process.env.GOOGLE_SAFE_BROWSING_API_KEY)
);

app.get("/", (req, res) => {
  res.json({
    message: "PhishGuard Backend is running!",
    version: "Google Safe Browsing v5"
  });
});

app.post("/api/check-url", async (req, res) => {
  try {
    const { url } = req.body;

    if (!url || typeof url !== "string") {
      return res.status(400).json({
        status: "INVALID_URL",
        reasons: ["Please enter a valid URL."]
      });
    }

    let checkedUrl;

    try {
      checkedUrl = new URL(url.trim());

      if (!["http:", "https:"].includes(checkedUrl.protocol)) {
        throw new Error("Invalid protocol");
      }
    } catch {
      return res.status(400).json({
        status: "INVALID_URL",
        reasons: ["Invalid URL format."]
      });
    }

    const apiKey = process.env.GOOGLE_SAFE_BROWSING_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        status: "API_NOT_CONFIGURED",
        reasons: ["Google API key is missing."]
      });
    }

    // Google Safe Browsing v5 uses GET
    const params = new URLSearchParams();

    params.append("key", apiKey);
    params.append("urls", checkedUrl.href);
    params.append("alt", "json");

    const endpoint =
      `https://safebrowsing.googleapis.com/v5/urls:search?${params.toString()}`;

    const response = await fetch(endpoint, {
      method: "GET"
    });

    const data = await response.json();

    if (!response.ok) {
      console.error(
        "Google API status:",
        response.status
      );

      console.error(
        "Google API response:",
        data
      );

      return res.status(502).json({
        status: "API_ERROR",
        reasons: [
          data.error?.message ||
          `Google API returned HTTP ${response.status}.`
        ]
      });
    }

    // Google v5 response uses threats
    const threats = data.threats || [];

    if (threats.length > 0) {
      return res.json({
        status: "HIGH_RISK",
        message: "Google Safe Browsing found a known threat.",
        reasons: ["This URL matched a known security threat."],
        threats: threats.map(item => ({
          url: item.url,
          threatTypes: item.threatTypes || []
        }))
      });
    }

    return res.json({
      status: "SAFE",
      message: "No known threat was found.",
      reasons: [
        "Google Safe Browsing did not report a known threat for this URL."
      ]
    });

  } catch (error) {
    console.error("Server error:", error);

    return res.status(500).json({
      status: "SERVER_ERROR",
      reasons: ["An unexpected server error occurred."]
    });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(
    `PhishGuard backend running at http://localhost:${PORT}`
  );
});
