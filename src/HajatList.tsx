import React, { useState, useEffect } from 'react';

interface HajatEntry {
  id: number;
  hajat: string;
  photo: string | null;
  created_at: string;
  updated_at: string;
}

const HajatList: React.FC = () => {
  const [hajatEntries, setHajatEntries] = useState<HajatEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchHajatEntries();
  }, []);

  const fetchHajatEntries = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Use the proxy path to avoid mixed content issues
      const response = await fetch('/api/hajat');
      
      if (response.ok) {
        const result = await response.json();
        console.log('API Response:', result); // For debugging
        
        // The API returns an object with a data property containing the array
        if (result && typeof result === 'object' && Array.isArray(result.data)) {
          setHajatEntries(result.data);
        } else if (Array.isArray(result)) {
          // In case the API directly returns an array
          setHajatEntries(result);
        } else {
          // If data structure is not what we expect, set empty array
          console.warn('Unexpected API response structure:', result);
          setHajatEntries([]);
        }
      } else {
        throw new Error(`Failed to fetch data: ${response.status} ${response.statusText}`);
      }
    } catch (err) {
      console.error('Error fetching hajat entries:', err);
      setError(err instanceof Error ? err.message : 'An unknown error occurred');
      // Set empty array on error to prevent further issues
      setHajatEntries([]);
    } finally {
      setLoading(false);
    }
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
      <div className="max-w-4xl mx-auto p-6">
        <h1 className="text-3xl font-bold text-center mb-8 text-blue-800">Daftar Hajat Warga</h1>
        <div className="text-center py-10">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
          <p className="mt-4 text-gray-600">Memuat data...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <h1 className="text-3xl font-bold text-center mb-8 text-blue-800">Daftar Hajat Warga</h1>
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
          <p>Error: {error}</p>
          <button
            onClick={fetchHajatEntries}
            className="mt-2 bg-red-600 hover:bg-red-700 text-white font-bold py-1 px-3 rounded"
          >
            Coba Lagi
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-6">
      <h1 className="text-3xl font-bold text-center mb-8 text-blue-800">Daftar Hajat Warga</h1>
      
      {hajatEntries.length === 0 ? (
        <div className="text-center py-10">
          <p className="text-gray-600 text-lg">Belum ada hajat yang diajukan.</p>
          <button
            onClick={fetchHajatEntries}
            className="mt-4 bg-blue-500 hover:bg-blue-600 text-white font-bold py-2 px-4 rounded"
          >
            Muat Ulang
          </button>
        </div>
      ) : (
        <>
          <div className="mb-4 flex justify-between items-center">
            <p className="text-gray-600">
              Menampilkan {hajatEntries.length} hajat
            </p>
            <button
              onClick={fetchHajatEntries}
              className="bg-blue-500 hover:bg-blue-600 text-white font-bold py-2 px-4 rounded"
            >
              Muat Ulang
            </button>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {hajatEntries.map((entry) => (
              <div key={entry.id} className="bg-white shadow-md rounded-lg overflow-hidden border border-gray-200">
                <div className="p-5">
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="text-lg font-bold text-gray-800">#{entry.id}</h3>
                    <span className="text-sm text-gray-500">
                      {formatDate(entry.created_at)}
                    </span>
                  </div>
                  
                  <p className="text-gray-700 mb-4 whitespace-pre-wrap">
                    {entry.hajat}
                  </p>
                  
                  {entry.photo ? (
                    <div className="mb-3">
                      <img 
                        src={entry.photo} 
                        alt={`Foto hajat #${entry.id}`} 
                        className="w-full h-48 object-cover rounded"
                      />
                    </div>
                  ) : (
                    <div className="mb-3 p-4 bg-gray-100 rounded text-center">
                      <p className="text-gray-500">Tidak ada foto</p>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export default HajatList;