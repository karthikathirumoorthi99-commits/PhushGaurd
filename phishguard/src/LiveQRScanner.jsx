
import { useEffect, useRef } from "react";
import { Html5Qrcode } from "html5-qrcode";

function LiveQRScanner({ onScan }) {
  const callbackRef = useRef(onScan);

  useEffect(() => {
    callbackRef.current = onScan;
  }, [onScan]);

  useEffect(() => {
    const scanner = new Html5Qrcode("qr-reader");
    let disposed = false;
    let started = false;

    async function startScanner() {
      try {
        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 250, height: 250 } },
          (decodedText) => {
            callbackRef.current(decodedText);
          },
          () => {}
        );

        if (disposed) {
          await scanner.stop().catch(() => {});
        } else {
          started = true;
        }
      } catch (error) {
        console.error("Camera error:", error);
      }
    }

    startScanner();

    return () => {
      disposed = true;
      if (started) {
        scanner.stop().catch(() => {});
      }
    };
  }, []);

  return <div id="qr-reader" />;
}

export default LiveQRScanner;
