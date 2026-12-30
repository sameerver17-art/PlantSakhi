
from pathlib import Path
import json
import torch
import torch.nn as nn

from PIL import Image
from torchvision import transforms
from torchvision.models import mobilenet_v2


BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "models" / "plant_disease_model.pth"
CLASS_PATH = BASE_DIR / "models" / "class_names.json"

DEVICE = torch.device("cpu")

preprocess = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize(
        [0.485, 0.456, 0.406],
        [0.229, 0.224, 0.225]
    )
])

model = None
class_names = []


def load_model():
    global model, class_names

    if model is not None:
        return

    if not MODEL_PATH.exists():
        raise FileNotFoundError(f"Model missing: {MODEL_PATH}")

    if not CLASS_PATH.exists():
        raise FileNotFoundError(f"Class names missing: {CLASS_PATH}")

    with open(CLASS_PATH, "r", encoding="utf-8") as f:
        class_names = json.load(f)

    model = mobilenet_v2(weights=None)
    model.classifier[1] = nn.Linear(
        model.last_channel,
        len(class_names)
    )

    state = torch.load(
        MODEL_PATH,
        map_location=DEVICE
    )

    model.load_state_dict(state, strict=True)
    model.to(DEVICE)
    model.eval()

    print("PlantSakhi AI model loaded successfully!")
    print("Classes:", len(class_names))


def predict(image_path: str):
    try:
        load_model()

        image = Image.open(image_path).convert("RGB")
        image_tensor = preprocess(image).unsqueeze(0).to(DEVICE)

        with torch.inference_mode():
            outputs = model(image_tensor)
            probabilities = torch.softmax(outputs, dim=1)

            confidence, predicted = probabilities.max(dim=1)

        index = predicted.item()

        return {
            "status": "success",
            "disease": class_names[index],
            "confidence": round(confidence.item() * 100, 2),
            "message": "Plant image analyzed successfully."
        }

    except Exception as e:
        print("Prediction error:", str(e))

        return {
            "status": "error",
            "disease": None,
            "confidence": None,
            "message": f"Prediction failed: {str(e)}"
        }
