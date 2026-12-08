"""Aggregates all v1 endpoint routers under a single APIRouter."""
from fastapi import APIRouter

from app.api.v1.endpoints import (
    auth,
    dashboard,
    findings,
    integrations,
    intruder,
    jobs,
    notifications,
    probe,
    programs,
    repeater,
    targets,
)

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(programs.router)
api_router.include_router(targets.router)
api_router.include_router(jobs.router)
api_router.include_router(findings.router)
api_router.include_router(dashboard.router)
api_router.include_router(repeater.router)
api_router.include_router(intruder.router)
api_router.include_router(integrations.router)
api_router.include_router(notifications.router)
api_router.include_router(probe.router)
