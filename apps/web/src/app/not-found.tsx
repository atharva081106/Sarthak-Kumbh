import Link from 'next/link';
import { ArrowLeft, Compass, MapPin } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="max-w-[720px] mx-auto px-6 py-24 text-center space-y-6">
      <div className="text-xs font-medium text-[#D94F21] tabular">404</div>
      <h1 className="font-editorial text-3xl sm:text-4xl text-[#141210]">
        Page not found
      </h1>
      <p className="text-sm text-[#524E48] leading-relaxed max-w-md mx-auto">
        The page you requested has moved or is unavailable. Return to the main pilgrimage guide or open the interactive map.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#D94F21] hover:bg-[#B83E16] text-white text-xs font-medium transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
          Back to home
        </Link>
        <Link
          href="/explore"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white border border-[rgba(20,18,16,0.12)] hover:border-[#141210] text-xs font-medium text-[#141210] transition-colors"
        >
          <MapPin className="w-3.5 h-3.5 text-[#D94F21]" strokeWidth={1.5} />
          Explore map
        </Link>
        <Link
          href="/services"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white border border-[rgba(20,18,16,0.12)] hover:border-[#141210] text-xs font-medium text-[#141210] transition-colors"
        >
          <Compass className="w-3.5 h-3.5 text-[#524E48]" strokeWidth={1.5} />
          Emergency &amp; services
        </Link>
      </div>
    </div>
  );
}
