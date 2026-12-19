// World coordinates are shared by the SVG terrain, lesson nodes and camera.
// A chapter starts at its landmark; its lessons then run left to right.
export const createJourneyLayout = stops => {
  let left = 120
  const sections = stops.map((stop, index) => {
    const baseline = [520, 470, 520, 470, 520][index % 5]
    const landmark = { x: left + 180, y: baseline }
    const lessons = stop.milestones.map((step, i) => ({
      ...step, chapterIndex: index, stepIndex: i,
      x: landmark.x + 260 + i * 165,
      y: baseline + [25, -38, -12, 52, 25, -38][i % 6],
    }))
    const right = lessons.at(-1).x + 155
    const section = { index, left, right, landmark, lessons,
      center: { x: (left + right) / 2, y: baseline - 35 },
      bounds: { left: left - 30, top: baseline - 305, width: right - left + 60, height: 510 },
    }
    left = right + 130
    return section
  })
  return {
    sections,
    size: { width: left + 80, height: 1000 },
    // The vector seabed continues beyond the route in every direction.
    bounds: { left: -6000, top: -6000, width: left + 12080, height: 13000 },
  }
}

export const lessonTrail = points => points.slice(1).map((point, i) => {
  const before = points[i], middle = (before.x + point.x) / 2
  return `M${before.x} ${before.y} C${middle} ${before.y} ${middle} ${point.y} ${point.x} ${point.y}`
})
