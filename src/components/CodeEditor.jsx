import Editor from '@monaco-editor/react';
import { useEffect, useRef } from 'react';
import { FileCode2 } from 'lucide-react';

export function CodeEditor({
  code,
  onChange,
  activeLine = null,
  errorLine = null,
  readOnly = false,
  theme = 'light',
}) {
  const editorRef = useRef(null);
  const monacoRef = useRef(null);
  const decorationsRef = useRef(null);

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
      },
    });
  };

  const handleMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
    decorationsRef.current = editor.createDecorationsCollection([]);
    monaco.editor.setTheme(theme === 'dark' ? 'simular-dark' : 'simular-light');
  };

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
    if (!editor || !monaco || !collection) return;

    const model = editor.getModel();
    const lineCount = model ? model.getLineCount() : 0;
    const nextDecorations = [];

    if (
      typeof activeLine === 'number' &&
      activeLine >= 1 &&
      activeLine <= lineCount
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
  }, [activeLine, errorLine, code]);

  return (
    <div className="ide-editor-wrap" dir="ltr">
      <div className="ide-editor-topbar">
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontFamily: 'var(--font-mono)', fontSize: '0.78rem', fontWeight: 600 }}>
          <FileCode2 size={14} style={{ color: 'var(--brand-primary)' }} />
          <span>solution.py</span>
          <span className="badge badge--mono badge--brand">Python 3</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {typeof activeLine === 'number' && (
            <span className="badge badge--mono badge--peek">Line {activeLine}</span>
          )}
          {typeof errorLine === 'number' && (
            <span className="badge badge--mono badge--error">Error line {errorLine}</span>
          )}
        </div>
      </div>

      <div className="ide-monaco-box">
        <Editor
          height="100%"
          wrapperProps={{ className: 'monaco-fill-wrapper' }}
          defaultLanguage="python"
          theme={theme === 'dark' ? 'simular-dark' : 'simular-light'}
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
