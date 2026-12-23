export default function PrivacyPage() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-12 space-y-6">
      <h1 className="font-editorial text-3xl text-[#0F0E0D]">Privacy policy and DPDP notice</h1>
      <p className="text-sm text-[#4A453E] leading-relaxed">
        SARTHAK कुंभ is an independent pilgrimage and mobility guide for Nashik and Trimbakeshwar Kumbh 2027.
        Core temple, ghat, transport, and emergency information is accessible without creating an account.
      </p>
      <div className="bg-[#FFFDF8] border border-[rgba(15,14,13,0.12)] rounded-xl p-6 space-y-4 text-sm text-[#4A453E]">
        <h2 className="font-editorial text-lg text-[#0F0E0D]">Data minimisation & DPDP Act 2023</h2>
        <ul className="list-disc pl-5 space-y-2">
          <li>No continuous background location tracking is performed.</li>
          <li>Explicit consent is recorded upon account registration and may be withdrawn anytime in Profile.</li>
          <li>Registered users may permanently delete their account and saved itineraries from inside the app.</li>
          <li>Lost-and-found reports are routed confidentially to the Police Helpdesk and auto-purged after retention.</li>
        </ul>
      </div>
    </div>
  );
}
