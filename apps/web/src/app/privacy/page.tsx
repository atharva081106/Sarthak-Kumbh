import Link from 'next/link';

export default function PrivacyPage() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-12 space-y-6">
      <div className="border-b border-[rgba(20,18,16,0.10)] pb-4 space-y-1">
        <p className="text-xs font-medium text-[#D94F21]">Governance &amp; Data Protection</p>
        <h1 className="font-editorial text-3xl text-[#141210]">Privacy policy and DPDP notice</h1>
      </div>
      <p className="text-sm text-[#524E48] leading-relaxed">
        SARTHAK कुंभ is an independent pilgrimage and mobility guide for Nashik and Trimbakeshwar Kumbh 2027.
        Core temple, ghat, transport, and emergency information is accessible without creating an account.
      </p>
      <div className="bg-white border border-[rgba(20,18,16,0.10)] rounded-xl p-6 space-y-4 text-sm text-[#524E48]">
        <h2 className="font-editorial text-lg text-[#141210]">Data minimisation &amp; DPDP Act 2023</h2>
        <ul className="list-disc pl-5 space-y-2">
          <li>No continuous background location tracking is performed.</li>
          <li>
            Explicit consent is recorded upon account registration and may be withdrawn anytime in{' '}
            <Link href="/account" className="text-[#D94F21] hover:underline font-medium">
              My Account
            </Link>.
          </li>
          <li>Registered users may permanently delete their account and saved itineraries from inside the app.</li>
          <li>Lost-and-found reports are routed confidentially to the Police Helpdesk and auto-purged after retention.</li>
        </ul>
      </div>
    </div>
  );
}
