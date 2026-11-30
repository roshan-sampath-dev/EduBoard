export function screenToBoardPoint(clientX, clientY, rect, pan, zoom) {
  return {
    x: (clientX - rect.left - pan.x) / zoom,
    y: (clientY - rect.top - pan.y) / zoom,
  };
}

export function zoomAtPoint(currentZoom, nextZoom, cursor, pan) {
  const worldX = (cursor.x - pan.x) / currentZoom;
  const worldY = (cursor.y - pan.y) / currentZoom;
  return {
    zoom: nextZoom,
    pan: {
      x: cursor.x - worldX * nextZoom,
      y: cursor.y - worldY * nextZoom,
    },
  };
}
