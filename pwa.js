'use strict';
/* Saves the app for offline use and shows how to install it. */
{
  const box = document.createElement('div'); box.id = 'install'; box.hidden = true; let ready = false;
  const installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const show = () => { box.querySelector('p').innerHTML = ready ? '<b>Install RS Calculator</b>Tap Share (it may be behind the ••• button), then Add to Home Screen. After that it works without internet.' : '<b>Getting ready for offline use…</b>'; };
  box.innerHTML = '<p></p><button type="button">Not now</button>'; box.querySelector('button').onclick = () => { box.hidden = true; try { sessionStorage.setItem('later', 1); } catch (e) { /* shown again next time */ } };
  let later = null; try { later = sessionStorage.getItem('later'); } catch (e) { /* storage unavailable */ }
  if (!installed && !later) { show(); document.body.append(box); box.hidden = false; }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => { ready = true; show(); document.documentElement.dataset.offline = 'ready'; }).catch(e => { box.querySelector('p').textContent = 'This copy could not be saved for offline use. Reload the page to try again.'; console.warn(e); });
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
}
