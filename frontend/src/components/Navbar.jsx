import { Link, useLocation } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import './Navbar.css';

export default function Navbar() {
    const location = useLocation();

    return (
        <nav className="navbar">
            <div className="navbar-inner">
                <Link to="/" className="navbar-brand">
                    <div className="navbar-logo">
                        <Sparkles size={20} />
                    </div>
                    <span className="navbar-title">Brand Guardian</span>
                    <span className="navbar-tag">AI</span>
                </Link>

                <div className="navbar-links">
                    <Link
                        to="/"
                        className={`navbar-link ${location.pathname === '/' ? 'active' : ''}`}
                    >
                        Home
                    </Link>
                    <Link
                        to="/audit"
                        className={`navbar-link ${location.pathname === '/audit' ? 'active' : ''}`}
                    >
                        Audit
                    </Link>
                </div>

                <div className="navbar-status">
                    <span className="status-dot" />
                    <span className="status-text font-mono">SYSTEM ONLINE</span>
                </div>
            </div>
        </nav>
    );
}
