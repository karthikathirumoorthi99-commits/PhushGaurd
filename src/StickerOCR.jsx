
import { useState } from "react";
import Tesseract from "tesseract.js";

function StickerOCR({ onAmountDetected }) {
  const [image, setImage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const handleImage = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setMessage("Please select an image.");
      return;
    }

    setImage(URL.createObjectURL(file));
    setMessage("");
    onAmountDetected("");
  };

  const scanSticker = async () => {
    if (!image) {
      setMessage("Please upload a sticker image first.");
      return;
    }

    setLoading(true);
    setMessage("Reading sticker amount...");

    try {
      const result = await Tesseract.recognize(image, "eng");
      const text = result.data.text;

      const matches = text.match(
        /(?:₹|Rs\.?|INR)?\s*\d+(?:,\d{3})*(?:\.\d{1,2})?/gi
      );

      if (!matches || matches.length === 0) {
        setMessage("Amount not detected. Try a clearer image.");
        return;
      }

      const amounts = matches
        .map((value) =>
          Number(value.replace(/[^\d.]/g, "").replace(/,/g, ""))
        )
        .filter((value) => Number.isFinite(value) && value > 0);

      if (amounts.length === 0) {
        setMessage("No valid amount found.");
        return;
      }

      const detectedAmount = amounts[0];

      onAmountDetected(String(detectedAmount));
      setMessage(`Detected amount: ₹${detectedAmount}`);
    } catch (error) {
      console.error(error);
      setMessage("Could not read image. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="ocr-card">
      <h3>🧾 Sticker Amount OCR</h3>

      <input
        type="file"
        accept="image/*"
        onChange={handleImage}
      />

      {image && (
        <img
          src={image}
          alt="Sticker preview"
          style={{ width: "200px", marginTop: "12px" }}
        />
      )}

      <button onClick={scanSticker} disabled={loading}>
        {loading ? "Reading..." : "Detect Sticker Amount"}
      </button>

      <p>{message}</p>
    </section>
  );
}

export default StickerOCR;
