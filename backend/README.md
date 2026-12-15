# Techuvo Architect Reconstruction Backend

FastAPI backend for AI-assisted architectural reconstruction.

## Setup

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

Health endpoint: http://127.0.0.1:8000/api/health

Do not commit .env or API credentials.
