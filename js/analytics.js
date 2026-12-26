/**
 * ZAVRON SOLUTIONS — GA4 EVENT TRACKING
 * Uses the existing Google tag (G-T6VP26BX6W) already installed in page HTML.
 * Sends event metadata only; never sends names, email addresses, phone numbers,
 * message text, company names, or other personally identifiable information.
 */

export function trackGa4Event(eventName, parameters = {}) {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') return false;

  window.gtag('event', eventName, {
    ...parameters,
    page_path: window.location.pathname,
    page_title: document.title
  });
  return true;
}

export function trackFormStart(formElement, formName) {
  if (!formElement) return;

  let tracked = false;
  const markStarted = () => {
    if (tracked) return;
    tracked = true;
    trackGa4Event('form_start', { form_name: formName });
  };

  formElement.addEventListener('focusin', markStarted, { once: true });
  formElement.addEventListener('change', markStarted, { once: true });
}

export function initContactLinkTracking() {
  document.addEventListener('click', (event) => {
    const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null;
    if (!anchor) return;

    const href = (anchor.getAttribute('href') || '').trim().toLowerCase();

    if (href.startsWith('mailto:')) {
      trackGa4Event('email_click', { contact_method: 'email' });
    } else if (href.startsWith('tel:')) {
      trackGa4Event('phone_click', { contact_method: 'phone' });
    } else if (/^(https?:)?\/\/(wa\.me|api\.whatsapp\.com)\//.test(href)) {
      trackGa4Event('whatsapp_click', { contact_method: 'whatsapp' });
    } else if (href.includes('/get-a-free-quote')) {
      trackGa4Event('quote_cta_click', { cta_destination: 'quote_wizard' });
    } else if (href.includes('/contact')) {
      trackGa4Event('contact_cta_click', { cta_destination: 'contact_form' });
    }
  });
}
