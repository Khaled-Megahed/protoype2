import { useCallback, useEffect, useState } from 'react';
import {
  checkBalancedBracketsTask,
  checkBinarySearchTask,
  checkHotPotatoQueueTask,
  checkLinearSearchTask,
  evaluateSingleBalancedRun,
  evaluateSingleBinarySearchRun,
  evaluateSingleHotPotatoRun,
  evaluateSingleLinearSearchRun,
} from '../ide/checkTask';
import { BINARY_SEARCH_HELPERS_PY } from '../ide/binarySearchHelpers';
import { LINEAR_SEARCH_HELPERS_PY } from '../ide/linearSearchHelpers';
import {
  getPythonStatus,
  preloadPython,
  runPython,
  subscribePythonStatus,
} from '../ide/pythonRunner';
import { QUEUE_HELPERS_PY } from '../ide/queueHelpers';
import { STACK_HELPERS_PY } from '../ide/stackHelpers';

export function useExecution(track = 'stack') {
  const isQueue = track === 'queue';
  const isBs = track === 'binary-search';
  const isLs = track === 'linear-search';
  const helpersCode = isLs
    ? LINEAR_SEARCH_HELPERS_PY
    : isBs
    ? BINARY_SEARCH_HELPERS_PY
    : isQueue
    ? QUEUE_HELPERS_PY
    : STACK_HELPERS_PY;
  const [runtimeState, setRuntimeState] = useState(() => getPythonStatus());
  const [isRunning, setIsRunning] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [executionResult, setExecutionResult] = useState(null);
  const [singleEvaluation, setSingleEvaluation] = useState(null);
  const [submissionReport, setSubmissionReport] = useState(null);
  const [activeInputLabel, setActiveInputLabel] = useState('');

  useEffect(() => {
    const unsubscribe = subscribePythonStatus(setRuntimeState);
    preloadPython().catch(() => {
      // Status listener updates UI state on load errors.
    });
    return unsubscribe;
  }, []);

  const executeCode = useCallback(
    async ({ code, input = '', mode = 'walkthrough', requireSolve = true }) => {
      setIsRunning(true);
      setSubmissionReport(null);
      setActiveInputLabel(mode === 'challenge' ? input : '');

      try {
        const result = await runPython({
          setup: helpersCode,
          code,
          input,
          requireSolve,
        });

      setExecutionResult(result);

      if (mode === 'challenge') {
        setSingleEvaluation(
          isLs
            ? evaluateSingleLinearSearchRun(input, result, code)
            : isBs
            ? evaluateSingleBinarySearchRun(input, result)
            : isQueue
            ? evaluateSingleHotPotatoRun(input, result)
            : evaluateSingleBalancedRun(input, result)
        );
      } else {
        setSingleEvaluation(null);
      }

      return result;
    } finally {
      setIsRunning(false);
    }
    },
    [helpersCode, isQueue, isBs, isLs]
  );

  const submitChallenge = useCallback(async ({ code }) => {
    setIsSubmitting(true);
    setSingleEvaluation(null);

    try {
      const report = isLs
        ? await checkLinearSearchTask(code)
        : isBs
        ? await checkBinarySearchTask(code)
        : isQueue
        ? await checkHotPotatoQueueTask(code)
        : await checkBalancedBracketsTask(code);
      setSubmissionReport(report);

      // Load the first failing test case (or the first passing test case) into the visualizer
      // so the student immediately sees a concrete execution trace after Submit.
      const focusTest =
        report.results.find((r) => !r.passed) || report.results[0];

      if (focusTest) {
        setActiveInputLabel(focusTest.input);
        setExecutionResult({
          ok: focusTest.ok,
          result: focusTest.actual,
          stdout: focusTest.stdout || '',
          stderr: '',
          events: focusTest.events || [],
          finalStack: focusTest.finalStack || [],
          finalQueue: focusTest.finalQueue || [],
          finalArray: focusTest.finalArray || [],
          target: focusTest.target ?? null,
          comparisons: focusTest.comparisons ?? 0,
          error: focusTest.error,
          errorLine: focusTest.errorLine,
          traceback: focusTest.traceback,
          timedOut: focusTest.timedOut,
        });
      }

      return report;
    } finally {
      setIsSubmitting(false);
    }
  }, [isQueue, isBs, isLs]);

  const inspectTestResult = useCallback((testResult) => {
    if (!testResult) return;
    setActiveInputLabel(testResult.input);
    setExecutionResult({
      ok: testResult.ok,
      result: testResult.actual,
      stdout: testResult.stdout || '',
      stderr: '',
      events: testResult.events || [],
      finalStack: testResult.finalStack || [],
      finalQueue: testResult.finalQueue || [],
      finalArray: testResult.finalArray || [],
      target: testResult.target ?? null,
      comparisons: testResult.comparisons ?? 0,
      error: testResult.error,
      errorLine: testResult.errorLine,
      traceback: testResult.traceback,
      timedOut: testResult.timedOut,
    });
  }, []);

  const clearExecution = useCallback(() => {
    setExecutionResult(null);
    setSingleEvaluation(null);
    setSubmissionReport(null);
    setActiveInputLabel('');
  }, []);

  return {
    runtimeStatus: runtimeState.status,
    runtimeError: runtimeState.error,
    isRunning,
    isSubmitting,
    executionResult,
    singleEvaluation,
    submissionReport,
    activeInputLabel,
    executeCode,
    submitChallenge,
    inspectTestResult,
    clearExecution,
  };
}
