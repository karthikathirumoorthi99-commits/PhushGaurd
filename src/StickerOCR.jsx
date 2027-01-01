
import { useState, useEffect } from "react";
import Tesseract from "tesseract.js";

function StickerOCR({ onAmountDetected }) {
  const [image, setImage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    return () => {
      if (image) {
        URL.revokeObjectURL(image);
      }
    };
  }, [image]);

  const handleImage = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setMessage("Please select a valid image.");
      return;
    }

    const imageURL = URL.createObjectURL(file);

    setImage(imageURL);
    setMessage("Image selected. Click Detect Sticker Amount.");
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

      const currencyMatches = [
        ...text.matchAll(
          /(?:₹|Rs\.?|INR)\s*([0-9]+(?:,[0-9]{3})*(?:\.[0-9]{1,2})?)/gi
        )
      ];

      const amounts = currencyMatches
        .map((match) => Number(match[1].replace(/,/g, "")))
        .filter((value) => Number.isFinite(value) && value > 0);

      if (amounts.length === 0) {
        setMessage("No currency amount detected. Try a clearer image.");
        onAmountDetected("");
        return;
      }

      if (amounts.length > 1) {
        setMessage("Multiple amounts detected. Upload only the sticker image.");
        onAmountDetected("");
        return;
      }

      onAmountDetected(String(amounts[0]));
      setMessage("Sticker amount detected successfully.");

    } catch (error) {
      console.error("OCR Error:", error);
      setMessage("Could not read image. Please try again.");
      onAmountDetected("");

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
