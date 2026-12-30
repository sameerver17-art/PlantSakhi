
import os
import io
import uuid
import json
import asyncio
import time

from pathlib import Path

from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from sqlalchemy.orm import Session
from PIL import Image

from database import SessionLocal, Diagnosis
from predictor import predict
from disease_info import get_disease_info

from dotenv import load_dotenv
from google import genai
from google.genai import types


# =====================================================
# 1. PROJECT CONFIGURATION
# =====================================================

BASE = Path(__file__).resolve().parent
ENV_FILE = BASE / ".env"

load_dotenv(
    dotenv_path=ENV_FILE,
    override=True
)

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

GEMINI_MODEL = os.getenv(
    "GEMINI_MODEL",
    "gemini-3.8-flash"
)

gemini_client = None

if GEMINI_API_KEY:
    gemini_client = genai.Client(
        api_key=GEMINI_API_KEY
    )


# =====================================================
# 2. STARTUP STATUS
# =====================================================

print("\n========== PLANTSAKHI STATUS ==========")
print("Main file:", Path(__file__).resolve())
print("Environment file exists:", ENV_FILE.exists())
print("Gemini API key loaded:", bool(GEMINI_API_KEY))
print("Gemini client initialized:", gemini_client is not None)
print("Gemini model:", GEMINI_MODEL)
print("=======================================\n")


# =====================================================
# 3. UPLOAD DIRECTORY
# =====================================================

UPLOADS = BASE / "uploads"
UPLOADS.mkdir(exist_ok=True)


# =====================================================
# 4. FASTAPI APPLICATION
# =====================================================

app = FastAPI(
    title="PlantSakhi API",
    version="2.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount(
    "/uploads",
    StaticFiles(directory=str(UPLOADS)),
    name="uploads"
)


# =====================================================
# 5. DATABASE SERIALIZATION
# =====================================================

def serialize(row):
    return {
        "id": row.id,
        "filename": row.filename,

        "image_url": (
            f"http://127.0.0.1:8001/uploads/"
            f"{Path(row.image_path).name}"
        ),

        "status": row.status,
        "disease": row.disease,
        "confidence": row.confidence,

        "created_at": (
            row.created_at.isoformat()
            if row.created_at else None
        )
    }


# =====================================================
# 6. HEALTH CHECK
# =====================================================

@app.get("/api/health")
def health():

    return {
        "ok": True,
        "service": "PlantSakhi API",
        "ai_configured": gemini_client is not None,
        "ai_model": GEMINI_MODEL
    }


# =====================================================
# 7. PLANT DISEASE PREDICTION
# =====================================================

@app.post("/api/diagnose")
async def diagnose(file: UploadFile = File(...)):

    if not file.filename:
        raise HTTPException(
            status_code=400,
            detail="Please choose an image."
        )

    content = await file.read()

    if len(content) > 5 * 1024 * 1024:
        raise HTTPException(
            status_code=413,
            detail="Image must be 5 MB or smaller."
        )

    try:
        image = Image.open(io.BytesIO(content))
        image.verify()

    except Exception:
        raise HTTPException(
            status_code=400,
            detail="Please upload a valid JPG, PNG or WEBP image."
        )

    ext = (
        Path(file.filename).suffix or ".jpg"
    ).lower()

    if ext not in [".jpg", ".jpeg", ".png", ".webp"]:
        ext = ".jpg"

    name = f"{uuid.uuid4().hex}{ext}"

    path = UPLOADS / name
    path.write_bytes(content)

    result = predict(str(path))

    db: Session = SessionLocal()

    try:

        row = Diagnosis(
            filename=file.filename,
            image_path=str(path),
            status=result["status"],
            disease=result["disease"] or "Awaiting trained model",
            confidence=str(result["confidence"] or "")
        )

        db.add(row)
        db.commit()
        db.refresh(row)

        disease_info = None

        if (
            result["status"] == "success"
            and result.get("disease")
        ):
            disease_info = get_disease_info(
                result["disease"]
            )

        return {
            **serialize(row),

            "message": result.get("message"),
            "class_label": result.get("class_label"),
            "device": result.get("device"),

            "disease_info": disease_info
        }

    finally:
        db.close()


# =====================================================
# 8. DIAGNOSIS HISTORY
# =====================================================

@app.get("/api/history")
def history():

    db: Session = SessionLocal()

    try:

        rows = (
            db.query(Diagnosis)
            .order_by(Diagnosis.id.desc())
            .limit(50)
            .all()
        )

        return [
            serialize(row)
            for row in rows
        ]

    finally:
        db.close()


# =====================================================
# 9. DELETE DIAGNOSIS HISTORY
# =====================================================

@app.delete("/api/history/{diagnosis_id}")
def delete_history(diagnosis_id: int):

    db: Session = SessionLocal()

    try:

        row = (
            db.query(Diagnosis)
            .filter(Diagnosis.id == diagnosis_id)
            .first()
        )

        if not row:
            raise HTTPException(
                status_code=404,
                detail="Diagnosis not found."
            )

        Path(row.image_path).unlink(missing_ok=True)

        db.delete(row)
        db.commit()

        return {
            "ok": True,
            "message": "Diagnosis deleted successfully."
        }

    finally:
        db.close()


# =====================================================
# 10. SHANAYA AI ASSISTANT
# =====================================================

