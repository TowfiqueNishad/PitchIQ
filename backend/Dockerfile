FROM python:3.11-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libgomp1 \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt /app/requirements.txt
COPY backend/requirements.txt /app/backend/requirements.txt

RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir pandas>=2.2 numpy>=1.26 scikit-learn==1.10.0 imbalanced-learn==0.14.2 catboost==1.2.10 joblib \
    && pip install --no-cache-dir -r /app/backend/requirements.txt

COPY ml /app/ml
COPY data /app/data
COPY notebook/figures /app/notebook/figures
COPY backend /app/backend

EXPOSE 8000

CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"]
