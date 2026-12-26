/**
 * Dedicated ES Module Web Worker for executing student Python code via Pyodide.
 *
 * Security note:
 * Browser-side Web Worker execution is suitable for this interactive educational
 * prototype and keeps the main UI thread responsive (including terminating infinite
 * loops). However, a Web Worker is NOT a full security sandbox—production execution
 * of untrusted code and authoritative grading must run in an isolated backend sandbox.
 */
import { loadPyodide } from 'pyodide';

let pyodideInstance = null;
let initPromise = null;

const RUNNER_BOOTSTRAP_PY = `
import io
import json
import sys
import traceback
from contextlib import redirect_stdout, redirect_stderr

def __find_backing_list(self_obj):
    for attr in ("_data", "data", "items", "_items", "stack", "queue"):
        val = getattr(self_obj, attr, None)
        if isinstance(val, list):
            return val
    return None

def __snapshot_backing_queue(self_obj):
    backing = __find_backing_list(self_obj)
    if backing is None:
        return None
    front_idx = getattr(self_obj, "_front", None)
    size_val = getattr(self_obj, "_size", None)
    if isinstance(front_idx, int) and isinstance(size_val, int) and len(backing) > 0:
        cap = len(backing)
        clamped = max(0, min(size_val, cap))
        return [backing[(front_idx + i) % cap] for i in range(clamped)]
    return list(backing)

def __get_caller_line(frame):
    f = frame.f_back
    while f is not None:
        if f.f_code.co_filename == "solution.py":
            return f.f_lineno
        f = f.f_back
    return frame.f_lineno

def __make_class_tracer(ns):
    errored_frames = set()
    _STACK_OPS = ("push", "pop", "peek", "top", "is_empty")
    _QUEUE_OPS = ("enqueue", "dequeue", "front", "is_empty")
    is_queue_mode = "_queue" in ns

    def tracer(frame, event, arg):
        if frame.f_code.co_filename != "solution.py":
            return None
        fn_name = frame.f_code.co_name
        allowed_ops = _QUEUE_OPS if is_queue_mode else _STACK_OPS
        if fn_name not in allowed_ops:
            return None
        self_obj = frame.f_locals.get("self")
        if self_obj is None or __find_backing_list(self_obj) is None:
            return None

        op = "peek" if (not is_queue_mode and fn_name == "top") else fn_name
        fid = id(frame)

        if event == "exception":
            if fid not in errored_frames:
                errored_frames.add(fid)
                caller_line = __get_caller_line(frame)
                exc_val = arg[1] if isinstance(arg, tuple) and len(arg) >= 2 else arg
                if is_queue_mode and "_record_event" in ns:
                    snap = __snapshot_backing_queue(self_obj)
                    if snap is not None:
                        ns["_queue"][:] = snap
                    if op in ("enqueue", "dequeue", "front"):
                        ns["_record_event"](
                            op,
                            value=None,
                            result=None,
                            error=str(exc_val),
                            source_line=caller_line,
                        )
                else:
                    backing = __find_backing_list(self_obj)
                    if backing is not None and "_stack" in ns and "_record_event" in ns:
                        ns["_stack"][:] = list(backing)
                        if op in ("pop", "peek", "push"):
                            ns["_record_event"](
                                op,
                                value=None,
                                result=None,
                                error=str(exc_val),
                                source_line=caller_line,
                            )
            return tracer

        if event == "return":
            if fid in errored_frames:
                errored_frames.discard(fid)
                return None
            caller_line = __get_caller_line(frame)
            if is_queue_mode and "_record_event" in ns:
                snap = __snapshot_backing_queue(self_obj)
                if snap is not None:
                    ns["_queue"][:] = snap
                if op == "enqueue":
                    varnames = frame.f_code.co_varnames
                    if len(varnames) > 1 and varnames[1] in frame.f_locals:
                        enq_val = frame.f_locals[varnames[1]]
                    else:
                        enq_val = snap[-1] if snap else None
                    ns["_record_event"](op, value=enq_val, result=None, source_line=caller_line)
                elif op in ("dequeue", "front"):
                    ns["_record_event"](op, value=arg, result=arg, source_line=caller_line)
                elif op == "is_empty":
                    ns["_record_event"](op, value=None, result=arg, source_line=caller_line)
            else:
                backing = __find_backing_list(self_obj)
                if backing is not None and "_stack" in ns and "_record_event" in ns:
                    ns["_stack"][:] = list(backing)
                    if op == "push":
                        varnames = frame.f_code.co_varnames
                        if len(varnames) > 1 and varnames[1] in frame.f_locals:
                            pushed_val = frame.f_locals[varnames[1]]
                        else:
                            pushed_val = backing[-1] if backing else None
                        ns["_record_event"](op, value=pushed_val, result=None, source_line=caller_line)
                    elif op in ("pop", "peek"):
                        ns["_record_event"](op, value=arg, result=arg, source_line=caller_line)
                    elif op == "is_empty":
                        ns["_record_event"](op, value=None, result=arg, source_line=caller_line)
            return None

        return tracer

    return tracer

def __extract_bs_locals(locs):
    arr = None
    for k in ("arr", "nums", "items", "data", "array"):
        v = locs.get(k)
        if isinstance(v, list):
            arr = v
            break
    if arr is None:
        for v in locs.values():
            if isinstance(v, list) and len(v) > 0 and all(isinstance(x, (int, float)) and not isinstance(x, bool) for x in v):
                arr = v
                break

    def pick_int(keys):
        for k in keys:
            v = locs.get(k)
            if isinstance(v, int) and not isinstance(v, bool):
                return v
        return None

    def pick_num(keys):
        for k in keys:
            v = locs.get(k)
            if isinstance(v, (int, float)) and not isinstance(v, bool):
                return v
        return None

    low = pick_int(("low", "left", "l", "lo"))
    high = pick_int(("high", "right", "h", "hi", "r"))
    mid = pick_int(("mid", "m", "middle"))
    target = pick_num(("target", "key", "x", "val", "goal"))
    return arr, low, mid, high, target

def __make_bs_tracer(ns):
    last_sig_by_frame = {}
    repeat_count_by_frame = {}

    def tracer(frame, event, arg):
        if frame.f_code.co_filename != "solution.py":
            return None
        fid = id(frame)
        locs = frame.f_locals

        if event == "line":
            arr, low, mid, high, target = __extract_bs_locals(locs)
            if arr is not None and low is not None and high is not None and mid is not None:
                if 0 <= mid < len(arr):
                    sig = (len(arr), low, mid, high)
                    if last_sig_by_frame.get(fid) == sig:
                        cnt = repeat_count_by_frame.get(fid, 0) + 1
                        repeat_count_by_frame[fid] = cnt
                        if cnt > 80:
                            raise RuntimeError(
                                "Infinite Loop detected: low/mid/high stopped narrowing! Check low = mid + 1 and high = mid - 1."
                            )
                    else:
                        last_sig_by_frame[fid] = sig
                        repeat_count_by_frame[fid] = 0
                        ns["_bs_comparisons"] = ns.get("_bs_comparisons", 0) + 1
                        op = "found" if (target is not None and arr[mid] == target) else "compare"
                        found_idx = mid if op == "found" else None
                        events_list = ns.get("_events", [])
                        if (
                            not events_list
                            or events_list[-1].get("low") != low
                            or events_list[-1].get("mid") != mid
                            or events_list[-1].get("high") != high
                            or events_list[-1].get("op") != op
                        ):
                            ns["_record_bs_event"](
                                op,
                                arr,
                                low,
                                mid,
                                high,
                                target=target,
                                found_index=found_idx,
                                source_line=frame.f_lineno,
                            )
            return tracer

        if event == "return":
            arr, low, mid, high, target = __extract_bs_locals(locs)
            last_sig_by_frame.pop(fid, None)
            repeat_count_by_frame.pop(fid, None)
            if (
                arr is not None
                and low is not None
                and high is not None
                and isinstance(arg, int)
                and not isinstance(arg, bool)
            ):
                events_list = ns.get("_events", [])
                if arg == -1:
                    if not events_list or events_list[-1].get("op") != "not-found":
                        ns["_record_bs_event"](
                            "not-found",
                            arr,
                            low,
                            mid,
                            high,
                            target=target,
                            found_index=-1,
                            source_line=frame.f_lineno,
                        )
                elif 0 <= arg < len(arr):
                    if not events_list or events_list[-1].get("op") != "found" or events_list[-1].get("foundIndex") != arg:
                        ns["_record_bs_event"](
                            "found",
                            arr,
                            low,
                            arg,
                            high,
                            target=target,
                            found_index=arg,
                            source_line=frame.f_lineno,
                        )
            return None

        return tracer

    return tracer

def __extract_ls_locals(locs):
    arr = None
    for k in ("arr", "nums", "items", "data", "array"):
        v = locs.get(k)
        if isinstance(v, list):
            arr = v
            break
    if arr is None:
        for v in locs.values():
            if isinstance(v, list) and len(v) > 0 and all(isinstance(x, (int, float)) and not isinstance(x, bool) for x in v):
                arr = v
                break

    def pick_int(keys):
        for k in keys:
            v = locs.get(k)
            if isinstance(v, int) and not isinstance(v, bool):
                return v
        return None

    def pick_num(keys):
        for k in keys:
            v = locs.get(k)
            if isinstance(v, (int, float)) and not isinstance(v, bool):
                return v
        return None

    index = pick_int(("i", "idx", "index", "pos"))
    target = pick_num(("target", "key", "x", "val", "goal"))
    return arr, index, target

def __make_ls_tracer(ns):
    last_sig_by_frame = {}

    def tracer(frame, event, arg):
        if frame.f_code.co_filename != "solution.py":
            return None
        fid = id(frame)
        locs = frame.f_locals

        if event == "line":
            arr, index, target = __extract_ls_locals(locs)
            if arr is not None and index is not None and 0 <= index < len(arr):
                sig = (len(arr), index)
                if last_sig_by_frame.get(fid) != sig:
                    last_sig_by_frame[fid] = sig
                    ns["_ls_comparisons"] = ns.get("_ls_comparisons", 0) + 1
                    op = "found" if (target is not None and arr[index] == target) else "scan"
                    found_idx = index if op == "found" else None
                    events_list = ns.get("_events", [])
                    if (
                        not events_list
                        or events_list[-1].get("index") != index
                        or events_list[-1].get("op") != op
                    ):
                        ns["_record_ls_event"](
                            op,
                            arr,
                            index,
                            target=target,
                            found_index=found_idx,
                            source_line=frame.f_lineno,
                        )
            return tracer

        if event == "return":
            arr, index, target = __extract_ls_locals(locs)
            last_sig_by_frame.pop(fid, None)
            if (
                arr is not None
                and isinstance(arg, int)
                and not isinstance(arg, bool)
            ):
                events_list = ns.get("_events", [])
                if arg == -1:
                    if not events_list or events_list[-1].get("op") != "not-found":
                        ns["_record_ls_event"](
                            "not-found",
                            arr,
                            index if index is not None else len(arr) - 1,
                            target=target,
                            found_index=-1,
                            source_line=frame.f_lineno,
                        )
                elif 0 <= arg < len(arr):
                    if not events_list or events_list[-1].get("op") != "found" or events_list[-1].get("foundIndex") != arg:
                        ns["_record_ls_event"](
                            "found",
                            arr,
                            arg,
                            target=target,
                            found_index=arg,
                            source_line=frame.f_lineno,
                        )
            return None

        return tracer

    return tracer

def __stack_lab_execute(setup_code, student_code, student_input, require_solve=True):
    ns = {"__name__": "__main__"}
    stdout_buf = io.StringIO()
    stderr_buf = io.StringIO()
    result_val = None
    ok = True
    error_msg = None
    error_type = None
    error_line = None
    tb_text = None
    is_bs_mode = False
    is_ls_mode = False

    with redirect_stdout(stdout_buf), redirect_stderr(stderr_buf):
        try:
            if setup_code:
                exec(compile(setup_code, "<stack_helpers>", "exec"), ns)
            is_bs_mode = "_bs_mode" in ns
            is_ls_mode = "_ls_mode" in ns
            compiled = compile(student_code, "solution.py", "exec")
            if is_bs_mode:
                sys.settrace(__make_bs_tracer(ns))
            elif is_ls_mode:
                sys.settrace(__make_ls_tracer(ns))
            elif not require_solve:
                sys.settrace(__make_class_tracer(ns))
            try:
                exec(compiled, ns)
                solve_fn = ns.get("solve")
                if require_solve:
                    if solve_fn is None or not callable(solve_fn):
                        raise NameError("Function 'solve(input)' must be defined in solution.py.")
                    result_val = solve_fn(student_input)
                elif solve_fn is not None and callable(solve_fn):
                    result_val = solve_fn(student_input)
            finally:
                if is_bs_mode or is_ls_mode or not require_solve:
                    sys.settrace(None)
        except SyntaxError as exc:
            ok = False
            error_type = type(exc).__name__
            error_msg = f"{error_type}: {exc.msg} (line {exc.lineno})"
            if exc.filename == "solution.py":
                error_line = exc.lineno
            tb_text = traceback.format_exc()
        except BaseException as exc:
            ok = False
            error_type = type(exc).__name__
            error_msg = f"{error_type}: {exc}"
            tb_text = traceback.format_exc()
            tb = exc.__traceback__
            while tb is not None:
                if tb.tb_frame.f_code.co_filename == "solution.py":
                    error_line = tb.tb_lineno
                tb = tb.tb_next

    events = ns.get("_events", [])
    stack = ns.get("_stack", [])
    queue = ns.get("_queue", [])
    serialize = ns.get("_serialize_value")

    if callable(serialize):
        serialized_stack = [serialize(item) for item in stack]
        serialized_queue = [serialize(item) for item in queue]
        serialized_result = serialize(result_val)
    else:
        serialized_stack = list(stack) if isinstance(stack, list) else []
        serialized_queue = list(queue) if isinstance(queue, list) else []
        serialized_result = (
            result_val
            if isinstance(result_val, (type(None), bool, int, float, str))
            else repr(result_val)
        )

    return json.dumps({
        "ok": ok,
        "result": serialized_result,
        "stdout": stdout_buf.getvalue(),
        "stderr": stderr_buf.getvalue(),
        "events": events,
        "finalStack": serialized_stack,
        "finalQueue": serialized_queue,
        "finalArray": ns.get("_ls_last_array", []) if is_ls_mode else ns.get("_bs_last_array", []),
        "target": ns.get("_ls_last_target", None) if is_ls_mode else ns.get("_bs_last_target", None),
        "comparisons": ns.get("_ls_comparisons", 0) if is_ls_mode else ns.get("_bs_comparisons", 0),
        "error": error_msg,
        "errorType": error_type,
        "errorLine": error_line,
        "traceback": tb_text,
    })
`;

