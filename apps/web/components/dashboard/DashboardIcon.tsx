type DashboardIconName =
  | "check"
  | "pause"
  | "plus"
  | "arrow-right"
  | "refresh";

type DashboardIconProps = {
  name: DashboardIconName;
  className?: string;
};

export default function DashboardIcon({
  name,
  className = "h-5 w-5",
}: DashboardIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {name === "check" && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="m8 12 3 3 5-6" />
        </>
      )}

      {name === "pause" && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M10 8v8M14 8v8" />
        </>
      )}

      {name === "plus" && (
        <path d="M12 5v14M5 12h14" />
      )}

      {name === "arrow-right" && (
        <path d="M5 12h14m-6-6 6 6-6 6" />
      )}

      {name === "refresh" && (
        <>
          <path d="M20 11a8 8 0 1 0-2 6" />
          <path d="M20 5v6h-6" />
        </>
      )}
    </svg>
  );
}