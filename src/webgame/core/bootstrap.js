/**
 * bootstrap.js — concatenated LAST. Preloads any real GLBs, then routes between
 * the main menu and the battle. Receives RN messages (e.g. "openMenu" from the
 * Android back button) on window.FG.onRN.
 */
export default /* js */ `
(function () {
  function hideLoading() { const l = document.getElementById('fg-loading'); if (l) l.style.display = 'none'; }

  function gotoMenu() {
    FG.MainMenuScreen.show(function onStart() { FG.GameScreen.show(); });
  }

  FG.onRN = function (msg) {
    try { msg = typeof msg === 'string' ? JSON.parse(msg) : msg; } catch (e) { return; }
    if (!msg) return;
    if (msg.type === 'openMenu') gotoMenu();
  };
  // RN posts into the page via injectedJavaScript calling window.FG.onRN(...)

  Promise.all([
    FG.SceneSetup.preload(),
    FG.SceneSetup.preloadWeapon(),
  ]).catch(function () {}).then(function () {
    hideLoading();
    gotoMenu();
  });
})();
`;
