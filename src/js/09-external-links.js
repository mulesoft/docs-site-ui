;(() => {
  'use strict'

  const learningMapSelector = 'article.learning-map'

  const appendExternalLinkIcon = (link) => {
    const isDataWeavePlaygroundLink = link?.classList.contains('dw-playground-link')
    const isFooterLink = link?.offsetParent?.tagName === 'FOOTER'
    const isPageOptionsLink = link?.closest('.page-options-menu')
    if (!isDataWeavePlaygroundLink && !isFooterLink && !isPageOptionsLink) {
      const externalLinkIcon = document.createElement('span')
      externalLinkIcon.classList.add('external-link-image')
      externalLinkIcon.setAttribute('aria-hidden', 'true')
      externalLinkIcon.textContent = '\u2197'
      link.appendChild(externalLinkIcon)
    }
  }

  const isExternalLink = (url) =>
    !url.startsWith(window.location.origin) && url.startsWith('http') && !isLocalToProd(window.location.origin, url)

  const isLocalToProd = (origin, url) =>
    (origin.startsWith('http://localhost') || origin.startsWith('file://')) && url.includes('docs.mulesoft.com')

  const opensInNewWindow = (linkTarget) => linkTarget === '_blank'

  const processExternalLinks = (selectors) => {
    const selectorText = selectors.map((el) => `${el} :not(#trending-topics) > * > a`).join(', ')
    const externalLinks = document.querySelectorAll(selectorText)
    externalLinks.forEach((externalLink) => {
      if (isExternalLink(externalLink.href)) {
        if (!opensInNewWindow(externalLink.target)) externalLink.target = '_blank'
        if (!document.querySelector(learningMapSelector)) appendExternalLinkIcon(externalLink)
      }
    })
  }

  const updateLearningMapLinks = () => {
    const article = document.querySelector(learningMapSelector)
    if (!article) return

    const links = article.querySelectorAll('.lm-table a, .lm-table-border a')

    links.forEach((link) => {
      const href = link.href

      if (
        href.startsWith('https://www.youtube.com') ||
        href.startsWith('https://videos.mulesoft.com') ||
        href.startsWith('https://salesforce.vidyard.com')
      ) {
        link.classList.add('lm-link-video')
      } else if (href.startsWith('https://trailhead.salesforce.com')) {
        link.classList.add('lm-link-trailhead')
      } else if (
        link.classList.contains('xref') ||
        href.startsWith('https://docs.mulesoft.com') ||
        href.startsWith('https://help.salesforce.com/s/articleView') ||
        href.startsWith('https://developer.salesforce.com/docs')
      ) {
        link.classList.add('lm-link-help')
      } else if (href.startsWith('https://www.mulesoft.com') || href.startsWith('https://blogs.mulesoft.com')) {
        link.classList.add('lm-link-marketing')
      }
    })
  }

  processExternalLinks(['.doc', '.nav'])
  updateLearningMapLinks()
})()
