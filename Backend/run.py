import os
import subprocess
import time
import uvicorn

try:
    import spaces

    @spaces.GPU
    def _hf_zerogpu_noop() -> None:
        return None
except ImportError:
    pass


def _maybe_start_embedded_chroma() -> None:
    """Start local ChromaDB inside Hugging Face Spaces when using embedded mode."""
    if not os.getenv("SPACE_ID"):
        return

    chroma_host = os.getenv("chroma_host", os.getenv("CHROMA_HOST", "127.0.0.1"))
    chroma_port = os.getenv("chroma_port", os.getenv("CHROMA_PORT", "8080"))
    if chroma_host not in ("127.0.0.1", "localhost"):
        return

    os.makedirs("./chroma_store", exist_ok=True)
    subprocess.Popen(
        [
            "chroma",
            "run",
            "--host",
            "127.0.0.1",
            "--port",
            str(chroma_port),
            "--path",
            "./chroma_store",
        ]
    )
    time.sleep(2)


if __name__ == "__main__":
    _maybe_start_embedded_chroma()
    default_port = "7860" if os.getenv("SPACE_ID") else "8000"
    port = int(os.getenv("PORT", default_port))
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=port,
        reload=False,
    )
