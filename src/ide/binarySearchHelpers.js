/**
 * Python Binary Search helpers injected into each isolated student execution namespace.
 * Enables automatic frame tracing of idiomatic `low`, `mid`, `high`, and `arr` locals
 * in `pythonWorker.js` and formats live `binary-search` timeline events.
 */
export const BINARY_SEARCH_HELPERS_PY = `
_bs_mode = True
_events = []
_bs_comparisons = 0
_bs_last_array = []
_bs_last_target = None
MAX_EVENTS = 2000


def _serialize_value(value):
    if value is None or isinstance(value, (bool, int, float, str)):
        return value
    if isinstance(value, (list, tuple)):
        return [_serialize_value(item) for item in value]
    if isinstance(value, dict):
        return {str(k): _serialize_value(v) for k, v in value.items()}
    return repr(value)


def _record_bs_event(op, arr, low, mid, high, target=None, found_index=None, source_line=None, error=None):
    global _bs_last_array, _bs_last_target
    if len(_events) >= MAX_EVENTS:
        raise RuntimeError(
            f"Event limit exceeded: maximum {MAX_EVENTS} search steps allowed per execution."
        )
    safe_arr = [_serialize_value(item) for item in arr] if isinstance(arr, list) else []
    _bs_last_array = safe_arr
    if target is not None:
        _bs_last_target = _serialize_value(target)

    if op == "found":
        exp_ar = f"تم العثور على {target} عند الفهرس [{found_index}]!"
        exp_en = f"Found target {target} at index [{found_index}]!"
    elif op == "not-found":
        exp_ar = f"تجاوز low ({low}) قيمة high ({high}) — انتهى النطاق ولم نجد {target}، نُرجع -1."
        exp_en = f"low ({low}) crossed high ({high}) — search space exhausted, returning -1."
    else:
        if isinstance(mid, int) and 0 <= mid < len(safe_arr) and target is not None:
            mid_val = safe_arr[mid]
            if mid_val == target:
                exp_ar = f"فحص mid={mid}: القيمة {mid_val} تطابق الهدف {target}!"
                exp_en = f"Check mid={mid}: arr[mid]={mid_val} matches target {target}!"
            elif mid_val < target:
                exp_ar = f"فحص mid={mid}: القيمة {mid_val} < {target} ← نستبعد النصف الأيسر وننتقل لليمين (low = mid + 1)."
                exp_en = f"Check mid={mid}: {mid_val} < {target} -> discard left half (low = mid + 1)."
            else:
                exp_ar = f"فحص mid={mid}: القيمة {mid_val} > {target} ← نستبعد النصف الأيمن وننتقل لليسار (high = mid - 1)."
                exp_en = f"Check mid={mid}: {mid_val} > {target} -> discard right half (high = mid - 1)."
        else:
            exp_ar = f"تحديث النافذة: low={low}, mid={mid}, high={high}"
            exp_en = f"Window update: low={low}, mid={mid}, high={high}"

    event = {
        "step": len(_events) + 1,
        "kind": "binary-search",
        "op": op,
        "array": safe_arr,
        "low": low,
        "mid": mid,
        "high": high,
        "target": _serialize_value(target),
        "foundIndex": found_index,
        "sourceLine": source_line,
        "metrics": {"comparisons": _bs_comparisons},
        "explanationAr": exp_ar,
        "explanationEn": exp_en,
    }
    if error is not None:
        event["error"] = str(error)
    _events.append(event)
    return event
`;
