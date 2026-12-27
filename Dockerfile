FROM python:3.13-slim
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 APP_ENV=production DATA_DIR=/data HOME=/home/bindu
RUN useradd --create-home bindu && mkdir /data && chown bindu /data
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY --chown=bindu . .
USER bindu
RUN python -c "from rembg import new_session; new_session('u2net_human_seg')"
VOLUME /data
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/healthz')"
CMD ["sh", "-c", "flask --app wsgi init-db && exec gunicorn wsgi:app --bind 0.0.0.0:8000 --workers ${WEB_WORKERS:-1} --threads 12 --timeout 120 --access-logfile -"]
