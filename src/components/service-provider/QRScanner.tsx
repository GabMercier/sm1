import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeScannerState } from 'html5-qrcode';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { X, Camera, AlertTriangle } from 'lucide-react';
import { logger } from '@/lib/logger';

interface QRScannerProps {
  onScan: (value: string) => void;
  onClose: () => void;
  language: 'fr' | 'en';
}

const content = {
  fr: {
    scanning: "Positionnez le code QR dans le cadre",
    cameraError: "Impossible d'acceder a la camera. Verifiez les permissions.",
    noCamera: "Aucune camera detectee sur cet appareil.",
    close: "Fermer",
    startCamera: "Demarrer la camera",
  },
  en: {
    scanning: "Position the QR code within the frame",
    cameraError: "Unable to access camera. Please check permissions.",
    noCamera: "No camera detected on this device.",
    close: "Close",
    startCamera: "Start camera",
  },
};

export const QRScanner = ({ onScan, onClose, language }: QRScannerProps) => {
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(true);
  const containerIdRef = useRef(`qr-reader-${Date.now()}`);

  const t = content[language];

  useEffect(() => {
    const containerId = containerIdRef.current;
    let mounted = true;

    const startScanner = async () => {
      try {
        // Create scanner instance
        const scanner = new Html5Qrcode(containerId);
        scannerRef.current = scanner;

        // Get available cameras
        const cameras = await Html5Qrcode.getCameras();

        if (!mounted) return;

        if (cameras.length === 0) {
          setError(t.noCamera);
          setIsStarting(false);
          return;
        }

        // Prefer back camera if available
        const cameraId = cameras.find(c =>
          c.label.toLowerCase().includes('back') ||
          c.label.toLowerCase().includes('rear')
        )?.id || cameras[0].id;

        // Start scanning
        await scanner.start(
          cameraId,
          {
            fps: 10,
            qrbox: { width: 250, height: 250 },
            aspectRatio: 1,
          },
          (decodedText) => {
            // QR code successfully scanned
            scanner.stop().catch(() => {});
            onScan(decodedText);
          },
          () => {
            // QR code not found in frame - this is normal, ignore
          }
        );

        if (mounted) {
          setIsStarting(false);
        }
      } catch (err) {
        logger.error('QR Scanner error:', err);
        if (mounted) {
          setError(t.cameraError);
          setIsStarting(false);
        }
      }
    };

    startScanner();

    // Cleanup function
    return () => {
      mounted = false;
      const scanner = scannerRef.current;
      if (scanner) {
        // Check if scanner is running before stopping
        try {
          const state = scanner.getState();
          if (state === Html5QrcodeScannerState.SCANNING ||
              state === Html5QrcodeScannerState.PAUSED) {
            scanner.stop().catch(() => {});
          }
        } catch {
          // Scanner might not be initialized, ignore
        }
      }
    };
  }, [onScan, t.cameraError, t.noCamera]);

  return (
    <div className="relative bg-black rounded-lg overflow-hidden">
      {/* Close button */}
      <Button
        variant="ghost"
        size="icon"
        onClick={onClose}
        className="absolute top-2 right-2 z-10 bg-black/50 hover:bg-black/70 text-white"
      >
        <X className="w-5 h-5" />
      </Button>

      {/* Scanner container */}
      <div className="relative">
        {isStarting && !error && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/80 z-5">
            <div className="text-center text-white space-y-2">
              <Camera className="w-8 h-8 mx-auto animate-pulse" />
              <p className="text-sm">{t.startCamera}</p>
            </div>
          </div>
        )}

        {error && (
          <div className="p-8">
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
            <Button
              variant="outline"
              onClick={onClose}
              className="w-full mt-4"
            >
              {t.close}
            </Button>
          </div>
        )}

        {/* QR Scanner element */}
        <div
          id={containerIdRef.current}
          className="w-full"
          style={{ minHeight: error ? '0' : '300px' }}
        />

        {/* Scanning instructions */}
        {!error && !isStarting && (
          <div className="absolute bottom-0 left-0 right-0 bg-black/70 text-white text-center py-2 text-sm">
            {t.scanning}
          </div>
        )}
      </div>
    </div>
  );
};
