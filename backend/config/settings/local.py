"""Developer defaults."""

from .base import *  # noqa: F403
from .base import env_list

DEBUG = True
CORS_ALLOWED_ORIGINS = env_list(
    "CORS_ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
)
