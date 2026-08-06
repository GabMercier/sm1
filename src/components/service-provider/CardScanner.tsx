import { useEffect, useRef, useState, useCallback } from 'react';
import Tesseract from 'tesseract.js';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { X, Camera, AlertTriangle, Loader2, Check, RotateCcw } from 'lucide-react';
import { logger } from '@/lib/logger';

interface CardScannerProps {
  onScan: (value: string) => void;
  onClose: () => void;
  language: 'fr' | 'en';
}

type ScannerState = 'idle' | 'capturing' | 'processing' | 'confirm' | 'error';

const content = {
  fr: {
    startCamera: "Demarrer la camera",
    positionCard: "Positionnez la carte pour que le NAM soit visible",
    capture: "Prendre la photo",
    processing: "Lecture en cours...",
    namDetected: "NAM detecte",
    editIfNeeded: "Modifiez si necessaire",
    confirm: "Confirmer",
    retry: "Reessayer",
    close: "Fermer",
    cameraError: "Impossible d'acceder a la camera. Verifiez les permissions.",
    noCamera: "Aucune camera detectee sur cet appareil.",
    ocrError: "Impossible de lire le NAM sur la carte. Veuillez reessayer.",
    ocrTip: "Assurez-vous d'avoir un bon eclairage et que la carte est nette.",
    invalidNam: "Le format NAM n'est pas valide (4 lettres + 8 chiffres)",
    manualEntry: "Entrez le NAM manuellement",
  },
  en: {
    startCamera: "Start camera",
    positionCard: "Position the card so the NAM is visible",
    capture: "Take photo",
    processing: "Reading card...",
    namDetected: "NAM detected",
    editIfNeeded: "Edit if needed",
    confirm: "Confirm",
    retry: "Retry",
    close: "Close",
    cameraError: "Unable to access camera. Please check permissions.",
    noCamera: "No camera detected on this device.",
    ocrError: "Could not read NAM from card. Please try again.",
    ocrTip: "Make sure you have good lighting and the card is in focus.",
    invalidNam: "Invalid NAM format (4 letters + 8 digits)",
    manualEntry: "Enter NAM manually",
  },
};

// NAM format: 4 letters + 8 digits, possibly with spaces
const NAM_PATTERN = /[A-Z]{4}\s*\d{2,4}\s*\d{2,4}\s*\d{0,4}/gi;
const NAM_VALID_FORMAT = /^[A-Z]{4}\d{8}$/i;

