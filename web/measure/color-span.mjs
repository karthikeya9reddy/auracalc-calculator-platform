// Select one bounded, reasonably uniform object from the pixel the user marked.
function connectedColour({ data, width, height }, x, y) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 ||
      width*height > 320*320 || data.length !== width*height*4) throw new Error('Invalid analysis image.');
  x = Math.floor(x);
  y = Math.floor(y);
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x >= width || y < 0 || y >= height)
    throw new Error('Choose a point inside the image.');
  const seed = y*width+x;
  const rgb = data.slice(seed*4, seed*4+3);
  const mask = new Uint8Array(width*height);
  const queue = new Int32Array(width*height);
  let head = 0, tail = 0, left = x, right = x, top = y, bottom = y;
  function enqueue(index) {
    if (mask[index]) return;
    mask[index] = 1;
    const offset = index*4;
    if (data[offset+3] < 240 || rgb.some((value, channel) => Math.abs(value-data[offset+channel]) > 28)) return;
    mask[index] = 2;
    queue[tail++] = index;
  }
  enqueue(seed);
  while (head < tail) {
    const index = queue[head++], px = index%width, py = Math.floor(index/width);
    if (px === 0 || py === 0 || px === width-1 || py === height-1)
      throw new Error('This colour reaches the frame edge. Choose a distinct subject or mark its edges manually.');
    left = Math.min(left, px);
    right = Math.max(right, px);
    top = Math.min(top, py);
    bottom = Math.max(bottom, py);
    enqueue(index-1);
    enqueue(index+1);
    enqueue(index-width);
    enqueue(index+width);
  }
  if (tail < 20 || right-left < 4) throw new Error('Too little consistent colour. Choose another point or mark the edges manually.');
  return { bounds: { left, right: right+1, top, bottom: bottom+1 }, mask, pixels: queue.subarray(0, tail) };
}

export function horizontalSpan(image, x, y) {
  return connectedColour(image, x, y).bounds;
}

export function colourOutline(image, x, y) {
  const { mask, pixels } = connectedColour(image, x, y);
  const stride = image.width+1;
  const edge = new Int32Array(stride*(image.height+1)).fill(-1);
  const manual = 'This outline is too complex to suggest. Trace the boundary manually.';
  let start = -1, count = 0;
  const add = (from, to) => {
    // Two outgoing edges at a grid corner mean the boundary touches itself.
    if (edge[from] !== -1) throw new Error(manual);
    edge[from] = to;
    if (start === -1) start = from;
    count++;
  };
  for (const pixel of pixels) {
    const topLeft = Math.floor(pixel/image.width)*stride + pixel%image.width;
    const topRight = topLeft+1, bottomLeft = topLeft+stride, bottomRight = bottomLeft+1;
    if (mask[pixel-image.width] !== 2) add(topLeft, topRight);
    if (mask[pixel+1] !== 2) add(topRight, bottomRight);
    if (mask[pixel+image.width] !== 2) add(bottomRight, bottomLeft);
    if (mask[pixel-1] !== 2) add(bottomLeft, topLeft);
  }

  // Trace the exact raster boundary, storing only turns. Extra edges signal a hole.
  const corners = [];
  let vertex = start;
  for (let visited = 1; visited <= count; visited++) {
    const middle = edge[vertex], next = edge[middle];
    if (middle < 0 || next < 0) throw new Error(manual);
    if (middle-vertex !== next-middle) {
      corners.push({ x: middle%stride, y: Math.floor(middle/stride) });
      if (corners.length > 200) throw new Error(manual);
    }
    vertex = middle;
    if (vertex === start) {
      if (visited !== count || corners.length < 3) throw new Error(manual);
      return corners;
    }
  }
  throw new Error(manual);
}

function analyseImage(image, point, analyse) {
  const scale = Math.min(1, 320/Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(scale*image.naturalWidth));
  canvas.height = Math.max(1, Math.round(scale*image.naturalHeight));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  const sx = image.naturalWidth/canvas.width, sy = image.naturalHeight/canvas.height;
  const result = analyse(ctx.getImageData(0, 0, canvas.width, canvas.height), point.x/sx, point.y/sy);
  return { result, sx, sy };
}

export function suggestImageSpan(image, point) {
  const { result, sx } = analyseImage(image, point, horizontalSpan);
  return [{ x: result.left*sx, y: point.y }, { x: result.right*sx, y: point.y }];
}

export function suggestImageOutline(image, point) {
  const { result, sx, sy } = analyseImage(image, point, colourOutline);
  return result.map(({ x, y }) => ({ x: x*sx, y: y*sy }));
}
