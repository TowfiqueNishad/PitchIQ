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

# Install from the requirements files. (Unquoted specifiers such as pandas>=2.2 on a
# RUN line are shell redirections: they silently install unpinned packages.)
RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r /app/requirements.txt -r /app/backend/requirements.txt

COPY ml /app/ml
COPY data /app/data
COPY notebook/figures /app/notebook/figures
COPY backend /app/backend

EXPOSE 8000

# SQLite lives in /app/db (a volume), never inside the code folder.
RUN mkdir -p /app/db
ENV DATABASE_URL=sqlite:////app/db/pitchiq.db

# --proxy-headers: behind Render/Railway/nginx, trust X-Forwarded-For so the rate
# limiter sees each visitor's IP instead of the proxy's (one shared bucket).
CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers", "--forwarded-allow-ips", "*"]
