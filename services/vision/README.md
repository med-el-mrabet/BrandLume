# vision (stub)

FastAPI service for the photo pipeline (background removal, face crop, colour grade).

    cd services/vision
    python3 -m venv .venv && source .venv/bin/activate
    pip install -r requirements.txt
    uvicorn app.main:app --reload --port 8100

`GET /health` → ok. `POST /v1/cutout` → 501 until implemented.
