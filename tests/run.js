(async () => {
  const sets = { 'First set': DEV, 'Second set': HELD, 'Third set': THIRD };
  const result = Object.fromEntries(Object.entries(sets).map(([n, s]) => [n, scoreRequests(s)]));
  result.prompts = checkPrompts();
  try { result.fence = await checkFence(); } catch (e) { result.fence = 'Needs a web address, not a file: ' + e.message; }
  document.getElementById('out').textContent = JSON.stringify(result, null, 2);
})();
