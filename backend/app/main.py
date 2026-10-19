"""VeriCred API.

Chạy:  uvicorn app.main:app --reload   (trong thư mục backend/, đã kích hoạt .venv)
Docs:  http://localhost:8000/docs
"""

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.routers import credentials, ipfs
from app.schemas import HealthResponse
from app.services.chain import get_web3, load_deployment

settings = get_settings()

app = FastAPI(
    title="VeriCred API",
    version="0.1.0",
    description=(
        "Backend của hệ thống xác thực bằng cấp trên blockchain: proxy upload IPFS (Pinata) "
        "và API xác thực chứng chỉ đọc trực tiếp từ smart contract bằng Web3.py."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

app.include_router(ipfs.router, prefix="/api/ipfs", tags=["IPFS (Tiêu chí 3)"])
app.include_router(credentials.router, prefix="/api", tags=["Xác thực (Web3.py)"])


@app.exception_handler(NotImplementedError)
async def not_implemented_handler(_: Request, exc: NotImplementedError) -> JSONResponse:
    """Chức năng còn TODO trả về 501 thay vì 500, ghi rõ người phụ trách."""
    return JSONResponse(status_code=501, content={"detail": str(exc)})


@app.get("/api/health", response_model=HealthResponse, tags=["Hệ thống"])
def health() -> HealthResponse:
    try:
        rpc_connected = get_web3().is_connected()
    except Exception:
        rpc_connected = False
    return HealthResponse(chain_id=settings.chain_id, rpc_connected=rpc_connected, contracts=load_deployment())
