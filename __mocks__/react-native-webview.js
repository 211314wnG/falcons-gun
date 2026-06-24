/**
 * Jest automatic mock for react-native-webview.
 * The real module reaches for a native TurboModule that doesn't exist under
 * jest; we only need a renderable stand-in for the smoke test.
 */
const React = require('react');

const WebView = React.forwardRef((props, ref) =>
  React.createElement('WebView', {...props, ref}),
);

module.exports = WebView; // default export (matches `export default WebView`)
module.exports.WebView = WebView; // named export (matches `export { WebView }`)
module.exports.default = WebView;
