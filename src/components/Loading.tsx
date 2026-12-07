type LoadingVariant = 'default' | 'list' | 'grid' | 'detail' | 'rows' | 'cards';

export function Loading({ label = 'Memuat', variant = 'default' }: { label?: string; variant?: LoadingVariant }) {
  return (
    <main className="container" aria-busy="true" aria-live="polite">
      <span className="sr-only">{label}...</span>
      {variant === 'grid' ? (
        <div className="product-grid">
          {[0, 1, 2, 3].map((i) => (
            <div className="product-card" key={i}>
              <div className="product-media skeleton" />
              <div className="product-info">
                <div className="skeleton skeleton-title" />
                <div className="skeleton skeleton-title" />
              </div>
            </div>
          ))}
        </div>
      ) : variant === 'detail' ? (
        <div className="detail">
          <div className="gallery-img skeleton" />
          <div className="stack">
            <div className="skeleton skeleton-title" />
            <div className="skeleton skeleton-card" />
            <div className="skeleton skeleton-card" />
          </div>
        </div>
      ) : variant === 'rows' ? (
        <section className="stack" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="card product-row">
              <div className="skeleton" style={{ width: 56, height: 56, borderRadius: 10 }} />
              <div className="stack grow" style={{ gap: 6 }}>
                <div className="skeleton skeleton-title" />
                <div className="skeleton" style={{ height: 14, width: '60%' }} />
              </div>
            </div>
          ))}
        </section>
      ) : variant === 'cards' ? (
        <section className="stack" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="card stack" style={{ gap: 8 }}>
              <div className="skeleton skeleton-title" />
              <div className="skeleton" style={{ height: 14, width: '70%' }} />
              <div className="skeleton" style={{ height: 20, width: '40%' }} />
            </div>
          ))}
        </section>
      ) : (
        <>
          <div className="skeleton skeleton-title" />
          <div className="skeleton skeleton-card" />
          <div className="skeleton skeleton-card" />
          {variant === 'list' && (
            <>
              <div className="skeleton skeleton-card" />
              <div className="skeleton skeleton-card" />
            </>
          )}
        </>
      )}
    </main>
  );
}
