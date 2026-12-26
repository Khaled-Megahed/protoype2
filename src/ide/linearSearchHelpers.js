/**
 * Python Linear Search helpers injected into each isolated student execution namespace.
 * Enables automatic frame tracing of sequential `for i in range(len(arr))` scans
 * in `pythonWorker.js` and formats live `linear-search` timeline events.
 */
export const LINEAR_SEARCH_HELPERS_PY = `
_ls_mode = True
_events = []
_ls_comparisons = 0
_ls_last_array = []
_ls_last_target = None
MAX_EVENTS = 2000


def _serialize_value(value):
    if value is None or isinstance(value, (bool, int, float, str)):
        return value
    if isinstance(value, (list, tuple)):
        return [_serialize_value(item) for item in value]
    if isinstance(value, dict):
        return {str(k): _serialize_value(v) for k, v in value.items()}
    return repr(value)


def _record_ls_event(op, arr, index, target=None, found_index=None, source_line=None, error=None):
    global _ls_last_array, _ls_last_target
    if len(_events) >= MAX_EVENTS:
        raise RuntimeError(
            f"Event limit exceeded: maximum {MAX_EVENTS} scan steps allowed per execution."
        )
    safe_arr = [_serialize_value(item) for item in arr] if isinstance(arr, list) else []
    _ls_last_array = safe_arr
    if target is not None:
        _ls_last_target = _serialize_value(target)

    if op == "found":
        exp_ar = f"تم العثور على {target} عند الفهرس [{found_index}]! نتوقف مبكراً (Early Exit)."
        exp_en = f"Found target {target} at index [{found_index}]! Stopping early."
    elif op == "not-found":
        exp_ar = f"انتهى الفحص الكامل لجميع العناصر ({len(safe_arr)}) ولم نجد {target}، نُرجع -1."
        exp_en = f"Scanned all {len(safe_arr)} elements without finding {target}; returning -1."
    else:
        if isinstance(index, int) and 0 <= index < len(safe_arr) and target is not None:
            cur_val = safe_arr[index]
            if cur_val == target:
                exp_ar = f"فحص i={index}: القيمة {cur_val} تطابق الهدف {target}!"
                exp_en = f"Check i={index}: arr[i]={cur_val} matches target {target}!"
            else:
                exp_ar = f"فحص i={index}: القيمة {cur_val} != {target} ← ننتقل للخانة التالية (i + 1)."
                exp_en = f"Check i={index}: {cur_val} != {target} -> move to next slot (i + 1)."
        else:
            exp_ar = f"متابعة الفحص التسلسلي عند i={index}"
            exp_en = f"Sequential scan at i={index}"

    event = {
        "step": len(_events) + 1,
        "kind": "linear-search",
        "op": op,
        "array": safe_arr,
        "index": index,
        "target": _serialize_value(target),
        "foundIndex": found_index,
        "sourceLine": source_line,
        "metrics": {"comparisons": _ls_comparisons},
        "explanationAr": exp_ar,
        "explanationEn": exp_en,
    }
    if error is not None:
        event["error"] = str(error)
    _events.append(event)
    return event
`;
