// Paint Light or Dark before the database opens (PROTOCOL_SPEC section 6: colour choice mirrored in localStorage).
(function () {
  try {
    var c = localStorage.getItem('back-to-car-colours');
    if (c === 'light' || c === 'dark') {
      document.documentElement.setAttribute('data-theme', c);
      var m = document.querySelectorAll('meta[name="theme-color"]');
      for (var i = 0; i < m.length; i++) m[i].setAttribute('content', c === 'dark' ? '#0F141A' : '#FAF8F4');
    }
  } catch (e) {
    /* storage blocked: follow the phone */
  }
})();
