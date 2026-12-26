export interface CardFacts {
  /** The learner's buddy wearing what was earned: a 3D picture, or SVG markup on phones without 3D. */
  buddy: string | HTMLCanvasElement
  title: string
  lines: string[]
}

const SIZE = 1080

/** A square picture of the learner's progress, as a PNG. */
export async function progressCard({ buddy, title, lines }: CardFacts): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const paint = canvas.getContext('2d')
  if (!paint) throw new Error('This phone cannot draw pictures.')
  // The same dark studio as the stage on the home screen.
  const night = paint.createLinearGradient(0, 0, 0, SIZE)
  night.addColorStop(0, '#1a2240')
  night.addColorStop(1, '#070a13')
  paint.fillStyle = night
  paint.fillRect(0, 0, SIZE, SIZE)
  const light = paint.createRadialGradient(SIZE / 2, 330, 20, SIZE / 2, 330, 520)
  light.addColorStop(0, 'rgba(91, 124, 255, 0.55)')
  light.addColorStop(1, 'rgba(91, 124, 255, 0)')
  paint.fillStyle = light
  paint.fillRect(0, 0, SIZE, SIZE)

  let bird: CanvasImageSource
  if (typeof buddy === 'string') {
    const drawing = new Image()
    drawing.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(buddy)}`
    await drawing.decode()
    bird = drawing
  } else bird = buddy
  paint.drawImage(bird, (SIZE - 470) / 2, 70, 470, 540)

  paint.fillStyle = '#f4f6ff'
  paint.textAlign = 'center'
  const write = (text: string, y: number, size: number, bold = false) => {
    paint.font = `${bold ? '700 ' : ''}${size}px Manrope, system-ui, sans-serif`
    paint.fillText(text, SIZE / 2, y, SIZE - 180)
  }
  write(title, 670, 56, true)
  lines.forEach((line, i) => write(line, 752 + i * 68, 44))
  write('Mozhi', 1035, 36, true)

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No picture'))), 'image/png'),
  )
}
