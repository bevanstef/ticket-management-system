"""Router for Event Management (public read, staff-only create/edit/close)."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .. import crud, schemas, dependencies

router = APIRouter(prefix="/events", tags=["events"])


@router.get("/", response_model=list[schemas.EventRead])
def list_events(
    include_closed: bool = Query(False, description="Include closed events (staff view)"),
    db: Session = Depends(dependencies.get_db),
):
    """List events with their per-ticket-type prices."""
    return crud.list_events(db, include_closed=include_closed)


@router.get("/{event_id}", response_model=schemas.EventRead)
def get_event(
    event_id: int,
    db: Session = Depends(dependencies.get_db),
):
    """Get a single event by ID."""
    event = crud.get_event(db, event_id)
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    return event


@router.post("/", response_model=schemas.EventRead, status_code=status.HTTP_201_CREATED)
def create_event(
    payload: schemas.EventCreate,
    db: Session = Depends(dependencies.get_db),
    current_user: dict = Depends(dependencies.require_staff),
):
    """Create a new event with ticket prices for each ticket type – staff only."""
    try:
        return crud.create_event(db, payload)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An event with this title already exists.",
        )


@router.put("/{event_id}", response_model=schemas.EventRead)
def update_event(
    event_id: int,
    payload: schemas.EventUpdate,
    db: Session = Depends(dependencies.get_db),
    current_user: dict = Depends(dependencies.require_staff),
):
    """Update event details and ticket prices – staff only."""
    try:
        updated = crud.update_event(db, event_id, payload)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An event with this title already exists.",
        )
    if updated is None:
        raise HTTPException(status_code=404, detail="Event not found")
    return updated


@router.patch("/{event_id}/close", response_model=schemas.EventRead)
def toggle_close_event(
    event_id: int,
    is_closed: bool = Query(True, description="Set true to close event, false to reopen"),
    db: Session = Depends(dependencies.get_db),
    current_user: dict = Depends(dependencies.require_staff),
):
    """Close or reopen an event – staff only."""
    updated = crud.set_event_closed(db, event_id, is_closed=is_closed)
    if updated is None:
        raise HTTPException(status_code=404, detail="Event not found")
    return updated
