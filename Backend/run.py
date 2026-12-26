import os
import subprocess
import threading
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
    import gradio as gr
    import httpx
    import spaces
    from fastapi import Request
    from fastapi.middleware.cors import CORSMiddleware
    from fastapi.responses import Response, StreamingResponse

    # Run FastAPI (with its lifespan, DB, ChromaDB) on internal port 8000
    threading.Thread(
        target=lambda: uvicorn.run(fastapi_app, host="127.0.0.1", port=8000, reload=False),
        daemon=True,
    ).start()
    time.sleep(2)

    @spaces.GPU
    def _hf_zerogpu_noop(status: str = "Prepify Backend Running") -> str:
        return status

    with gr.Blocks() as demo:
        box = gr.Textbox(value="Prepify Backend Running", label="Prepify Backend")
        btn = gr.Button("Check")
        btn.click(_hf_zerogpu_noop, inputs=box, outputs=box)

    app, _, _ = demo.launch(
        server_name="0.0.0.0",
        server_port=int(os.getenv("PORT", "7860")),
        prevent_thread_lock=True,
    )

    @app.api_route("/api/{path:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"])
    async def _proxy_api(path: str, request: Request):
        url = f"http://127.0.0.1:8000/api/{path}"
        if request.url.query:
            url = f"{url}?{request.url.query}"
        headers = {
            k: v for k, v in request.headers.items()
            if k.lower() not in ("host", "content-length")
        }
        body = await request.body()
        client = httpx.AsyncClient(timeout=120.0)
        req = client.build_request(request.method, url, headers=headers, content=body)
        resp = await client.send(req, stream=True)
        resp_headers = {
            k: v for k, v in resp.headers.items()
            if k.lower() not in ("content-encoding", "transfer-encoding", "content-length")
        }

        async def _iter():
            try:
                async for chunk in resp.aiter_bytes():
                    yield chunk
            finally:
                await resp.aclose()
                await client.aclose()

        return StreamingResponse(
            _iter(),
            status_code=resp.status_code,
            headers=resp_headers,
            media_type=resp.headers.get("content-type"),
        )

    # Ensure /api/* matches before Gradio's catch-all frontend route
    app.router.routes.insert(0, app.router.routes.pop())

    while True:
        time.sleep(3600)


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
        )
