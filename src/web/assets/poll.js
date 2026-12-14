// Asks the API whether the check has finished, once a second, and reloads the page when it has.
// Without JavaScript the page still works: it has a link to refresh it.
const region = document.querySelector('[data-status-url]')
const pollEveryMs = 1000

async function hasFinished (statusUrl) {
  const response = await fetch(statusUrl)
  const check = await response.json()
  return check.status === 'complete' || check.status === 'failed'
}

async function poll () {
  try {
    if (await hasFinished(region.dataset.statusUrl)) {
      region.textContent = 'The check has finished. Loading the results.'
      window.location.reload()
      return
    }
  } catch {
    // A failed request is not the end: the next one may work.
  }
  setTimeout(poll, pollEveryMs)
}

if (region) {
  region.textContent = 'This page will update when the check has finished.'
  setTimeout(poll, pollEveryMs)
}