function extractNAM(ocrText: string): string | null {
  // Clean up OCR text - remove common OCR artifacts and normalize
  const cleanedText = ocrText
    .replace(/[|\\[\]{}()<>!?,.:;'"]/g, '') // Remove punctuation
    .replace(/[§$@#%^&*]/g, '8') // Common OCR mistakes for 8
    .replace(/[_\-=+]/g, ' ')
    .replace(/\n/g, ' ')
    .toUpperCase();

  logger.debug('Cleaned OCR text:', cleanedText);

  const matches = cleanedText.match(NAM_PATTERN);
  if (matches && matches.length > 0) {
    let normalized = matches[0].replace(/\s/g, '').toUpperCase();

    // Fix common OCR character confusions in the letter portion (first 4 chars)
    if (normalized.length >= 4) {
      const letters = normalized.substring(0, 4)
        .replace(/0/g, 'O')  // Zero -> O
        .replace(/1/g, 'I')  // One -> I
        .replace(/5/g, 'S')  // Five -> S
        .replace(/8/g, 'B')  // Eight -> B
        .replace(/6/g, 'G')  // Six -> G
        .replace(/2/g, 'Z'); // Two -> Z
      const numbers = normalized.substring(4)
        .replace(/[OQDC]/g, '0')  // O/Q/D/C -> 0
        .replace(/[IL]/g, '1')    // I/L -> 1
        .replace(/[SZ]/g, '5')    // S/Z -> 5
        .replace(/[B]/g, '8')     // B -> 8
        .replace(/[G]/g, '6');    // G -> 6
      normalized = letters + numbers;
    }

    logger.debug('Normalized NAM:', normalized);

    if (normalized.length === 12 && NAM_VALID_FORMAT.test(normalized)) {
      return normalized;
    }
  }
  return null;
}

export const CardScanner = ({ onScan, onClose, language }: CardScannerProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [state, setState] = useState<ScannerState>('idle');
  const [error, setError] = useState<string | null>(null);
  const [extractedNAM, setExtractedNAM] = useState<string>('');
  const [editedNAM, setEditedNAM] = useState<string>('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const t = content[language];

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
  }, []);

  const startCamera = useCallback(async () => {
    setState('capturing');
    setError(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment',
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
      });

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch (err) {
      logger.error('Camera error:', err);
      if (err instanceof Error && err.name === 'NotAllowedError') {
        setError(t.cameraError);
      } else if (err instanceof Error && err.name === 'NotFoundError') {
        setError(t.noCamera);
      } else {
        setError(t.cameraError);
      }
      setState('error');
    }
  }, [t.cameraError, t.noCamera]);

  const captureAndProcess = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    if (!ctx) return;

    const videoWidth = video.videoWidth;
    const videoHeight = video.videoHeight;

    logger.debug('Video dimensions:', videoWidth, 'x', videoHeight);

    // Calculate the crop region - credit card aspect ratio (85.6mm x 54mm = 1.585:1)
    const CARD_ASPECT_RATIO = 1.585;
    // Use 65% of video width, calculate height from aspect ratio
    const cropWidth = videoWidth * 0.65;
    const cropHeight = cropWidth / CARD_ASPECT_RATIO;
    const cropX = (videoWidth - cropWidth) / 2;
    const cropY = (videoHeight - cropHeight) / 2;

    logger.debug('Crop region:', { cropX, cropY, cropWidth, cropHeight });

    // Set canvas to the CROPPED size
    canvas.width = cropWidth;
    canvas.height = cropHeight;

    // Draw only the center region of the video to canvas
    ctx.drawImage(
      video,
      cropX, cropY, cropWidth, cropHeight,  // Source rectangle (from video)
      0, 0, cropWidth, cropHeight            // Destination rectangle (on canvas)
    );

    // Get the cropped image
    const croppedImageData = canvas.toDataURL('image/png');
    logger.debug('Cropped image captured, size:', croppedImageData.length);

    // Stop the camera while processing
    stopCamera();
    setState('processing');

    try {
      // Apply ADAPTIVE thresholding to handle uneven lighting/shadows
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;
      const width = canvas.width;
      const height = canvas.height;

      // Step 1: Convert to grayscale array
      const gray = new Uint8Array(width * height);
      for (let i = 0; i < gray.length; i++) {
        const idx = i * 4;
        gray[i] = Math.round(data[idx] * 0.299 + data[idx + 1] * 0.587 + data[idx + 2] * 0.114);
      }

      // Step 2: Calculate integral image for fast local mean computation
      const integral = new Float64Array((width + 1) * (height + 1));
      for (let y = 0; y < height; y++) {
        let rowSum = 0;
        for (let x = 0; x < width; x++) {
          rowSum += gray[y * width + x];
          integral[(y + 1) * (width + 1) + (x + 1)] = rowSum + integral[y * (width + 1) + (x + 1)];
        }
      }

      // Step 3: Adaptive threshold using local mean
      const blockSize = 15; // Size of local neighborhood
      const C = 10; // Constant subtracted from mean (sensitivity)
      const halfBlock = Math.floor(blockSize / 2);

      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          // Calculate bounds for local window
          const x1 = Math.max(0, x - halfBlock);
          const y1 = Math.max(0, y - halfBlock);
          const x2 = Math.min(width - 1, x + halfBlock);
          const y2 = Math.min(height - 1, y + halfBlock);

          // Calculate local mean using integral image
          const area = (x2 - x1 + 1) * (y2 - y1 + 1);
          const sum = integral[(y2 + 1) * (width + 1) + (x2 + 1)]
                    - integral[y1 * (width + 1) + (x2 + 1)]
                    - integral[(y2 + 1) * (width + 1) + x1]
                    + integral[y1 * (width + 1) + x1];
          const localMean = sum / area;

          // Pixel is foreground (black) if it's darker than local mean - C
          const idx = (y * width + x) * 4;
          const pixelValue = gray[y * width + x];
          const binary = pixelValue < (localMean - C) ? 0 : 255;

          data[idx] = binary;
          data[idx + 1] = binary;
          data[idx + 2] = binary;
        }
      }

      ctx.putImageData(imageData, 0, 0);

      const processedImageData = canvas.toDataURL('image/png');

      logger.debug('Canvas dimensions:', canvas.width, 'x', canvas.height);
      logger.debug('Image data length:', processedImageData.length);

      logger.debug('Starting Tesseract OCR on binarized image...');

      // Create worker with specific parameters for better NAM recognition
      const worker = await Tesseract.createWorker('eng', 1, {
        logger: m => {
          if (m.status === 'recognizing text') {
            logger.debug(`OCR Progress: ${Math.round(m.progress * 100)}%`);
          }
        },
      });

      await worker.setParameters({
        tessedit_pageseg_mode: Tesseract.PSM.SINGLE_BLOCK, // Single block of text (more forgiving than SINGLE_LINE)
      });

      const result = await worker.recognize(processedImageData);
      await worker.terminate();

      logger.debug('Full Tesseract result:', result);
      logger.debug('Confidence:', result.data.confidence);

      const ocrText = result.data.text;
      logger.debug('OCR Result:', ocrText);

      const nam = extractNAM(ocrText);

      if (nam) {
        setExtractedNAM(nam);
        setEditedNAM(nam);
        setValidationError(null);
        setState('confirm');
      } else {
        // Go to confirm state anyway so user can manually enter
        logger.debug('No NAM found. Raw text:', ocrText);
        setExtractedNAM('');
        setEditedNAM('');
        setState('confirm');
      }
    } catch (err) {
      logger.error('OCR error:', err);
      setError(t.ocrError);
      setState('error');
    }
  }, [stopCamera, t.ocrError]);

  const handleConfirm = useCallback(() => {
    const normalizedNAM = editedNAM.replace(/\s/g, '').toUpperCase();

    if (!NAM_VALID_FORMAT.test(normalizedNAM)) {
      setValidationError(t.invalidNam);
      return;
    }

    onScan(normalizedNAM);
  }, [editedNAM, onScan, t.invalidNam]);

  const handleRetry = useCallback(() => {
    setError(null);
    setExtractedNAM('');
    setEditedNAM('');
    setValidationError(null);
    startCamera();
  }, [startCamera]);

  const handleClose = useCallback(() => {
    stopCamera();
    onClose();
  }, [stopCamera, onClose]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  return (
    <div className="relative bg-black rounded-lg overflow-hidden">
      {/* Close button */}
      <Button
        variant="ghost"
        size="icon"
        onClick={handleClose}
        className="absolute top-2 right-2 z-10 bg-black/50 hover:bg-black/70 text-white"
      >
        <X className="w-5 h-5" />
      </Button>

      {/* Hidden canvas for image capture */}
      <canvas ref={canvasRef} className="hidden" />

      {/* Idle state */}
      {state === 'idle' && (
        <div className="p-8 flex flex-col items-center gap-4">
          <Camera className="w-12 h-12 text-gray-400" />
          <Button onClick={startCamera} className="w-full">
            {t.startCamera}
          </Button>
        </div>
      )}

      {/* Capturing state */}
      {state === 'capturing' && (
        <div className="relative">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full"
            style={{ minHeight: '300px' }}
          />

          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            {/* Credit card aspect ratio overlay (1.585:1) */}
            <div className="border-2 border-white/70 rounded-lg w-[65%] relative" style={{ aspectRatio: '1.585' }}>
              <div className="absolute -top-6 left-0 right-0 text-center text-white text-xs bg-black/50 py-1 rounded">
                {t.positionCard}
              </div>
            </div>
          </div>

          <div className="absolute bottom-4 left-0 right-0 flex justify-center">
            <Button
              onClick={captureAndProcess}
              size="lg"
              className="bg-white text-black hover:bg-gray-200"
            >
              <Camera className="w-5 h-5 mr-2" />
              {t.capture}
            </Button>
          </div>
        </div>
      )}

      {/* Processing state */}
      {state === 'processing' && (
        <div className="p-8 flex flex-col items-center gap-4 text-white">
          <Loader2 className="w-12 h-12 animate-spin" />
          <p>{t.processing}</p>
        </div>
      )}

      {/* Confirm state - always show even if OCR failed */}
      {state === 'confirm' && (
        <div className="p-6 bg-gray-900 text-white space-y-4">
          <div className="text-center">
            {extractedNAM ? (
              <>
                <Check className="w-10 h-10 text-green-500 mx-auto mb-2" />
                <p className="font-medium">{t.namDetected}</p>
              </>
            ) : (
              <p className="font-medium text-yellow-400">{t.manualEntry}</p>
            )}
          </div>

          <div className="space-y-2">
            <p className="text-sm text-gray-400">{t.editIfNeeded}</p>
            <Input
              value={editedNAM}
              onChange={(e) => {
                setEditedNAM(e.target.value.toUpperCase());
                setValidationError(null);
              }}
              placeholder="ABCD12345678"
              className="font-mono text-lg text-center bg-white text-black"
              maxLength={14}
            />
            {validationError && (
              <p className="text-sm text-red-400 text-center">{validationError}</p>
            )}
          </div>

          <div className="flex gap-2">
            <Button
              variant="secondary"
              onClick={handleRetry}
              className="flex-1"
            >
              <RotateCcw className="w-4 h-4 mr-2" />
              {t.retry}
            </Button>
            <Button
              onClick={handleConfirm}
              className="flex-1 bg-green-600 hover:bg-green-700"
              disabled={!editedNAM.trim()}
            >
              <Check className="w-4 h-4 mr-2" />
              {t.confirm}
            </Button>
          </div>
        </div>
      )}

      {/* Error state */}
      {state === 'error' && (
        <div className="p-6 space-y-4">
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
          <p className="text-sm text-gray-400 text-center">{t.ocrTip}</p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={handleClose}
              className="flex-1"
            >
              {t.close}
            </Button>
            <Button
              onClick={handleRetry}
              className="flex-1"
            >
              <RotateCcw className="w-4 h-4 mr-2" />
              {t.retry}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
