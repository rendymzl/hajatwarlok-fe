import React from 'react';
import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import HajatForm from './HajatForm';
import HajatList from './HajatList';
import UndisplayedHajat from './UndisplayedHajat';
import { UndisplayedProvider } from './UndisplayedContext';
// import './App.css';

function App() {
  return (
    <Router>
      <div className="App">
        {/* <nav className="bg-red-600 text-white p-4 shadow-md">
          <div className="max-w-4xl mx-auto flex justify-between items-center">
            <h1 className="text-xl font-bold">Hajatan Warga Lokal</h1>
            <div className="space-x-2">
              <Link 
                to="/" 
                className="px-4 py-2 rounded bg-red-500 hover:bg-red-700"
              >
                Formulir
              </Link>
              <Link 
                to="/daftar-hajat" 
                className="px-4 py-2 rounded bg-red-500 hover:bg-red-700"
              >
                Daftar Hajat
              </Link>
              <Link 
                to="/hajat-display" 
                className="px-4 py-2 rounded bg-red-500 hover:bg-red-700"
              >
                Display Hajat
              </Link>
            </div>
          </div>
        </nav> */}
        <main className='bg-[#FE0007] min-h-screen'>
          <UndisplayedProvider>
            <Routes>
              <Route path="/" element={<HajatForm />} />
              <Route path="/daftar-hajat" element={<HajatList />} />
              <Route path="/hajat-display" element={<UndisplayedHajat />} />
            </Routes>
          </UndisplayedProvider>
        </main>
      </div>
    </Router>
  );
}

export default App;