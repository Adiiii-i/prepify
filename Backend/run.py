import os
import subprocess
import time
import uvicorn
from app.main import app as fastapi_app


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


def _build_app():
    if not os.getenv("SPACE_ID"):
        return fastapi_app
    try:
        import gradio as gr
        import spaces

        @spaces.GPU
        def _hf_zerogpu_noop(status: str = "Prepify Backend Running") -> str:
            return status

        with gr.Blocks() as demo:
            box = gr.Textbox(value="Prepify Backend Running", label="Status")
            btn = gr.Button("Check")
            btn.click(_hf_zerogpu_noop, inputs=box, outputs=box)

        return gr.mount_gradio_app(fastapi_app, demo, path="/gradio")
    except ImportError:
        return fastapi_app


if __name__ == "__main__":
    _maybe_start_embedded_chroma()
    default_port = "7860" if os.getenv("SPACE_ID") else "8000"
    port = int(os.getenv("PORT", default_port))
    uvicorn.run(
        _build_app(),
        host="0.0.0.0",
        port=port,
        reload=False,
    )
