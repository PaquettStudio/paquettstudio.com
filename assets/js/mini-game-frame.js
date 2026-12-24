// Runs in the mini game's page, before it is drawn: inside the site's game box the company line is left out.
if (window.self !== window.top) document.documentElement.classList.add('embedded');
