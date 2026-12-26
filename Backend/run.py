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


def _run_huggingface_space() -> None:
    # Keep Gradio off port 7860 and disable Node SSR so FastAPI owns 0.0.0.0:7860 cleanly.
    os.environ["GRADIO_SSR_MODE"] = "false"
    os.environ["GRADIO_SERVER_PORT"] = "7861"

    import gradio as gr
    import spaces

    @spaces.GPU
    def _hf_zerogpu_noop(status: str = "Prepify Backend Running") -> str:
        return status

    with gr.Blocks() as demo:
        box = gr.Textbox(value="Prepify Backend Running", label="Prepify Backend")
        btn = gr.Button("Check")
        btn.click(_hf_zerogpu_noop, inputs=box, outputs=box)

    # Satisfy ZeroGPU's startup check on internal port 7861, then serve FastAPI directly on 7860
    demo.launch(
        server_name="127.0.0.1",
        server_port=7861,
        prevent_thread_lock=True,
        quiet=True,
    )

    uvicorn.run(
        fastapi_app,
        host="0.0.0.0",
        port=int(os.getenv("PORT", "7860")),
        reload=False,
        proxy_headers=True,
        forwarded_allow_ips="*",
    )


if __name__ == "__main__":
    _maybe_start_embedded_chroma()
    if os.getenv("SPACE_ID"):
        _run_huggingface_space()
    else:
        uvicorn.run(
            fastapi_app,
            host="0.0.0.0",
            port=int(os.getenv("PORT", "8000")),
            reload=False,
            proxy_headers=True,
            forwarded_allow_ips="*",
        )
