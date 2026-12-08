"""
Importing this package registers every ORM model with SQLAlchemy's mapper
registry. This must happen before any model's relationships (which
reference related models by string name) are resolved — otherwise a
process that only imports some models (like a Celery worker importing
just Job and Finding) will fail with "failed to locate a name" errors.
"""
from app.models.user import User  # noqa: F401
from app.models.program import Program  # noqa: F401
from app.models.target import Target  # noqa: F401
from app.models.job import Job  # noqa: F401
from app.models.finding import Finding  # noqa: F401
from app.models.repeater import RepeaterRequest  # noqa: F401
from app.models.integration import BugcrowdConnection  # noqa: F401