const PYODIDE_CACHE_NAME = 'stack-lab-pyodide-314.0.8';

async function getCachedStdlibUrl(remoteUrl) {
  if (typeof caches === 'undefined') {
    return { url: remoteUrl, revoke: null };
  }
  try {
    const cache = await caches.open(PYODIDE_CACHE_NAME);
    let response = await cache.match(remoteUrl);
    if (!response) {
      const fetched = await fetch(remoteUrl, { cache: 'force-cache' });
      if (fetched.ok) {
        await cache.put(remoteUrl, fetched.clone());
        response = fetched;
      }
    }
    if (response) {
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      return { url: blobUrl, revoke: () => URL.revokeObjectURL(blobUrl) };
    }
  } catch {
    // Fall back to direct URL if Cache Storage is unavailable.
  }
  return { url: remoteUrl, revoke: null };
}

async function ensurePyodide() {
  if (pyodideInstance) {
    return pyodideInstance;
  }
  if (!initPromise) {
    self.postMessage({ type: 'status', status: 'loading' });
    initPromise = (async () => {
      const indexURL = new URL('/pyodide/', self.location.href).href;
      const stdlibRemoteUrl = new URL('/pyodide/python_stdlib.pystdlib', self.location.href).href;
      const stdlibAsset = await getCachedStdlibUrl(stdlibRemoteUrl);

      let pyodide;
      try {
        pyodide = await loadPyodide({
          indexURL,
          stdLibURL: stdlibAsset.url,
        });
      } finally {
        if (stdlibAsset.revoke) {
          stdlibAsset.revoke();
        }
      }

      pyodide.runPython(RUNNER_BOOTSTRAP_PY);
      pyodideInstance = pyodide;
      self.postMessage({ type: 'status', status: 'ready' });
      return pyodide;
    })().catch((err) => {
      initPromise = null;
      self.postMessage({
        type: 'status',
        status: 'error',
        error: err?.message || 'Failed to initialize Pyodide.',
      });
      throw err;
    });
  }
  return initPromise;
}

