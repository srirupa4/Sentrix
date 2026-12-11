# Multi-stage Dockerfile for SafeGrid AI (Frontend + Backend + FFmpeg)

# Stage 1: Build React/Vite Frontend
FROM node:20-alpine AS frontend-builder
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

# Stage 2: Python 3.12 Runtime with FFmpeg & OpenCV
FROM python:3.12-slim
WORKDIR /app

# Install FFmpeg and OpenCV system dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    libgl1 \
    libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

# Install Python backend dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy backend code, tests, and configuration
COPY backend/ ./backend/
COPY pytest.ini .
COPY .env.example .env

# Copy built frontend assets from Stage 1
COPY --from=frontend-builder /app/dist ./dist
COPY --from=frontend-builder /app/public ./public

# Ensure storage directories exist
RUN mkdir -p storage/videos storage/evidence storage/thumbnails

# Default environment configuration
ENV HOST=0.0.0.0
ENV PORT=8000
ENV ENVIRONMENT=production

EXPOSE 8000

# Start unified FastAPI server (serves frontend, REST API, and WebSockets on $PORT)
CMD ["sh", "-c", "uvicorn backend.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
