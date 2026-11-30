// On a computer the member app opens inside a drawn phone (phone.html), so it looks and works as it does on a
// telephone: the app itself runs in a 390 x 844 frame there. Nothing changes on phones and tablets, inside a frame
// (the phone itself, the start page's preview), in the installed app, or after "Open op volledig scherm" (?full=1,
// kept for this tab). The site's .github/workflows/pages.yml puts this script first in the app's index.html.
(function () {
  try {
    if (window.top !== window.self) return;
    var q = new URLSearchParams(location.search);
    if (q.get('full') === '1') {
      sessionStorage.setItem('pure-app-full', '1');
      return;
    }
    if (sessionStorage.getItem('pure-app-full') === '1') return;
    if (matchMedia('(display-mode: standalone)').matches) return;
    var computer = matchMedia('(min-width: 900px) and (min-height: 600px) and (hover: hover) and (pointer: fine)').matches;
    if (!computer) return;
    var script = document.currentScript;
    var base = script ? script.src.replace(/phone-gate\.js.*$/, '') : location.origin + '/app/';
    location.replace(base + 'phone.html?to=' + encodeURIComponent(location.pathname + location.search + location.hash));
  } catch (e) {
    // Without storage or matchMedia the app simply opens as it is.
  }
})();
