from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routes.parse import router as parse_router
from app.routes.ats import router as ats_router
from app.routes.tailor import router as tailor_router
from app.routes.render import router as render_router

app = FastAPI(title="Craftura AI Service")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(parse_router, prefix="/v1", tags=["parse"])
app.include_router(ats_router, prefix="/v1", tags=["ats"])
app.include_router(tailor_router, prefix="/v1", tags=["tailor"])
app.include_router(render_router, prefix="/v1", tags=["render"])
