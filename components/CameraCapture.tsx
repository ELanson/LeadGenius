
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Camera, X, Check, Trash2, RotateCw, RefreshCw, Grid, ChevronLeft, Square, CheckSquare, Plus, Zap, ZapOff } from 'lucide-react';

interface CameraCaptureProps {
  onProcess: (files: File[]) => void;
  onCancel: () => void;
}

type CaptureStep = 'capturing' | 'reviewing';
type FlashMode = 'off' | 'on' | 'auto';

export const CameraCapture: React.FC<CameraCaptureProps> = ({ onProcess, onCancel }) => {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [capturedImages, setCapturedImages] = useState<string[]>([]);
  const [selectedIndices, setSelectedIndices] = useState<Set<number>>(new Set());
  const [step, setStep] = useState<CaptureStep>('capturing');
  const [isInitializing, setIsInitializing] = useState(true);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment');
  const [flashMode, setFlashMode] = useState<FlashMode>('off');
  const [hasTorch, setHasTorch] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const startCamera = useCallback(async () => {
    if (step !== 'capturing') return;
    
    setIsInitializing(true);
    setError(null);
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
    }

    try {
      const newStream = await navigator.mediaDevices.getUserMedia({
        video: { 
          facingMode: facingMode, 
          width: { ideal: 1920 }, 
          height: { ideal: 1080 } 
        },
        audio: false
      });
      
      setStream(newStream);
      if (videoRef.current) {
        videoRef.current.srcObject = newStream;
      }

      // Check for torch capability
      const track = newStream.getVideoTracks()[0];
      const capabilities = track.getCapabilities() as any;
      setHasTorch(!!capabilities.torch);

    } catch (err) {
      console.error("Camera error:", err);
      setError("Unable to access camera. Please check permissions.");
    } finally {
      setIsInitializing(false);
    }
  }, [facingMode, step]);

  useEffect(() => {
    startCamera();
    return () => {
      if (stream) stream.getTracks().forEach(track => track.stop());
    };
  }, [startCamera]);

  // Handle Flash/Torch constraints
  useEffect(() => {
    if (stream && hasTorch) {
      const track = stream.getVideoTracks()[0];
      try {
        // 'auto' is not natively supported by standard web torch API in a simple way
        // so we treat 'on' as torch: true and 'off'/'auto' as torch: false for basic toggle
        // Real auto would require light sensor or canvas analysis
        track.applyConstraints({
          advanced: [{ torch: flashMode === 'on' }]
        } as any);
      } catch (e) {
        console.warn("Torch control failed", e);
      }
    }
  }, [flashMode, stream, hasTorch]);

  const toggleCamera = () => {
    setFacingMode(prev => prev === 'user' ? 'environment' : 'user');
    setFlashMode('off'); // Reset flash when switching cameras
  };

  const toggleFlash = () => {
    setFlashMode(prev => {
      if (prev === 'off') return 'on';
      if (prev === 'on') return 'auto';
      return 'off';
    });
  };

  const takePhoto = () => {
    if (videoRef.current) {
      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current.videoWidth;
      canvas.height = videoRef.current.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        setCapturedImages(prev => {
          const newList = [...prev, dataUrl];
          // Auto-select new captures
          setSelectedIndices(s => new Set([...Array.from(s), newList.length - 1]));
          return newList;
        });
        
        // Visual feedback
        if (videoRef.current.parentElement) {
          videoRef.current.parentElement.classList.add('animate-pulse');
          setTimeout(() => {
            videoRef.current?.parentElement?.classList.remove('animate-pulse');
          }, 100);
        }
      }
    }
  };

  const removeImage = (index: number) => {
    setCapturedImages(prev => prev.filter((_, i) => i !== index));
    setSelectedIndices((prev: Set<number>) => {
      const newSet = new Set<number>();
      // Fix: Use Typed forEach on Set to ensure 'idx' is treated as a number
      prev.forEach((idx: number) => {
        if (idx < index) newSet.add(idx);
        if (idx > index) newSet.add(idx - 1);
      });
      return newSet;
    });
  };

  const toggleSelection = (index: number) => {
    setSelectedIndices(prev => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIndices.size === capturedImages.length) {
      setSelectedIndices(new Set());
    } else {
      setSelectedIndices(new Set(capturedImages.map((_, i) => i)));
    }
  };

  const handleProcess = () => {
    const selectedImages = capturedImages.filter((_, i) => selectedIndices.has(i));
    const files = selectedImages.map((dataUrl, index) => {
      const blob = dataURItoBlob(dataUrl);
      return new File([blob], `captured_card_${index + 1}.jpg`, { type: 'image/jpeg' });
    });
    onProcess(files);
  };

  const dataURItoBlob = (dataURI: string) => {
    const byteString = atob(dataURI.split(',')[1]);
    const mimeString = dataURI.split(',')[0].split(':')[1].split(';')[0];
    const ab = new ArrayBuffer(byteString.length);
    const ia = new Uint8Array(ab);
    for (let i = 0; i < byteString.length; i++) {
      ia[i] = byteString.charCodeAt(i);
    }
    return new Blob([ab], { type: mimeString });
  };

  return (
    <div className="bg-slate-900 rounded-[2.5rem] overflow-hidden flex flex-col h-[650px] shadow-2xl relative border border-white/10 animate-in zoom-in-95 duration-300">
      
      {/* Header */}
      <div className="absolute top-0 left-0 right-0 p-6 flex items-center justify-between z-20 bg-gradient-to-b from-black/80 to-transparent">
        <div className="flex items-center space-x-3">
          {step === 'reviewing' ? (
            <button 
              onClick={() => setStep('capturing')}
              className="p-2 bg-white/10 hover:bg-white/20 rounded-xl text-white transition-colors flex items-center space-x-2"
            >
              <ChevronLeft className="w-5 h-5" />
              <span className="text-sm font-bold">Back to Camera</span>
            </button>
          ) : (
            <div className="flex items-center space-x-3">
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                <span className="text-white text-xs font-black tracking-widest uppercase">Live Capture</span>
              </div>
              
              {/* Flash Control */}
              {hasTorch && !isInitializing && (
                <button 
                  onClick={toggleFlash}
                  className={`p-2 rounded-xl transition-all flex items-center space-x-1.5 ${
                    flashMode !== 'off' ? 'bg-amber-500 text-white' : 'bg-white/10 text-white/60 hover:bg-white/20'
                  }`}
                  title={`Flash: ${flashMode.toUpperCase()}`}
                >
                  {flashMode === 'off' ? <ZapOff className="w-4 h-4" /> : <Zap className="w-4 h-4" />}
                  <span className="text-[10px] font-black uppercase">{flashMode}</span>
                </button>
              )}
            </div>
          )}
        </div>
        
        <div className="flex items-center space-x-2">
           {step === 'capturing' && capturedImages.length > 0 && (
             <button 
              onClick={() => setStep('reviewing')}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-xl text-white text-xs font-bold transition-all flex items-center space-x-2 shadow-lg shadow-indigo-500/20"
             >
               <Grid className="w-4 h-4" />
               <span>Review ({capturedImages.length})</span>
             </button>
           )}
           <button onClick={onCancel} className="p-2 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors backdrop-blur-md">
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main Area */}
      <div className="flex-1 bg-black relative overflow-hidden">
        {step === 'capturing' ? (
          <div className="w-full h-full relative flex items-center justify-center">
            {isInitializing && (
              <div className="flex flex-col items-center space-y-4">
                <RefreshCw className="w-10 h-10 text-white/20 animate-spin" />
                <p className="text-white/40 text-sm font-medium">Initializing camera...</p>
              </div>
            )}
            
            {error && (
              <div className="p-8 text-center space-y-4">
                <p className="text-red-400 font-medium">{error}</p>
                <button onClick={startCamera} className="px-6 py-2 bg-white text-slate-900 rounded-xl font-bold">Try Again</button>
              </div>
            )}

            <video 
              ref={videoRef} 
              autoPlay 
              playsInline 
              muted 
              className={`w-full h-full object-cover transition-opacity duration-500 ${isInitializing ? 'opacity-0' : 'opacity-100'}`}
            />

            {/* Framing Guides */}
            {!isInitializing && !error && (
              <div className="absolute inset-0 pointer-events-none border-[30px] border-black/20">
                <div className="w-full h-full border-2 border-white/20 rounded-3xl relative">
                  <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-white/60 rounded-tl-lg" />
                  <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-white/60 rounded-tr-lg" />
                  <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-white/60 rounded-bl-lg" />
                  <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-white/60 rounded-br-lg" />
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Review Step: Grid View */
          <div className="w-full h-full bg-slate-950 p-6 pt-24 overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h4 className="text-white font-bold">Review & Select Captures</h4>
              <button 
                onClick={toggleSelectAll}
                className="text-xs font-bold text-indigo-400 hover:text-indigo-300 transition-colors"
              >
                {selectedIndices.size === capturedImages.length ? 'Deselect All' : 'Select All'}
              </button>
            </div>
            
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {capturedImages.map((img, i) => {
                const isSelected = selectedIndices.has(i);
                return (
                  <div 
                    key={i} 
                    className={`relative rounded-2xl overflow-hidden aspect-[3/4] cursor-pointer transition-all border-4 animate-in fade-in zoom-in-95 duration-300 ${isSelected ? 'border-indigo-500' : 'border-white/5 opacity-60'}`}
                    onClick={() => toggleSelection(i)}
                  >
                    <img src={img} alt="" className="w-full h-full object-cover" />
                    
                    {/* Selection Indicator */}
                    <div className="absolute top-2 left-2 z-10">
                      {isSelected ? (
                        <div className="bg-indigo-500 text-white rounded-lg p-1 shadow-lg">
                          <CheckSquare className="w-5 h-5" />
                        </div>
                      ) : (
                        <div className="bg-black/40 text-white/60 rounded-lg p-1 backdrop-blur-md border border-white/10">
                          <Square className="w-5 h-5" />
                        </div>
                      )}
                    </div>

                    {/* Remove Button */}
                    <button 
                      onClick={(e) => { e.stopPropagation(); removeImage(i); }}
                      className="absolute top-2 right-2 p-1.5 bg-red-500/80 hover:bg-red-500 text-white rounded-lg backdrop-blur-md opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    
                    {/* Hover Info */}
                    <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 to-transparent">
                      <p className="text-[10px] font-black text-white/60 uppercase tracking-widest">Capture {i + 1}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Control Bar */}
      <div className="bg-slate-950 p-6 flex flex-col space-y-4 border-t border-white/5">
        
        {step === 'capturing' ? (
          <>
            {/* Gallery Mini Preview */}
            <div className="flex space-x-3 overflow-x-auto pb-2 scrollbar-hide min-h-[60px]">
              {capturedImages.map((img, i) => (
                <div key={i} className="relative flex-shrink-0 w-14 h-14 rounded-xl overflow-hidden border-2 border-white/10 group">
                  <img src={img} alt="" className="w-full h-full object-cover" />
                  <button 
                    onClick={() => removeImage(i)}
                    className="absolute inset-0 bg-red-500/80 flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              {capturedImages.length === 0 && (
                <div className="w-full flex items-center justify-center text-slate-600 text-[11px] font-medium italic">
                  Queue cards by taking photos...
                </div>
              )}
            </div>

            <div className="flex items-center justify-between">
              <button 
                onClick={toggleCamera} 
                className="p-4 bg-white/5 hover:bg-white/10 text-white rounded-2xl transition-colors"
                title="Switch Camera"
              >
                <RotateCw className="w-6 h-6" />
              </button>
              
              <button 
                onClick={takePhoto}
                disabled={isInitializing}
                className="w-16 h-16 rounded-full border-4 border-white flex items-center justify-center group active:scale-90 transition-all disabled:opacity-20"
              >
                <div className="w-12 h-12 bg-white rounded-full group-hover:scale-95 transition-transform" />
              </button>

              <button 
                onClick={() => setStep('reviewing')}
                disabled={capturedImages.length === 0}
                className={`p-4 rounded-2xl transition-all ${
                  capturedImages.length > 0 ? 'bg-indigo-600 text-white shadow-lg' : 'bg-white/5 text-white/20'
                }`}
              >
                <Grid className="w-6 h-6" />
              </button>
            </div>
          </>
        ) : (
          /* Review Controls */
          <div className="flex items-center justify-between gap-4">
             <button 
              onClick={() => setStep('capturing')}
              className="px-6 py-4 bg-white/5 hover:bg-white/10 text-white rounded-2xl font-bold transition-all flex items-center space-x-2"
            >
              <Plus className="w-5 h-5" />
              <span>Add More</span>
            </button>
            
            <button 
              onClick={handleProcess}
              disabled={selectedIndices.size === 0}
              className={`flex-1 py-4 rounded-2xl font-black text-sm uppercase tracking-widest flex items-center justify-center space-x-3 transition-all ${
                selectedIndices.size > 0 
                ? 'bg-blue-600 text-white hover:bg-blue-500 shadow-xl shadow-blue-500/20 active:scale-95' 
                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              <span>Process {selectedIndices.size} Selected</span>
              <Check className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
