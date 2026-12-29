
/**
 * Shown while a lazily-loaded route is being fetched. Deliberately quiet:
 * on a fast connection it is on screen for a few frames, so anything
 * animated or branded would read as a flash rather than as feedback.
 */
const RouteFallback = () => (
  <div className="min-h-[60vh] flex items-center justify-center" role="status" aria-live="polite">
    <span className="w-6 h-6 rounded-full border-2 border-[#C9A84C]/25 border-t-[#C9A84C] animate-spin" />
    <span className="sr-only">Loading</span>
  </div>
);

export default RouteFallback;
