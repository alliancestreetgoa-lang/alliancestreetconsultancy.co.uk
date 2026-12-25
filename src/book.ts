// Leads go to the existing booking form and CMS, tagged so this site shows up as the source.
export function tagBooking() {
  document.querySelectorAll<HTMLAnchorElement>('[data-book]').forEach(a => {
    const u = new URL(a.href), here = new URLSearchParams(location.search);
    u.searchParams.set('utm_source', 'alliancestreetconsultancy.co.uk');
    u.searchParams.set('utm_medium', 'website');
    u.searchParams.set('utm_campaign', 'uae_company_formation');
    if (location.pathname !== import.meta.env.BASE_URL) u.searchParams.set('utm_content', location.pathname.split('/').filter(Boolean).pop()!);
    here.forEach((v, k) => { if (/^(utm_|gclid|fbclid)/.test(k)) u.searchParams.set(k, v); });
    a.href = u.toString();
  });
}
