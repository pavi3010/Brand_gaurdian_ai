import { useState, useEffect, useRef } from 'react';
import { Search, Loader } from 'lucide-react';
import PipelineTracker from '../components/PipelineTracker';
import ComplianceReport from '../components/ComplianceReport';
import './AuditPage.css';

const API_BASE = 'http://localhost:8000';

export default function AuditPage() {
    const [videoUrl, setVideoUrl] = useState('');
    const [sessionId, setSessionId] = useState(null);
    const [auditData, setAuditData] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState(null);
    const pollRef = useRef(null);

    // Start polling when we have a session
    useEffect(() => {
        if (!sessionId) return;

        const poll = async () => {
            try {
                const res = await fetch(`${API_BASE}/audit/status/${sessionId}`);
                if (!res.ok) throw new Error('Failed to fetch status');
                const data = await res.json();
                setAuditData(data);

                // Stop polling when done or errored
                if (data.stage === 'complete' || data.stage === 'error') {
                    clearInterval(pollRef.current);
                }
            } catch (err) {
                console.error('Polling error:', err);
            }
        };

        // Poll immediately, then every 3 seconds
        poll();
        pollRef.current = setInterval(poll, 3000);

        return () => clearInterval(pollRef.current);
    }, [sessionId]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!videoUrl.trim()) return;

        setError(null);
        setAuditData(null);
        setSessionId(null);
        setIsSubmitting(true);

        try {
            const res = await fetch(`${API_BASE}/audit`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ video_url: videoUrl.trim() }),
            });

            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.detail || 'Failed to start audit');
            }

            const data = await res.json();
            setSessionId(data.session_id);
        } catch (err) {
            setError(err.message);
        } finally {
            setIsSubmitting(false);
        }
    };

    const isRunning = auditData && !['complete', 'error'].includes(auditData.stage);
    const isComplete = auditData?.stage === 'complete';

    return (
        <div className="audit-page">
            {/* Page header */}
            <div className="audit-header animate-fade-in">
                <h1 className="audit-title">
                    <span className="text-gradient">Video Compliance Audit</span>
                </h1>
                <p className="audit-subtitle">
                    Paste a YouTube URL to analyze for brand compliance violations using AI.
                </p>
            </div>

            {/* Input form */}
            <form onSubmit={handleSubmit} className="audit-form glass-card animate-fade-in animate-delay-1">
                <div className="form-row">
                    <div className="input-wrapper">
                        <Search size={18} className="input-icon" />
                        <input
                            id="video-url-input"
                            type="text"
                            className="input-glow"
                            style={{ paddingLeft: '46px' }}
                            placeholder="https://youtu.be/dT7S75eYhcQ"
                            value={videoUrl}
                            onChange={(e) => setVideoUrl(e.target.value)}
                            disabled={isRunning}
                        />
                    </div>
                    <button
                        id="start-audit-btn"
                        type="submit"
                        className="btn-primary"
                        disabled={!videoUrl.trim() || isSubmitting || isRunning}
                    >
                        {isSubmitting ? (
                            <>
                                <Loader size={16} className="spinning" />
                                Starting...
                            </>
                        ) : isRunning ? (
                            <>
                                <Loader size={16} className="spinning" />
                                Running...
                            </>
                        ) : (
                            'Run Audit'
                        )}
                    </button>
                </div>
            </form>

            {/* Error message */}
            {error && (
                <div className="audit-error animate-fade-in">
                    <strong>Error:</strong> {error}
                </div>
            )}

            {/* Pipeline tracker (shows during/after audit) */}
            {auditData && (
                <div className="animate-fade-in animate-delay-2">
                    <PipelineTracker
                        currentStage={auditData.stage}
                        stageMessage={auditData.stage_message}
                    />
                </div>
            )}

            {/* Compliance report (shows when audit completes) */}
            {isComplete && (
                <ComplianceReport
                    status={auditData.status}
                    finalReport={auditData.final_report}
                    violations={auditData.compliance_results || []}
                    videoId={auditData.video_id}
                    sessionId={auditData.session_id}
                />
            )}

            {/* Waiting message */}
            {isRunning && (
                <div className="waiting-info glass-card animate-fade-in">
                    <div className="waiting-pulse" />
                    <div>
                        <h4>Audit in Progress</h4>
                        <p className="font-mono" style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                            This typically takes 3–8 minutes depending on video length.
                            The pipeline downloads, processes, and analyzes the video through Azure services.
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
}
