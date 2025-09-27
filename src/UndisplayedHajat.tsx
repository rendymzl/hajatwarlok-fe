import React, { useState, useEffect } from 'react';
import { useUndisplayed } from './UndisplayedContext';

interface HajatEntry {
  id: number;
  hajat: string;
  photo: string | null;
  is_displayed: boolean;
  created_at: string;
  updated_at: string;
}

const UndisplayedHajat: React.FC = () => {
  const [undisplayedEntries, setUndisplayedEntries] = useState<HajatEntry[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(5);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  
  const { shouldRefresh, resetRefresh } = useUndisplayed();

  // Fetch undisplayed hajat entries
  const fetchUndisplayedEntries = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Use the proxy path to avoid mixed content issues
      const response = await fetch('/api/hajat/undisplayed');
      
      if (response.ok) {
        const result = await response.json();
        console.log('Undisplayed API Response:', result);
        
        // The API returns an object with a data property containing the array
        if (result && typeof result === 'object' && Array.isArray(result.data)) {
          // Sort entries by created_at ASC (oldest first) to match display order
          const sortedEntries = [...result.data].sort((a, b) => 
            new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
          );
          
          setUndisplayedEntries(sortedEntries);
          // Reset index if we have entries
          if (sortedEntries.length > 0) {
            setCurrentIndex(0);
            setTimeLeft(5);
          }
        } else {
          console.warn('Unexpected API response structure:', result);
          setUndisplayedEntries([]);
        }
      } else {
        throw new Error(`Failed to fetch data: ${response.status} ${response.statusText}`);
      }
    } catch (err) {
      console.error('Error fetching undisplayed hajat entries:', err);
      setError(err instanceof Error ? err.message : 'An unknown error occurred');
      setUndisplayedEntries([]);
    } finally {
      setLoading(false);
    }
  };

  // Mark current entry as displayed
  const markAsDisplayed = async (id: number) => {
    try {
      const response = await fetch(`/api/hajat/${id}/display`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
      });
      
      if (response.ok) {
        console.log(`Entry ${id} marked as displayed`);
        // Remove the entry from our local list
        setUndisplayedEntries(prev => prev.filter(entry => entry.id !== id));
        
        // If we have more entries, move to the next one
        if (undisplayedEntries.length > 1) {
          // currentIndex will be automatically adjusted by the effect below
        } else {
          // No more entries
          setIsPlaying(false);
        }
      } else {
        console.error(`Failed to mark entry ${id} as displayed`);
      }
    } catch (err) {
      console.error('Error marking entry as displayed:', err);
    }
  };

  // Fetch new undisplayed entries and merge with existing list
  const fetchNewUndisplayedEntries = async () => {
    try {
      const response = await fetch('/api/hajat/undisplayed');
      
      if (response.ok) {
        const result = await response.json();
        
        if (result && typeof result === 'object' && Array.isArray(result.data)) {
          // Sort entries by created_at ASC (oldest first) to match display order
          const sortedNewEntries = [...result.data].sort((a, b) => 
            new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
          );
          
          // Filter out entries that are already in our list
          const newEntries = sortedNewEntries.filter(
            (newEntry: HajatEntry) => !undisplayedEntries.some(existingEntry => existingEntry.id === newEntry.id)
          );
          
          // Add new entries to the end of the list (maintaining chronological order)
          if (newEntries.length > 0) {
            setUndisplayedEntries(prev => [...prev, ...newEntries]);
            console.log(`Added ${newEntries.length} new undisplayed entries`);
          }
        }
      }
    } catch (err) {
      console.error('Error fetching new undisplayed hajat entries:', err);
    }
  };

  // Load entries on component mount
  useEffect(() => {
    fetchUndisplayedEntries();
  }, []);
  
  // Refresh entries when triggered by context
  useEffect(() => {
    if (shouldRefresh) {
      fetchUndisplayedEntries();
      resetRefresh();
    }
  }, [shouldRefresh, resetRefresh]);

  // Handle the 5-second timer and auto-advance
  useEffect(() => {
    if (!isPlaying || undisplayedEntries.length === 0) return;

    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          // Time's up, mark current as displayed and fetch new entries
          const currentEntry = undisplayedEntries[currentIndex];
          if (currentEntry) {
            markAsDisplayed(currentEntry.id).then(() => {
              // Fetch new undisplayed entries
              fetchNewUndisplayedEntries();
            });
          }
          return 5; // Reset timer for next entry
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [currentIndex, undisplayedEntries, isPlaying]);

  // Handle index changes when entries are updated
  useEffect(() => {
    if (undisplayedEntries.length === 0) {
      setIsPlaying(false);
      return;
    }

    // If current index is out of bounds, reset to 0
    if (currentIndex >= undisplayedEntries.length) {
      setCurrentIndex(0);
      setTimeLeft(5);
    }
  }, [undisplayedEntries, currentIndex]);

  // Manual navigation
  const goToNext = () => {
    if (undisplayedEntries.length === 0) return;
    
    const currentEntry = undisplayedEntries[currentIndex];
    if (currentEntry) {
      markAsDisplayed(currentEntry.id).then(() => {
        // Fetch new undisplayed entries
        fetchNewUndisplayedEntries();
      });
    }
    setTimeLeft(5);
  };

  const goToPrev = () => {
    if (undisplayedEntries.length === 0) return;
    
    const newIndex = currentIndex > 0 ? currentIndex - 1 : undisplayedEntries.length - 1;
    setCurrentIndex(newIndex);
    setTimeLeft(5);
  };

  const togglePlay = () => {
    setIsPlaying(!isPlaying);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto p-6 h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-white"></div>
          <p className="mt-4 text-white text-xl">Memuat data...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-4xl mx-auto p-6 h-screen flex items-center justify-center">
        <div className="bg-red-100 border border-red-400 text-red-700 px-6 py-4 rounded max-w-md w-full">
          <h2 className="text-xl font-bold mb-2">Error</h2>
          <p className="mb-4">{error}</p>
          <button
            onClick={fetchUndisplayedEntries}
            className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded w-full"
          >
            Coba Lagi
          </button>
        </div>
      </div>
    );
  }

  // If no undisplayed entries
  if (undisplayedEntries.length === 0) {
    return (
      <div className="max-w-4xl mx-auto p-6 h-screen flex items-center justify-center">
        <div className="text-center bg-white bg-opacity-20 p-8 rounded-lg backdrop-blur-sm">
          <h1 className="text-3xl font-bold text-white mb-4">Tidak Ada Hajat Baru</h1>
          <p className="text-white mb-6">Total hajat yang belum ditampilkan: {undisplayedEntries.length}</p>
          <button
            onClick={fetchUndisplayedEntries}
            className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-6 rounded"
          >
            Muat Ulang
          </button>
        </div>
      </div>
    );
  }

  const currentEntry = undisplayedEntries[currentIndex];

  return (
    <div className="h-screen flex flex-col bg-gradient-to-br from-red-600 to-red-800">
      {/* Header */}
      <div className="p-4 bg-black bg-opacity-30 flex justify-between items-center">
        <h1 className="text-2xl font-bold text-white">Hajat Display</h1>
        <div className="flex items-center space-x-4">
          <div className="text-white">
            {currentIndex + 1} / {undisplayedEntries.length} (Total: {undisplayedEntries.length})
          </div>
          <button
            onClick={fetchUndisplayedEntries}
            className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded"
          >
            Muat Ulang
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-3xl bg-white bg-opacity-90 rounded-2xl shadow-2xl overflow-hidden">
          {/* Timer Bar */}
          <div className="h-2 bg-gray-200">
            <div 
              className="h-full bg-blue-600 transition-all duration-1000 ease-linear"
              style={{ width: `${(timeLeft / 5) * 100}%` }}
            ></div>
          </div>

          {/* Entry Content */}
          <div className="p-8">
            <div className="flex justify-between items-start mb-6">
              <h2 className="text-2xl font-bold text-gray-800">#{currentEntry.id}</h2>
              <span className="text-gray-500">
                {formatDate(currentEntry.created_at)}
              </span>
            </div>

            <div className="mb-8">
              <p className="text-3xl font-semibold text-gray-800 text-center leading-relaxed whitespace-pre-wrap">
                {currentEntry.hajat}
              </p>
            </div>

            {currentEntry.photo ? (
              <div className="flex justify-center mb-6">
                <img 
                  src={currentEntry.photo} 
                  alt={`Foto hajat #${currentEntry.id}`} 
                  className="max-h-96 rounded-lg shadow-md object-contain"
                />
              </div>
            ) : (
              <div className="mb-6 p-8 bg-gray-100 rounded-lg text-center">
                <p className="text-gray-500 text-lg">Tidak ada foto</p>
              </div>
            )}

            <div className="flex justify-between items-center">
              <div className="text-gray-600">
                Sisa waktu: <span className="font-bold">{timeLeft}</span> detik
              </div>
              <div className="text-sm text-gray-500">
                Status: {currentEntry.is_displayed ? 'Sudah Ditampilkan' : 'Belum Ditampilkan'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="p-6 bg-black bg-opacity-30">
        <div className="flex justify-center items-center space-x-6">
          <button
            onClick={goToPrev}
            disabled={undisplayedEntries.length <= 1}
            className="bg-white text-gray-800 px-6 py-3 rounded-full shadow-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100 transition"
          >
            ← Sebelumnya
          </button>
          
          <button
            onClick={togglePlay}
            className="bg-white text-gray-800 px-8 py-3 rounded-full shadow-lg hover:bg-gray-100 transition flex items-center"
          >
            {isPlaying ? '⏸️ Jeda' : '▶️ Lanjut'}
          </button>
          
          <button
            onClick={goToNext}
            disabled={undisplayedEntries.length <= 1}
            className="bg-white text-gray-800 px-6 py-3 rounded-full shadow-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100 transition"
          >
            Selanjutnya →
          </button>
        </div>
      </div>
    </div>
  );
};

export default UndisplayedHajat;