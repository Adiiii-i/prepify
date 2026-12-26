import os
import uvicorn
from app.main import app


if __name__ == "__main__":
    default_port = "7860" if os.getenv("SPACE_ID") else "8000"
    port = int(os.getenv("PORT", default_port))
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=port,
        reload=False,
    )
