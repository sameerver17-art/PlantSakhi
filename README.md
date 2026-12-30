# PlantSakhi — Fresh Starter

A clean React + FastAPI application based on the supplied PlantSakhi UI references.

## Features
- Home, Scan, History and About pages
- Drag-and-drop image upload, file picker and camera capture
- Diagnosis history stored in SQLite
- Hinglish / Hindi / English assistant interface
- Disease information lookup from the supplied Patho_Plant CSV when available
- Honest model status: predictions are disabled until trained model weights are supplied

## Run locally

### Backend
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```
Open the Vite URL shown in the terminal. The frontend expects the API at `http://127.0.0.1:8000`.

## Enable actual AI disease prediction
Place a compatible trained model at `backend/models/plant_disease_model.pth` and implement/verify its exact architecture and class-index mapping in `backend/predictor.py`. The starter intentionally does not invent a diagnosis when weights are absent.

## Optional AI chatbot
Set `OPENAI_API_KEY` in `backend/.env` and install/configure the official OpenAI Python SDK if you want model-powered responses. Without a key, Shanaya uses a small safe offline FAQ response set.


## Trained model integration
The supplied MobileNetV2 checkpoint and matching 15-class `class_names.json` are installed in `backend/models/`. Install backend dependencies with `pip install -r requirements.txt`. The first prediction loads the checkpoint and may take a little longer. The model was trained on 15 PlantVillage categories (pepper, potato and tomato), not 38 classes. Its output is an estimate; validate on independent field photos before relying on it. The model's reported softmax score is not a calibrated probability.
