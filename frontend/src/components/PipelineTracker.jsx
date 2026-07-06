import { Shield, Download, Upload, Brain, CheckCircle, AlertTriangle, Loader } from 'lucide-react';
import './PipelineTracker.css';

const STAGES = [
    { id: 'queued', label: 'Queued', icon: Shield, description: 'Audit request received' },
    { id: 'downloading', label: 'Downloading', icon: Download, description: 'Fetching video from YouTube' },
    { id: 'processing', label: 'Processing', icon: Upload, description: 'Azure Video Indexer analyzing' },
    { id: 'auditing', label: 'Auditing', icon: Brain, description: 'RAG + LLM compliance check' },
    { id: 'complete', label: 'Complete', icon: CheckCircle, description: 'Audit finished' },
];

export default function PipelineTracker({ currentStage, stageMessage }) {
    const currentIdx = STAGES.findIndex(s => s.id === currentStage);
    const isError = currentStage === 'error';

    return (
        <div className="pipeline-tracker glass-card">
            <div className="pipeline-header">
                <h3 className="pipeline-title">
                    <span className="text-gradient">Pipeline Status</span>
                </h3>
                <span className={`badge ${isError ? 'badge-fail' : currentStage === 'complete' ? 'badge-pass' : 'badge-pending'}`}>
                    {isError ? 'ERROR' : currentStage === 'complete' ? 'DONE' : 'RUNNING'}
                </span>
            </div>

            <div className="pipeline-nodes">
                {STAGES.map((stage, idx) => {
                    const isActive = idx === currentIdx;
                    const isCompleted = idx < currentIdx;
                    const isPending = idx > currentIdx;
                    const Icon = stage.icon;

                    return (
                        <div key={stage.id} className="pipeline-step">
                            {/* Connector line */}
                            {idx > 0 && (
                                <div className={`pipeline-connector ${isCompleted ? 'completed' : isActive ? 'active' : ''}`}>
                                    <div className="connector-fill" />
                                </div>
                            )}

                            {/* Node */}
                            <div className={`pipeline-node ${isActive ? 'active' : ''} ${isCompleted ? 'completed' : ''} ${isPending ? 'pending' : ''} ${isError && isActive ? 'error' : ''}`}>
                                <div className="node-icon-ring">
                                    {isActive && !isError && currentStage !== 'complete' ? (
                                        <Loader className="node-icon spinning" size={20} />
                                    ) : isError && isActive ? (
                                        <AlertTriangle className="node-icon" size={20} />
                                    ) : (
                                        <Icon className="node-icon" size={20} />
                                    )}
                                </div>
                                <div className="node-info">
                                    <span className="node-label">{stage.label}</span>
                                    <span className="node-desc">{isActive ? (stageMessage || stage.description) : stage.description}</span>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Live message ticker */}
            {stageMessage && currentStage !== 'complete' && (
                <div className="pipeline-live-message font-mono">
                    <span className="live-dot" />
                    {stageMessage}
                </div>
            )}
        </div>
    );
}
