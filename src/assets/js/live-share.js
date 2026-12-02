const shareLink = document.querySelector('[data-share-stream]');
const shareDialog = document.querySelector('.share-dialog');
const copyButton = document.querySelector('[data-copy-stream]');
const shareStatus = document.querySelector('[data-share-status]');

shareLink.addEventListener('click', (event) => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  if (typeof shareDialog.showModal !== 'function') return;

  event.preventDefault();
  shareStatus.textContent = '';
  shareDialog.showModal();
});

copyButton.addEventListener('click', async () => {
  const url = shareLink.href;
  try {
    await navigator.clipboard.writeText(url);
    shareStatus.textContent = 'Stream link copied.';
  } catch {
    shareStatus.textContent = url;
  }
});
