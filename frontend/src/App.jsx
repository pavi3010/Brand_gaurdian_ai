import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import LandingPage from './pages/LandingPage';
import AuditPage from './pages/AuditPage';
import './App.css';

function App() {
  return (
    <Router>
      {/* Animated background elements */}
      <div className="bg-grid" />
      <div className="bg-gradient-orb cyan" />
      <div className="bg-gradient-orb purple" />
      
      <Navbar />
      <main style={{ position: 'relative', zIndex: 1, flex: 1 }}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/audit" element={<AuditPage />} />
        </Routes>
      </main>
    </Router>
  );
}

export default App;
