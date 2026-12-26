/**
 * Python Queue helpers injected into each isolated student execution namespace.
 * Uses real Python list operations and sys._getframe() to record accurate
 * Queue snapshots (front -> rear) and sourceLine numbers from "solution.py".
 */
export const QUEUE_HELPERS_PY = `
import sys

_queue = []
_events = []
MAX_EVENTS = 2000


def _serialize_value(value):
    if value is None or isinstance(value, (bool, int, float, str)):
        return value
    if isinstance(value, (list, tuple)):
        return [_serialize_value(item) for item in value]
    if isinstance(value, dict):
        return {str(k): _serialize_value(v) for k, v in value.items()}
    return repr(value)


def _snapshot_queue():
    return [_serialize_value(item) for item in _queue]


def _get_student_line():
    try:
        frame = sys._getframe(1)
        while frame is not None:
            if frame.f_code.co_filename == "solution.py":
                return frame.f_lineno
            frame = frame.f_back
    except Exception:
        return None
    return None


def _record_event(op, value=None, result=None, error=None, source_line=None):
    if len(_events) >= MAX_EVENTS:
        raise RuntimeError(
            f"Event limit exceeded: maximum {MAX_EVENTS} queue operations allowed per execution."
        )
    event = {
        "step": len(_events) + 1,
        "kind": "queue",
        "op": op,
        "value": _serialize_value(value),
        "queue": _snapshot_queue(),
        "result": _serialize_value(result),
        "sourceLine": source_line if source_line is not None else _get_student_line(),
    }
    if error is not None:
        event["error"] = str(error)
    _events.append(event)
    return event


def enqueue(value):
    if len(_events) >= MAX_EVENTS:
        raise RuntimeError(
            f"Event limit exceeded: maximum {MAX_EVENTS} queue operations allowed per execution."
        )
    _queue.append(value)
    _record_event("enqueue", value=value, result=None)


def dequeue():
    if len(_events) >= MAX_EVENTS:
        raise RuntimeError(
            f"Event limit exceeded: maximum {MAX_EVENTS} queue operations allowed per execution."
        )
    if len(_queue) == 0:
        msg = "Queue Underflow: cannot call dequeue() on an empty queue."
        _record_event("dequeue", value=None, result=None, error=msg)
        raise IndexError(msg)
    val = _queue.pop(0)
    _record_event("dequeue", value=val, result=val)
    return val


def front():
    if len(_events) >= MAX_EVENTS:
        raise RuntimeError(
            f"Event limit exceeded: maximum {MAX_EVENTS} queue operations allowed per execution."
        )
    if len(_queue) == 0:
        msg = "Queue Underflow: cannot call front() on an empty queue."
        _record_event("front", value=None, result=None, error=msg)
        raise IndexError(msg)
    val = _queue[0]
    _record_event("front", value=val, result=val)
    return val


def is_empty():
    if len(_events) >= MAX_EVENTS:
        raise RuntimeError(
            f"Event limit exceeded: maximum {MAX_EVENTS} queue operations allowed per execution."
        )
    empty = len(_queue) == 0
    _record_event("is_empty", value=None, result=empty)
    return empty
`;
