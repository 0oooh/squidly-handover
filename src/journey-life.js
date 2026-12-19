// Reuse camera paints; ambient life never owns a requestAnimationFrame loop.
export const habitatInView = (section, camera, width, height) => {
  const left = camera.x + (section.left - 160) * camera.scale
  const right = camera.x + (section.right + 160) * camera.scale
  const top = camera.y + (section.landmark.y - 420) * camera.scale
  const bottom = camera.y + (section.landmark.y + 370) * camera.scale
  return right > 0 && left < width && bottom > 0 && top < height
}

export const attachJourneyLife = (dialog, viewport, layout) => {
  const doc = dialog.ownerDocument
  const habitats = [...dialog.querySelectorAll('.map-habitat')]
  const visibility = () => { dialog.dataset.lifePaused = String(doc.hidden) }
  doc.addEventListener('visibilitychange', visibility)
  visibility()
  return {
    paint(camera) {
      habitats.forEach((habitat, index) => {
        const visible = String(habitatInView(layout.sections[index], camera, viewport.clientWidth, viewport.clientHeight))
        if (habitat.dataset.inView !== visible) habitat.dataset.inView = visible
      })
    },
  }
}
