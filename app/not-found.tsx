import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-5 py-12 text-center bg-transparent">
      <div className="w-full max-w-[400px] bg-white/90 backdrop-blur-md border border-black/10 rounded-[24px] shadow-[0_12px_36px_rgba(131,100,252,0.12)] p-8 flex flex-col items-center gap-4">
        <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#dad1ff]/60 text-[#8364fc] font-['Almarena_Neue',sans-serif] text-xs font-semibold tracking-wider uppercase">
          404 Error
        </span>
        <h1 className="font-['Architects_Daughter'] text-3xl sm:text-4xl text-black leading-tight">
          Lost in the Canvas
        </h1>
        <p className="text-[#4a3f7a] font-['Almarena_Neue',sans-serif] text-[15px] leading-relaxed">
          The page you are looking for might have been moved, archived, or doesn&apos;t exist yet.
        </p>
        <Link
          href="/"
          className="mt-2 w-full sm:w-auto min-h-[46px] px-7 py-2.5 rounded-full bg-[#8364fc] text-white font-['Almarena_Neue',sans-serif] font-semibold text-[15px] hover:bg-[#6c4ef0] active:scale-[0.98] transition-all flex items-center justify-center shadow-sm no-squiggle"
        >
          Return Home →
        </Link>
      </div>
    </div>
  );
}
