import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
      <h1 className="font-['Architects_Daughter'] text-4xl mb-4 text-[#8364fc]">404 - Page Not Found</h1>
      <p className="text-neutral-600 mb-6 font-sans">
        The page you are looking for might have been removed or is temporarily unavailable.
      </p>
      <Link
        href="/"
        className="px-6 py-2.5 rounded-full bg-[#8364fc] text-white font-medium hover:bg-[#6c4ef0] transition-colors"
      >
        Return Home
      </Link>
    </div>
  );
}
