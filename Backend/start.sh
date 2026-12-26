#!/bin/sh
set -e

mkdir -p /app/chroma_store /app/uploaded_pdfs

# Start local ChromaDB inside the container when no external chroma_host is configured
CHROMA_HOST_VAL="${chroma_host:-${CHROMA_HOST:-127.0.0.1}}"
CHROMA_PORT_VAL="${chroma_port:-${CHROMA_PORT:-8080}}"

if [ "$CHROMA_HOST_VAL" = "127.0.0.1" ] || [ "$CHROMA_HOST_VAL" = "localhost" ]; then
  echo "Starting embedded ChromaDB on 127.0.0.1:${CHROMA_PORT_VAL}..."
  chroma run --host 127.0.0.1 --port "$CHROMA_PORT_VAL" --path /app/chroma_store &
  sleep 2
fi

exec python run.py
