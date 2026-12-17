;(() => {
  'use strict'

  const initializeVideoHub = () => {
    const root = document.querySelector('[data-video-results]')
    if (!root) return

    const source = document.querySelector('[data-video-source]')
    const introSource = source?.querySelector('#preamble .paragraph')
    if (introSource) {
      document.querySelector('[data-video-intro]').replaceChildren(...introSource.childNodes)
    }
    let learningPathsFromPage = []
    try {
      learningPathsFromPage = JSON.parse(source?.querySelector('#video-hub-learning-paths')?.textContent || '[]')
    } catch (error) {
      console.error('Unable to read video learning paths', error)
    }
    let catalog
    try {
      catalog = JSON.parse(document.querySelector('#video-hub-catalog')?.textContent || '{}')
    } catch (error) {
      console.error('Unable to read generated video catalog', error)
      root.textContent = 'Video catalog data is invalid.'
      root.setAttribute('role', 'status')
      return
    }
    const productNameAliases = {
      gateway: 'Omni Gateway',
      'flex gateway': 'Omni Gateway',
      'anypoint flex gateway': 'Omni Gateway',
      pdk: 'Omni Gateway PDK',
      'flex gateway pdk': 'Omni Gateway PDK',
      'anypoint flex gateway pdk': 'Omni Gateway PDK',
    }
    const navigation = Array.isArray(catalog.navigation) ? catalog.navigation : []
    const productMetadata = new Map(
      navigation.flatMap((group) =>
        (group.products || []).map((product) => [product.id, { ...product, groupId: group.id, groupName: group.name }])
      )
    )
    const videos = (Array.isArray(catalog.videos) ? catalog.videos : []).map((video) => {
      const product = productNameAliases[video.product.toLowerCase()] || video.product
      const rawProductId = video.productId || product
      const productId = rawProductId
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
      const metadata = productMetadata.get(productId)
      return {
        ...video,
        product,
        productId,
        functionName: metadata?.name || video.productName || product,
        areaId: metadata?.groupId || video.areaId || 'other',
        areaName: metadata?.groupName || video.areaName || 'Other',
      }
    })
    const intro = document.querySelector('[data-video-intro]')
    if (catalog.intro) intro.textContent = catalog.intro
    const productsByArea = new Map()
    videos.forEach((video) => {
      if (!productsByArea.has(video.areaId)) productsByArea.set(video.areaId, new Map())
      productsByArea.get(video.areaId).set(video.productId, video.functionName)
    })
    const state = { product: '', topic: '', query: '' }
    const productSelect = document.querySelector('[data-video-product]')
    const topicContainer = document.querySelector('[data-video-topics]')
    const results = document.querySelector('[data-video-results]')
    const template = document.querySelector('[data-video-card-template]')
    const dialog = document.querySelector('[data-video-dialog]')
    const iframe = dialog.querySelector('[data-video-iframe]')
    const dialogTitle = dialog.querySelector('[data-video-dialog-title]')
    const dialogNewTab = dialog.querySelector('[data-video-dialog-new-tab]')
    const dialogClose = dialog.querySelector('[data-video-dialog-close]')
    let dialogOpener
    const topics = [...new Map(videos.map((video) => [video.areaId, video.areaName])).entries()]
    navigation.forEach((group) => {
      const products = productsByArea.get(group.id)
      if (!products?.size) return
      const optgroup = document.createElement('optgroup')
      optgroup.label = group.name
      products.forEach((name, id) => {
        const option = document.createElement('option')
        option.value = id
        option.textContent = name
        optgroup.append(option)
      })
      productSelect.append(optgroup)
    })
    const otherProducts = productsByArea.get('other')
    if (otherProducts?.size) {
      const optgroup = document.createElement('optgroup')
      optgroup.label = 'Other'
      otherProducts.forEach((name, id) => {
        const option = document.createElement('option')
        option.value = id
        option.textContent = name
        optgroup.append(option)
      })
      productSelect.append(optgroup)
    }

    const topicButton = (topic, label) => {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'video-hub-topic'
      button.dataset.topic = topic
      button.setAttribute('aria-pressed', String(state.topic === topic))
      button.textContent = label
      topicContainer.append(button)
    }

    topicButton('', 'All areas')
    topics.forEach(([id, name]) => topicButton(id, name))

    const learningPaths =
      Array.isArray(catalog.learning_paths) && catalog.learning_paths.length
        ? catalog.learning_paths
        : learningPathsFromPage
    source?.remove()
    const path = learningPaths?.[0]
    if (path && Array.isArray(path.steps) && path.steps.length) {
      const pathSection = document.querySelector('[data-video-path]')
      pathSection.hidden = false
      const areaFilter = document.querySelector('[data-video-area-filter]')
      if (areaFilter) areaFilter.hidden = false
      document.querySelector('[data-video-path-title]').textContent = path.title || ''
      document.querySelector('[data-video-path-description]').textContent = path.description || ''
      const steps = document.querySelector('[data-video-path-steps]')
      pathSection.querySelector('.video-hub-eyebrow').textContent = 'Video Series'
      path.steps.forEach((item, index) => {
        const step = document.createElement('li')
        const title = document.createElement('a')
        const video =
          videos.find((candidate) => candidate.vid === item.vid) ||
          videos.find(
            (candidate) => candidate.seriesId === 'agent-fabric' && candidate.sequence === (item.sequence || index + 1)
          )
        title.href = video?.vid
          ? `https://share.vidyard.com/watch/${encodeURIComponent(video.vid)}`
          : `#video-card-${video?.id || `agent-fabric-${item.sequence || index + 1}`}`
        title.textContent = item.title
        title.className = 'video-hub-path-step-link'
        title.addEventListener('click', (event) => {
          if (video) {
            if (video.vid) {
              event.preventDefault()
              openPlayer(video, `https://share.vidyard.com/watch/${encodeURIComponent(video.vid)}`)
              return
            }
            event.preventDefault()
            state.product = ''
            state.topic = ''
            productSelect.value = ''
            topicContainer.querySelectorAll('[data-topic]').forEach((button) => {
              button.setAttribute('aria-pressed', String(button.dataset.topic === ''))
            })
            render()
            document.getElementById(`video-card-${video.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
          }
        })
        if (item.comingSoon) step.classList.add('is-coming-soon')
        step.append(title)
        steps.append(step)
      })
    } else {
      document.querySelector('[data-video-path]').remove()
    }

    function renderCard (video, sequence) {
      const card = template.content.firstElementChild.cloneNode(true)
      card.id = `video-card-${video.id}`
      const play = card.querySelector('[data-video-play]')
      const thumbnail = card.querySelector('[data-video-thumbnail]')
      const videoUrl = video.vid ? `https://share.vidyard.com/watch/${encodeURIComponent(video.vid)}` : ''
      const cardNewTab = card.querySelector('[data-video-new-tab]')

      card.querySelector('[data-video-title]').textContent = video.title || ''
      card.querySelector('[data-video-description]').textContent = video.description || ''
      card.querySelector('[data-video-duration]').textContent = video.duration || ''
      card.querySelector('[data-video-sequence]').textContent = video.sequence || sequence
      card.querySelector('[data-video-duration]').hidden = !video.duration
      play.setAttribute('aria-label', video.vid ? `Play ${video.title}` : `${video.title} (coming soon)`)
      if (!video.vid) {
        card.classList.add('is-coming-soon')
        play.disabled = true
        card.querySelector('.video-hub-play-icon').remove()
        card.querySelector('[data-video-coming-soon]').hidden = false
      }
      card.querySelector('[data-video-title]').id = `video-title-${video.id}`

      if (video.thumbnail) thumbnail.src = video.thumbnail
      else thumbnail.hidden = true
      if (video.vid) play.addEventListener('click', () => openPlayer(video, videoUrl))
      if (videoUrl) {
        cardNewTab.href = videoUrl
        cardNewTab.setAttribute('aria-label', `Open video in new tab: ${video.title}`)
        cardNewTab.title = `Open video in new tab: ${video.title}`
      } else {
        cardNewTab.remove()
      }

      const watch = card.querySelector('[data-video-watch]')
      if (videoUrl) {
        watch.href = videoUrl
        watch.setAttribute('aria-label', `Watch video: ${video.title}`)
        watch.addEventListener('click', (event) => {
          event.preventDefault()
          openPlayer(video, videoUrl)
        })
      } else {
        watch.remove()
      }

      const docs = card.querySelector('[data-video-docs]')
      if (video.docUrl) {
        if (window.location.protocol === 'file:') {
          const docPath = video.docUrl.replace(/^\//, '')
          docs.href = new URL(`../${docPath}`, window.location.href).href
        } else if (/^(?:dev-docs-internal\.|beta\.docs\.mulesoft\.com$)/.test(window.location.hostname)) {
          const betaPrefix = window.location.pathname.match(/^\/(beta-[^/]+)/)?.[1]
          docs.href = betaPrefix ? `/${betaPrefix}${video.docUrl}` : video.docUrl
        } else {
          docs.href = video.docUrl
        }
        docs.setAttribute('aria-label', `Read docs: ${video.title}`)
      } else {
        docs.remove()
      }

      const tags = card.querySelector('[data-video-tags]')
      ;(video.tags || []).forEach((tag) => {
        const item = document.createElement('li')
        item.textContent = tag
        tags.append(item)
      })
      return card
    }

    function render () {
      const matched = videos.filter((video) => {
        const searchableFields = [
          video.title,
          video.description,
          video.functionName,
          video.areaName,
          ...(video.tags || []),
          ...(video.topics || []),
        ]
        const searchable = searchableFields.join(' ').toLowerCase()
        return (
          (!state.product || video.productId === state.product) &&
          (!state.topic || video.areaId === state.topic) &&
          (!state.query || searchable.includes(state.query))
        )
      })
      const countLabel = matched.length === 1 ? 'video' : 'videos'
      document.querySelector('[data-video-count]').textContent = `${matched.length} ${countLabel}`
      results.replaceChildren()

      const grouped = new Map()
      matched.forEach((video) => {
        if (!grouped.has(video.productId)) grouped.set(video.productId, [])
        grouped.get(video.productId).push(video)
      })

      grouped.forEach((items, productId) => {
        const section = document.createElement('section')
        section.className = 'video-hub-category'
        section.id = `video-product-${productId}`
        const headingRow = document.createElement('div')
        headingRow.className = 'video-hub-category-head'
        const heading = document.createElement('h2')
        heading.textContent = items[0].functionName
        const headingId = `video-category-${productId}`
        heading.id = headingId
        section.setAttribute('aria-labelledby', headingId)
        const count = document.createElement('span')
        count.textContent = `${items.length} ${items.length === 1 ? 'video' : 'videos'}`
        count.className = 'video-hub-category-count'
        const description = document.createElement('span')
        description.className = 'video-hub-category-description'
        description.textContent = items.find((video) => video.productDescription)?.productDescription || ''
        if (!description.textContent) description.hidden = true
        const grid = document.createElement('div')
        grid.className = 'video-hub-grid'
        items
          .sort((a, b) => (a.sequence || Number.MAX_SAFE_INTEGER) - (b.sequence || Number.MAX_SAFE_INTEGER))
          .forEach((video, index) => grid.append(renderCard(video, video.sequence || index + 1)))
        headingRow.append(heading, count, description)
        section.append(headingRow, grid)
        results.append(section)
      })

      if (!matched.length) {
        const empty = document.createElement('p')
        empty.className = 'video-hub-empty'
        empty.textContent = 'No videos match these filters. Try changing or clearing them.'
        results.append(empty)
      }
    }

    function openPlayer (video, videoUrl) {
      dialogOpener = document.activeElement
      dialogTitle.textContent = video.title
      dialogNewTab.href = videoUrl
      iframe.title = `Video: ${video.title}`
      iframe.src = `https://play.vidyard.com/${encodeURIComponent(video.vid)}.html?autoplay=1`
      dialog.showModal()
      dialogClose.focus()
    }

    function closePlayer () {
      iframe.src = ''
      dialog.close()
    }

    document.querySelector('[data-video-search]').addEventListener('input', (event) => {
      state.query = event.target.value.trim().toLowerCase()
      render()
    })
    productSelect.addEventListener('change', (event) => {
      state.product = event.target.value
      render()
    })
    topicContainer.addEventListener('click', (event) => {
      const button = event.target.closest('[data-topic]')
      if (!button) return
      state.topic = button.dataset.topic
      productSelect.value = ''
      topicContainer.querySelectorAll('[data-topic]').forEach((item) => {
        item.setAttribute('aria-pressed', String(item === button))
      })
      render()
    })
    dialogClose.addEventListener('click', closePlayer)
    dialog.addEventListener('close', () => {
      iframe.src = ''
      dialogOpener?.focus()
      dialogOpener = null
    })
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) closePlayer()
    })

    render()
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeVideoHub, { once: true })
  } else {
    initializeVideoHub()
  }
})()
