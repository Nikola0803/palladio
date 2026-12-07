export default function PalladioLogo({ className, invert }: { className?: string; invert?: boolean }) {
  return (
    <img
      src="/palladio-logo-black.png"
      alt="Palladio"
      className={`block w-auto max-w-full object-contain ${invert ? "invert" : ""} ${className || ""}`}
    />
  );
}
