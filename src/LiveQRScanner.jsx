
import { useEffect, useRef } from "react";
import { Html5Qrcode } from "html5-qrcode";

function LiveQRScanner({ onScan }) {
  const scannerRef = useRef(null);
  const callbackRef = useRef(onScan);

  useEffect(() => {
    callbackRef.current = onScan;
  }, [onScan]);

  useEffect(() => {
    const scanner = new Html5Qrcode("qr-reader");
    scannerRef.current = scanner;

    let stopped = false;
    let started = false;

    async function startCamera() {
      try {
        await scanner.start(
          { facingMode: "environment" },
          {
            fps: 10,
            qrbox: { width: 250, height: 250 }
          },
          (decodedText) => {
            if (!stopped) {
              stopped = true;
              callbackRef.current(decodedText);
            }
          },
          () => {}
        );

        started = true;

        if (stopped) {
          await scanner.stop();
        }
      } catch (error) {
        console.error("Camera error:", error);
      }
    }

    startCamera();

    return () => {
      stopped = true;

      if (started) {
        scanner.stop().catch(() => {});
      }
    };
  }, []);

  return <div id="qr-reader" />;
}

export default LiveQRScanner;
