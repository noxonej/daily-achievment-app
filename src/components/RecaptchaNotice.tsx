/**
 * Google's required text for the hidden reCAPTCHA badge. App Check uses invisible reCAPTCHA Enterprise
 * (src/lib/appCheck.ts); its floating badge is hidden in index.css, and Google allows that only when this
 * line is shown in the user flow (https://developers.google.com/recaptcha/docs/faq).
 */
export function RecaptchaNotice({ className = '' }: { className?: string }) {
  const link = 'underline underline-offset-2 hover:text-slate-300';
  return (
    <p className={`text-[10px] leading-relaxed text-slate-500 ${className}`}>
      This site is protected by reCAPTCHA and the Google{' '}
      <a className={link} href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Privacy Policy</a> and{' '}
      <a className={link} href="https://policies.google.com/terms" target="_blank" rel="noopener noreferrer">Terms of Service</a> apply.
    </p>
  );
}
