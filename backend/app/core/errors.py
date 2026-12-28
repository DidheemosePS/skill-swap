from fastapi import HTTPException


def unprocessable(field: str, msg: str) -> HTTPException:
    """A 422 with the same body as a Pydantic one, so the frontend reads `loc` to find the failing section."""
    return HTTPException(422, [{"loc": ["body", field], "msg": msg, "type": "value_error"}])
