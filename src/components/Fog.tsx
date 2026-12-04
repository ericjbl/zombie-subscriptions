/** Decorative drifting fog. Hidden from assistive tech; animation disabled by reduced-motion CSS. */
export function Fog(): JSX.Element {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute -left-1/4 bottom-0 h-1/2 w-[150%] animate-fog-drift rounded-full bg-fog/10 blur-3xl" />
      <div className="absolute -right-1/4 top-1/3 h-1/3 w-[150%] animate-fog-drift rounded-full bg-fog/5 blur-3xl [animation-delay:-8s]" />
    </div>
  );
}