self.onmessage = async (event) => {
  const data = event.data || {};

  if (data.type === 'preload') {
    try {
      await ensurePyodide();
      self.postMessage({ type: 'preload_done', requestId: data.requestId, ok: true });
    } catch (err) {
      self.postMessage({
        type: 'preload_done',
        requestId: data.requestId,
        ok: false,
        error: err?.message || 'Failed to load Python runtime.',
      });
    }
    return;
  }

  if (data.type === 'run') {
    const { requestId, setup = '', code = '', input = '', requireSolve = true } = data;
    try {
      const pyodide = await ensurePyodide();
      // Signal that Pyodide runtime is ready and code execution is starting now
      // so the main-thread timeout measures execution time, not WASM download time.
      self.postMessage({ type: 'run_started', requestId });

      pyodide.globals.set('__sl_setup', setup);
      pyodide.globals.set('__sl_code', code);
      pyodide.globals.set('__sl_input', input);
      pyodide.globals.set('__sl_require_solve', Boolean(requireSolve));

      let payloadJson;
      try {
        payloadJson = pyodide.runPython(
          '__stack_lab_execute(__sl_setup, __sl_code, __sl_input, __sl_require_solve)'
        );
      } finally {
        pyodide.globals.delete('__sl_setup');
        pyodide.globals.delete('__sl_code');
        pyodide.globals.delete('__sl_input');
        pyodide.globals.delete('__sl_require_solve');
      }

      const payload = JSON.parse(payloadJson);
      self.postMessage({ type: 'run_result', requestId, payload });
    } catch (err) {
      self.postMessage({
        type: 'run_result',
        requestId,
        payload: {
          ok: false,
          result: null,
          stdout: '',
          stderr: '',
          events: [],
          finalStack: [],
          finalQueue: [],
          finalArray: [],
          target: null,
          comparisons: 0,
          error: err?.message || 'Unexpected worker execution error.',
          errorType: 'WorkerError',
          errorLine: null,
          traceback: null,
        },
      });
    }
  }
};
