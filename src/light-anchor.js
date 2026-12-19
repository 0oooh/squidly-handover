// The actor and scenery share a camera zoom. Convert the actor's screen point
// back into scenery coordinates so the light is not transformed a second time.
export const lightAnchor = (actor, world, width, height) => ({
  x: (actor.left + actor.width * .78 - world.left) * width / world.width,
  y: (actor.top + actor.height * .58 - world.top) * height / world.height,
})
