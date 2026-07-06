import { ShieldCheck, ShieldAlert, AlertTriangle, FileText, ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import './ComplianceReport.css';

export default function ComplianceReport({ status, finalReport, violations, videoId, sessionId }) {
    const isPassed = status === 'PASS';
    const [expandedIdx, setExpandedIdx] = useState(null);

    return (
        <div className="report-container animate-fade-in">
            {/* Status banner */}
            <div className={`report-banner glass-card ${isPassed ? 'pass' : 'fail'}`}>
                <div className="banner-icon-wrap">
                    {isPassed ? (
                        <ShieldCheck size={48} className="banner-icon" />
                    ) : (
                        <ShieldAlert size={48} className="banner-icon" />
                    )}
                </div>
                <div className="banner-content">
                    <h2 className="banner-status">{isPassed ? 'COMPLIANT' : 'NON-COMPLIANT'}</h2>
                    <p className="banner-subtitle">
                        {isPassed
                            ? 'No regulatory violations detected in this video.'
                            : `${violations.length} violation${violations.length !== 1 ? 's' : ''} detected requiring attention.`}
                    </p>
                    <div className="banner-meta font-mono">
                        <span>VIDEO: {videoId}</span>
                        <span>SESSION: {sessionId?.slice(0, 8)}</span>
                    </div>
                </div>
                <span className={`badge ${isPassed ? 'badge-pass' : 'badge-fail'}`} style={{ fontSize: '14px', padding: '6px 18px' }}>
                    {status}
                </span>
            </div>

            {/* Violations list */}
            {violations.length > 0 && (
                <div className="violations-section">
                    <h3 className="section-title">
                        <AlertTriangle size={18} />
                        Violations Found ({violations.length})
                    </h3>

                    <div className="violations-grid">
                        {violations.map((v, idx) => {
                            const isExpanded = expandedIdx === idx;
                            const severityClass = (v.severity || '').toLowerCase();

                            return (
                                <div
                                    key={idx}
                                    className={`violation-card glass-card animate-fade-in animate-delay-${Math.min(idx + 1, 4)}`}
                                    onClick={() => setExpandedIdx(isExpanded ? null : idx)}
                                >
                                    <div className="violation-header">
                                        <div className="violation-left">
                                            <span className="violation-number font-mono">#{String(idx + 1).padStart(2, '0')}</span>
                                            <span className={`badge badge-${severityClass}`}>{v.severity}</span>
                                        </div>
                                        {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                                    </div>

                                    <h4 className="violation-category">{v.category}</h4>

                                    {isExpanded && (
                                        <div className="violation-detail animate-fade-in">
                                            <p>{v.description}</p>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* AI Summary */}
            {finalReport && (
                <div className="ai-summary glass-card">
                    <div className="summary-header">
                        <FileText size={18} className="text-gradient" />
                        <h3>AI Compliance Summary</h3>
                    </div>
                    <div className="summary-body">
                        {finalReport.split('\n').map((line, i) => (
                            <p key={i}>{line}</p>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
