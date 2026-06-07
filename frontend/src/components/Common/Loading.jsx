/**
 * Generic spinner with a caption. Used while waiting for data fetches.
 */
export default function Loading({ label = 'Loading...' }) {
  return (
    <div className="flex items-center justify-center gap-3 py-10 text-neutral-500">
      <span className="h-5 w-5 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
      <span>{label}</span>
    </div>
  );
}
