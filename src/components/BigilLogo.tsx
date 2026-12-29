export function BigilLogo({
  size = 36,
  className = '',
  alt = 'Bigil logo',
}: {
  size?: number;
  className?: string;
  alt?: string;
}) {
  return (
    <img
      src="/icons/bigil-logo.png"
      alt={alt}
      width={size}
      height={size}
      draggable={false}
      style={{ width: size, height: size }}
      className={`object-contain select-none shrink-0 dark:drop-shadow-[0_0_8px_rgba(245,244,238,0.22)] ${className}`}
    />
  );
}
