export const inr = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 }).format(n ?? 0);

export const when = (d) =>
  new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Loads Razorpay's checkout.js once. */
let razorpayPromise;
export function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve(true);
  razorpayPromise ||= new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve(true);
    s.onerror = () => {
      razorpayPromise = null;
      resolve(false);
    };
    document.body.appendChild(s);
  });
  return razorpayPromise;
}
