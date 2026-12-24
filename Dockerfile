# 1. Build the interface.
FROM node:22-alpine AS frontend
WORKDIR /src
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# 2. The recorded speech. Downloaded again only when content/audio.json changes.
FROM python:3.13-slim AS voices
WORKDIR /srv
COPY tools/audio.py tools/
COPY content/audio.json content/
RUN python tools/audio.py fetch

# 3. The app itself: Python only, no Node.
FROM python:3.13-slim
COPY --from=ghcr.io/astral-sh/uv:0.11 /uv /bin/uv
ENV PYTHONUNBUFFERED=1 PATH="/srv/backend/.venv/bin:$PATH"
# Checking a password takes 19 MB. Without this, every thread keeps that memory after the check, and
# a dozen sign-ins fill the container. Blocks over 1 MB now go straight back to the system.
ENV MALLOC_MMAP_THRESHOLD_=1048576
WORKDIR /srv/backend
COPY backend/pyproject.toml backend/uv.lock ./
RUN uv sync --frozen --no-dev --no-cache
COPY --from=voices /srv/content/ /srv/content/
COPY backend/ ./
COPY content/ /srv/content/
COPY --from=frontend /src/dist /srv/frontend/dist
RUN useradd --no-create-home app
USER app
EXPOSE 8000
CMD ["sh", "-c", "alembic upgrade head && python -m app.content && exec uvicorn app.main:app --host 0.0.0.0 --port 8000"]
