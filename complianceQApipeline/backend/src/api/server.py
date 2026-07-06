import uuid       
import logging
import threading     
from fastapi import FastAPI, HTTPException  
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel  
from typing import List, Optional, Dict  


# ========== STEP 1: LOAD ENVIRONMENT VARIABLES ==========
from dotenv import load_dotenv
load_dotenv(override=True)  

# ========== STEP 2: INITIALIZE TELEMETRY ==========
from backend.src.api.telemetry import setup_telemetry
setup_telemetry()  

# ========== STEP 3: IMPORT WORKFLOW GRAPH ==========
from backend.src.graph.workflow import app as compliance_graph

# ========== STEP 4: CONFIGURE LOGGING ==========
logging.basicConfig(level=logging.INFO)  
logger = logging.getLogger("api-server")  

# ========== IN-MEMORY SESSION STORE ==========
# Tracks audit progress for each session so the frontend can poll status
audit_sessions: Dict[str, dict] = {}

# ========== STEP 5: CREATE FASTAPI APPLICATION ==========
app = FastAPI(
    title="Brand Guardian AI API",
    description="API for auditing video content against brand compliance rules.",
    version="1.0.0"
)

# ========== CORS MIDDLEWARE (allows React frontend to call this API) ==========
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ========== STEP 6: DEFINE DATA MODELS (PYDANTIC) ==========
# --- REQUEST MODEL ---
class AuditRequest(BaseModel):
    """
    Defines the expected structure of incoming API requests.
    Pydantic validates that:
    - The request contains a 'video_url' field
    - The value is a string (not int, list, etc.)
    """
    video_url: str 

# --- NESTED MODEL ---
class ComplianceIssue(BaseModel):
    category: str     
    severity: str     
    description: str  

# --- RESPONSE MODEL ---
class AuditResponse(BaseModel):
    """
    Defines the structure of API responses.
    
    FastAPI uses this to:
    1. Validate the response before sending (catches bugs)
    2. Auto-generate API documentation (shows users what to expect)
    3. Provide type hints for frontend developers
    
    Example response:
    {
        "session_id": "ce6c43bb-c71a-4f16-a377-8b493502fee2",
        "video_id": "vid_ce6c43bb",
        "status": "FAIL",
        "final_report": "Video contains 2 critical violations...",
        "compliance_results": [
            {
                "category": "Misleading Claims",
                "severity": "CRITICAL",
                "description": "Absolute guarantee at 00:32"
            }
        ]
    }
    """
    session_id: str                         
    video_id: str                             
    status: str                               
    final_report: str                         
    compliance_results: List[ComplianceIssue] 

# ========== STEP 7: BACKGROUND WORKER FUNCTION ==========
def _run_audit_pipeline(session_id: str, video_url: str, video_id: str):
    """Runs the audit pipeline in a background thread, updating session status."""
    session = audit_sessions[session_id]
    
    try:
        session["stage"] = "downloading"
        session["stage_message"] = "Downloading video from YouTube..."
        
        initial_inputs = {
            "video_url": video_url,
            "video_id": video_id,
            "compliance_results": [],
            "errors": []
        }
        
        # We update stage to "processing" just before invoke 
        # (the actual stage transitions happen inside the graph nodes)
        session["stage"] = "processing"
        session["stage_message"] = "Uploading & processing with Azure Video Indexer..."
        
        final_state = compliance_graph.invoke(initial_inputs)
        
        # Pipeline completed successfully
        session["stage"] = "complete"
        session["stage_message"] = "Audit complete!"
        session["status"] = final_state.get("final_status", "UNKNOWN")
        session["final_report"] = final_state.get("final_report", "No report generated.")
        session["compliance_results"] = final_state.get("compliance_results", [])
        session["video_id"] = final_state.get("video_id", video_id)
        
    except Exception as e:
        logger.error(f"Audit pipeline failed for session {session_id}: {e}")
        session["stage"] = "error"
        session["stage_message"] = f"Pipeline failed: {str(e)}"
        session["status"] = "FAIL"
        session["error"] = str(e)


# ========== STEP 8: DEFINE MAIN ENDPOINT (ASYNC) ==========
@app.post("/audit")
async def audit_video(request: AuditRequest):
    """
    Starts an audit in the background and returns immediately with a session_id.
    The frontend polls GET /audit/status/{session_id} for updates.
    """
    session_id = str(uuid.uuid4())
    video_id_short = f"vid_{session_id[:8]}"
    
    logger.info(f"Starting Audit: {request.video_url} (Session: {session_id})")

    # Initialize session tracking
    audit_sessions[session_id] = {
        "session_id": session_id,
        "video_id": video_id_short,
        "video_url": request.video_url,
        "stage": "queued",
        "stage_message": "Audit queued...",
        "status": "PENDING",
        "final_report": None,
        "compliance_results": [],
        "error": None,
    }

    # Launch pipeline in background thread
    thread = threading.Thread(
        target=_run_audit_pipeline,
        args=(session_id, request.video_url, video_id_short),
        daemon=True
    )
    thread.start()

    return {"session_id": session_id, "message": "Audit started"}


# ========== STEP 9: STATUS POLLING ENDPOINT ==========
@app.get("/audit/status/{session_id}")
async def get_audit_status(session_id: str):
    """Returns the current status/progress of an audit session."""
    session = audit_sessions.get(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    return session


# ========== STEP 10: HEALTH CHECK ENDPOINT ==========
@app.get("/health")
def health_check():
    return {"status": "healthy", "service": "Brand Guardian AI"}


# ========== STEP 9: RUN INSTRUCTIONS (IN COMMENTS) ==========
'''
To execute: 
uv run uvicorn backend.src.api.server:app --reload

Command breakdown:
- uv run          = Run with UV package manager
- uvicorn         = ASGI server (like Gunicorn but async)
- backend.src.api.server:app = Python path to FastAPI app object
- --reload        = Auto-restart server when code changes (dev mode)

Server starts at: http://localhost:8000

Access points:
- API Docs:    http://localhost:8000/docs (interactive Swagger UI)
- Health:      http://localhost:8000/health
- Main API:    POST http://localhost:8000/audit
'''

'''
## How the API Works (Request Flow)
```
1. Client sends POST request:
   POST http://localhost:8000/audit
   Body: {"video_url": "https://youtu.be/abc123"}
   
2. FastAPI receives request:
   - Validates request matches AuditRequest model
   - Calls audit_video() function
   
3. audit_video() executes:
   - Generates session ID
   - Prepares initial_inputs dict
   - Calls compliance_graph.invoke()
   
4. LangGraph workflow runs:
   START → Indexer → Auditor → END
   
5. Function returns AuditResponse:
   - FastAPI validates response matches model
   - Converts Pydantic object to JSON
   - Sends HTTP response to client
   
6. Azure Monitor captures:
   - Request duration
   - HTTP status code
   - Any errors
   - Graph execution trace

'''