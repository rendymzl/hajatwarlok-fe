import React, { useState, useRef, useEffect } from 'react';
import { Camera, Circle, Square, User, Scan, SwitchCamera, Play } from 'lucide-react';
import { getNetworkIP } from './utils/getNetworkIP';
import { getApiEndpoint } from './utils/apiConfig';
import title from './img/LOGO_HAJATAN_WARGA_LOKAL.png';
import amplop from './img/Amplop.png';
import angkot from './img/Ngabesan.png';
import seserahan from './img/Seserahan_.png';
import prasmanan from './img/Prasmanan.png';
import frameBunga from './img/FrameBunga.png';
import gate from './img/Gate.png';
import { useUndisplayed } from './UndisplayedContext';

const HajatForm: React.FC = () => {
  const [step, setStep] = useState<number>(1); // 1 for hajat input, 2 for photo capture
  const [hajat, setHajat] = useState<string>('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [useFrontCamera, setUseFrontCamera] = useState<boolean>(false); // Default to rear camera
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [testingMode, setTestingMode] = useState<boolean>(false); // For testing without camera
  const [showThankYou, setShowThankYou] = useState<boolean>(() => {
    // Check if there's a saved state in localStorage
    const savedState = localStorage.getItem('showThankYou');
    return savedState === 'true';
  }); // For thank you dialog
  const [queuePosition, setQueuePosition] = useState<number | null>(() => {
    // Check if there's a saved queue position in localStorage
    const savedPosition = localStorage.getItem('queuePosition');
    const position = savedPosition ? parseInt(savedPosition, 10) : null;
    console.log('Initial queuePosition from localStorage:', position);
    return position;
  }); // Position in display queue

  // Redirect to new Hajat form if page is refreshed and entry has already been displayed
  useEffect(() => {
    console.log('queuePosition changed:', queuePosition);
    if (showThankYou && queuePosition === 0) {
      // Automatically redirect to new Hajat form after a short delay
      const timer = setTimeout(() => {
        setShowThankYou(false);
        setStep(1);
        // Clear localStorage
        localStorage.removeItem('showThankYou');
        localStorage.removeItem('queuePosition');
        localStorage.removeItem('lastEntryId');
      }, 3000); // Redirect after 3 seconds

      return () => clearTimeout(timer);
    }
  }, [showThankYou, queuePosition]); // Run whenever showThankYou or queuePosition changes

  // Check on initial load if we should redirect
  useEffect(() => {
    console.log('showThankYou changed:', showThankYou);
    if (showThankYou) {
      // If we're showing the thank you page, check the current queue position
      const entryId = localStorage.getItem('lastEntryId');
      console.log('Entry ID from localStorage:', entryId);
      console.log('All localStorage items:', {...localStorage});
      if (entryId) {
        const parsedEntryId = parseInt(entryId, 10);
        if (!isNaN(parsedEntryId)) {
          fetchQueuePosition(parsedEntryId);
        } else {
          console.error('Invalid entry ID in localStorage:', entryId);
        }
      } else {
        console.log('No entry ID found in localStorage');
      }
    }
  }, [showThankYou]); // Run when showThankYou changes

  // Check on component mount if we should show thank you dialog
  useEffect(() => {
    console.log('Component mounted, showThankYou:', showThankYou);
    if (showThankYou) {
      // Force re-fetch queue position on mount if thank you dialog is shown
      const entryId = localStorage.getItem('lastEntryId');
      console.log('On mount - Entry ID from localStorage:', entryId);
      console.log('All localStorage items on mount:', {...localStorage});
      if (entryId) {
        const parsedEntryId = parseInt(entryId, 10);
        console.log('Parsed entry ID:', parsedEntryId);
        if (!isNaN(parsedEntryId)) {
          fetchQueuePosition(parsedEntryId);
        } else {
          console.error('Invalid entry ID in localStorage on mount:', entryId);
        }
      } else {
        console.log('No entry ID found in localStorage on mount');
        // Try to get entry ID from URL parameters as a fallback
        const urlParams = new URLSearchParams(window.location.search);
        const urlEntryId = urlParams.get('entryId');
        console.log('Entry ID from URL params:', urlEntryId);
        if (urlEntryId) {
          const parsedUrlEntryId = parseInt(urlEntryId, 10);
          if (!isNaN(parsedUrlEntryId)) {
            localStorage.setItem('lastEntryId', urlEntryId);
            fetchQueuePosition(parsedUrlEntryId);
          }
        }
      }
    }
  }, []); // Run only on initial mount

  // Real-time queue position updates using Server-Sent Events
  useEffect(() => {
    console.log('SSE useEffect, showThankYou:', showThankYou);
    let eventSource: EventSource | null = null;
    
    if (showThankYou) {
      // Connect to SSE endpoint using consistent API URL
      eventSource = new EventSource(getApiEndpoint('/hajat/queue-updates'));
      console.log('SSE connection established');
      
      eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          console.log('SSE message received:', data);
          
          if (data.type === 'queue_update') {
            // Update queue position based on the broadcasted count
            const entryId = localStorage.getItem('lastEntryId');
            console.log('Queue update received, entryId:', entryId);
            if (entryId) {
              fetchQueuePosition(parseInt(entryId, 10));
            }
          } else if (data.type === 'connected') {
            console.log('Connected to real-time queue updates');
          }
        } catch (error) {
          console.error('Error parsing SSE message:', error);
        }
      };
      
      eventSource.onerror = (error) => {
        console.error('SSE connection error:', error);
      };
    }
    
    // Cleanup SSE connection on component unmount or when showThankYou changes
    return () => {
      if (eventSource) {
        console.log('Closing SSE connection');
        eventSource.close();
      }
    };
  }, [showThankYou]); // Run when showThankYou changes

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const { triggerRefresh } = useUndisplayed();

  // Check if mediaDevices API is available
  const isMediaDevicesSupported = (): boolean => {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  };

  // Start camera
  const startCamera = async () => {
    try {
      // Clear any previous errors
      setCameraError(null);

      // Check if mediaDevices API is available
      if (!isMediaDevicesSupported()) {
        throw new Error('Camera access is not supported in this browser. Please try a modern browser like Chrome, Firefox, or Safari.');
      }

      // Check if we're in a secure context
      if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
        throw new Error('Camera access requires a secure connection (HTTPS). Please use the HTTPS version of this site.');
      }

      // Camera constraints based on user preference
      const constraints: MediaStreamConstraints = {
        video: {
          facingMode: useFrontCamera ? 'user' : { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        }
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);

      streamRef.current = stream;
      setIsCameraActive(true);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;

        // Play the video (required for iOS)
        try {
          await videoRef.current.play();
        } catch (playError) {
          console.warn('Video play failed:', playError);
        }
      }
    } catch (err) {
      console.error('Error accessing camera:', err);
      let errorMessage = 'Could not access camera. ';

      if (err instanceof DOMException) {
        switch (err.name) {
          case 'NotAllowedError':
            errorMessage += 'Please allow camera access when prompted and refresh the page.';
            break;
          case 'NotFoundError':
            errorMessage += 'No camera found on this device.';
            break;
          case 'NotReadableError':
            errorMessage += 'Camera is being used by another application.';
            break;
          case 'OverconstrainedError':
            errorMessage += 'Camera constraints cannot be satisfied.';
            break;
          default:
            errorMessage += err.message;
        }
      } else if (err instanceof Error) {
        errorMessage += err.message;
      } else {
        errorMessage += 'An unknown error occurred.';
      }

      setCameraError(errorMessage);
      setIsCameraActive(false);
      // Don't show alert in testing mode
      if (!testingMode) {
        alert(errorMessage);
      }
    }
  };

  // Toggle between front and rear camera
  const toggleCamera = async () => {
    // Stop current camera
    await stopCamera();

    // Toggle camera preference
    setUseFrontCamera(!useFrontCamera);

    // Start camera with new preference after a short delay
    setTimeout(() => {
      startCamera();
    }, 500);
  };

  // Stop camera
  const stopCamera = async () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
      videoRef.current.pause();
    }

    setIsCameraActive(false);
  };

  // Capture photo
  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');

      if (context) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        setPhoto(dataUrl);
        stopCamera();
      }
    }
  };

  // Retake photo
  const retakePhoto = () => {
    setPhoto(null);
    setCameraError(null);
    setSubmitError(null);
    startCamera();
  };

  // Function to fetch queue position
  const fetchQueuePosition = async (entryId: number) => {
    try {
      console.log('Fetching queue position for entry ID:', entryId);
      
      // Validate entryId
      if (!entryId || isNaN(entryId)) {
        console.error('Invalid entry ID provided:', entryId);
        return;
      }
      
      // First, get the entry to check if it's displayed
      const response = await fetch(getApiEndpoint(`/hajat/${entryId}`));
      console.log('Entry fetch response status:', response.status);
      if (!response.ok) {
        const errorText = await response.text();
        console.error('Failed to fetch entry. Status:', response.status, 'Text:', errorText);
        return;
      }
      
      const data = await response.json();
      console.log('Entry data response:', data);
      const entry = data.data;
      console.log('Entry data:', entry);
      
      // If the entry is already displayed, set queue position to 0
      if (entry && entry.is_displayed) {
        console.log('Entry is already displayed, setting queue position to 0');
        setQueuePosition(0);
        localStorage.setItem('queuePosition', '0');
        return;
      }
      
      // If not displayed, get all undisplayed entries ordered by creation time
      const undisplayedResponse = await fetch(getApiEndpoint('/hajat/undisplayed'));
      console.log('Undisplayed entries fetch response status:', undisplayedResponse.status);
      if (!undisplayedResponse.ok) {
        const errorText = await undisplayedResponse.text();
        console.error('Failed to fetch undisplayed entries. Status:', undisplayedResponse.status, 'Text:', errorText);
        return;
      }
      
      const undisplayedData = await undisplayedResponse.json();
      console.log('Undisplayed entries response:', undisplayedData);
      const undisplayedEntries = undisplayedData.data;
      console.log('Undisplayed entries:', undisplayedEntries);
      
      // Find the position of the current entry in the undisplayed queue
      // The position is determined by its order in the list (1-indexed)
      const position = undisplayedEntries.findIndex((e: any) => e.id === entryId) + 1;
      console.log('Calculated position:', position);
      
      if (position > 0) {
        setQueuePosition(position);
        localStorage.setItem('queuePosition', position.toString());
      } else {
        // If not found in undisplayed list (shouldn't happen), fallback to count
        const countResponse = await fetch(getApiEndpoint('/hajat/undisplayed-count'));
        console.log('Undisplayed count fetch response status:', countResponse.status);
        if (!countResponse.ok) {
          const errorText = await countResponse.text();
          console.error('Failed to fetch undisplayed count. Status:', countResponse.status, 'Text:', errorText);
          return;
        }
        
        const countData = await countResponse.json();
        console.log('Undisplayed count response:', countData);
        const fallbackPosition = countData.data.count;
        console.log('Using fallback position:', fallbackPosition);
        
        setQueuePosition(fallbackPosition);
        localStorage.setItem('queuePosition', fallbackPosition.toString());
      }
    } catch (error) {
      console.error('Error fetching queue position:', error);
    }
  };

  // Handle navigation to step 2
  const handleNext = () => {
    if (!hajat.trim()) {
      alert('Silakan masukkan hajat Anda.');
      return;
    }
    setStep(2);
  };

  // Enhanced form submission handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!hajat.trim()) {
      alert('Silakan masukkan hajat Anda.');
      return;
    }
    
    setIsSubmitting(true);
    setSubmitError(null);
    
    try {
      const formData = {
        hajat,
        photo: photo || undefined
      };
      
      console.log('Submitting hajat data:', formData);
      
      const response = await fetch(getApiEndpoint('/hajat'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });
      
      console.log('Response status:', response.status);
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error('Submission failed with status:', response.status, 'and data:', errorData);
        throw new Error(errorData.message || `Failed to submit hajat: ${response.status} ${response.statusText}`);
      }
      
      const data = await response.json();
      console.log('Success response:', data);
      console.log('Response data structure:', Object.keys(data));
      console.log('Response data.data structure:', data.data ? Object.keys(data.data) : 'No data field');
      console.log('Response data.data.id:', data.data?.id);
      
      // Save the entry ID for queue position tracking
      // Fix: Ensure we're correctly accessing the entry ID from the response
      let entryId: number | null = null;
      if (data.data && typeof data.data === 'object') {
        // Check if data.data has an id property directly
        if (data.data.id !== undefined) {
          entryId = data.data.id;
        } 
        // Check if there's a nested data object (data.data.data)
        else if (data.data.data && data.data.data.id !== undefined) {
          entryId = data.data.data.id;
        }
      }
      
      console.log('Extracted entryId:', entryId);
      
      if (entryId !== null) {
        localStorage.setItem('lastEntryId', entryId.toString());
        console.log('Saved entry ID to localStorage:', entryId.toString());
      } else {
        console.error('Could not find entry ID in response data. Full response:', data);
        // Try to extract any numeric ID from the response as a fallback
        const findIdInObject = (obj: any): number | null => {
          if (!obj || typeof obj !== 'object') return null;
          if (obj.id && typeof obj.id === 'number') return obj.id;
          for (const key in obj) {
            if (obj[key] && typeof obj[key] === 'object') {
              const foundId = findIdInObject(obj[key]);
              if (foundId !== null) return foundId;
            }
          }
          return null;
        };
        
        const fallbackId = findIdInObject(data);
        if (fallbackId !== null) {
          localStorage.setItem('lastEntryId', fallbackId.toString());
          console.log('Saved fallback entry ID to localStorage:', fallbackId.toString());
          entryId = fallbackId;
        } else {
          console.error('Could not find any entry ID in response data');
        }
      }
      
      // Calculate the actual queue position for the newly submitted entry
      if (entryId !== null) {
        await fetchQueuePosition(entryId);
      }
      
      // Show thank you page
      setShowThankYou(true);
      localStorage.setItem('showThankYou', 'true');
      
      // Reset form
      setHajat('');
      setPhoto(null);
      setStep(1);
      
      // Trigger refresh for other components
      triggerRefresh();
      
      console.log('Hajat submitted successfully:', data);
    } catch (error) {
      console.error('Error submitting hajat:', error);
      const errorMessage = error instanceof Error ? error.message : 'Gagal mengirim hajat. Silakan coba lagi.';
      setSubmitError(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Auto-start camera when entering step 2
  useEffect(() => {
    if (step === 2 && !photo) {
      startCamera();
    }

    // Cleanup camera when leaving step 2
    return () => {
      if (step !== 2 && isCameraActive) {
        stopCamera();
      }
    };
  }, [step, photo]);

  // Periodically update queue position when thank you dialog is shown
  useEffect(() => {
    console.log('Periodic update useEffect, showThankYou:', showThankYou);
    let intervalId: any;

    if (showThankYou) {
      // Update queue position every 10 seconds
      intervalId = setInterval(() => {
        const entryId = localStorage.getItem('lastEntryId');
        console.log('Periodic update - Entry ID from localStorage:', entryId);
        if (entryId) {
          const parsedEntryId = parseInt(entryId, 10);
          if (!isNaN(parsedEntryId)) {
            fetchQueuePosition(parsedEntryId);
          } else {
            console.error('Invalid entry ID in localStorage for periodic update:', entryId);
          }
        }
      }, 10000);
    }

    return () => {
      if (intervalId) {
        clearInterval(intervalId);
      }
    };
  }, [showThankYou]);

  // Redirect to new Hajat form when entry has been displayed or when page is refreshed
  useEffect(() => {
    if (showThankYou && queuePosition === 0) {
      // Automatically redirect to new Hajat form after a short delay
      const timer = setTimeout(() => {
        setShowThankYou(false);
        setStep(1);
        // Clear localStorage
        localStorage.removeItem('showThankYou');
        localStorage.removeItem('queuePosition');
        localStorage.removeItem('lastEntryId');
      }, 3000); // Redirect after 3 seconds

      return () => clearTimeout(timer);
    }
  }, [showThankYou, queuePosition]);

  // Cleanup on unmount
  React.useEffect(() => {
    return () => {
      stopCamera();
      // Clear localStorage if not showing thank you dialog
      if (!showThankYou) {
        localStorage.removeItem('showThankYou');
        localStorage.removeItem('queuePosition');
        localStorage.removeItem('lastEntryId');
      }
    };
  }, [showThankYou]);

  return (
    <div className="max-w-2xl mx-auto h-dvh">
      <img src={title} alt="Logo" className='mx-auto p-4' />
      <form onSubmit={handleSubmit} className="">
        {step === 1 ? (
          // Step 1: Input Hajat
          <div className='relative'>
            {/* <img src={seserahan} alt="Logo" className='absolute top-4 right-4 w-24' /> */}
            <img src={amplop} alt="Logo" />
            <div className='absolute z-10 bottom-0 left-0 right-0 mx-auto w-11/12'>
              <label htmlFor="hajat" className="block text-gray-700 text-md font-bold mb-2 text-center">
                Hajat apa yang belum tercapai?
              </label>
              <div className='px-6'>
                <textarea
                  id="hajat"
                  value={hajat}
                  onChange={(e) => setHajat(e.target.value)}
                  className="shadow appearance-none border rounded w-full py-3 px-4 text-gray-700 leading-tight focus:outline-none focus:shadow-outline h-28"
                  placeholder="Tuliskan hajat Anda di sini..."
                  required
                />
              </div>
              <div className="flex justify-between items-end mt-2">
                <img src={angkot} alt="Logo" className='w-32' />
                <button
                  type="button"
                  onClick={handleNext}
                  className="bg-[#0BA60E] text-white font-bold py-2 px-6 rounded focus:outline-none focus:shadow-outline border-1 border-black"
                >
                  Lanjut
                </button>
              </div>
            </div>
          </div>
        ) : (
          // Step 2: Photo Capture
          <div>
            {cameraError && (
              <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
                <p>{cameraError}</p>
                <button
                  type="button"
                  onClick={retakePhoto}
                  className="mt-2 bg-red-600 hover:bg-red-700 text-white font-bold py-1 px-3 rounded"
                >
                  Coba Lagi
                </button>
              </div>
            )}

            {submitError && (
              <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
                <p>{submitError}</p>
                <button
                  type="button"
                  onClick={() => setSubmitError(null)}
                  className="mt-2 bg-red-600 hover:bg-red-700 text-white font-bold py-1 px-3 rounded"
                >
                  Tutup
                </button>
              </div>
            )}

            {photo ? (
              <div className="text-center">
                {/* <img src={photo} alt="Captured" className="mx-auto max-w-full h-auto rounded-lg shadow" /> */}
                <div className="relative">
                  <img src={frameBunga} alt="Logo" className='mx-auto absolute z-10 right-0 left-0 w-11/12 bottom-0' />
                  <div className='pb-8'>
                    <img src={photo} alt="Logo" className="mx-auto rounded-lg shadow w-10/12"
                      style={{
                        objectFit: 'cover',
                        aspectRatio: '1/1'
                      }} />
                  </div>
                </div>
                <div className="mt-4 px-6 flex justify-center space-x-4">

                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="bg-gray-500 hover:bg-gray-600 text-white w-full font-bold py-2 px-4 left-0 top-0 bottom-0 h-12 my-auto rounded focus:outline-none focus:shadow-outline border-1 border-black"
                  >
                    Kembali
                  </button>

                  {/* <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="bg-gray-500 hover:bg-gray-600 text-white font-bold py-2 px-4 rounded focus:outline-none focus:shadow-outline"
                  >
                    Edit Hajat
                  </button> */}
                  <button
                    type="button"
                    onClick={retakePhoto}
                    className="bg-yellow-500 hover:bg-yellow-600 w-full text-white font-bold py-2 px-4 rounded focus:outline-none focus:shadow-outline border-1 border-black"
                  >
                    Ulang
                  </button>
                   <button
                    type="submit"
                    className="bg-[#0BA60E] w-full text-white font-bold py-2 px-4 rounded focus:outline-none focus:shadow-outline border-1 border-black h-12"
                  >
                    {isSubmitting ? 'Mengirim...' : 'Kirim'}
                  </button>
                </div>
              </div>
            ) : testingMode ? (
              <div className="text-center p-4 bg-gray-100 rounded">
                <p className="text-gray-600 mb-2">Testing mode: Photo capture disabled</p>
                <p className="text-sm text-gray-500 mb-4">Form can be submitted without a photo in testing mode</p>
                <div className="flex justify-center space-x-4">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="bg-gray-500 hover:bg-gray-600 text-white font-bold py-2 px-4 rounded focus:outline-none focus:shadow-outline"
                  >
                    Edit Hajat
                  </button>
                  <button
                    type="submit"
                    className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded focus:outline-none focus:shadow-outline"
                  >
                    {isSubmitting ? 'Mengirim...' : 'Kirim'}
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <div className="relative">
                  <button
                    type="button"
                    onClick={toggleCamera}
                    disabled={!isCameraActive}
                    className={`font-bold py-2 px-4 absolute right-6 rounded-full focus:outline-none focus:shadow-outline m-1 flex items-center justify-center text-white`}
                    title={useFrontCamera ? "Switch to Front Camera" : "Switch to Rear Camera"}
                  >
                    <SwitchCamera size={24} />
                  </button>
                  <img src={frameBunga} alt="Logo" className='mx-auto absolute z-10 right-0 left-0 w-11/12 bottom-0' />
                  <div className='pb-8'>
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="mx-auto rounded-lg shadow w-10/12 bg-white"
                      style={{
                        objectFit: 'cover',
                        aspectRatio: '1/1'
                      }}
                    />
                  </div>
                  <canvas ref={canvasRef} className="hidden" />
                </div>

                <div className="flex justify-center items-center space-x-4 m-6">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="bg-gray-500 hover:bg-gray-600 text-white w-full font-bold py-2 px-4 left-0 top-0 bottom-0 h-12 my-auto rounded focus:outline-none focus:shadow-outline border-1 border-black"
                  >
                    Kembali
                  </button>

                  <button
                    type="button"
                    onClick={capturePhoto}
                    disabled={!isCameraActive}
                    className={`font-bold py-2 px-4 rounded-full focus:outline-none focus:shadow-outline  flex items-center justify-center ${isCameraActive
                      ? 'bg-yellow-500 hover:bg-yellow-600 text-white'
                      : 'bg-gray-400 text-gray-200 cursor-not-allowed'
                      }`}
                    title="Capture Photo"
                  >
                    <Camera size={42} />
                  </button>
                  <button
                    type="submit"
                    className="bg-[#0BA60E] w-full text-white font-bold py-2 px-4 rounded focus:outline-none focus:shadow-outline border-1 border-black h-12"
                  >
                    {isSubmitting ? 'Mengirim...' : 'Kirim'}
                  </button>
                </div>

                {/* <div className="mt-4 flex justify-center space-x-4"> */}

                {/* </div> */}
              </div>
            )}
          </div>
        )}
      </form>

      {/* <img src={prasmanan} alt="Logo" className='absolute bottom-2 right-2 w-28' /> */}

      {/* Thank You Dialog */}
      {showThankYou && (
        <div className="fixed inset-0 bg-[#FE0007] bg-opacity-50 flex items-center justify-center z-50 p-4">
          <img src={seserahan} alt="Logo" className='absolute bottom-4 right-8 w-32 z-10' />
          <img src={prasmanan} alt="Logo" className='absolute bottom-8 left-4 w-56 z-10' />
          <img src={gate} alt="Logo" className='absolute top-4 w-full z-10' />
          <div className=" rounded-lg max-w-md w-full p-6 transform transition-all duration-300 scale-100">
            <div className="text-center">
              <img src={angkot} alt="Logo" className='w-48 mx-auto' />
              {/* <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-green-100">
                <svg className="h-10 w-10 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div> */}
              <h3 className="text-2xl font-bold text-white mt-4">Terima Kasih!</h3>
              <p className="mt-2 text-white">
                Terima kasih atas partisipasinya.
              </p>
              <div className="mt-4">
                {queuePosition !== null && queuePosition > 0 && (
                  <p className="text-white text-lg">
                    Antrian tampilan: <span className="font-bold">{queuePosition}</span>
                  </p>
                )}
                {queuePosition === 0 && (
                  <p className="text-white text-lg">
                    Hajat Anda akan segera ditampilkan atau sedang ditampilkan!
                  </p>
                )}
                {queuePosition === null && (
                  <p className="text-white text-lg">
                    Memuat posisi antrian...
                  </p>
                )}
              </div>

              <div className="mt-6 flex flex-col space-y-4">
                {/* <button
                  type="button"
                  onClick={() => setShowThankYou(false)}
                  className="inline-flex justify-center px-6 py-3 border border-transparent text-base font-medium rounded-md text-white bg-[#0BA60E] focus:outline-none focus:ring-2 focus:ring-offset-2"
                >
                  Tutup
                </button> */}
                <button
                  type="button"
                  onClick={() => {
                    setShowThankYou(false);
                    setStep(1);
                    // Clear localStorage
                    localStorage.removeItem('showThankYou');
                    localStorage.removeItem('queuePosition');
                    localStorage.removeItem('lastEntryId');
                  }}
                  className="inline-flex justify-center px-6 py-3 border border-transparent text-base font-medium rounded-md text-white bg-[#0BA60E] focus:outline-none focus:ring-2 focus:ring-offset-2"
                >
                  {queuePosition === 0 ? 'Buat Hajat Baru Sekarang' : 'Buat Hajat Baru'}
                </button>
                <p className="text-white text-xs text-center">
                  * Tombol ini hanya untuk development
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HajatForm;