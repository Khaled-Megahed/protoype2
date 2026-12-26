import { useEffect, useRef, useState } from 'react';
import {
  Check,
  FilePlus2,
  FolderPlus,
  Info,
  Play,
  Save,
  Square,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import { CodeEditor } from '../components/CodeEditor';
import { IdeTerminalPanel } from '../components/ide/IdeTerminalPanel';
import { WorkspaceModeSwitcher } from '../components/workspace/WorkspaceModeSwitcher';
import {
  connectIdeJobWebSocket,
  createIdeJob,
  createWorkspace,
  getIdeRuntimeStatus,
  getWorkspace,
  listWorkspaces,
  runFreePythonFallback,
  saveWorkspace,
  stopIdeJob,
} from '../ide/containerIdeClient';

const DEFAULT_SAMPLE_CODE = `# SIMULAR Python 3 IDE
name = input("Enter your name: ")
print(f"Marhaba, {name}!")
for i in range(1, 4):
    print(f"Step {i}: 2^{i} = {2 ** i}")
`;

function formatIdeStatus(status, isAr) {
  switch (status) {
    case 'idle':
      return isAr ? 'جاهز' : 'Idle';
    case 'starting':
      return isAr ? 'جاري البدء' : 'Starting';
    case 'running':
      return isAr ? 'قيد التشغيل' : 'Running';
    case 'completed':
      return isAr ? 'مكتمل' : 'Done';
    case 'failed':
      return isAr ? 'خطأ' : 'Failed';
    case 'timed_out':
      return isAr ? 'انتهى الوقت' : 'Timed Out';
    case 'stopped':
      return isAr ? 'متوقف' : 'Stopped';
    case 'error':
      return isAr ? 'خطأ' : 'Error';
    default:
      return String(status || '');
  }
}

export function ContainerIdeView({
  lang = 'ar',
  theme = 'light',
  onNavigate = null,
  profileIdentity = null,
}) {
  const isAr = lang === 'ar';
  const learnerName = profileIdentity?.displayName || (isAr ? 'متعلّم' : 'Learner');
  const [runtime, setRuntime] = useState({
    containerReady: false,
    runtimeMode: 'unavailable',
    gvisorVerified: false,
    reason: null,
  });
  const [workspaces, setWorkspaces] = useState([]);
  const [activeWs, setActiveWs] = useState(null);
  const [files, setFiles] = useState([{ path: 'main.py', content: DEFAULT_SAMPLE_CODE }]);
  const [activePath, setActivePath] = useState('main.py');
  const [newFileName, setNewFileName] = useState('');
  const [saveMsg, setSaveMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [stdout, setStdout] = useState('');
  const [stderr, setStderr] = useState('');
  const [runStatus, setRunStatus] = useState('idle');
  const [exitCode, setExitCode] = useState(null);
  const [durationMs, setDurationMs] = useState(null);
  const [startupMs, setStartupMs] = useState(null);
  const [activeMode, setActiveMode] = useState('unavailable');
  const [stdinDraft, setStdinDraft] = useState('SIMULAR Student\n');
  const [isRunning, setIsRunning] = useState(false);
  const [terminalOpen, setTerminalOpen] = useState(true);
  const [mobilePane, setMobilePane] = useState('editor'); // 'editor' | 'terminal'
  const [layoutTick, setLayoutTick] = useState(0);
  const [showRuntimeInfo, setShowRuntimeInfo] = useState(false);
  const [showAddFileInput, setShowAddFileInput] = useState(false);

  const handleClearTerminal = () => {
    setStdout('');
    setStderr('');
    setExitCode(null);
    setDurationMs(null);
    setStartupMs(null);
    if (!isRunning) setRunStatus('idle');
  };

  const selectMobilePane = (nextPane) => {
    setMobilePane(nextPane);
    if (nextPane === 'editor') setLayoutTick((n) => n + 1);
  };

  const handleToggleTerminal = () => {
    setTerminalOpen((v) => !v);
    setLayoutTick((n) => n + 1);
  };

  const handleIdeTabKeyDown = (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      selectMobilePane(mobilePane === 'editor' ? 'terminal' : 'editor');
    }
  };

  const wsConnRef = useRef(null);
  const activeJobIdRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getIdeRuntimeStatus(), listWorkspaces()]).then(async ([rtRes, listRes]) => {
      if (cancelled) return;
      if (rtRes.ok && rtRes.data) {
        setRuntime(rtRes.data);
        setActiveMode(rtRes.data.containerReady ? rtRes.data.runtimeMode : 'pyodide-fallback');
      }

      if (listRes.ok && Array.isArray(listRes.data?.workspaces)) {
        if (listRes.data.workspaces.length === 0) {
          const created = await createWorkspace({
            name: isAr ? 'مساحتي الأولى' : 'My First Workspace',
            entrypoint: 'main.py',
            files: [{ path: 'main.py', content: DEFAULT_SAMPLE_CODE }],
          });
          if (!cancelled && created.ok && created.data?.workspace) {
            const ws = created.data.workspace;
            setWorkspaces([ws]);
            setActiveWs(ws);
            setFiles(ws.files);
            setActivePath(ws.entrypoint || ws.files[0]?.path || 'main.py');
          }
        } else {
          setWorkspaces(listRes.data.workspaces);
          const firstId = listRes.data.workspaces[0].id;
          const detail = await getWorkspace(firstId);
          if (!cancelled && detail.ok && detail.data?.workspace) {
            const ws = detail.data.workspace;
            setActiveWs(ws);
            setFiles(ws.files);
            setActivePath(ws.entrypoint || ws.files[0]?.path || 'main.py');
          }
        }
      } else if (!listRes.ok) {
        setErrorMsg(listRes.data?.error?.message || (isAr ? 'تعذّر تحميل مساحات العمل.' : 'Failed to load workspaces.'));
      }
    });
    return () => {
      cancelled = true;
      wsConnRef.current?.stop?.();
    };
  }, [isAr]);

  const activeFile = files.find((f) => f.path === activePath) || files[0] || { path: 'main.py', content: '' };

  const handleCodeChange = (nextVal) => {
    setFiles((prev) => prev.map((f) => (f.path === activeFile.path ? { ...f, content: nextVal } : f)));
    setSaveMsg('');
  };

  const handleSelectWorkspace = async (id) => {
    const res = await getWorkspace(id);
    if (res.ok && res.data?.workspace) {
      const ws = res.data.workspace;
      setActiveWs(ws);
      setFiles(ws.files);
      setActivePath(ws.entrypoint || ws.files[0]?.path || 'main.py');
      setSaveMsg('');
      setErrorMsg('');
    }
  };

  const handleNewWorkspace = async () => {
    const name = `${isAr ? 'مشروع' : 'Workspace'} ${workspaces.length + 1}`;
    const res = await createWorkspace({
      name,
      entrypoint: 'main.py',
      files: [{ path: 'main.py', content: DEFAULT_SAMPLE_CODE }],
    });
    if (res.ok && res.data?.workspace) {
      const ws = res.data.workspace;
      setWorkspaces((prev) => [ws, ...prev]);
      setActiveWs(ws);
      setFiles(ws.files);
      setActivePath(ws.entrypoint);
    } else {
      setErrorMsg(res.data?.error?.message || 'Could not create workspace.');
    }
  };

  const handleSave = async () => {
    if (!activeWs) return null;
    setErrorMsg('');
    setSaveMsg('');
    const res = await saveWorkspace(activeWs.id, {
      expectedVersion: activeWs.version,
      entrypoint: activeFile.path,
      files,
    });
    if (res.ok && res.data?.workspace) {
      setActiveWs(res.data.workspace);
      import('../utils/localDb').then(({ idbPut }) => {
        idbPut('workspaces', res.data.workspace);
      }).catch(() => {});
      setSaveMsg(isAr ? `تم الحفظ (v${res.data.workspace.version})` : `Saved (v${res.data.workspace.version})`);
      return res.data.workspace;
    }
    if (res.status === 404) {
      const recreated = await createWorkspace({
        name: activeWs.name || (isAr ? 'مساحتي الأولى' : 'My First Workspace'),
        entrypoint: activeFile.path,
        files,
      });
      if (recreated.ok && recreated.data?.workspace) {
        const ws = recreated.data.workspace;
        setActiveWs(ws);
        setWorkspaces((prev) => [ws, ...prev.filter((w) => w.id !== activeWs.id)]);
        import('../utils/localDb').then(({ idbPut }) => {
          idbPut('workspaces', ws);
        }).catch(() => {});
        setSaveMsg(isAr ? `تم الحفظ (v${ws.version})` : `Saved (v${ws.version})`);
        return ws;
      }
    }
    setErrorMsg(res.data?.error?.message || (isAr ? 'فشل حفظ الملفات.' : 'Failed to save workspace.'));
    return null;
  };

  const handleAddFile = () => {
    const clean = newFileName.trim();
    if (!clean || !/^[a-zA-Z0-9][a-zA-Z0-9._/-]{0,60}$/.test(clean) || clean.includes('..')) {
      setErrorMsg(isAr ? 'اسم ملف غير صالح.' : 'Invalid file name.');
      return;
    }
    if (files.some((f) => f.path === clean)) {
      setErrorMsg(isAr ? 'الملف موجود بالفعل.' : 'File already exists.');
      return;
    }
    setFiles((prev) => [...prev, { path: clean, content: '# New Python file\n' }]);
    setActivePath(clean);
    setNewFileName('');
    setShowAddFileInput(false);
    setErrorMsg('');
  };

  const handleDeleteFile = (filePath) => {
    if (files.length <= 1) return;
    const next = files.filter((f) => f.path !== filePath);
    setFiles(next);
    if (activePath === filePath) {
      setActivePath(next[0].path);
    }
  };

  const handleRun = async () => {
    if (isRunning) return;
    if (!terminalOpen) {
      setTerminalOpen(true);
      setLayoutTick((n) => n + 1);
    }
    if (typeof window !== 'undefined' && window.innerWidth <= 1023) {
      setMobilePane('terminal');
      setLayoutTick((n) => n + 1);
    }
    setStdout('');
    setStderr('');
    setExitCode(null);
    setDurationMs(null);
    setStartupMs(null);
    setErrorMsg('');
    setIsRunning(true);
    setRunStatus('starting');

    const saved = activeWs ? await handleSave() : null;
    const wsId = saved?.id || activeWs?.id;

    if (runtime.containerReady && wsId) {
      const jobRes = await createIdeJob({ workspaceId: wsId, entrypoint: activeFile.path });
      if (jobRes.ok && jobRes.data?.wsUrl) {
        activeJobIdRef.current = jobRes.data.jobId;
        setActiveMode(jobRes.data.runtimeMode || runtime.runtimeMode);
        setRunStatus('running');
        wsConnRef.current = connectIdeJobWebSocket({
          wsUrl: jobRes.data.wsUrl,
          onStatus(msg) {
            if (msg.state) setRunStatus(msg.state);
            if (Number.isFinite(msg.startupMs)) setStartupMs(msg.startupMs);
          },
          onStdout(chunk) {
            setStdout((prev) => prev + chunk);
          },
          onStderr(chunk) {
            setStderr((prev) => prev + chunk);
          },
          onExit(result) {
            setRunStatus(result.timedOut ? 'timed_out' : result.stopped ? 'stopped' : 'completed');
            setExitCode(result.exitCode ?? null);
            setDurationMs(result.durationMs ?? null);
            setIsRunning(false);
            wsConnRef.current = null;
            activeJobIdRef.current = null;
          },
          onError(err) {
            setStderr((prev) => `${prev}${err.message}\n`);
            setRunStatus('error');
            setIsRunning(false);
            wsConnRef.current = null;
            activeJobIdRef.current = null;
          },
        });
        return;
      }
      if (!jobRes.data?.fallbackRecommended) {
        setErrorMsg(jobRes.data?.error?.message || 'Execution failed.');
        setRunStatus('error');
        setIsRunning(false);
        return;
      }
    }

    // Controlled local Pyodide fallback when Linux container service is offline
    setActiveMode('pyodide-fallback');
    setRunStatus('running');
    const fb = await runFreePythonFallback({ code: activeFile.content, stdinText: stdinDraft });
    setStdout(fb.stdout);
    setStderr(fb.stderr);
    setExitCode(fb.exitCode);
    setDurationMs(fb.durationMs);
    setRunStatus(fb.timedOut ? 'timed_out' : fb.exitCode === 0 ? 'completed' : 'failed');
    setIsRunning(false);
  };

  const handleStop = () => {
    if (wsConnRef.current) {
      wsConnRef.current.stop();
      wsConnRef.current = null;
    }
    if (activeJobIdRef.current) {
      stopIdeJob(activeJobIdRef.current).catch(() => {});
      activeJobIdRef.current = null;
    }
    setIsRunning(false);
    setRunStatus('stopped');
  };

  const handleEditorKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      handleSave();
    }
  };

  return (
    <section className="fs-ide-root" onKeyDown={handleEditorKeyDown}>
      <h1 className="sr-only">
        {isAr ? 'محرر بايثون' : 'Python IDE'}
      </h1>

      {/* Unified Free Space Workbench Header */}
      <div className="ws-topbar fs-topbar fs-ide-topbar">
        <div className="ws-topbar-group fs-topbar-start">
          <WorkspaceModeSwitcher mode="ide" onSwitch={onNavigate} lang={lang} />
          <select
            className="input-field fs-ide-ws-select"
            value={activeWs?.id || ''}
            onChange={(e) => handleSelectWorkspace(e.target.value)}
            aria-label={isAr ? 'اختر مساحة عمل' : 'Select workspace'}
          >
            {workspaces.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
          <button type="button" className="btn btn--sm btn--subtle fs-ide-btn" onClick={handleNewWorkspace}>
            <FolderPlus size={14} />
            <span>{isAr ? 'جديد' : 'New'}</span>
          </button>
        </div>

        <div className="ws-topbar-group fs-topbar-end">
          <button
            type="button"
            className={`fs-runtime-pill ${runtime.containerReady ? 'is-ready' : 'is-fallback'}`}
            aria-expanded={showRuntimeInfo}
            onClick={() => setShowRuntimeInfo((v) => !v)}
            title={isAr ? 'تفاصيل بيئة التشغيل وحفظ الملفات' : 'Runtime & persistence details'}
          >
            <span className="fs-runtime-dot" aria-hidden="true" />
            <span>
              {runtime.containerReady
                ? isAr ? 'تشغيل سحابي' : 'Cloud Runtime'
                : isAr ? 'تشغيل في المتصفح' : 'Browser Runtime'}
            </span>
            <Info size={13} />
          </button>
          <button
            type="button"
            className="btn btn--sm btn--subtle fs-ide-btn"
            onClick={handleSave}
            disabled={!activeWs}
            title="Ctrl+S"
          >
            <Save size={14} />
            <span>{isAr ? 'حفظ' : 'Save'}</span>
          </button>
          <button
            type="button"
            className="btn btn--sm btn--subtle fs-ide-btn"
            onClick={handleToggleTerminal}
            aria-pressed={terminalOpen}
          >
            <Terminal size={14} />
            <span>
              {terminalOpen
                ? isAr ? 'إخفاء الطرفية' : 'Hide Terminal'
                : isAr ? 'إظهار الطرفية' : 'Show Terminal'}
            </span>
          </button>
          {!isRunning ? (
            <button type="button" className="btn btn--sm btn--primary fs-ide-btn" onClick={handleRun}>
              <Play size={14} />
              <span>{isAr ? 'تشغيل' : 'Run'}</span>
            </button>
          ) : (
            <button type="button" className="btn btn--sm fs-ide-btn" style={{ background: 'var(--state-error)', color: '#fff' }} onClick={handleStop}>
              <Square size={14} />
              <span>{isAr ? 'إيقاف' : 'Stop'}</span>
            </button>
          )}
        </div>
      </div>

      {showRuntimeInfo && (
        <div className="fs-runtime-details" role="status">
          <div className="fs-runtime-details-copy">
            <strong>
              {runtime.containerReady
                ? isAr ? 'بيئة التشغيل السحابية متصلة' : 'Cloud Runtime Connected'
                : isAr ? 'بيئة بايثون داخل المتصفح نشطة' : 'In-Browser Python Runtime Active'}
            </strong>
            <span>
              {runtime.containerReady ? (
                isAr
                  ? `ملفاتك محفوظة تلقائياً في مساحتك الخاصة (${learnerName}) مع دعم الإدخال التفاعلي المباشر.`
                  : `Your files are saved automatically in your workspace (${learnerName}) with live interactive terminal input.`
              ) : (
                isAr ? (
                  <>
                    يعمل كود بايثون مباشرة داخل المتصفح بسرعة وأمان، وتُحفظ ملفاتك تلقائياً في مساحتك ({learnerName}).{' '}
                    <bdi dir="ltr" className="font-mono fs-runtime-reason">
                      Python 3 • Browser
                    </bdi>
                  </>
                ) : (
                  <>
                    Python code runs directly and safely in your browser, and your files stay saved in your workspace ({learnerName}).{' '}
                    <bdi dir="ltr" className="font-mono fs-runtime-reason">
                      Python 3 • Browser
                    </bdi>
                  </>
                )
              )}
            </span>
          </div>
          <button
            type="button"
            className="btn btn--sm btn--icon btn--ghost"
            onClick={() => setShowRuntimeInfo(false)}
            aria-label={isAr ? 'إغلاق تفاصيل البيئة' : 'Close runtime details'}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {errorMsg && <div className="alert-box alert-box--error" style={{ fontSize: '0.78rem', padding: '7px 11px' }}>{errorMsg}</div>}

      <div
        className="workspace-pane-tabs"
        role="tablist"
        aria-label={isAr ? 'أقسام محرر بايثون' : 'Python IDE panes'}
        onKeyDown={handleIdeTabKeyDown}
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === 'editor'}
          className={`btn btn--sm ${mobilePane === 'editor' ? 'btn--primary' : 'btn--subtle'}`}
          style={{ minHeight: 40 }}
          onClick={() => selectMobilePane('editor')}
        >
          {isAr ? 'المحرر' : 'Editor'}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === 'terminal'}
          className={`btn btn--sm ${mobilePane === 'terminal' ? 'btn--primary' : 'btn--subtle'}`}
          style={{ minHeight: 40 }}
          onClick={() => selectMobilePane('terminal')}
        >
          <span>{isAr ? 'الطرفية' : 'Terminal'}</span>
          {runStatus !== 'idle' && (
            <span className="badge badge--mono" style={{ fontSize: '0.68rem' }}>
              {formatIdeStatus(runStatus, isAr)}
            </span>
          )}
        </button>
      </div>

      <div className={`ide-split-grid ${!terminalOpen ? 'is-terminal-hidden' : ''}`}>
        <div
          className={`fs-ide-editor-card ${mobilePane !== 'editor' ? 'is-pane-hidden' : ''}`}
        >
          {/* Integrated File Tabs + On-Demand Add File */}
          <div className="fs-ide-filebar">
            <div className="fs-ide-filetabs">
              {files.map((f) => (
                <div
                  key={f.path}
                  className={`fs-ide-file-tab ${activeFile.path === f.path ? 'is-active' : ''}`}
                >
                  <button
                    type="button"
                    className="fs-ide-file-tab-btn"
                    onClick={() => setActivePath(f.path)}
                  >
                    <span dir="ltr" className="font-mono">
                      {f.path}
                    </span>
                  </button>
                  {files.length > 1 && (
                    <button
                      type="button"
                      className="fs-ide-file-del"
                      onClick={() => handleDeleteFile(f.path)}
                      aria-label={`Delete ${f.path}`}
                      title={isAr ? `حذف ${f.path}` : `Delete ${f.path}`}
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              ))}

              {!showAddFileInput ? (
                <button
                  type="button"
                  className="fs-ide-add-trigger"
                  onClick={() => setShowAddFileInput(true)}
                  aria-label={isAr ? 'إضافة ملف' : 'Add file'}
                >
                  <FilePlus2 size={13} />
                  <span>{isAr ? '+ ملف' : '+ File'}</span>
                </button>
              ) : (
                <form
                  className="fs-ide-add-file-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleAddFile();
                  }}
                >
                  <input
                    type="text"
                    dir="ltr"
                    autoFocus
                    className="input-field input-field--mono fs-ide-add-input"
                    value={newFileName}
                    onChange={(e) => setNewFileName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        setShowAddFileInput(false);
                        setNewFileName('');
                      }
                    }}
                    placeholder="helper.py"
                    aria-label={isAr ? 'اسم الملف الجديد' : 'New file name'}
                  />
                  <button
                    type="submit"
                    className="btn btn--sm btn--icon btn--primary fs-ide-inline-btn"
                    aria-label={isAr ? 'تأكيد إضافة الملف' : 'Confirm add file'}
                  >
                    <Check size={13} />
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm btn--icon btn--ghost fs-ide-inline-btn"
                    onClick={() => {
                      setShowAddFileInput(false);
                      setNewFileName('');
                    }}
                    aria-label={isAr ? 'إلغاء' : 'Cancel'}
                  >
                    <X size={13} />
                  </button>
                </form>
              )}
            </div>

            <div className="fs-ide-filebar-end">
              {saveMsg && (
                <span className="badge badge--mono badge--push fs-ide-save-chip" role="status">
                  {saveMsg}
                </span>
              )}
              <span className="badge badge--mono badge--brand fs-ide-lang-badge">Python 3</span>
            </div>
          </div>

          <div className="workspace-editor-shell">
            <CodeEditor
              code={activeFile.content}
              onChange={handleCodeChange}
              theme={theme}
              lang={lang}
              filename={activeFile.path}
              hideHeader={true}
              layoutSignal={layoutTick}
            />
          </div>
        </div>

        <div
          className={`ide-terminal-col ${!terminalOpen ? 'is-terminal-collapsed' : ''} ${
            mobilePane !== 'terminal' ? 'is-pane-hidden' : ''
          }`}
        >
          <IdeTerminalPanel
            lang={lang}
            stdout={stdout}
            stderr={stderr}
            status={runStatus}
            exitCode={exitCode}
            durationMs={durationMs}
            startupMs={startupMs}
            runtimeMode={activeMode}
            isRunning={isRunning}
            supportsLiveStdin={runtime.containerReady && activeMode !== 'pyodide-fallback'}
            stdinDraft={stdinDraft}
            onStdinDraftChange={setStdinDraft}
            onSendLiveStdin={(line) => wsConnRef.current?.sendStdin(line)}
            onSendEof={() => wsConnRef.current?.sendEof()}
            onClear={handleClearTerminal}
            hasInputCall={/\binput\s*\(/.test(activeFile.content)}
            onToggleCollapse={() => {
              setTerminalOpen(false);
              setMobilePane('editor');
              setLayoutTick((n) => n + 1);
            }}
          />
        </div>
      </div>
    </section>
  );
}
