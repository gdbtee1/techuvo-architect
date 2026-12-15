from app.routers import reconstruction
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="Techuvo Architect Reconstruction API",
    version="0.1.0",
    description="AI-assisted architectural blueprint reconstruction.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1):[0-9]+",
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "Authorization"],
)

@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "service": "techuvo-architect-reconstruction",
        "vision": "not_configured",
        "geometry": "pending",
    }

app.include_router(reconstruction.router)
