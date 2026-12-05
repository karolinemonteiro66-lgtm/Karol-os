const reply = new URLSearchParams(location.hash.slice(1) || location.search.slice(1));
history.replaceState(null, '', location.pathname);
if (window.opener && reply.has('state')) {
  window.opener.postMessage({
    state: reply.get('state'),
    token: reply.get('access_token'),
    expires: reply.get('expires_in'),
    scope: reply.get('scope')
  }, location.origin);
  window.close();
}
