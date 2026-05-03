from motor.motor_asyncio import AsyncIOMotorClient

from app.core.config import settings

_client: AsyncIOMotorClient | None = None


def get_client() -> AsyncIOMotorClient:
    global _client
    if _client is None:
        _client = AsyncIOMotorClient(settings.mongodb_uri)
    return _client


def get_db():
    return get_client().get_default_database()


def resumes_collection():
    # Mongoose default collection names are lowercase + pluralized.
    # The frontend uses Mongoose models, so we align the backend collection
    # names to avoid querying empty/non-existent collections.
    return get_db()["resumes"]


def resume_chunks_collection():
    return get_db()["resumechunks"]


def jobs_collection():
    return get_db()["jobs"]


def resume_versions_collection():
    return get_db()["resumeversions"]
