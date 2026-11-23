# Stage 1: Build Medside React SPA
FROM node:22-slim AS frontend-build
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Stage 2: FastAPI Backend + Static Frontend
FROM python:3.13-slim
WORKDIR /app
COPY backend/pyproject.toml ./backend/
COPY backend/app ./backend/app
COPY content ./content
COPY --from=frontend-build /app/frontend/dist ./frontend/dist

RUN pip install --no-cache-dir -e ./backend

ENV PYTHONUNBUFFERED=1
EXPOSE 8000
CMD ["sh", "-c", "uvicorn app.api:create_app --factory --host 0.0.0.0 --port ${PORT:-8000}"]
