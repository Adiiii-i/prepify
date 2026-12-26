# Use official Python runtime
FROM python:3.12-slim

# Set working directory
WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    build-essential \
    portaudio19-dev \
    libpq-dev \
    python3-dev \
    git \
    && rm -rf /var/lib/apt/lists/*

# ✅ FIX 1: Upgrade pip to the latest version to avoid hash bugs
RUN pip install --upgrade pip

COPY requirements.txt .

# Install lightweight requirements (no PyTorch)
RUN pip install --no-cache-dir -r requirements.txt

# Copy the rest of the application code
COPY . .

RUN chmod +x /app/start.sh && mkdir -p /app/chroma_store /app/uploaded_pdfs && chmod -R 777 /app

# Hugging Face Spaces routes traffic to port 7860
EXPOSE 7860

# Command to run the application (starts ChromaDB + FastAPI)
CMD ["./start.sh"]