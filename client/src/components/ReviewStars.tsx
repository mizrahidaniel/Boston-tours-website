import { Star } from "lucide-react";

export default function ReviewStars({
  rating,
  size = "md",
  muted = false,
}: {
  rating: number;
  size?: "sm" | "md";
  muted?: boolean;
}) {
  const starSize = size === "sm" ? "h-4 w-4" : "h-5 w-5";
  const activeClass = muted ? "text-amber-400" : "text-amber-500";
  const inactiveClass = muted ? "text-slate-200" : "text-amber-200";

  return (
    <div className="flex items-center gap-1" aria-label={`${rating} de 5 estrellas`}>
      {Array.from({ length: 5 }).map((_, index) => {
        const filled = index < rating;
        return (
          <Star
            key={index}
            className={`${starSize} ${filled ? `${activeClass} fill-current` : inactiveClass}`}
          />
        );
      })}
    </div>
  );
}
