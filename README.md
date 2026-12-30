
# 🌱 PlantSakhi – AI-Based Plant Disease Finder

PlantSakhi is an AI-powered web application designed to identify plant diseases from leaf images and provide useful information to support plant care.

It also features **Shanaya**, an AI assistant designed to help users with plant-related queries.

## ✨ Features

- Upload plant leaf images for disease analysis.
- AI-based image classification using MobileNetV2.
- Display predicted disease and confidence score.
- Plant disease information and care suggestions.
- React-based interactive frontend.
- FastAPI backend.
- Shanaya AI assistant integration.

## 🛠️ Tech Stack

**Frontend**
- React
- Vite
- JavaScript
- CSS

**Backend**
- Python
- FastAPI
- SQLite

**AI/ML**
- PyTorch
- MobileNetV2
- Image Processing

**AI Assistant**
- Google Gemini API

## 📁 Project Structure

PlantSakhi/
├── backend/
│   ├── models/
│   ├── main.py
│   ├── predictor.py
│   ├── database.py
│   ├── disease_info.py
│   └── requirements.txt
├── frontend/
│   ├── src/
│   ├── package.json
│   └── index.html
├── .gitignore
└── README.md

## ⚙️ Installation

### 1. Clone the repository

git clone https://github.com/sameerver17-art/PlantSakhi.git

cd PlantSakhi

### 2. Backend setup

cd backend

python -m venv venv

venv\Scripts\activate

pip install -r requirements.txt

Configure your environment variables using the provided .env.example file.

### 3. Run the backend

python -m uvicorn main:app --reload

### 4. Frontend setup

Open another terminal:

cd frontend

npm install

npm run dev

## 🔐 Environment Variables

Create a local `.env` file inside the backend directory and configure the required API keys.

Never upload your actual API keys or secrets.

## 🚧 Project Status

Actively developed and improved.

## 👨‍💻 Developer

Sameer Verma

GitHub: https://github.com/sameerver17-art
