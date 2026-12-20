const toggle = document.getElementById('enabled');

// Shown only once the state is known, so the switch does not flip while opening.
chrome.storage.local.get({ enabled: true }).then(({ enabled }) => {
  toggle.checked = enabled;
  document.querySelector('main').hidden = false;
});

// content.js in every open tab listens for this change.
toggle.addEventListener('change', () => chrome.storage.local.set({ enabled: toggle.checked }));

document.getElementById('options').addEventListener('click', (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage(); // reuses the settings tab if it is already open
});
