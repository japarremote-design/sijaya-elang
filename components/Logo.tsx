export default function Logo({ size = 44 }: { size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#FE5000" />
      <path fill="#fff" d="M6 22C18 14 28 18 32 28c4-10 14-14 26-6-8 2-16 8-20 20l-6 12-6-12C22 30 14 24 6 22Z" />
    </svg>
  );
}
