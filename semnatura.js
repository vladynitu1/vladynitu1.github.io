/* ===== Semnătură: „VLAD NITU" pe toate paginile =====
   Încarcă-l pe fiecare pagină: <script src="semnatura.js?v=1" defer></script> */
(function(){
  'use strict';
  var NUME = 'VLAD NITU';
  if (document.getElementById('vn-semnatura')) return;

  function init(){
    if (document.getElementById('vn-semnatura')) return;

    /* meta autor (pentru motoare de căutare / partajare) */
    if (!document.querySelector('meta[name="author"]')) {
      var m = document.createElement('meta');
      m.name = 'author'; m.content = NUME;
      document.head.appendChild(m);
    }

    var s = document.createElement('style');
    s.textContent =
      '#vn-semnatura{display:block;clear:both;width:100%;box-sizing:border-box;text-align:center;' +
        'padding:22px 14px 64px;margin:28px 0 0;border-top:1px solid var(--bord2,var(--b2,#2a2a2a));' +
        'font-family:var(--fm,"Share Tech Mono",ui-monospace,monospace);font-size:12px;letter-spacing:.14em;' +
        'text-transform:uppercase;color:var(--txtd,var(--td,#7a7a7a));line-height:1.7;position:relative;z-index:1}' +
      '#vn-semnatura b{color:var(--acc,#ff1f3d);font-weight:700;letter-spacing:.2em;' +
        'text-shadow:0 0 12px var(--acc2,rgba(255,31,61,.35))}' +
      '#vn-semnatura small{display:block;font-size:10px;letter-spacing:.1em;opacity:.75;margin-top:2px}' +
      '#vn-semnatura.vn-in-main{padding:0;margin:30px 0 0;border-top:0;width:auto;max-width:100%}' +
      '@media print{#vn-semnatura{padding:10px 0;margin-top:14px}}';
    document.head.appendChild(s);

    var f = document.createElement('footer');
    f.id = 'vn-semnatura';
    f.innerHTML = 'Site creat și administrat de <b>' + NUME + '</b>' +
                  '<small>© ' + new Date().getFullYear() + ' ' + NUME + ' · Toate drepturile rezervate</small>';
    /* pe pagina principală (ecran complet, centrat) îl punem în #main, ca să se vadă fără scroll */
    var main = document.getElementById('main');
    if (main) { f.className = 'vn-in-main'; main.appendChild(f); }
    else document.body.appendChild(f);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
