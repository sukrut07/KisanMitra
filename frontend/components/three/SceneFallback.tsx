export function SceneFallback({
  alt = "Illustrated cross-section of a planted agricultural field",
  className = "",
}: {
  alt?: string;
  className?: string;
}) {
  return (
    <div
      className={`farm-fallback ${className}`}
      role="img"
      aria-label={alt}
    >
      <img src="/farm-specimen.webp" alt={alt} />
    </div>
  );
}
