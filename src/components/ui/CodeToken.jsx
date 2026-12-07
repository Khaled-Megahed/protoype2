export function CodeToken({ children, tone = 'default' }) {
  const toneClass =
    tone === 'brand'
      ? 'code-token--brand'
      : tone === 'signal'
      ? 'code-token--signal'
      : '';

  return (
    <bdi dir="ltr" className={`code-token ${toneClass}`}>
      {children}
    </bdi>
  );
}