@app.post("/api/chat")
async def chat(payload: dict):

    # -----------------------------------------------
    # Read user message
    # -----------------------------------------------

    message = str(
        payload.get("message", "")
    ).strip()

    language = str(
        payload.get("language", "hinglish")
    ).lower()

    if not message:
        raise HTTPException(
            status_code=400,
            detail="Message is required."
        )

    if len(message) > 3000:
        raise HTTPException(
            status_code=400,
            detail="Message must be under 3000 characters."
        )

    if language not in [
        "hindi",
        "english",
        "hinglish"
    ]:
        language = "hinglish"

    # -----------------------------------------------
    # Check Gemini configuration
    # -----------------------------------------------

    if gemini_client is None:
        raise HTTPException(
            status_code=503,
            detail="Gemini API key is not configured. Check backend/.env."
        )

    # -----------------------------------------------
    # Conversation history
    # -----------------------------------------------

    history = payload.get("history", [])

    if not isinstance(history, list):
        history = []

    history = history[-12:]

    conversation = []

    for item in history:

        if not isinstance(item, dict):
            continue

        text_value = str(
            item.get("text", "")
        ).strip()

        if not text_value:
            continue

        role = (
            "User"
            if item.get("from") == "user"
            else "Shanaya"
        )

        conversation.append(
            f"{role}: {text_value[:2000]}"
        )

    conversation_text = "\n".join(conversation)

    # -----------------------------------------------
    # Latest plant diagnosis context
    # -----------------------------------------------

    diagnosis = payload.get("diagnosis", {})

    if not isinstance(diagnosis, dict):
        diagnosis = {}

    diagnosis_context = json.dumps(
        diagnosis,
        ensure_ascii=False
    ) if diagnosis else "No recent plant diagnosis supplied."

    # -----------------------------------------------
    # Response language
    # -----------------------------------------------

    language_instruction = {
        "hindi": "Respond in natural Hindi.",
        "english": "Respond in clear English.",
        "hinglish": "Respond in natural conversational Hinglish."
    }[language]

    # -----------------------------------------------
    # Shanaya personality and instructions
    # -----------------------------------------------

    system_instruction = """
You are Shanaya, the intelligent AI plant-care
assistant inside an application called PlantSakhi.

YOUR EXPERTISE:

- Tomato plant diseases.
- Potato plant diseases.
- Bell pepper diseases.
- Plant symptoms and disease identification.
- Plant nutrition and soil care.
- Watering and gardening guidance.
- Fungal and bacterial diseases.
- Common plant pests.
- Disease treatment and prevention.

YOUR PERSONALITY:

- Friendly and supportive.
- Knowledgeable and practical.
- Patient with beginners.
- Explain scientific terms simply.
- Ask relevant follow-up questions.
- Give clear step-by-step suggestions.

IMPORTANT RULES:

1. Always respond in the selected language.
2. Never invent scientific information.
3. AI predictions are not guaranteed diagnoses.
4. Similar symptoms may have different causes.
5. Ask questions when plant symptoms are unclear.
6. Never claim to physically inspect a plant.
7. Never recommend mixing pesticides or chemicals.
8. Never invent chemical or pesticide dosages.
9. Recommend following product labels and local guidance.
10. Recommend agricultural experts for severe crop problems.
11. Politely redirect unrelated questions towards plant care.
12. Use supplied disease information when relevant.
13. Explain symptoms, possible causes, treatment and prevention.
14. Do not claim to have analyzed an image unless diagnosis
    information is actually supplied.

WHEN DIAGNOSIS INFORMATION IS PROVIDED:

- Explain the predicted disease in simple language.
- Identify the affected plant.
- Explain visible symptoms.
- Explain possible causes.
- Give safe treatment guidance.
- Provide prevention recommendations.
- Mention model confidence if supplied.
- Remind users that model predictions need verification.

You are Shanaya. Your goal is to help users
understand plant health and grow healthier plants.
"""

    # -----------------------------------------------
    # Construct prompt
    # -----------------------------------------------

    prompt = f"""
{system_instruction}

RESPONSE LANGUAGE:
{language_instruction}

LATEST PLANT DIAGNOSIS:
{diagnosis_context}

PREVIOUS CONVERSATION:
{conversation_text if conversation_text else "No previous conversation."}

NEW USER MESSAGE:
{message}

Respond as Shanaya.
Keep the answer useful, friendly and easy to understand.
"""

    # -----------------------------------------------
    # Gemini API request with timeout
    # -----------------------------------------------

    try:

        print("\n========== SHANAYA DEBUG ==========")
        print("Gemini request started...")
        print("Selected model:", GEMINI_MODEL)

        start_time = time.time()

        response = await asyncio.wait_for(

            gemini_client.aio.models.generate_content(

                model=GEMINI_MODEL,

                contents=prompt,

                config=types.GenerateContentConfig(
                    temperature=0.5,
                    max_output_tokens=500
                )
            ),

            timeout=35
        )

        answer = (
            response.text or ""
        ).strip()

        elapsed = round(
            time.time() - start_time,
            2
        )

        print("Gemini response received!")
        print("Response time:", elapsed, "seconds")
        print("===================================\n")

        if not answer:
            raise HTTPException(
                status_code=502,
                detail="Gemini returned an empty response."
            )

        return {
            "reply": answer,
            "model": GEMINI_MODEL,
            "assistant": "Shanaya"
        }

    except asyncio.TimeoutError:

        print(
            "ERROR: Gemini request timed out after 35 seconds."
        )

        raise HTTPException(
            status_code=504,
            detail="Gemini is taking too long to respond. Please try again."
        )

    except HTTPException:
        raise

    except Exception as exc:

        print(
            "GEMINI ERROR TYPE:",
            type(exc).__name__
        )

        print(
            "GEMINI ERROR DETAILS:",
            str(exc)
        )

        raise HTTPException(
            status_code=502,
            detail=(
                f"Gemini error: {type(exc).__name__}: "
                f"{str(exc)[:300]}"
            )
        )
