import { useNavigate } from 'react-router-dom';
import { Shield, Scan, Zap, Brain, ArrowRight, Play, Database, FileCheck } from 'lucide-react';
import './LandingPage.css';

export default function LandingPage() {
    const navigate = useNavigate();

    const features = [
        {
            icon: <Scan size={28} />,
            title: 'Video Ingestion',
            description: 'Automatically downloads and processes YouTube videos via Azure Video Indexer for speech-to-text and OCR extraction.',
            color: 'cyan',
        },
        {
            icon: <Brain size={28} />,
            title: 'RAG-Powered Audit',
            description: 'Retrieves compliance rules from Azure AI Search and applies them using GPT for intelligent violation detection.',
            color: 'purple',
        },
        {
            icon: <Zap size={28} />,
            title: 'Real-Time Pipeline',
            description: 'LangGraph orchestrates a fault-tolerant DAG pipeline with retry logic, exponential backoff, and live status tracking.',
            color: 'amber',
        },
    ];

    return (
        <div className="landing-page">
            {/* Hero Section */}
            <section className="hero">
                <div className="hero-content">
                    <div className="hero-badge font-mono animate-fade-in">
                        <Shield size={14} />
                        AI-POWERED COMPLIANCE ENGINE
                    </div>

                    <h1 className="hero-heading animate-fade-in animate-delay-1">
                        Audit YouTube Ads <br />
                        <span className="text-gradient">Before They Break Rules</span>
                    </h1>

                    <p className="hero-subtitle animate-fade-in animate-delay-2">
                        Brand Guardian uses Azure Video Indexer, RAG retrieval, and GPT to automatically
                        detect FTC violations, misleading claims, and branding issues in video content.
                    </p>

                    <button
                        className="btn-primary animate-fade-in animate-delay-3"
                        onClick={() => navigate('/audit')}
                    >
                        Start Compliance Audit
                        <ArrowRight size={18} />
                    </button>
                </div>

                {/* Decorative pipeline visualization - Advanced Cards Version */}
                <div className="hero-visual animate-fade-in animate-delay-3">
                    <div className="advanced-pipeline">

                        <div className="pipeline-track" />

                        <div className="pipe-card yt-card">
                            <div className="pipe-icon"><Play size={20} fill="currentColor" /></div>
                            <div className="pipe-info">
                                <h4>YouTube Source</h4>
                                <p>HD Video Intake</p>
                            </div>
                        </div>

                        <div className="pipe-card azure-card">
                            <div className="pipe-icon"><Database size={20} /></div>
                            <div className="pipe-info">
                                <h4>Azure Video Indexer</h4>
                                <p>OCR & Speech-to-Text</p>
                            </div>
                        </div>

                        <div className="pipe-card ai-card">
                            <div className="pipe-icon"><Brain size={20} /></div>
                            <div className="pipe-info">
                                <h4>GPT-5 Engine</h4>
                                <p>RAG Rule Validation</p>
                            </div>
                        </div>

                        <div className="pipe-card report-card">
                            <div className="pipe-icon"><FileCheck size={20} /></div>
                            <div className="pipe-info">
                                <h4>Compliance Report</h4>
                                <p>Structured JSON Output</p>
                            </div>
                        </div>

                    </div>
                </div>
            </section>

            {/* Features */}
            <section className="features-section">
                <div className="features-grid">
                    {features.map((f, idx) => (
                        <div key={idx} className={`feature-card glass-card animate-fade-in animate-delay-${idx + 1}`}>
                            <div className={`feature-icon-wrap ${f.color}`}>
                                {f.icon}
                            </div>
                            <h3 className="feature-title">{f.title}</h3>
                            <p className="feature-desc">{f.description}</p>
                        </div>
                    ))}
                </div>
            </section>

            {/* Tech Stack Bar */}
            <section className="tech-bar animate-fade-in animate-delay-4">
                <span className="tech-label font-mono">POWERED BY</span>
                <div className="tech-items">
                    {['LangGraph', 'Azure OpenAI', 'Azure Video Indexer', 'Azure AI Search', 'FastAPI', 'React'].map((t, i) => (
                        <span key={i} className="tech-chip font-mono">{t}</span>
                    ))}
                </div>
            </section>
        </div>
    );
}
