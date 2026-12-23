(async () => {
  const sets = { 'First set': DEV, 'Second set': HELD, 'Third set': THIRD };
  const result = Object.fromEntries(Object.entries(sets).map(([n, s]) => [n, scoreRequests(s)]));
  result.pastedText = { 'My own set': scorePasted(PASTED_DEV), ...(typeof PASTED_HELD === 'undefined' ? {} : { 'Independent set': scorePasted(PASTED_HELD) }) };
  result.prompts = checkPrompts();
  result.types = checkTypes();
  result.tailoredTypes = checkTailored();
  result.sentences = checkSentences();
  result.pastedPrompts = checkPasted();
  result.rewrites = checkRewrites();
  try { result.fence = await checkFence(); } catch (e) { result.fence = 'Needs a web address, not a file: ' + e.message; }
  try { result.page = await checkPage(); } catch (e) { result.page = 'Could not run: ' + e.message; }
  document.getElementById('out').textContent = JSON.stringify(result, null, 2);
})();
