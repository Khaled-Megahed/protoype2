import Editor, { loader } from '@monaco-editor/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FileCode2, Sparkles } from 'lucide-react';
import { SimoLoader } from './ui/SimoLoader';

export const MONACO_CDN_VS_PATH = 'https://cdn.jsdelivr.net/npm/monaco-editor@0.58.0/min/vs';

loader.config({
  paths: {
    vs: MONACO_CDN_VS_PATH,
  },
});

export function CodeEditor({
  code,
  onChange,
  activeLine = null,
  errorLine = null,
  guideLines = null,
  readOnly = false,
  theme = 'light',
  lang = 'ar',
  filename = 'solution.py',
  headerActions = null,
  hideLanguageBadge = false,
  hideHeader = false,
  layoutSignal = 0,
}) {
  const editorRef = useRef(null);
  const monacoRef = useRef(null);
  const decorationsRef = useRef(null);
  const boxRef = useRef(null);
  const disposablesRef = useRef([]);
  const guideLinesRef = useRef(guideLines);
  const [guideAnchor, setGuideAnchor] = useState(null);

  useEffect(() => {
    guideLinesRef.current = guideLines;
  }, [guideLines]);

  const computeGuideAnchor = useCallback((linesObj) => {
    if (!linesObj || typeof linesObj.start !== 'number') {
      setGuideAnchor(null);
      return;
    }
    const editor = editorRef.current;
    const box = boxRef.current;
    const boxH = box ? box.clientHeight : 225;
    const model = editor ? editor.getModel() : null;
    const lineCount = model ? model.getLineCount() : Math.max(linesObj.end || linesObj.start, linesObj.start);
    const start = Math.max(1, Math.min(linesObj.start, lineCount));
    const end = Math.max(start, Math.min(linesObj.end ?? start, lineCount));

    if (editor && model) {
      const lineH = editor.getOption(monacoRef.current?.editor?.EditorOption?.lineHeight ?? 68) || 21;
      const rawTop = editor.getTopForLineNumber(start) - editor.getScrollTop();
      const rawHeight = (end - start + 1) * lineH;
      const height = Math.min(Math.max(rawHeight, lineH), Math.max(lineH, boxH));
      const top = Math.max(0, Math.min(rawTop, Math.max(0, boxH - height)));
      setGuideAnchor({ top: Math.round(top), height: Math.round(height) });
      return;
    }

    const lineH = 21;
    const rawTop = 10 + (start - 1) * lineH;
    const rawHeight = (end - start + 1) * lineH;
    const height = Math.min(Math.max(rawHeight, lineH), Math.max(lineH, boxH));
    const top = Math.max(0, Math.min(rawTop, Math.max(0, boxH - height)));
    setGuideAnchor({ top: Math.round(top), height: Math.round(height) });
  }, []);

  const handleBeforeMount = (monaco) => {
    monaco.editor.defineTheme('simular-light', {
      base: 'vs',
      inherit: true,
      rules: [
        { token: 'keyword', foreground: '0F5257', fontStyle: 'bold' },
        { token: 'string', foreground: '16795A' },
        { token: 'number', foreground: 'B5741E' },
        { token: 'comment', foreground: '6E7A82', fontStyle: 'italic' },
      ],
      colors: {
        'editor.background': '#FCFBF8',
        'editor.foreground': '#162127',
        'editorLineNumber.foreground': '#8C8476',
        'editorLineNumber.activeForeground': '#0F5257',
        'editor.lineHighlightBackground': '#F2ECE1',
        'editorGutter.background': '#F6F1E8',
        'editorCursor.foreground': '#0F5257',
        'scrollbar.shadow': '#16212714',
        'scrollbarSlider.background': '#0F52574D',
        'scrollbarSlider.hoverBackground': '#0F52578A',
        'scrollbarSlider.activeBackground': '#0B3F43C7',
      },
    });

    monaco.editor.defineTheme('simular-dark', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: 'keyword', foreground: '3AA69E', fontStyle: 'bold' },
        { token: 'string', foreground: '48B084' },
        { token: 'number', foreground: 'D99B3C' },
        { token: 'comment', foreground: '8F8679', fontStyle: 'italic' },
      ],
      colors: {
        'editor.background': '#171412',
        'editor.foreground': '#F4EFE6',
        'editorLineNumber.foreground': '#6E665B',
        'editorLineNumber.activeForeground': '#D99B3C',
        'editor.lineHighlightBackground': '#26221E',
        'editorGutter.background': '#141210',
        'editorCursor.foreground': '#3AA69E',
        'scrollbar.shadow': '#00000055',
        'scrollbarSlider.background': '#D99B3C52',
        'scrollbarSlider.hoverBackground': '#D99B3C8F',
        'scrollbarSlider.activeBackground': '#E4AE58CC',
      },
    });
  };

  const handleMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
    decorationsRef.current = editor.createDecorationsCollection([]);
    monaco.editor.setTheme(theme === 'dark' ? 'simular-dark' : 'simular-light');

    disposablesRef.current.forEach((d) => d?.dispose?.());
    disposablesRef.current = [
      editor.onDidScrollChange(() => {
        if (guideLinesRef.current) {
          computeGuideAnchor(guideLinesRef.current);
          window.dispatchEvent(new Event('simo-remeasure'));
        }
      }),
      editor.onDidLayoutChange(() => {
        if (guideLinesRef.current) {
          computeGuideAnchor(guideLinesRef.current);
          window.dispatchEvent(new Event('simo-remeasure'));
        }
      }),
    ];

    if (guideLinesRef.current) {
      computeGuideAnchor(guideLinesRef.current);
      window.dispatchEvent(new Event('simo-remeasure'));
    }
  };

  useEffect(() => () => {
    disposablesRef.current.forEach((d) => d?.dispose?.());
    disposablesRef.current = [];
  }, []);

  useEffect(() => {
    const el = boxRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    let rafId = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        if (el.clientWidth > 0 && el.clientHeight > 0) {
          editorRef.current?.layout?.();
        }
      });
    });
    ro.observe(el);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!layoutSignal) return undefined;
    const rafId = requestAnimationFrame(() => {
      editorRef.current?.layout?.();
    });
    return () => cancelAnimationFrame(rafId);
  }, [layoutSignal]);

  useEffect(() => {
    if (monacoRef.current) {
      monacoRef.current.editor.setTheme(
        theme === 'dark' ? 'simular-dark' : 'simular-light'
      );
    }
  }, [theme]);

  useEffect(() => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    const collection = decorationsRef.current;
    let rafId = 0;

    if (!editor || !monaco || !collection) {
      rafId = requestAnimationFrame(() => {
        computeGuideAnchor(guideLines);
        if (guideLines) {
          window.dispatchEvent(new Event('simo-remeasure'));
        }
      });
      return () => cancelAnimationFrame(rafId);
    }

    const model = editor.getModel();
    const lineCount = model ? model.getLineCount() : 0;
    const nextDecorations = [];

    let clampedGuide = null;
    if (
      guideLines &&
      typeof guideLines.start === 'number' &&
      lineCount > 0
    ) {
      const start = Math.max(1, Math.min(guideLines.start, lineCount));
      const end = Math.max(start, Math.min(guideLines.end ?? start, lineCount));
      clampedGuide = { start, end };
      nextDecorations.push({
        range: new monaco.Range(start, 1, end, 1),
        options: {
          isWholeLine: true,
          className: 'monaco-simo-line',
          glyphMarginClassName: 'monaco-simo-glyph',
          linesDecorationsClassName: 'monaco-simo-bar',
        },
      });
    }

    if (
      typeof activeLine === 'number' &&
      activeLine >= 1 &&
      activeLine <= lineCount &&
      (!clampedGuide || activeLine < clampedGuide.start || activeLine > clampedGuide.end)
    ) {
      nextDecorations.push({
        range: new monaco.Range(activeLine, 1, activeLine, 1),
        options: {
          isWholeLine: true,
          className: 'monaco-active-step-line',
          glyphMarginClassName: 'monaco-active-step-glyph',
          linesDecorationsClassName: 'monaco-active-step-bar',
        },
      });
    }

    if (
      typeof errorLine === 'number' &&
      errorLine >= 1 &&
      errorLine <= lineCount &&
      errorLine !== activeLine
    ) {
      nextDecorations.push({
        range: new monaco.Range(errorLine, 1, errorLine, 1),
        options: {
          isWholeLine: true,
          className: 'monaco-error-line',
          linesDecorationsClassName: 'monaco-error-bar',
        },
      });
    }

    collection.set(nextDecorations);

    if (clampedGuide) {
      editor.revealLineInCenterIfOutsideViewport(clampedGuide.start);
      rafId = requestAnimationFrame(() => {
        computeGuideAnchor(clampedGuide);
        window.dispatchEvent(new Event('simo-remeasure'));
      });
    } else {
      rafId = requestAnimationFrame(() => {
        setGuideAnchor(null);
      });
      if (
        typeof activeLine === 'number' &&
        activeLine >= 1 &&
        activeLine <= lineCount
      ) {
        editor.revealLineInCenterIfOutsideViewport(activeLine);
      } else if (
        typeof errorLine === 'number' &&
        errorLine >= 1 &&
        errorLine <= lineCount
      ) {
        editor.revealLineInCenterIfOutsideViewport(errorLine);
      }
    }

    return () => cancelAnimationFrame(rafId);
  }, [activeLine, errorLine, guideLines, code, computeGuideAnchor]);

  return (
    <div className="ide-editor-wrap" dir="ltr">
      {!hideHeader && (
        <div className="ide-editor-topbar">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontFamily: 'var(--font-mono)', fontSize: '0.78rem', fontWeight: 600, minWidth: 0 }}>
            <FileCode2 size={14} style={{ color: 'var(--brand-primary)', flexShrink: 0 }} />
            <span style={{ overflowWrap: 'anywhere' }}>{filename}</span>
            {!hideLanguageBadge && <span className="badge badge--mono badge--brand">Python 3</span>}
          </div>

          <div className="ide-editor-actions">
            {guideLines && typeof guideLines.start === 'number' && (
              <span className="badge badge--mono badge--signal">
                <Sparkles size={11} />
                <span>
                  Simo • L{guideLines.start}
                  {guideLines.end && guideLines.end > guideLines.start ? `–${guideLines.end}` : ''}
                </span>
              </span>
            )}
            {typeof activeLine === 'number' && !guideLines && (
              <span className="badge badge--mono badge--peek">Line {activeLine}</span>
            )}
            {typeof errorLine === 'number' && (
              <span className="badge badge--mono badge--error">Error line {errorLine}</span>
            )}
            {headerActions}
          </div>
        </div>
      )}

      <div className="ide-monaco-box" ref={boxRef}>
        {guideAnchor && (
          <div
            className="simo-code-line-anchor"
            data-simo-target="code-line"
            style={{ top: guideAnchor.top, height: guideAnchor.height }}
            aria-hidden="true"
          />
        )}
        <Editor
          height="100%"
          wrapperProps={{ className: 'monaco-fill-wrapper' }}
          defaultLanguage="python"
          theme={theme === 'dark' ? 'simular-dark' : 'simular-light'}
          loading={
            <SimoLoader
              variant="panel"
              lang={lang}
              label={lang === 'ar' ? 'جاري تجهيز محرر Python...' : 'Loading Python Editor...'}
            />
          }
          value={code}
          beforeMount={handleBeforeMount}
          onChange={(val) => onChange(val ?? '')}
          onMount={handleMount}
          options={{
            readOnly,
            minimap: { enabled: false },
            fontSize: 13.5,
            lineHeight: 21,
            fontFamily: "'JetBrains Mono', Consolas, monospace",
            scrollBeyondLastLine: false,
            automaticLayout: true,
            padding: { top: 10, bottom: 10 },
            glyphMargin: true,
            lineNumbersMinChars: 3,
            tabSize: 4,
            insertSpaces: true,
            renderLineHighlight: 'gutter',
          }}
        />
      </div>
    </div>
  );
}
